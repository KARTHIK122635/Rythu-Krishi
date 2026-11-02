"""Fit the NPK calibration for config.h from paired measurements.

For each sample, put the sensor's raw reading (mg/kg) next to the lab result for the same soil (kg/ha, as on a
Soil Health Card). Make a CSV with the header  nutrient,sensor_mgkg,lab_kgha  and at least 5 rows per nutrient
spread across low and high soils, then:

    python hardware/tools/fit_npk_calibration.py samples.csv

It prints NPK_SCALE and NPK_OFFSET lines for config.h and the error you can expect. If the fit is poor (r below
0.8, or the error is as large as the spread of your soils), the sensor is not usable for that nutrient: say so,
and keep sending raw values only (NPK_CALIBRATED 0).
"""
from __future__ import annotations

import csv
import math
import sys


def fit(xs: list[float], ys: list[float]) -> tuple[float, float, float, float]:
    """Least-squares line y = a*x + b. Returns (a, b, r, rmse)."""
    n = len(xs)
    mx, my = sum(xs) / n, sum(ys) / n
    sxx = sum((x - mx) ** 2 for x in xs)
    syy = sum((y - my) ** 2 for y in ys)
    sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    if sxx == 0:
        raise ValueError("all sensor readings are identical: cannot fit")
    a = sxy / sxx
    b = my - a * mx
    r = sxy / math.sqrt(sxx * syy) if syy > 0 else 0.0
    rmse = math.sqrt(sum((a * x + b - y) ** 2 for x, y in zip(xs, ys)) / n)
    return a, b, r, rmse


def main(path: str) -> int:
    data: dict[str, tuple[list[float], list[float]]] = {"N": ([], []), "P": ([], []), "K": ([], [])}
    with open(path, newline="") as f:
        for row in csv.DictReader(f):
            nut = row["nutrient"].strip().upper()
            if nut not in data:
                print(f"unknown nutrient {nut!r}: use N, P or K", file=sys.stderr)
                return 2
            data[nut][0].append(float(row["sensor_mgkg"]))
            data[nut][1].append(float(row["lab_kgha"]))
    scale, offset = [], []
    for nut in "NPK":
        xs, ys = data[nut]
        if len(xs) < 5:
            print(f"{nut}: only {len(xs)} samples, need at least 5", file=sys.stderr)
            return 2
        a, b, r, rmse = fit(xs, ys)
        scale.append(a)
        offset.append(b)
        verdict = "usable" if r >= 0.8 else "POOR FIT: do not trust this sensor for " + nut
        print(f"{nut}: kg/ha = {a:.3f} x mg/kg + {b:.1f}   r = {r:.2f}   typical error {rmse:.1f} kg/ha   ({verdict})")
    print("\nPaste into hardware/firmware/src/config.h and set NPK_CALIBRATED to 1 only if all three fits are usable:")
    print("const float NPK_SCALE[3]  = {%s};" % ", ".join(f"{v:.3f}f" for v in scale))
    print("const float NPK_OFFSET[3] = {%s};" % ", ".join(f"{v:.1f}f" for v in offset))
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(2)
    sys.exit(main(sys.argv[1]))
