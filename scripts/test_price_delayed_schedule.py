"""Offline replay of overnight scheduled runs. Never call a provider."""
import os
import sys
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import patch

import fetch_prices as prices


class DelayedSchedule(unittest.TestCase):
    def run_batch(self, stamp, end, event="schedule", actions="true", error=None):
        with tempfile.TemporaryDirectory() as tmp, \
                patch.object(prices, "ROOT", tmp), \
                patch.object(prices, "datetime") as clock, \
                patch.dict(os.environ, GITHUB_ACTIONS=actions, GITHUB_EVENT_NAME=event), \
                patch.dict(sys.modules, {"FinanceDataReader": object(), "pandas": object()}), \
                patch.object(prices, "load_tickers", return_value=["000001"]), \
                patch.object(prices, "fetch_one") as fetch, patch.object(prices.time, "sleep"):
            clock.now.return_value = datetime.fromisoformat(stamp)
            fetch.return_value = [{"d": f"2026-12-{i}", "c": 100, "v": 0}
                                  for i in (14, 15, 16, 17, end)]
            dest = Path(tmp, "public/data/prices/000001.json")
            if error:
                with self.assertRaisesRegex(SystemExit, error):
                    prices.main()
                self.assertFalse(dest.exists())
                if error == "PRE_CLOSE_WINDOW":
                    fetch.assert_not_called()
                return
            prices.main()
            self.assertEqual(fetch.call_args.args[2], f"2026-12-{end}")
            self.assertTrue(dest.is_file())

    def test_actual_overnight_starts_and_boundaries(self):
        for stamp, end in [("2026-12-21T17:52:44+00:00", 21),
                           ("2026-12-23T00:50:40+09:00", 22),
                           ("2026-12-23T00:00:00+09:00", 22),
                           ("2026-12-23T05:59:59+09:00", 22)]:
            with self.subTest(stamp=stamp):
                self.run_batch(stamp, end)

    def test_no_manual_or_local_bypass(self):
        for event, actions in [("workflow_dispatch", "true"), ("push", "true"),
                               ("schedule", "false")]:
            self.run_batch("2026-12-23T00:50:40+09:00", 22, event, actions, "PRE_CLOSE_WINDOW")

    def test_monday_and_daytime_still_closed(self):
        for stamp in ("2026-12-21T01:00:00+09:00", "2026-12-23T06:00:00+09:00",
                      "2026-12-23T16:59:00+09:00", "2026-12-23T17:16:59+09:00"):
            self.run_batch(stamp, 22, error="PRE_CLOSE_WINDOW")
        self.run_batch("2026-12-23T17:17:00+09:00", 23)

    def test_skip_stale_or_intraday_history(self):
        self.run_batch("2026-12-23T00:50:40+09:00", 23, error="FUTURE_PRICE_DATE")
        self.run_batch("2026-12-23T00:50:40+09:00", 21, error="DELAYED_PRICE_DATE")

    def test_full_batch_keeps_all_prior_files_if_last_ticker_lags(self):
        tickers = [str(100000+i) for i in range(138)]
        def history(ticker, *args):
            last = 21 if ticker == tickers[-1] else 22
            return [{"d": f"2026-12-{i}", "c": 100, "v": 0} for i in (15, 16, 17, 18, last)]
        with tempfile.TemporaryDirectory() as tmp, patch.object(prices, "ROOT", tmp), \
                patch.object(prices, "datetime") as clock, \
                patch.dict(os.environ, GITHUB_ACTIONS="true", GITHUB_EVENT_NAME="schedule"), \
                patch.dict(sys.modules, {"FinanceDataReader": object(), "pandas": object()}), \
                patch.object(prices, "load_tickers", return_value=tickers), \
                patch.object(prices, "fetch_one", side_effect=history), patch.object(prices.time, "sleep"):
            clock.now.return_value = datetime.fromisoformat("2026-12-23T00:50:40+09:00")
            paths = [Path(tmp, "public/data/prices", t + ".json") for t in tickers]
            paths[0].parent.mkdir(parents=True)
            for path in paths:
                path.write_bytes(b"previous")
            with self.assertRaisesRegex(SystemExit, "disagree with batch"):
                prices.main()
            self.assertTrue(all(path.read_bytes() == b"previous" for path in paths))
