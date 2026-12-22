#!/usr/bin/env python3
"""冬至倒计时 · 独立可运行，也会在页面内由 Skulpt 执行。

页面运行时会把下面三行替换成当天的北京日期和下一个冬至时刻。
本地终端：
    python py/demo.py
"""


def is_leap(year):
    return year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)


def day_number(year, month, day):
    month_days = [
        31,
        28 + (1 if is_leap(year) else 0),
        31,
        30,
        31,
        30,
        31,
        31,
        30,
        31,
        30,
        31,
    ]
    total = 0
    for index in range(month - 1):
        total += month_days[index]
    return total + day


TODAY = (2026, 12, 23)
TARGET = (2027, 12, 22)
TARGET_HHMM = "10:42"

days = (365 if not is_leap(TODAY[0]) else 366) - day_number(*TODAY) + day_number(*TARGET)
for year in range(TODAY[0] + 1, TARGET[0]):
    days += 365 + (1 if is_leap(year) else 0)

print("下一个冬至：%d-%02d-%02d %s（北京时间）" % (TARGET[0], TARGET[1], TARGET[2], TARGET_HHMM))
print("距离下一个冬至还有 %d 天" % days)
print("长夜将尽，一阳初生。")
