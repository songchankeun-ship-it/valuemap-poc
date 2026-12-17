import json
import sys
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import patch

import fetch_prices as fetch
from sync_prices_to_stocks import sync


def points(days=(10, 11, 14, 15, 16)):
    return [{"d": f"2026-12-{day:02d}", "c": 100 + i, "v": 0} for i, day in enumerate(days)]


def history(ticker, pts):
    return dict(ticker=ticker, count=len(pts), **{"from": pts[0]["d"], "to": pts[-1]["d"]}, points=pts)


class SnapshotTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.stocks = self.root / "stocks.json"
        self.prices = self.root / "prices"
        self.prices.mkdir()
        self.tickers = [str(100000 + i) for i in range(138)]
        for t in self.tickers:
            (self.prices / (t + ".json")).write_text(json.dumps(history(t, points())), encoding="utf8")
        self.data = dict(count=138, stocks=[dict(ticker=t, currentPrice=103, changePct=0) for t in self.tickers],
                         asOfBusinessDate="20261215")
        self.stocks.write_text(json.dumps(self.data), encoding="utf8")

    def reject_unchanged(self, pattern):
        original = self.stocks.read_bytes()
        for check in (False, True):
            with self.assertRaisesRegex(ValueError, pattern):
                sync(self.stocks, self.prices, check=check)
            self.assertEqual(self.stocks.read_bytes(), original)

    def test_check_is_read_only_and_valid_update_is_idempotent(self):
        original = self.stocks.read_bytes()
        with self.assertRaisesRegex(ValueError, "138 price/change mismatches"):
            sync(self.stocks, self.prices, check=True)
        self.assertEqual(self.stocks.read_bytes(), original)
        self.assertEqual(sync(self.stocks, self.prices), (138, ("2026-12-15", "2026-12-16")))
        updated = self.stocks.read_bytes()
        new = json.loads(updated)
        self.assertEqual(new["asOfBusinessDate"], "20261216")
        self.assertTrue(all((s["currentPrice"], s["changePct"]) == (104, 0.97) for s in new["stocks"]))
        for check in (True, False):
            sync(self.stocks, self.prices, check=check)
            self.assertEqual(self.stocks.read_bytes(), updated)

    def test_reject_mixed_intervals_missing_and_wrong_payload(self):
        t = self.tickers[-1]
        path = self.prices / (t + ".json")
        for dates in ((10, 11, 14, 15), (10, 11, 14, 16)):
            path.write_text(json.dumps(history(t, points(dates))), encoding="utf8")
            self.reject_unchanged("disagree with batch dates")
        path.write_text(json.dumps(history(self.tickers[0], points())), encoding="utf8")
        self.reject_unchanged("identity or count")
        path.unlink()
        self.reject_unchanged("cannot read")

    def test_reject_invalid_inputs(self):
        t = self.tickers[-1]
        path = self.prices / (t + ".json")
        for key, value, error in (("d", "2026-12-15", "unordered"), ("d", "2026-02-30", "invalid"),
                                  ("c", float("nan"), "close or volume"), ("v", None, "close or volume")):
            blob = history(t, points())
            blob["points"][-1][key] = value
            path.write_text(json.dumps(blob), encoding="utf8")
            self.reject_unchanged(error)
        path.write_text(json.dumps(history(t, points()) | {"to": "2026-12-17"}), encoding="utf8")
        self.reject_unchanged("header")

    def test_no_regression_or_incomplete_universe(self):
        self.data["asOfBusinessDate"] = "20261217"
        self.stocks.write_text(json.dumps(self.data), encoding="utf8")
        self.reject_unchanged("regressing")
        self.data["stocks"][-1] = self.data["stocks"][0]
        self.stocks.write_text(json.dumps(self.data), encoding="utf8")
        self.reject_unchanged("duplicate")
        self.data["stocks"].pop()
        self.stocks.write_text(json.dumps(self.data), encoding="utf8")
        self.reject_unchanged("exactly 138")

    def test_acquisition_failure_preserves_preexisting_price_files(self):
        public = self.root / "public/data/prices"
        public.mkdir(parents=True)
        tickers = self.tickers[:2]
        for t in tickers:
            (public / (t + ".json")).write_bytes(b"previous")
        for bad in (None, points((9, 10, 11, 14, 15))):
            with patch.object(fetch, "ROOT", str(self.root)), patch.object(fetch, "datetime") as clock, \
                    patch.dict(sys.modules, {"FinanceDataReader": object(), "pandas": object()}), \
                    patch.object(fetch, "load_tickers", return_value=tickers), \
                    patch.object(fetch, "fetch_one", side_effect=[points(), bad]), patch.object(fetch.time, "sleep"):
                clock.now.return_value = datetime.fromisoformat("2026-12-17T08:17:00+00:00")
                with self.assertRaisesRegex(SystemExit, "INCOMPLETE_BATCH|disagree with batch"):
                    fetch.main()
            self.assertEqual(list(self.root.glob(".price-batch-*")), [])
            self.assertTrue(all((public / (t + ".json")).read_bytes() == b"previous" for t in tickers))


if __name__ == "__main__":
    unittest.main()
