import json
import sys
import tempfile
import unittest
from datetime import date, datetime
from pathlib import Path
from unittest.mock import patch

import fetch_prices as prices


class CollectionWindowTest(unittest.TestCase):
    def test_observed_early_batches_stop_before_io(self):
        for stamp in ("2026-12-11T01:35:03+00:00", "2026-12-15T05:04:25+00:00",
                      "2026-12-16T03:46:38+00:00", "2026-12-17T08:16:59+00:00"):
            with self.subTest(stamp=stamp), patch.object(prices, "datetime") as clock, \
                    patch.object(prices, "load_tickers") as tickers, \
                    patch.object(prices.os, "makedirs") as mkdir, patch.object(prices, "fetch_one") as fetch:
                clock.now.return_value = datetime.fromisoformat(stamp)
                with self.assertRaisesRegex(SystemExit, "PRE_CLOSE_WINDOW"):
                    prices.main()
                tickers.assert_not_called()
                mkdir.assert_not_called()
                fetch.assert_not_called()

    def test_boundary_timezone_and_weekend(self):
        for stamp in ("2026-12-17T08:17:00+00:00", "2026-12-17T17:17:00+09:00"):
            self.assertEqual(prices.collection_end(datetime.fromisoformat(stamp)), date(2026, 12, 17))
        for stamp in ("2026-12-18T16:01:00+00:00", "2026-12-20T12:00:00+09:00"):
            self.assertEqual(prices.collection_end(datetime.fromisoformat(stamp)), date(2026, 12, 18))
        with self.assertRaisesRegex(ValueError, "timezone"):
            prices.collection_end(datetime(2026, 12, 17, 18))

    def test_provider_end_bound_and_write(self):
        for future in (False, True):
            points = [dict(d=f"2026-12-{n}", c=100, v=200) for n in (10, 11, 14, 15, 16)]
            if future:
                points.insert(2, dict(d="2026-12-18", c=110, v=300))
            with self.subTest(future=future), tempfile.TemporaryDirectory() as tmp, \
                    patch.object(prices, "ROOT", tmp), patch.object(prices, "datetime") as clock, \
                    patch.dict(sys.modules, {"FinanceDataReader": object(), "pandas": object()}), \
                    patch.object(prices, "load_tickers", return_value=["000001"]), \
                    patch.object(prices, "fetch_one", return_value=points) as fetch, \
                    patch.object(prices.time, "sleep"):
                clock.now.return_value = datetime.fromisoformat("2026-12-17T08:17:00+00:00")
                path = Path(tmp, "public", "data", "prices", "000001.json")
                if future:
                    with self.assertRaisesRegex(SystemExit, "FUTURE_PRICE_DATE"):
                        prices.main()
                    self.assertFalse(path.exists())
                else:
                    prices.main()
                    self.assertEqual(json.loads(path.read_text(encoding="utf8"))["points"], points)
                self.assertEqual(fetch.call_args.args[2], "2026-12-17")


if __name__ == "__main__":
    unittest.main()
