"""Synchronize the validated daily price cohort, or audit without writing (--check)."""
import argparse
import json
import os
import shutil
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from price_snapshot import common_dates, tickers_of

ROOT = Path(__file__).resolve().parents[1]
STOCKS_PATH = ROOT / "public/data/stocks.json"
PRICES_DIR = ROOT / "public/data/prices"


def sync(stocks_path, prices_dir, *, check=False):
    data = json.loads(stocks_path.read_text(encoding="utf-8-sig"))
    tickers = tickers_of(data)
    dates = None
    changed = []
    for ticker, stock in zip(tickers, data["stocks"]):
        path = prices_dir / f"{ticker}.json"
        try:
            history = json.loads(path.read_text(encoding="utf-8-sig"))
        except (OSError, ValueError) as exc:
            raise ValueError(f"{ticker}: cannot read {path.name}: {exc}") from exc
        dates = common_dates(ticker, history, dates)
        prev, current = (p["c"] for p in history["points"][-2:])
        price = int(round(current))
        change = round((current - prev) / prev * 100, 2)
        if stock.get("currentPrice") != price or stock.get("changePct") != change:
            changed.append(ticker)
        stock.update(currentPrice=price, changePct=change)

    day = dates[1].replace("-", "")
    old_day = data["asOfBusinessDate"]
    if datetime.strptime(old_day, "%Y%m%d").strftime("%Y%m%d") != old_day or old_day > day:
        raise ValueError(f"Invalid or regressing business date: {old_day} -> {day}")
    if check and (old_day != day or changed):
        raise ValueError(f"Snapshot/chart mismatch: expected {day}, stored {old_day}; "
                         f"{len(changed)} price/change mismatches: {', '.join(changed[:8])}")
    if not check and (old_day != day or changed):
        data.update(asOfBusinessDate=day, pricesSyncedAt=datetime.now(timezone.utc).isoformat())
        tmp = None
        try:
            with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=stocks_path.parent,
                                             delete=False) as f:
                tmp = Path(f.name)
                json.dump(data, f, ensure_ascii=False, indent=2, allow_nan=False)
            shutil.copymode(stocks_path, tmp)
            os.replace(tmp, stocks_path)
        finally:
            if tmp is not None:
                tmp.unlink(missing_ok=True)
    return len(tickers), dates


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="compare snapshot and charts without writing")
    args = parser.parse_args()
    try:
        count, (prev, day) = sync(STOCKS_PATH, PRICES_DIR, check=args.check)
    except (ValueError, OSError, KeyError, TypeError) as exc:
        parser.exit(1, f"PRICE_SNAPSHOT_INVALID: {exc}\n")
    print(f"OK: {count} price histories agree on {prev} -> {day}; snapshot matches charts")


if __name__ == "__main__":
    main()
