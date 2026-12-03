"""Build site data, feeds and the static JSON API from json/*.json.

Inputs:  json/featured.json (hand-curated slides), json/os-dates.json, json/ums-dates.json, VERSION
Outputs: site/data.js, site/feed.xml, site/feed.json, site/api/*.json, version stamp in site/*.html

The base URL used in feeds is configurable: --base-url, or the SITE_URL environment variable.
The "generated" timestamp only changes when the content changes, so rebuilding
unchanged data produces no diff.
"""
import argparse, json, os, re, html
from datetime import datetime, timezone
from email.utils import format_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
DEFAULT_BASE = "https://igel.graa.dev/"
OS_SOURCE = "https://app.igel.com/"
UMS_NOTES = "https://kb.igel.com/en/universal-management-suite/current/notes-for-release-igel-ums-{}"
REPO = "https://github.com/erikgraa/igel-releases"

ap = argparse.ArgumentParser()
ap.add_argument("--base-url", default=os.environ.get("SITE_URL") or DEFAULT_BASE)
args = ap.parse_args()
BASE = args.base_url.rstrip("/") + "/"
VERSION = (ROOT / "VERSION").read_text(encoding="utf-8").strip()


def load(name):
    return json.loads((ROOT / "json" / name).read_text(encoding="utf-8-sig"))


featured = load("featured.json")


def os_release(row):
    pub = row["pub"]
    pub = re.sub(r" BUILD \d+", "", pub)
    pub = re.sub(r"^12\.00\.", "12.0.", pub)
    pub = re.sub(r"^12\.0(\d)\.", r"12.\1.", pub)
    lts = " LTS" in pub
    base = re.match(r"(12\.\d+\.\d+)", pub).group(1)
    pr = re.search(r"PR (\d+)", pub)
    kind = "hotfix" if pr else ("major" if re.search(r"\.(0|900|100)$", base) else "patch")
    rid = f"os-{base}" + (f"-pr{pr.group(1)}" if pr else "")
    return {"id": rid, "product": "os", "name": f"IGEL OS {pub}", "version": base,
            "label": pub, "date": row["d"], "kind": kind, "lts": lts, "url": OS_SOURCE}


def ums_release(row):
    v, d = row["v"], row["d"]
    if v == "12.06.120" and d == "2024-01-16":
        d = "2025-01-16"  # KB typo: released after 12.06.110 (2024-12-10)
    kind = "major" if v.endswith(".100") else "patch"
    return {"id": f"ums-{v}", "product": "ums", "name": f"IGEL UMS {v}", "version": v,
            "label": v, "date": d, "kind": kind, "lts": False,
            "url": UMS_NOTES.format(v.replace(".", "-"))}


releases = [os_release(r) for r in load("os-dates.json")] + [ums_release(r) for r in load("ums-dates.json")]
by_id = {r["id"]: r for r in releases}
for f in featured:
    r = by_id[f["id"]]
    r["featured"] = True
    r["highlights"] = [s["title"] for s in f["slides"]]
    if f["product"] == "ums":
        r["url"] = f["source"]
releases.sort(key=lambda r: (r["date"], r["id"]), reverse=True)


def latest(product, lts=None):
    return next(r for r in releases if r["product"] == product and (lts is None or r["lts"] == lts))


# Newest by date per product (and newest IGEL OS LTS), flagged on every release
LATEST = {"os": latest("os"), "osLts": latest("os", True), "ums": latest("ums")}
for r in releases:
    r["latest"] = r is LATEST["os"] or r is LATEST["ums"]
    r["latestLts"] = r is LATEST["osLts"]


# Keep the previous timestamp when nothing but the timestamp would change
generated = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
prev_rel, prev_feat = SITE / "api" / "releases.json", SITE / "api" / "featured.json"
if prev_rel.exists() and prev_feat.exists():
    old = json.loads(prev_rel.read_text(encoding="utf-8"))
    if (old.get("releases") == releases and old.get("version") == VERSION and old.get("base") == BASE
            and json.loads(prev_feat.read_text(encoding="utf-8")) == featured):
        generated = old["generated"]
gen_dt = datetime.strptime(generated, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)

(SITE / "api").mkdir(parents=True, exist_ok=True)


def write(path, text):
    p = SITE / path
    if not p.exists() or p.read_text(encoding="utf-8") != text:
        p.write_text(text, encoding="utf-8", newline="\n")


def dump(path, obj):
    write(path, json.dumps(obj, ensure_ascii=False, indent=2) + "\n")


meta = {"generated": generated, "version": VERSION, "base": BASE}
dump("api/releases.json", {**meta, "count": len(releases), "releases": releases})
dump("api/os.json", [r for r in releases if r["product"] == "os"])
dump("api/ums.json", [r for r in releases if r["product"] == "ums"])
dump("api/latest.json", {**meta, **LATEST})
dump("api/featured.json", featured)


def summary(r):
    if r.get("highlights"):
        return "Highlights: " + "; ".join(r["highlights"])
    return f"{r['name']} released {r['date']}."


def page(r):
    return f"{BASE}#{r['id']}" if r.get("featured") else f"{BASE}timeline.html#{r['id']}"


def pubdate(d):
    return datetime.strptime(d, "%Y-%m-%d").replace(tzinfo=timezone.utc)


items = [f"""  <item>
    <title>{html.escape(r['name'])}</title>
    <link>{page(r)}</link>
    <guid isPermaLink="false">{r['id']}</guid>
    <category>{'IGEL OS' if r['product'] == 'os' else 'IGEL UMS'}</category>
    <pubDate>{format_datetime(pubdate(r['date']))}</pubDate>
    <description>{html.escape(summary(r))}</description>
  </item>""" for r in releases]
write("feed.xml", f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>IGEL Notes: IGEL OS 12 &amp; UMS 12 releases</title>
  <link>{BASE}</link>
  <atom:link href="{BASE}feed.xml" rel="self" type="application/rss+xml"/>
  <description>New IGEL OS 12 and UMS 12 releases with feature highlights.</description>
  <generator>IGEL Notes {VERSION}</generator>
  <lastBuildDate>{format_datetime(gen_dt)}</lastBuildDate>
{chr(10).join(items)}
</channel>
</rss>
""")

dump("feed.json", {
    "version": "https://jsonfeed.org/version/1.1",
    "title": "IGEL Notes: IGEL OS 12 & UMS 12 releases",
    "home_page_url": BASE, "feed_url": BASE + "feed.json",
    "items": [{"id": r["id"], "title": r["name"], "url": page(r),
               "external_url": r["url"], "content_text": summary(r),
               "date_published": r["date"] + "T00:00:00Z",
               "tags": [r["product"], r["kind"]] + (["lts"] if r["lts"] else [])} for r in releases]})

write("data.js", "window.IGEL=" + json.dumps(
    {**meta, "releases": releases, "featured": featured,
     "latest": {k: v["id"] for k, v in LATEST.items()}}, ensure_ascii=False) + ";\n")

# Stamp the version into every page footer so it also shows without JavaScript
stamp = f'<a class="ver" href="{REPO}/blob/main/CHANGELOG.md">v{VERSION}</a>'
for p in SITE.glob("*.html"):
    text = p.read_text(encoding="utf-8")
    new = re.sub(r'<a class="ver"[^>]*>[^<]*</a>', stamp, text)
    if new != text:
        p.write_text(new, encoding="utf-8", newline="\n")

print(f"IGEL Notes {VERSION}: {len(releases)} releases ({len(featured)} featured), base {BASE}")
