"""Draft slideshow decks for feature releases that don't have one yet, using GitHub Models.

  python scripts/draft_slides.py --list [--since-days 365] [--max 3]   # JSON list of candidates
  python scripts/draft_slides.py --release ums-12.13.100                # draft one deck into json/featured.json

Candidates are feature releases (kind "major") from site/api/releases.json without a deck in
json/featured.json, newest first. Drafting fetches the release notes (IGEL OS: App Portal
app.json changelog; UMS: the IGEL KB page), asks GitHub Models for a deck in the featured.json
format, validates it with scripts/deck.py and inserts it. Every slide gets a "⚠ AI draft" note
that a reviewer removes after checking it against the release notes.

Auth: GITHUB_TOKEN (the Actions token with `models: read` is enough; no Copilot token).
Exit codes: 0 drafted, 2 GitHub Models unavailable, 3 draft failed validation, 4 notes unavailable.
"""
import argparse, html, json, os, re, sys, urllib.error, urllib.request
from datetime import date, timedelta
from pathlib import Path

from deck import LABELS, validate

ROOT = Path(__file__).resolve().parent.parent
FEATURED = ROOT / "json" / "featured.json"
RELEASES = ROOT / "site" / "api" / "releases.json"
APPS = "https://app.igel.com/api/applications"
ENDPOINT = os.environ.get("MODELS_ENDPOINT", "https://models.github.ai/inference/chat/completions")
MODEL = os.environ.get("MODELS_MODEL", "openai/gpt-4.1")
# GitHub Models' free tier caps a request at ~8k input tokens, so the notes are trimmed
MAX_NOTES = int(os.environ.get("MAX_NOTES_CHARS", "12000"))
UA = {"User-Agent": "igel-releases-drafter (+https://github.com/erikgraa/igel-releases)"}
DRAFT_NOTE = "⚠ AI draft: verify against the release notes, then remove this note."


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read().decode("utf-8", "replace")


def load_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def candidates(since_days, limit):
    featured = {d["id"] for d in load_json(FEATURED)}
    cutoff = (date.today() - timedelta(days=since_days)).isoformat()
    rel = [r for r in load_json(RELEASES)["releases"]
           if r["kind"] == "major" and r["id"] not in featured and r["date"] >= cutoff]
    rel.sort(key=lambda r: r["date"], reverse=True)
    return [{"id": r["id"], "name": r["name"], "date": r["date"]} for r in rel[:limit]]


def text_of(page):
    page = re.sub(r"(?is)<(script|style|nav|header|footer)\b.*?</\1>", " ", page)
    page = re.sub(r"(?i)<br\s*/?>|</(p|li|h\d|tr|div)>", "\n", page)
    page = re.sub(r"(?i)<li[^>]*>", "\n- ", page)
    page = html.unescape(re.sub(r"<[^>]+>", " ", page))
    page = re.sub(r"[ \t\r\f\v]+", " ", page)
    return re.sub(r"\n\s*\n+", "\n", page).strip()


def release_notes(r):
    """Returns (source URL, source label, notes text)."""
    if r["product"] == "ums":
        notes = text_of(get(r["url"]))
        # Skip the page chrome before the release notes start
        m = re.search(r"(?i)(new features|supported environment|release date)", notes)
        notes = notes[m.start():] if m else notes
        return r["url"], f"IGEL KB: Notes for Release IGEL UMS {r['version']}", notes
    apps = [a for a in json.loads(get(APPS)) if a.get("name") == "base_system"]
    rows = load_json(ROOT / "json" / "os-dates.json")
    wanted = {row["v"] for row in rows if re.sub(r"^12\.0+(\d)", r"12.\1", row["pub"]).split(" ")[0] == r["version"]
              and " PR " not in row["pub"]}
    app = next((a for a in apps if a["version"] in wanted), None)
    if not app:
        raise LookupError(f"no App Portal entry for {r['name']}")
    url = app["package"]["app"]
    meta = json.loads(get(url))
    notes = (meta.get("changelog") or {}).get("en") or ""
    if not notes.strip():
        raise LookupError(f"empty changelog in {url}")
    return url, f"IGEL App Portal changelog (Base System {r['version']})", notes


def prompt(r, source, label, notes, example):
    product = "IGEL OS" if r["product"] == "os" else "IGEL UMS"
    system = f"""You write release highlight slideshows for IGEL Releases, an unofficial site about IGEL OS 12 and IGEL UMS 12.
Return ONE JSON object (no markdown fences) in exactly the format of the example deck.
Rules:
- Use ONLY facts in the release notes provided. Never invent settings, registry keys, menu paths, commands or API endpoints.
- slides: the 3-6 most significant new features. Do not add a headlines/overview slide (it is generated).
  Each slide: area, title (short), what (1-2 factual sentences), why (1-2 sentences on why an admin cares), enable (1-3 snippets).
- enable[].label must be one of: {", ".join(sorted(LABELS))}.
  Use "Profile (UMS)" or "Web App"/"UMS" for configuration paths exactly as named in the notes,
  "IGEL OS shell" only as `setparam <key> <value>` when the notes literally name the registry key,
  "IMI API"/"PowerShell" only if the notes document the endpoint, else "Info" (e.g. "# On by default after upgrading").
- If anything on a slide is not stated in the notes, add "note": "⚠ <what to verify>".
- tidbits: 2-4 [emoji, text] pairs with notable or quirky facts from the notes; only <b>, <i>, <code>, <kbd> HTML tags.
- stack: bundled component versions named in the notes (e.g. Tomcat, Java, Chromium), else [].
- Write "IGEL" in uppercase. Plain, concise English, no marketing language."""
    user = f"""Example deck (format reference only, different release):
{json.dumps(example, ensure_ascii=False, separators=(",", ":"))}

Write the deck for {product} {r['version']} with these fixed fields:
"id": "{r['id']}", "product": "{r['product']}", "version": "{r['version']}", "date": "{r['date']}",
"source": "{source}", "sourceLabel": "{label}"

Release notes:
{notes[:MAX_NOTES]}"""
    return [{"role": "system", "content": system}, {"role": "user", "content": user}]


def ask_models(messages):
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if not token:
        raise PermissionError("GITHUB_TOKEN is not set")
    body = json.dumps({"model": MODEL, "messages": messages, "temperature": 0.2,
                       "response_format": {"type": "json_object"}}).encode()
    req = urllib.request.Request(ENDPOINT, data=body, method="POST", headers={
        **UA, "Authorization": f"Bearer {token}", "Content-Type": "application/json",
        "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"})
    with urllib.request.urlopen(req, timeout=180) as resp:
        raw = resp.read()
    try:
        content = json.loads(raw)["choices"][0]["message"]["content"]
    except (ValueError, KeyError, IndexError, TypeError):
        raise ConnectionError(f"unexpected response from {ENDPOINT}: {raw[:200]!r}")
    m = re.search(r"\{.*\}", content, re.S)
    return json.loads(m.group(0) if m else content)


def insert(deck):
    decks = [d for d in load_json(FEATURED) if d["id"] != deck["id"]] + [deck]
    # Same order as the curated file: IGEL OS first, newest first within a product
    decks.sort(key=lambda d: (d["product"] != "os", [-ord(c) for c in d["date"]]))
    FEATURED.write_text(json.dumps(decks, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def output(**kv):
    if out := os.environ.get("GITHUB_OUTPUT"):
        with open(out, "a", encoding="utf-8") as f:
            for k, v in kv.items():
                f.write(f"{k}={v}\n")


def draft(release_id):
    r = next((x for x in load_json(RELEASES)["releases"] if x["id"] == release_id), None)
    if not r:
        sys.exit(f"unknown release {release_id}")
    try:
        source, label, notes = release_notes(r)
    except (urllib.error.URLError, LookupError, ValueError) as e:
        print(f"release notes unavailable: {e}", file=sys.stderr)
        output(reason="release notes unavailable")
        return 4
    example = next(d for d in load_json(FEATURED) if d["product"] == r["product"])
    try:
        deck = ask_models(prompt(r, source, label, notes, example))
    except urllib.error.HTTPError as e:
        print(f"GitHub Models unavailable: HTTP {e.code} {e.read()[:300]!r}", file=sys.stderr)
        output(reason=f"GitHub Models returned HTTP {e.code}")
        return 2
    except (urllib.error.URLError, PermissionError, TimeoutError, ConnectionError) as e:
        print(f"GitHub Models unavailable: {e}", file=sys.stderr)
        output(reason="GitHub Models unavailable")
        return 2
    except (ValueError, KeyError, IndexError) as e:
        print(f"unusable model response: {e}", file=sys.stderr)
        output(reason="the model returned no usable JSON")
        return 3
    # The fixed fields always come from the release data, not from the model
    deck.update(id=r["id"], product=r["product"], version=r["version"], date=r["date"], source=source, sourceLabel=label)
    deck = {k: deck.get(k) for k in ("id", "product", "version", "date", "source", "sourceLabel", "stack", "tidbits", "slides")}
    if isinstance(deck["slides"], list):
        for s in deck["slides"]:
            if isinstance(s, dict):
                s["note"] = (s["note"] + " " if s.get("note") else "") + DRAFT_NOTE
    if problems := validate(deck):
        print("draft failed validation:\n- " + "\n- ".join(problems), file=sys.stderr)
        output(reason="the draft failed schema validation")
        return 3
    insert(deck)
    print(f"drafted {r['name']}: " + "; ".join(s["title"] for s in deck["slides"]))
    output(reason="", titles=json.dumps([s["title"] for s in deck["slides"]], ensure_ascii=False), model=MODEL)
    return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--release")
    ap.add_argument("--since-days", type=int, default=365)
    ap.add_argument("--max", type=int, default=3)
    a = ap.parse_args()
    if a.list:
        c = candidates(a.since_days, a.max)
        print(json.dumps(c))
        output(candidates=json.dumps(c))
        return 0
    if a.release:
        return draft(a.release)
    ap.error("use --list or --release")


if __name__ == "__main__":
    sys.exit(main())
