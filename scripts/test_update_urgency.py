import unittest
from datetime import date

from update_urgency import rate_release


class UpdateUrgencyTest(unittest.TestCase):
    def evaluate(self, score=None, newer=False, fixes=(), eos=None, exploited=False):
        release = {"id": "target", "kind": "hotfix", "security": {"cves": ["CVE-2025-1234"] if score or exploited else []}}
        line = {"latestId": "newer" if newer else "target", "latestBuild": "12.3.2", "status": "maintained"}
        if eos:
            line["eos"] = eos
        return rate_release(release, line, {"CVE-2025-1234": {"score": score}} if score else {}, fixes,
                            False, date(2026, 8, 31), {"CVE-2025-1234"} if exploited else set())

    def test_known_exploitation_does_not_require_a_high_score(self):
        rating = self.evaluate(exploited=True)
        self.assertEqual(rating["level"], "critical")
        self.assertIn("CISA", rating["reasons"][0])

    def test_newer_target_does_not_hide_security_evidence(self):
        rating = self.evaluate(9, newer=True)
        self.assertEqual(rating["level"], "skip")
        self.assertIn("12.3.2", rating["reasons"][0])
        self.assertIn("CVE-2025-1234", rating["reasons"][1])
        self.assertEqual(self.evaluate(9)["level"], "critical")
        self.assertEqual(self.evaluate(7)["level"], "recommended")

    def test_unnumbered_security_fix_does_not_invent_severity(self):
        rating = self.evaluate(fixes=[{"text": "Fixed: Security issues.", "securityFix": True}])
        self.assertEqual(rating["level"], "recommended")
        self.assertIn("no High or Critical score indexed", rating["reasons"][0])

    def test_line_end_looks_ahead_six_calendar_months(self):
        self.assertEqual(self.evaluate(eos="2027-02-28")["level"], "recommended")
        self.assertEqual(self.evaluate(eos="2027-03-01")["level"], "optional")
