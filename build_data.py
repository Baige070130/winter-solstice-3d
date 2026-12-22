#!/usr/bin/env python3
"""冬至数据生成器。

用 Python 标准库生成冬至时刻，输出到 js/data.js。
2025—2027 年使用精确的北京时间；其余年份使用 Meeus 近似公式并标记为 approx。
GitHub Pages 部署时，这个脚本在本地运行；app.py 也会在启动时调用它。

运行：
    python build_data.py
"""
from __future__ import annotations

import json
import math
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA_JS = ROOT / "js" / "data.js"
CST = timezone(timedelta(hours=8))
UTC = timezone.utc

# 天文机构给出的精确冬至时刻（CE，北京时间）。2027 年以后用近似公式并在前端标注“约”。
KNOWN_EXACT = {
    2025: "2025-12-21T23:03:00+08:00",
    2026: "2026-12-22T04:50:00+08:00",
    2027: "2027-12-22T10:42:00+08:00",
}

BLESSINGS = [
    "冬至大如年，人间小团圆。愿你所念之人，正好在身边。",
    "长夜将尽，一阳初生；愿灯火可亲，来日可期。",
    "一碗热汤暖胃，一盏灯火照路，冬至安康。",
    "最长的夜已经过去，接下来的每一天，光都会多一点。",
    "数九寒天里，愿你心里始终有一团不灭的小火。",
    "把冬天包进汤圆里，咬一口，就是团圆的味道。",
]


def _jd_from_datetime(dt: datetime) -> float:
    """将 datetime 转换成儒略日（UTC）。"""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=UTC)
    dt = dt.astimezone(UTC)
    # 2000-01-01 12:00 UTC = JD 2451545.0
    epoch = datetime(2000, 1, 1, 12, tzinfo=UTC)
    return 2451545.0 + (dt - epoch).total_seconds() / 86400.0


def approximate_december_solstice(year: int) -> datetime:
    """Meeus 低精度公式估算 12 月冬至（UTC）。

    对 2000—2100 年通常只差几分钟；页面会标注为“约”。
    公式来源：Jean Meeus, Astronomical Algorithms, December solstice polynomial.
    """
    y = (year - 2000) / 1000.0
    jde0 = (
        2451900.05952
        + 365242.74049 * y
        - 0.06223 * y**2
        - 0.00823 * y**3
        + 0.00032 * y**4
    )
    # JDE0 与 UTC 的 TT 偏移、周期项影响在本页面用途下可忽略；
    # 结果统一输出为北京时间并明确标记 approx。
    epoch = datetime(2000, 1, 1, 12, tzinfo=UTC)
    return (epoch + timedelta(days=jde0 - 2451545.0)).astimezone(CST)


def solstice_for_year(year: int) -> dict:
    if year in KNOWN_EXACT:
        dt = datetime.fromisoformat(KNOWN_EXACT[year])
        return {
            "year": year,
            "iso": dt.isoformat(timespec="minutes"),
            "exact": True,
            "timestamp": int(dt.timestamp()),
        }
    dt = approximate_december_solstice(year).replace(microsecond=0)
    return {
        "year": year,
        "iso": dt.isoformat(timespec="minutes"),
        "exact": False,
        "timestamp": int(dt.timestamp()),
    }


def label_for(entry: dict) -> str:
    dt = datetime.fromisoformat(entry["iso"])
    prefix = "" if entry["exact"] else "约 "
    return f"{entry['year']} 冬至 · {prefix}{dt.month}月{dt.day}日 {dt:%H:%M}"


def solstice_list(start_year: int = 2024, end_year: int = 2040) -> list[dict]:
    entries = []
    for year in range(start_year, end_year + 1):
        entry = solstice_for_year(year)
        entry["label"] = label_for(entry)
        entries.append(entry)
    return entries


def find_next(now: datetime | None = None, entries: list[dict] | None = None) -> dict | None:
    now = now or datetime.now(CST)
    entries = entries or solstice_list()
    now_ts = now.timestamp()
    for entry in entries:
        if entry["timestamp"] > now_ts:
            return entry
    # 如果现有列表用完，继续算下一年。
    next_year = max(now.year + 1, entries[-1]["year"] + 1 if entries else now.year + 1)
    entry = solstice_for_year(next_year)
    entry["label"] = label_for(entry)
    return entry


def build_payload(now: datetime | None = None) -> dict:
    now = now or datetime.now(CST)
    entries = solstice_list()
    current_year_entry = solstice_for_year(now.year)
    current_year_entry["label"] = label_for(current_year_entry)
    nxt = find_next(now, entries)
    return {
        "generatedBy": "Python · build_data.py",
        "generatedAt": now.astimezone(CST).isoformat(timespec="seconds"),
        "timezone": "Asia/Shanghai",
        "note": "2025-2027 为精确北京时间；其余年份为 Meeus 近似值，页面会标注“约”。",
        "featured": current_year_entry,
        "next": nxt,
        "solstices": entries,
        "blessings": list(BLESSINGS),
    }


def write_data_js(payload: dict | None = None) -> dict:
    payload = payload or build_payload()
    DATA_JS.parent.mkdir(parents=True, exist_ok=True)
    js = "// 由 Python build_data.py 生成；可重新运行脚本更新。\n"
    js += "window.SOLSTICE_DATA = " + json.dumps(payload, ensure_ascii=False, indent=2) + ";\n"
    DATA_JS.write_text(js, encoding="utf-8")
    return payload


if __name__ == "__main__":
    payload = write_data_js()
    nxt = payload["next"]
    print(f"已生成 {DATA_JS}")
    print(f"生成时间：{payload['generatedAt']}")
    print(f"当前年份冬至：{payload['featured']['label']}")
    print(f"下一个冬至：{nxt['label']}")
    print(f"数据条目：{len(payload['solstices'])} 年")
