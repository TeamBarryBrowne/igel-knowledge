"""Schema check for one featured-release deck (an entry in json/featured.json).

Used by build.py for every curated deck and by Copilot when it drafts decks from curate issues.
validate(deck) returns a list of problems; an empty list means the deck is valid.
"""
import re
from datetime import date

LABELS = {"Web App", "UMS", "Profile (UMS)", "IMI API", "PowerShell", "IGEL OS shell", "Tool", "Info", "Warning"}
KEYS = {"id", "product", "version", "date", "source", "sourceLabel", "stack", "tidbits", "slides"}
SLIDE_KEYS = {"area", "title", "what", "why", "enable"}
# Tidbits are rendered as HTML: only these inline tags are allowed
TIDBIT_TAG = re.compile(r"</?(b|i|code|kbd)>")


def _text(v):
    return isinstance(v, str) and v.strip() != ""


def validate(d):
    p = []
    if not isinstance(d, dict):
        return ["deck is not an object"]
    if missing := KEYS - d.keys():
        p.append(f"missing keys: {sorted(missing)}")
    if extra := d.keys() - KEYS - {"upgradeNotes"}:
        p.append(f"unknown keys: {sorted(extra)}")
    if d.get("product") not in ("os", "ums", "icg"):
        p.append("product must be os, ums or icg")
    if "upgradeNotes" in d and not (isinstance(d["upgradeNotes"], list) and d["upgradeNotes"] and all(_text(n) for n in d["upgradeNotes"])):
        p.append("upgradeNotes must be a non-empty list of documented precautions")
    if d.get("id") != f"{d.get('product')}-{d.get('version')}":
        p.append("id must be <product>-<version>")
    try:
        date.fromisoformat(d.get("date", ""))
    except (TypeError, ValueError):
        p.append("date must be YYYY-MM-DD")
    if not str(d.get("source", "")).startswith("https://"):
        p.append("source must be an https URL")
    if not _text(d.get("sourceLabel")):
        p.append("sourceLabel is empty")
    stack = d.get("stack")
    if not isinstance(stack, list) or not all(_text(s) for s in stack):
        p.append("stack must be a list of strings")
    tidbits = d.get("tidbits")
    if not isinstance(tidbits, list) or not 1 <= len(tidbits) <= 6:
        p.append("tidbits must have 1-6 entries")
    else:
        for i, t in enumerate(tidbits):
            if not (isinstance(t, list) and len(t) == 2 and _text(t[0]) and _text(t[1])):
                p.append(f"tidbit {i}: must be [emoji, html]")
            elif re.search(r"[<>&\"]", t[0]) or len(t[0]) > 8:
                p.append(f"tidbit {i}: emoji must be a short plain string")
            elif "<" in TIDBIT_TAG.sub("", t[1]) or ">" in TIDBIT_TAG.sub("", t[1]):
                p.append(f"tidbit {i}: only <b>, <i>, <code> and <kbd> tags are allowed")
    slides = d.get("slides")
    if not isinstance(slides, list) or not 2 <= len(slides) <= 8:
        p.append("slides must have 2-8 entries")
        return p
    for i, s in enumerate(slides):
        if not isinstance(s, dict):
            p.append(f"slide {i}: not an object")
            continue
        if missing := SLIDE_KEYS - s.keys():
            p.append(f"slide {i}: missing {sorted(missing)}")
        if extra := s.keys() - SLIDE_KEYS - {"note", "history", "compatibilityChange"}:
            p.append(f"slide {i}: unknown keys {sorted(extra)}")
        if "compatibilityChange" in s and (s.get("area") != "Supported environment" or
                s["compatibilityChange"] not in ("added", "removed", "mixed", "conflicting")):
            p.append(f"slide {i}: invalid compatibility change")
        history = s.get("history", [])
        if not isinstance(history, list) or not all(
            isinstance(h, dict) and set(h) == {"release", "change", "detail"}
            and _text(h["release"]) and h["change"] in ("Enhanced", "Removed", "Replaced")
            and _text(h["detail"]) for h in history
        ):
            p.append(f"slide {i}: invalid documented history")
        for k in ("area", "title", "what", "why"):
            if k in s and not _text(s[k]):
                p.append(f"slide {i}: {k} is empty")
        if "note" in s and not _text(s["note"]):
            p.append(f"slide {i}: note is empty")
        en = s.get("enable")
        if not isinstance(en, list) or not en:
            p.append(f"slide {i}: enable must be a non-empty list")
            continue
        for j, e in enumerate(en):
            if not isinstance(e, dict) or set(e) != {"label", "code"} or not _text(e.get("code")):
                p.append(f"slide {i} enable {j}: must be {{label, code}}")
            elif e["label"] not in LABELS:
                p.append(f"slide {i} enable {j}: label must be one of {sorted(LABELS)}")
    return p
