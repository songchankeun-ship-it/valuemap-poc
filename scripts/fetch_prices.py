# -*- coding: utf-8 -*-
"""
fetch_prices.py
- 138개 종목의 최근 1년 일별 가격 데이터를 수집해
  public/data/prices/{ticker}.json 으로 저장한다.
- 종목 페이지에서 가격 차트를 그리기 위한 데이터 소스.

Usage:
    python -m pip install finance-datareader pandas
    python scripts/fetch_prices.py
"""

import os
import sys
import json
import time
from datetime import datetime, timedelta, timezone
from tempfile import TemporaryDirectory

from price_snapshot import common_dates, tickers_of

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KST = timezone(timedelta(hours=9))
# Same lower bound as daily-data.yml. Passing this clock check is not a final-price receipt.
EARLIEST_COLLECTION_KST = (17, 17)


def collection_end(now, *, scheduled=False):
    if now.utcoffset() is None:
        raise ValueError("Collection clock must have an explicit timezone")
    local = now.astimezone(KST)
    if local.weekday() >= 5:
        return local.date() - timedelta(days=local.weekday() - 4)
    # A weekday cron can reach the runner after midnight in Korea. Only
    # request the previous date; never let this path consume today's prices.
    if scheduled and 1 <= local.weekday() <= 4 and local.hour < 6:
        return local.date() - timedelta(days=1)
    if (local.hour, local.minute) < EARLIEST_COLLECTION_KST:
        raise ValueError(f"PRE_CLOSE_WINDOW: {local.isoformat()}; weekday acquisition starts at 17:17 KST")
    return local.date()


def load_tickers():
    """public/data/stocks.json에서 종목 목록 추출"""
    stocks_path = os.path.join(ROOT, "public", "data", "stocks.json")
    if not os.path.exists(stocks_path):
        print(f"[X] stocks.json not found: {stocks_path}")
        print("    -> Run fetch_stock_data.py first")
        sys.exit(1)
    with open(stocks_path, encoding="utf-8-sig") as f:
        data = json.load(f)
    return tickers_of(data)


def fetch_one(ticker: str, start: str, end: str, fdr, pd):
    """FinanceDataReader로 일별 OHLCV 가져오기"""
    try:
        df = fdr.DataReader(ticker, start, end)
        if df is None or df.empty:
            return None
        # 컬럼 정리
        df = df[["Close", "Volume"]].copy()
        df = df.dropna(subset=["Close"])
        if df.empty:
            return None
        # 날짜 + 종가 + 거래량
        points = []
        for idx, row in df.iterrows():
            d = idx.strftime("%Y-%m-%d") if hasattr(idx, "strftime") else str(idx)[:10]
            close = float(row["Close"])
            if pd.isna(row["Volume"]) or row["Volume"] != int(row["Volume"]):
                raise ValueError(f"Unknown or invalid volume on {d}")
            volume = int(row["Volume"])
            if close <= 0:
                continue
            points.append({"d": d, "c": close, "v": volume})
        return points
    except Exception as e:
        print(f"    [!] {ticker}: {e}")
        return None


def main():
    # Check before even loading the provider or opening the output directory. Do not
    # wait until commit time: a long run could otherwise publish an intraday capture.
    try:
        now = datetime.now(timezone.utc)
        scheduled = (os.environ.get("GITHUB_ACTIONS") == "true" and
                     os.environ.get("GITHUB_EVENT_NAME") == "schedule")
        end_dt = collection_end(now, scheduled=scheduled)
        local = now.astimezone(KST)
        delayed = local.weekday() < 5 and end_dt < local.date()
    except ValueError as exc:
        sys.exit(str(exc))
    try:
        import FinanceDataReader as fdr
        import pandas as pd
    except ImportError:
        sys.exit("Run: python -m pip install finance-datareader pandas")
    print("=" * 60)
    print("  Ornscore - Price History Fetcher")
    print("=" * 60)

    tickers = load_tickers()
    print(f"\n[1/3] Loaded {len(tickers)} tickers from stocks.json")

    out_dir = os.path.join(ROOT, "public", "data", "prices")
    os.makedirs(out_dir, exist_ok=True)
    print(f"[2/3] Output dir: {out_dir}")

    # 5년 + 여유 (백테스트용). 차트는 최근 구간만 사용.
    start_dt = end_dt - timedelta(days=365 * 5 + 40)
    start_str = start_dt.strftime("%Y-%m-%d")
    end_str = end_dt.strftime("%Y-%m-%d")
    print(f"      Range: {start_str} ~ {end_str}")

    print(f"\n[3/3] Fetching {len(tickers)} stocks")
    with TemporaryDirectory(prefix=".price-batch-", dir=ROOT) as staging:
        try:
            dates = collect_batch(tickers, staging, start_str, end_str, fdr, pd)
            # Missing sessions and holidays need review, not a fabricated close.
            if delayed and (not dates or dates[-1] != end_str):
                raise ValueError(f"DELAYED_PRICE_DATE: expected histories through {end_str}")
        except ValueError as exc:
            sys.exit(str(exc))
        # Nothing in public/data/prices is replaced until every input has passed.
        for ticker in tickers:
            name = f"{ticker}.json"
            os.replace(os.path.join(staging, name), os.path.join(out_dir, name))
    print(f"Done: {len(tickers)} validated price histories")


def collect_batch(tickers, staging, start_str, end_str, fdr, pd):
    dates = None
    for i, ticker in enumerate(tickers, 1):
        points = fetch_one(ticker, start_str, end_str, fdr, pd)
        if points is None or len(points) < 5:
            raise ValueError(f"INCOMPLETE_BATCH: {ticker} has insufficient price history")

        if any(p["d"] > end_str for p in points):
            raise ValueError(f"FUTURE_PRICE_DATE: {ticker} contains a price after {end_str}; stop refresh")
        payload = {
            "ticker": ticker,
            "generatedAt": datetime.now().isoformat(),
            "count": len(points),
            "from": points[0]["d"],
            "to": points[-1]["d"],
            "points": points,  # [{d, c, v}, ...]
        }
        dates = common_dates(ticker, payload, dates)
        with open(os.path.join(staging, f"{ticker}.json"), "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False)
        if i % 20 == 0:
            print(f"      {i}/{len(tickers)}")
        time.sleep(0.15)
    return dates


if __name__ == "__main__":
    main()
