"""Shared validation for the public daily price batch; no I/O or provider calls."""
import math
import re
from datetime import date

from verify_public_data_delta import EXPECTED_UNIVERSE


def tickers_of(snapshot):
    stocks = snapshot.get("stocks")
    if not isinstance(stocks, list) or len(stocks) != EXPECTED_UNIVERSE or snapshot.get("count") != len(stocks):
        raise ValueError(f"Expected exactly {EXPECTED_UNIVERSE} public stocks")
    tickers = [s.get("ticker") if isinstance(s, dict) else None for s in stocks]
    if any(not isinstance(t, str) or not re.fullmatch(r"[0-9]{6}", t) for t in tickers) or len(set(tickers)) != len(tickers):
        raise ValueError("Missing, invalid or duplicate public ticker")
    return tickers


def history_dates(ticker, history):
    points = history.get("points") if isinstance(history, dict) else None
    if not isinstance(points, list) or len(points) < 2 or history.get("ticker") != ticker or history.get("count") != len(points):
        raise ValueError(f"{ticker}: inconsistent price history identity or count")
    prev = ""
    for point in points:
        if not isinstance(point, dict):
            raise ValueError(f"{ticker}: malformed price point")
        d, c, v = (point.get(k) for k in ("d", "c", "v"))
        try:
            canonical = date.fromisoformat(d).isoformat()
        except (ValueError, TypeError):
            canonical = None
        if canonical is None or canonical != d or d <= prev:
            raise ValueError(f"{ticker}: invalid or unordered price date {d!r}")
        if type(c) not in (float, int) or not math.isfinite(c) or c <= 0 or type(v) is not int or v < 0:
            raise ValueError(f"{ticker}: invalid close or volume on {d}")
        prev = d
    if history.get("from") != points[0]["d"] or history.get("to") != points[-1]["d"]:
        raise ValueError(f"{ticker}: dates disagree with price history header")
    return (points[-2]["d"], points[-1]["d"])


def common_dates(ticker, history, expected):
    dates = history_dates(ticker, history)
    if expected is not None and dates != expected:
        raise ValueError(f"{ticker}: price dates {dates} disagree with batch dates {expected}")
    return dates
