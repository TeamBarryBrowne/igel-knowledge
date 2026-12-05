import unittest

from advisories import parse, rce_cves


def notice(*instructions):
    html = '<meta name="page-last-modified" content="2026-12-03T00:00:00Z"><article><h1>ISN 2026-99: Example</h1><section><h2>Update Instructions</h2>'
    return parse("https://kb.igel.com", html + "".join(f"<p>{s}</p>" for s in instructions) + "</section></article>")


class AdvisoryTests(unittest.TestCase):
    def test_affected_ranges_keep_scope_and_exclude_fixed_versions(self):
        raw = ('<meta name="page-last-modified" content="2026-11-17"><article><h1>ISN 2026-50: Example</h1>'
               '<section><h2>Summary</h2><p>This affects the following UMS versions when used as an App Proxy:</p>'
               '<ul><li>12.13.130 and below</li><li>12.14.110 and below</li></ul>'
               '<h2>Update Instructions</h2><p>Update to the following UMS versions:</p><ul><li>12.15.100</li></ul></section></article>')
        parsed = parse("https://kb.igel.com", raw)
        self.assertEqual(parsed["summaryExcerpt"], "This affects the following UMS versions when used as an App Proxy:")
        self.assertEqual(parsed["affectedGroups"], [{
            "scope": "UMS when used as an App Proxy", "versions": ["12.13.130 and below", "12.14.110 and below"]}])

    def test_original_publication_is_independent_of_last_update(self):
        for text in ("2 June2026", "June 2 2026", "2 June 2026 (Pre-Notification)"):
            entry = notice("First published " + text)
            self.assertEqual(entry["published"], "2026-06-02")
            self.assertEqual(entry["updated"], "2026-12-03")
        self.assertIsNone(notice()["published"])

    def test_rce_is_not_inferred_from_ambiguous_or_negated_claims(self):
        ids = ["CVE-2026-1234", "CVE-2026-5678"]
        self.assertEqual(list(rce_cves("CVE-2026-1234 could allow remote code execution.", ids)), ids[:1])
        self.assertFalse(list(rce_cves("The issue may allow remote code execution.", ids)))
        self.assertFalse(list(rce_cves("This cannot lead to RCE.", ids[:1])))

    def test_base_target_requires_explicit_lts_and_normalizes_build_id(self):
        result = notice("OS 12: Upgrade the Base System app to 12.10.1 PR1 or to 12.08.4 LTS PR 3.")
        self.assertEqual([(t["track"], t["build"]) for t in result["targets"]],
                         [("os", "os-12.10.1-pr1"), ("lts", "os-12.8.4-pr3")])
        self.assertEqual([t["build"] for t in notice("OS 12: Update the Base System to version 12.11.0.")["targets"]], ["os-12.11.0"])

    def test_app_and_legacy_instructions_are_not_base_targets(self):
        result = notice("OS 12: Upgrade the Chromium app to 12.11.0.", "OS 11: Migrate to IGEL OS 12.")
        self.assertEqual(result["targets"], [])
        self.assertEqual(result["components"], ["Chromium"])

    def test_ums_announcement_applies_to_listed_target(self):
        result = notice("Update to the following UMS versions when available.", "12.16.100")
        self.assertEqual(result["targets"], [{"build":"ums-12.16.100","track":"ums","label":"12.16.100","announced":True}])

    def test_fix_status_requires_explicit_scoped_evidence(self):
        condition = "UMS installations using ICG are not affected."
        rows = notice(condition, "OS 12: No patch is currently available.", "CVE-2026-1234: No fix is required.",
                      "OS 12: No update instructions indexed.", "A patch may be needed.")["fixStatements"]
        self.assertEqual([r["status"] for r in rows], ["notApplicable", "noFix", "notApplicable"])
        self.assertEqual(rows[0]["statement"], condition)
