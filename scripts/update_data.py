"""Refresh json/os-dates.json and json/ums-dates.json from the official IGEL sources.

IGEL OS: the IGEL App Portal API lists every base_system build; each app.json has
build_date (unix seconds, a build date rather than a publish date) and public_version.
UMS: the IGEL KB release-notes index links one page per release, whose meta
description contains "Release Date: YYYY-MM-DD".

Only versions that are not yet known are fetched. Existing entries are never removed
or rewritten, so a partial or broken upstream response can't shrink the data.
Newly found releases are printed and, on GitHub Actions, written to GITHUB_OUTPUT.
"""
import json, os, re, sys, urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JSON = ROOT / "json"
APPS = "https://app.igel.com/api/applications"
UMS_INDEX = "https://kb.igel.com/en/universal-management-suite/current/ums-release-notes"
UMS_PAGE = "https://kb.igel.com/en/universal-management-suite/current/notes-for-release-igel-ums-{}"
UA = {"User-Agent": "igel-notes-updater (+https://github.com/erikgraa/igel-releases)"}


def get(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode("utf-8")


def load(name):
    return json.loads((JSON / name).read_text(encoding="utf-8-sig"))


def save(name, rows):
    (JSON / name).write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def update_os():
    rows = load("os-dates.json")
    known = {r["v"] for r in rows}
    apps = [a for a in json.loads(get(APPS)) if a.get("name") == "base_system"]
    if not apps:
        raise RuntimeError("App Portal returned no base_system entries")
    new = []
    for a in apps:
        v = a["version"]
        if v in known or not v.startswith("12."):
            continue
        meta = json.loads(get(a["package"]["app"]))
        d = datetime.fromtimestamp(int(meta["build_date"]), timezone.utc).strftime("%Y-%m-%d")
        row = {"v": v, "pub": meta.get("public_version") or v, "d": d}
        rows.append(row)
        new.append(row)
    rows.sort(key=lambda r: (r["d"], r["v"]))
    return rows, new


def update_ums():
    rows = load("ums-dates.json")
    known = {r["v"] for r in rows}
    index = get(UMS_INDEX)
    slugs = sorted(set(re.findall(r"notes-for-release-igel-ums-(12-\d{2}-\d{3})\b", index)))
    if not slugs:
        raise RuntimeError("UMS release-notes index has no release links")
    new = []
    for slug in slugs:
        v = slug.replace("-", ".")
        if v in known:
            continue
        page = get(UMS_PAGE.format(slug))
        m = re.search(r'name="description" content="[^"]*Release Date:\s*(\d{4}-\d{2}-\d{2})', page)
        if not m:
            print(f"warning: no release date on the UMS {v} page, skipping", file=sys.stderr)
            continue
        row = {"v": v, "d": m.group(1)}
        rows.append(row)
        new.append(row)
    rows.sort(key=lambda r: (r["d"], r["v"]))
    return rows, new


def is_feature(product, row):
    # Same rule as build.py: OS x.y.0/.100/.900 without PR, UMS x.y.100
    if product == "ums":
        return row["v"].endswith(".100")
    pub = row["pub"]
    return " PR " not in pub and bool(re.search(r"^12\.\d+\.(0|900|100)\b", re.sub(r"^12\.0+(\d)", r"12.\1", pub)))


def main():
    os_rows, os_new = update_os()
    ums_rows, ums_new = update_ums()
    if os_new:
        save("os-dates.json", os_rows)
    if ums_new:
        save("ums-dates.json", ums_rows)
    found = [f"IGEL OS {r['pub']} ({r['d']})" for r in os_new] + [f"IGEL UMS {r['v']} ({r['d']})" for r in ums_new]
    curate = [f"IGEL OS {r['pub']}" for r in os_new if is_feature("os", r)] + \
             [f"IGEL UMS {r['v']}" for r in ums_new if is_feature("ums", r)]
    print("New releases: " + (", ".join(found) if found else "none"))
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a", encoding="utf-8") as f:
            f.write(f"new_count={len(found)}\n")
            f.write(f"new_json={json.dumps(found)}\n")
            f.write(f"curate_json={json.dumps(curate)}\n")


if __name__ == "__main__":
    main()
