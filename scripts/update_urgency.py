"""Derive update-target guidance from indexed evidence, not a vendor recommendation."""
import re
from calendar import monthrange
from datetime import date


def rate_release(release, line, ratings, fixes, precautions, today, exploited):
    reasons = []
    level = "optional"
    ids = release["security"]["cves"]
    scored = [c for c in ids if c in ratings]
    if scored:
        top = max(scored, key=lambda c: ratings[c]["score"])
        score = ratings[top]["score"]
        level = "critical" if score >= 9 else "recommended"
        reasons.append(f"{len(ids)} named CVE{'s' if len(ids) != 1 else ''}; highest indexed CVSS {score:g} ({top}).")
    elif any(f.get("securityFix") for f in fixes):
        level = "recommended"
        reasons.append("Security fixes documented; no High or Critical score indexed for this build.")
    if matches := sorted(exploited.intersection(ids)):
        level = "critical"
        reasons.insert(0, f"Fix notes name {matches[0]}, listed by CISA as known exploited"
                       + (f" (+{len(matches)-1} more)." if len(matches)>1 else "."))
    if any(re.search(r"\b(?:data loss|data corruption|crash(?:es|ed)?|system freezes?)\b", f["text"], re.I)
           for f in fixes if not f.get("securityFix")):
        if level == "optional":
            level = "recommended"
        reasons.append("Fix notes mention a crash, system freeze, data loss or corruption.")
    if "eos" in line:
        y, m = divmod(today.year * 12 + today.month - 1 + 6, 12)
        horizon = date(y, m+1, min(today.day, monthrange(y, m+1)[1]))
        if date.fromisoformat(line["eos"]) <= horizon:
            if level == "optional":
                level = "recommended"
            reasons.append(f"Plan a move off this line: its estimated support end is {line['eos']}.")
    if release["id"] != line["latestId"]:
        level = "skip"
        reasons.insert(0, f"Prefer {line['latestBuild']}, a newer build on the same line.")
    elif line["status"] == "superseded":
        reasons.append("This release line is superseded; review a maintained target instead.")
    if not reasons:
        reasons.append({"major": "Feature release; update if the new capabilities apply.",
                        "patch": "Maintenance release; review the fixes for your environment.",
                        "hotfix": "Targeted hotfix; check whether its fixes apply."}[release["kind"]])
    if precautions:
        reasons.append("Review the build-specific upgrade and compatibility precautions.")
    return {"level": level, "reasons": reasons}
