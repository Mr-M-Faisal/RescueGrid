"""Run with the local forecast environment from the repository root."""
import unittest

from demand import END, TRAIN, VALID, WEEK, evaluate, features, history


class TestDemand(unittest.TestCase):
    def test_temporal_isolation(self):
        calls = history(42, 0)
        self.assertEqual(len(calls), END)
        self.assertEqual(calls, history(42, 0))
        self.assertNotEqual(calls, history(43, 0))
        changed = calls[:VALID] + [8] * WEEK
        self.assertEqual(features(calls, VALID), features(changed, VALID))
        original = evaluate(calls, 42)
        altered = evaluate(changed, 42)
        self.assertEqual(original["validation"], altered["validation"])
        self.assertEqual(original["winner"], altered["winner"])
        self.assertNotEqual(original["test"], altered["test"])
        for key in ("average", "boost"):
            self.assertEqual(original["estimates"][key][0],
                             altered["estimates"][key][0])
        self.assertEqual(original["estimates"]["average"][0],
                         sum(calls[:TRAIN:WEEK]) / 8)

    def test_zero_calls_and_tie(self):
        result = evaluate([0] * END, 0)
        self.assertEqual(result["winner"], "average")
        self.assertEqual(result["validation"], {"average": 0, "boost": 0})
        self.assertEqual(result["estimates"]["boost"], [0] * (WEEK + 1))


if __name__ == "__main__":
    unittest.main()
