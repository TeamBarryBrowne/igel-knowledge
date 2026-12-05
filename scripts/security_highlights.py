"""Match IGEL-documented fixes to published CVSS v3/v4 base scores in NVD."""
import json
import re
import time
from collections import defaultdict
from urllib.parse import urlencode

from curate_slides import ROOT, get, load_json

API = ROOT / "site" / "api"
KEV = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json"


def rating(cve):
    if cve.get("vulnStatus") == "Rejected":
        return None
    for key in ("cvssMetricV40", "cvssMetricV31", "cvssMetricV30"):
        metrics = sorted(cve.get("metrics", {}).get(key, []),
                         key=lambda m: (m["type"] != "Primary", m["source"] != "nvd@nist.gov", m["source"]))
        if metrics:
            m = metrics[0]
            data = m["cvssData"]
            if data["baseScore"] >= 7:
                return {"score": data["baseScore"], "version": data["version"], "source": m["source"]}
            return None
    return None


def fixed_by_release(issues):
    releases = defaultdict(set)
    for issue in issues:
        if issue["kind"] == "fixed" and issue.get("securityFix"):
            ids = re.findall(r"\bCVE-\d{4}-\d{4,}\b", issue["text"].upper())
            for rid in issue["releases"]:
                releases[rid].update(ids)
    return releases


def refresh_exploited(ids):
    catalog = json.loads(get(KEV))["vulnerabilities"]
    if not catalog:
        raise ValueError("Empty CISA Known Exploited Vulnerabilities catalog")
    matches = sorted(set(ids) & {item["cveID"] for item in catalog})
    path = ROOT / "json" / "exploited-cves.json"
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps({"source": KEV, "cves": matches}, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)


def main():
    fixed = fixed_by_release(load_json(API / "issues.json")["issues"])
    ids = sorted(set().union(*fixed.values()))
    refresh_exploited(ids)
    ratings = {}
    for start in range(0, len(ids), 100):
        if start:
            time.sleep(6.2)  # Stay below NVD's anonymous limit of five requests per 30 seconds.
        batch = ids[start:start + 100]
        url = "https://services.nvd.nist.gov/rest/json/cves/2.0?" + urlencode({"cveIds": ",".join(batch)})
        result = json.loads(get(url))
        for record in result["vulnerabilities"]:
            cve = record["cve"]
            if cve["id"] in batch and (score := rating(cve)):
                ratings[cve["id"]] = score
    by_release = {rid: sorted(values & ratings.keys(), key=lambda c: (-ratings[c]["score"], c))
                  for rid, values in fixed.items() if values & ratings.keys()}
    path = API / "security-highlights.json"
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps({"ratings": ratings, "releases": by_release}, sort_keys=True,
                              separators=(",", ":")) + "\n", encoding="utf-8")
    tmp.replace(path)
    print(f"{len(ratings)} High or Critical CVEs across {len(by_release)} releases")


if __name__ == "__main__":
    main()
