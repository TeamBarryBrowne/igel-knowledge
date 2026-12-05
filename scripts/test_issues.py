import unittest
from unittest.mock import patch

from issues import INDEX, RELEASES, article_entries, assemble, load_json, os_entries, readme_entries
from release_ids import os_release


class IssuesTest(unittest.TestCase):
    def test_os_release_link_preserves_exact_hotfix_build(self):
        r = os_release({"v": "12.10.1+2", "pub": "12.10.1 PR 2", "d": "2026-11-20"})
        self.assertEqual(r["url"], "https://app.igel.com/app/base_system/12.10.1%2B2/history")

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
        self.assertEqual(list(article_entries(page, "12.04.120", "known")), [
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

    def test_enriches_only_known_product_problems(self):
        notes = """## Known Issues
- Updated Linux kernel to address vulnerabilities.
- After updating the Linux kernel, the device fails to start.
## Resolved Issues
- Fixed: Security Logging was missing for LDAP users.
## Security Fixes
- Updated ca-certificates."""
        with patch("issues.enrich", return_value={"headline": "Boot failure"}) as enrich:
            rows = assemble([{"id": "os-1", "product": "os"}], [[("url", os_entries(notes))]], {})["issues"]
        enrich.assert_called_once_with("", "After updating the Linux kernel, the device fails to start.")
        self.assertEqual(len(rows), 3)
        self.assertNotIn("securityFix", rows[1])
        self.assertTrue(rows[2]["securityFix"])
        self.assertTrue(all("enrichment" not in r for r in rows if r["kind"] == "fixed"))

    def test_shipped_index_resolves_to_real_releases_and_sources(self):
        data = load_json(INDEX)
        releases = {r["id"]: r for r in load_json(RELEASES)["releases"]}
        releases.update({r["id"]: r for r in data["cloudReleases"]})
        rows = data["issues"]
        self.assertEqual(len({r["id"] for r in rows}), len(rows))
        self.assertEqual({(r["product"], r["kind"]) for r in rows},
                         {(p, k) for p in ["ums", "os", "icg"] for k in ["known", "fixed"]})
        for r in rows:
            if r["kind"] == "known":
                self.assertTrue(r["enrichment"]["headline"])
            else:
                self.assertNotIn("enrichment", r)
            for rid in r["releases"]:
                self.assertEqual(releases[rid]["product"], r["product"])
                self.assertRegex(data["sources"][rid][r["kind"]], r"^https://(app|kb)\.igel\.com/")
