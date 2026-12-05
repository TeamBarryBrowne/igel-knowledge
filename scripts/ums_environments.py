"""Collect exact-build supported environments from official UMS articles or Readmes."""
import html
import json
import re
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin

from issues import Article, RELEASES, get, load_json

OUT = RELEASES.with_name("ums-environments.json")
GROUPS = {"ums server": "server", "ums client": "client", "backend database (dbms)": "database",
          "browser": "browser", "browsers": "browser"}


def groups(lines):
    result, key = {}, None
    for line in lines:
        line = " ".join(line.split())
        if line.lower().rstrip(":") in GROUPS:
            key = GROUPS[line.lower().rstrip(":")]
        elif key and line:
            result.setdefault(key, []).append(line)
    return result


def environment(r):
    url, version = r["url"], r["version"]
    page = get(url)
    urls = [urljoin(url, html.unescape(s)) for s in re.findall(r'href="([^"]+)"', page)]
    base = "https://kb.igel.com/en/universal-management-suite/current/"
    for href in urls:
        if not re.fullmatch(re.escape(base) + r"supported-environment-(?:igel-)?ums-" + version.replace(".", "-"), href):
            continue
        parser = Article()
        # Capture each table row (including bitness and qualifications) as a unit.
        # Older articles wrap an entire category and its table in one list item.
        markup = re.sub(r"<tr\b[^>]*>(.*?)</tr>", lambda m: "<p>" + re.sub(r"<[^>]+>", " ", m[1]) + "</p>",
                        get(href), flags=re.S | re.I)
        markup = re.sub(r"<li\b[^>]*>\s*(?=<p\b)", "", markup)
        parser.feed(markup)
        if not parser.blocks or not re.fullmatch(rf"Supported Environment (?:IGEL )?UMS {re.escape(version)}",
                                                  parser.blocks[0][1], re.I):
            raise ValueError(f"unexpected supported environment title: {href}")
        values = groups(text for _, text in parser.blocks[1:])
        if not values:
            raise ValueError(f"unparsed supported environment: {href}")
        return {"url": href, **values}
    for href in urls:
        if href.startswith("https://kb.igel.com/") and re.search(r"\.txt\b", href, re.I):
            notes = get(href)
            parts = re.split(r"(?im)^Version\s+([\d.]+)\s*$", notes, maxsplit=2)
            if len(parts) < 3 or parts[1] != version:
                continue
            current = re.split(r"(?im)^Including changes from\b", parts[2])[0]
            match = re.search(r"(?im)^Supported environment:\s*\n=+\s*\n([\s\S]*?)(?=^={5,}|\Z)", current)
            if match:
                values = groups(match[1].splitlines())
                if not values:
                    raise ValueError(f"unparsed supported environment: {href}")
                return {"url": url, **values}
    return {"url": url}


if __name__ == "__main__":
    releases = [r for r in load_json(RELEASES)["releases"] if r["product"] == "ums"]
    with ThreadPoolExecutor(5) as pool:
        rows = dict(zip((r["id"] for r in releases), pool.map(environment, releases)))
    temp = OUT.with_suffix(".tmp")
    temp.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temp.replace(OUT)
