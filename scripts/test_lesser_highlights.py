import unittest
from datetime import date, timedelta
from unittest.mock import patch

from lesser_highlights import (CACHE, ROOT, article_entries, load_json, markdown_entries, os_highlights,
                              os_release, readme_entries, select)


class LesserHighlightsTests(unittest.TestCase):
    def test_nested_parameter_not_instruction_or_known_issue(self):
        notes = """# Changes since: 12.7.0
## New Features
- **Network**
    - Added a proxy switch.
        - New parameter: `network.proxy.enabled`
## Known Issues
- Proxy settings may fail.
# Changes since: 12.6.0
## New Features
- Added in an older build.
"""
        self.assertEqual(select(((*e, "url") for e in markdown_entries(notes))),
                         [{"text": "Added a proxy switch. (network.proxy.enabled)", "area": "Network", "source": "url"}])

    def test_ums_excludes_cumulative_sections_and_wrong_versions(self):
        page = """<article><h1>New Features IGEL UMS 12.10.100</h1><section>
          <h2>Release 12.10.100</h2><p>Console</p><li>Added new display.</li>
          <h2>Release 12.09.100</h2><li>Added old display.</li></section></article>"""
        self.assertEqual([e[2] for e in article_entries(page, "12.10.100", "New Features", "feature")],
                         ["Added new display."])
        notes = ("Version 12.10.100\n=======\nResolved issues:\n=======\n[Console]\n- Corrected the layout.\n"
                 "Including features from UMS Version 12.09.100\n=======\nNew features:\n=======\n- Old feature.\n")
        self.assertEqual(list(readme_entries(notes, "12.10.100")), [("fix", "Console", "Corrected the layout.", None)])
        with self.assertRaises(ValueError):
            list(readme_entries(notes, "12.09.100"))

    def test_hotfix_does_not_reuse_previous_pr_fixes(self):
        e = ("fix", "Hardware", "Fixed a display issue.", None)
        new = ("fix", "Login", "Fixed the login dialog.", None)
        apps = {"12.9.0+1": "one", "12.9.0+2": "two"}
        prior = ([e], None, {("browser", "amd64"): "1.0"})
        with patch("lesser_highlights.os_notes", side_effect=[([e, new], "12.9.0+1", {}), prior]):
            self.assertEqual(os_highlights("12.9.0+2", apps, list(apps), []),
                             [{"text": new[2], "area": "Login", "source": "two"}])
        with patch("lesser_highlights.os_notes", side_effect=[([], "12.9.0+1", {("browser", "amd64"): "1.1"}), prior, prior]):
            self.assertEqual(os_highlights("12.9.0+2", apps, list(apps), []),
                             [{"text": "Bundled browser: 1.1.", "area": "Bundled component", "source": "two"}])

    def test_recent_catalog_coverage_and_exact_sources(self):
        data = load_json(CACHE)
        cutoff = (date.today() - timedelta(days=365)).isoformat()
        for product in ("os", "ums"):
            for r in load_json(ROOT / "json" / f"{product}-dates.json"):
                if r["d"] < cutoff:
                    continue
                version = r["v"]
                rid = os_release(r)["id"] if product == "os" else "ums-" + version
                with self.subTest(rid=rid):
                    rows = data[rid]
                    self.assertTrue(1 <= len(rows) <= 5)
                    for h in rows:
                        self.assertTrue(h["text"].strip() and h["area"].strip())
                        if product == "os":
                            self.assertEqual(h["source"], f"https://app.igel.com/api/application/base_system/{version}/app.json")
                        else:
                            self.assertTrue(h["source"].startswith("https://kb.igel.com/en/universal-management-suite/"))
                            self.assertTrue(h["source"].endswith(version.replace(".", "-")))
