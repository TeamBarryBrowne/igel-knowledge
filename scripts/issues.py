"""Refresh the static issue index from version-specific IGEL documentation."""
import hashlib
import html
import json
import re
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

from curate_slides import APPS, RELEASES, ROOT, get, load_json
from release_ids import os_release
from update_data import UMS_PAGE

INDEX = ROOT / "site" / "api" / "issues.json"
ENRICHMENT = 2
SECTIONS = {"known issues": "known", "resolved issues": "fixed", "fixed bugs": "fixed",
            "security fixes": "fixed"}


def os_entries(notes):
    kind, area, entry = None, "", []
    depth = area_depth = -1
    for line in [*notes.expandtabs(4).splitlines(), "#"]:
        heading = re.match(r"^(#{1,2})(?:\s+(.*)|$)", line)
        bullet = re.match(r"^(\s*)[-*]\s+(.+)", line)
        category = bullet and re.fullmatch(r"\*\*(.+?)\*\*:?", bullet[2].strip())
        indent = len(bullet[1]) if bullet else -1
        if heading or category or (bullet and (indent <= depth or not entry)):
            if entry:
                yield kind, area, " ".join(entry)
            entry = []
        if heading:
            kind = SECTIONS.get((heading[2] or "").strip().lower()) if heading[1] == "##" else None
            area, area_depth = "", -1
        elif kind and category:
            area, area_depth = category[1], indent
        elif kind and bullet:
            if indent <= area_depth:
                area, area_depth = "", -1
            if not entry:
                depth = indent
            entry.append(bullet[2].strip())
        elif kind and entry and line.strip():
            entry.append(line.strip())


class Article(HTMLParser):
    """Read text blocks in the article body, not navigation, scripts or examples."""
    def __init__(self):
        super().__init__()
        self.article = self.section = False
        self.block = self.skip = None
        self.nested_items = 0
        self.blocks = []

    def handle_starttag(self, tag, attrs):
        if self.skip:
            return
        if tag == "article":
            self.article = True
        elif self.article and tag == "section":
            self.section = True
        elif self.article and tag in ("script", "style", "pre", "i18n-message"):
            self.skip = tag
        elif self.article and (tag == "h1" or self.section and tag in ("h2", "h3", "h4", "p", "li")):
            if not self.block:
                self.block, self.parts = tag, []
            elif self.block == "li" and tag == "li":
                self.nested_items += 1
                self.parts.append(" ")
            elif tag == "p":
                self.parts.append(" ")
        elif self.block and tag in ("br", "p"):
            self.parts.append(" ")

    def handle_data(self, data):
        if self.block and not self.skip:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if self.skip:
            if tag == self.skip:
                self.skip = None
        elif tag == self.block:
            if tag == "li" and self.nested_items:
                self.nested_items -= 1
                return
            if text := " ".join("".join(self.parts).split()):
                self.blocks.append((tag, text))
            self.block = None
        elif tag == "article":
            self.section = self.article = False


def ums_entries(page, version, kind):
    parser = Article()
    parser.feed(page)
    title = "Known Issues" if kind == "known" else "Resolved Issues"
    if not parser.blocks or not re.fullmatch(rf"{title} (?:IGEL )?UMS {re.escape(version)}",
                                              parser.blocks[0][1], re.I):
        raise ValueError(f"expected {title} for UMS {version}")
    area, paragraph = "", []
    previous_tag, detail = None, False
    for tag, text in [*parser.blocks[1:], ("h2", "")]:
        if tag.startswith("h"):
            if kind == "known" and tag in ("h3", "h4") and text.lower() in {
                    "symptom", "environment", "problem", "solution", "workaround"}:
                detail = True
                if text.lower() != "symptom":
                    paragraph.append(text + ":")
                continue
            if paragraph:
                yield kind, area, " ".join(paragraph)
            paragraph, detail = [], False
            if m := re.fullmatch(r"(?:Release|Version) ([\d.]+)", text, re.I):
                if m[1] != version:
                    break
                area = ""
            else:
                area = text
        elif kind == "fixed":
            if re.match(r"^(?:fixed|resolved|corrected)\b", text, re.I):
                yield kind, area, text
            elif tag == "p" and len(text) < 80:
                area = text
        else:
            if tag == previous_tag == "li" and not detail and paragraph:
                yield kind, area, " ".join(paragraph)
                paragraph = []
            if tag == "p":
                detail = True
            paragraph.append(text)
        previous_tag = tag


def documents(release, apps):
    version = release["version"]
    if release["product"] == "os":
        url = apps[release["id"]]
        notes = json.loads(get(url))["changelog"]["en"]
        if not notes.strip():
            raise ValueError(f"empty changelog: {url}")
        return [(url, list(os_entries(notes)))]
    slug = version.replace(".", "-")
    release_url = UMS_PAGE.format(slug)
    page = get(release_url)
    sections = {}
    for href in re.findall(r'href="([^"]+)"', page):
        url = urljoin(release_url, html.unescape(href))
        match = re.fullmatch(rf"/en/universal-management-suite/current/(known|resolved)-issues-(?:igel-)?ums-{slug}",
                             urlsplit(url).path)
        if match and urlsplit(url).netloc == "kb.igel.com":
            sections["known" if match[1] == "known" else "fixed"] = url
    if not sections:
        if attachment := re.search(r'href="([^"]+?\.txt[^"]*)"', page, re.I):
            url = urljoin(release_url, html.unescape(attachment[1]))
            if urlsplit(url).hostname == "kb.igel.com":
                return [(release_url, list(readme_entries(get(url), version)))]
        raise ValueError(f"no version-specific issue articles: {release_url}")
    return [(url, list(ums_entries(get(url), version, kind))) for kind, url in sections.items()]


def readme_entries(notes, version):
    versions = re.split(r"(?im)^Version\s+([\d.]+)\s*$", notes, maxsplit=2)
    if len(versions) < 3 or versions[1] != version:
        raise ValueError(f"Readme does not start with UMS {version}")
    current = re.split(r"(?im)^Including changes from\b", versions[2])[0]
    parts = re.split(r"(?m)^={5,}[ \t]*\r?\n([^\n=]+)\n={5,}[^\n]*", current)
    for heading, body in zip(parts[1::2], parts[2::2]):
        kind = SECTIONS.get(heading.strip().rstrip(":").lower())
        if not kind:
            continue
        area = ""
        for block in re.split(r"(?m)^(?=- |\[[^\]\n]+\]\s*$)", body):
            lines = [line for line in block.strip().splitlines() if not re.fullmatch(r"=+", line.strip())]
            if lines and lines[0].startswith("[") and lines[0].endswith("]"):
                area, lines = lines[0][1:-1], lines[1:]
            if lines:
                text = " ".join(lines).removeprefix("- ").strip()
                if text and (kind == "known" or re.match(r"(fixed|resolved|corrected)\b", text, re.I)):
                    yield kind, area, text


ALIASES = {"Wi-Fi": "wireless WLAN", "WiFi": "wireless WLAN", "SSO": "single sign-on",
           "IdP": "identity provider", "LDAP": "directory authentication",
           "ICG": "IGEL Cloud Gateway", "RDP": "remote desktop", "DNS": "domain name system",
           "HID": "human interface device", "TPM": "trusted platform module",
           "Bluetooth": "wireless pairing", "display": "screen monitor"}


def enrich(area, text):
    hay = area + " " + text
    statement = re.sub(r"^(?:fixed|resolved):\s*", "", text, flags=re.I)
    # Extract, don't complete or paraphrase vendor advice (especially commands).
    headline = re.split(r"(?<=[.!?])\s+|\s+\|\s+", statement, maxsplit=1)[0]
    if len(headline) > 180:
        headline = headline[:177].rsplit(" ", 1)[0] + "..."
    return {"terms": sorted({value for word, value in ALIASES.items()
                             if re.search(rf"\b{re.escape(word)}\b", hay, re.I)}),
            "headline": headline,
            "identifiers": sorted(set(re.findall(r"\b(?:CVE-\d{4}-\d{4,}|0x[\da-fA-F]+)\b", text))),
            "hasWorkaround": bool(re.search(r"\bworkaround\s*:", text, re.I))}


def assemble(releases, fetched, old):
    cached = {r["id"]: r for r in old["issues"]} if old.get("enrichmentVersion") == ENRICHMENT else {}
    sources, records = {}, {}
    for release, docs in zip(releases, fetched):
        rid, product = release["id"], release["product"]
        for url, entries in docs:
            for kind, area, text in entries:
                text = " ".join(text.split())
                identity = json.dumps([product, kind, area, text], ensure_ascii=False)
                key = hashlib.sha256(identity.encode()).hexdigest()[:24]
                if key not in records:
                    extra = cached[key]["enrichment"] if key in cached else enrich(area, text)
                    records[key] = dict(id=key, product=product, kind=kind, area=area, text=text,
                                        enrichment=extra, releases=[])
                if rid not in records[key]["releases"]:
                    records[key]["releases"].append(rid)
                sources.setdefault(rid, {})[kind] = url
    if {r["kind"] for r in records.values()} != {"known", "fixed"}:
        raise ValueError("incomplete known/fixed issue snapshot")
    return dict(enrichmentVersion=ENRICHMENT, sources=sources, issues=list(records.values()))


def main():
    releases = load_json(RELEASES)["releases"]
    os_ids = {r["v"]: os_release(r)["id"] for r in load_json(ROOT / "json" / "os-dates.json")}
    apps = {os_ids[a["version"]]: a["package"]["app"] for a in json.loads(get(APPS))
            if a.get("name") == "base_system" and a["version"] in os_ids}
    if not apps:
        raise ValueError("App Portal returned no catalogued OS builds")
    old = load_json(INDEX) if INDEX.exists() else {}
    # A withdrawn OS build stays in the release catalog. Keep its last documented observations.
    def fetch(r):
        if r["product"] == "os" and r["id"] not in apps:
            print(f"{r['id']}: no longer in App Portal; retaining indexed observations")
            return [(url, [(i["kind"], i["area"], i["text"]) for i in old.get("issues", [])
                           if i["kind"] == kind and r["id"] in i["releases"]])
                    for kind, url in old.get("sources", {}).get(r["id"], {}).items()]
        return documents(r, apps)
    with ThreadPoolExecutor(max_workers=5) as pool:
        snapshot = assemble(releases, pool.map(fetch, releases), old)
    output = json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n"
    if not INDEX.exists() or INDEX.read_text(encoding="utf-8") != output:
        temp = INDEX.with_suffix(".tmp")
        temp.write_text(output, encoding="utf-8", newline="\n")
        temp.replace(INDEX)
    print(f"{len(snapshot['issues'])} distinct documented issues across {len(snapshot['sources'])} releases")


if __name__ == "__main__":
    main()
