import unittest
from unittest.mock import patch

from issues import INDEX, RELEASES, assemble, load_json, os_entries, readme_entries, ums_entries


class IssuesTest(unittest.TestCase):
    def test_changelog_boundaries_and_nested_workaround(self):
        notes = """## New Features
- Not a fix
## Known Issues
- **WiFi**
    - Connection fails
        - Workaround: reconnect.
- Ungrouped issue
## Resolved Issues
- Fixed scrolling
## Tasks
- Not a fix either"""
        self.assertEqual(list(os_entries(notes)), [
            ("known", "WiFi", "Connection fails Workaround: reconnect."),
            ("known", "", "Ungrouped issue"), ("fixed", "", "Fixed scrolling")])

    def test_readme_excludes_embedded_release_and_checks_version(self):
        notes = """Version 12.02.130
========
Resolved issues:
========
[Search]
- Fixed: Search timeout.
========
Including changes from UMS Version 12.02.120
Version 12.02.120
========
Resolved issues:
========
- Fixed: Older issue."""
        self.assertEqual(list(readme_entries(notes, "12.02.130")), [("fixed", "Search", "Fixed: Search timeout.")])
        with self.assertRaises(ValueError):
            list(readme_entries(notes, "12.02.120"))

    def test_ums_workaround_is_not_a_separate_known_issue(self):
        page = """<article><h1>Known Issues IGEL UMS 12.04.120</h1><section><h3>Devices</h3>
<ul><li>Shadowing fails if:<ul><li>Linux server</li><li>local browser</li></ul></li></ul>
<p>Workaround:</p><ul><li>Use a remote browser.</li></ul><script>unrelated</script></section></article>"""
        self.assertEqual(list(ums_entries(page, "12.04.120", "known")), [
            ("known", "Devices", "Shadowing fails if: Linux server local browser Workaround: Use a remote browser.")])

    def test_refresh_reuses_enrichment_without_guessing_status(self):
        releases = [{"id": rid, "product": "os"} for rid in ["os-2", "os-1"]]
        known = ("known", "WiFi", "Disconnects.")
        fixed = ("fixed", "Desktop", "Fixed scrolling.")
        fetched = [[("url2", [fixed, fixed])], [("url1", [known])]]
        old = assemble(releases, fetched, {})
        with patch("issues.enrich", side_effect=AssertionError("unnecessary enrichment")):
            self.assertEqual(assemble(releases, fetched, old), old)
        self.assertEqual([(r["kind"], r["releases"]) for r in old["issues"]],
                         [("fixed", ["os-2"]), ("known", ["os-1"])])
        changed = assemble(releases, [[("url2", [fixed, known])], [("url1", [known])]], old)
        self.assertEqual(changed["issues"][1]["releases"], ["os-2", "os-1"])

    def test_shipped_index_resolves_to_real_releases_and_sources(self):
        data = load_json(INDEX)
        releases = {r["id"]: r for r in load_json(RELEASES)["releases"]}
        rows = data["issues"]
        self.assertEqual(len({r["id"] for r in rows}), len(rows))
        self.assertEqual({(r["product"], r["kind"]) for r in rows},
                         {(p, k) for p in ["ums", "os"] for k in ["known", "fixed"]})
        for r in rows:
            self.assertTrue(r["enrichment"]["headline"])
            for rid in r["releases"]:
                self.assertEqual(releases[rid]["product"], r["product"])
                self.assertRegex(data["sources"][rid][r["kind"]], r"^https://(app|kb)\.igel\.com/")
