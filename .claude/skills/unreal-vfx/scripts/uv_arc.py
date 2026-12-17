"""Measure spatial travel along one UV strip from an explicit, ordered CSV."""
import argparse
from bisect import bisect_right
import csv
import math
from pathlib import Path
import stat
import sys


def read_path(path):
    path = path.expanduser()
    if path.suffix.lower() != ".csv" or str(path).startswith(("//", "\\\\")):
        raise ValueError("请指定一个本地 CSV 文件")
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode) or getattr(info, "st_file_attributes", 0) & 0x400:
        raise ValueError("只读取普通文件，不处理目录或链接")
    path = path.resolve(strict=True)
    if str(path).startswith(("//", "\\\\")):
        raise ValueError("请使用本地 CSV")
    points, u, arc = [], [], []
    with path.open(encoding="utf-8-sig", newline="") as f:
        rows = csv.reader(f, strict=True)
        if [v.strip().lower() for v in next(rows, [])] != ["x", "y", "z", "u"]:
            raise ValueError("首行应为 x,y,z,u")
        for row in rows:
            if not row:
                continue
            line = f"第 {rows.line_num} 行"
            if len(row) != 4:
                raise ValueError(line + " 应含 4 列")
            try:
                nums = list(map(float, row))
            except ValueError:
                raise ValueError(line + " 含非数值") from None
            if not all(map(math.isfinite, nums)):
                raise ValueError(line + " 含非有限数")
            p, value = nums[:3], nums[3]
            length = 0.0
            if points:
                step = value - u[-1]
                if step == 0 or (len(u) > 1 and (step > 0) != (u[1] > u[0])):
                    raise ValueError(line + " 中 U 重复或反向。请展开接缝，镜像段分开测量")
                length = arc[-1] + math.dist(p, points[-1])
                if not math.isfinite(length) or length <= arc[-1]:
                    raise ValueError(line + " 相邻点重合或长度超出精度")
            points.append(p)
            u.append(value)
            arc.append(length)
    if len(points) < 2:
        raise ValueError("至少需要两个有序点")
    span = u[-1] - u[0]
    if not math.isfinite(span):
        raise ValueError("U 跨度超出精度")
    return points, u, arc


def travel(u, arc, bins):
    """Interpolate cumulative polyline length at equal U steps, in input order."""
    phase = [(a - u[0]) / (u[-1] - u[0]) for a in u]
    if any(b <= a for a, b in zip(phase, phase[1:])):
        raise ValueError("U 变化超出精度，请先调整量级")
    edges = [0.0]
    for k in range(1, bins):
        t = k / bins
        i = bisect_right(phase, t) - 1
        w = (t - phase[i]) / (phase[i + 1] - phase[i])
        edges.append(arc[i] + w * (arc[i + 1] - arc[i]))
    edges.append(arc[-1])
    ds = [(b - a) / arc[-1] for a, b in zip(edges, edges[1:])]
    if min(ds) <= 0 or not math.isfinite(max(ds) / min(ds)):
        raise ValueError("区间长度超出精度，尝试减少等分数")
    return ds


def main():
    parser = argparse.ArgumentParser(description="只读测量一条中心线等 U 区间的三维路程。只输出到终端")
    parser.add_argument("csv_path", type=Path, help="UTF-8 CSV，按拓扑顺序排列 x,y,z,u")
    parser.add_argument("--bins", default=20, type=int, help="沿 U 等分 2 至 200 段，默认 20")
    parser.add_argument("--show-u", action="store_true", help="仅输出保持端点的等弧长 U 候选 CSV")
    args = parser.parse_args()
    if not 2 <= args.bins <= 200:
        parser.error("等分数应在 2 至 200 之间")
    try:
        points, u, arc = read_path(args.csv_path)
        if args.show_u:
            candidate = [u[0] + (u[-1] - u[0]) * (s / arc[-1]) for s in arc]
            candidate[0], candidate[-1] = u[0], u[-1]
            if any((b <= a if u[-1] > u[0] else b >= a)
                   for a, b in zip(candidate, candidate[1:])):
                raise ValueError("候选 U 超出精度，请先调整量级")
            output = csv.writer(sys.stdout, lineterminator="\n")
            output.writerow(["x", "y", "z", "u"])
            output.writerows([*p, c] for p, c in zip(points, candidate))
        else:
            ds = travel(u, arc, args.bins)
            print(f"{len(points)} 点，折线总长 {arc[-1]:.8g}（输入单位），U {u[0]:g} → {u[-1]:g}")
            print(f"等 U 分 {len(ds)} 段，按输入顺序统计各段占总弧长的比例")
            print("  ".join(f"{i}={d:.3%}" for i, d in enumerate(ds, 1)))
            print(f"最短第 {ds.index(min(ds))+1} 段，最长第 {ds.index(max(ds))+1} 段，"
                  f"长短比 {max(ds)/min(ds):.6g}")
            print("只反映当前形状在恒定 U 速率下的分段平均路程，不能推断屏幕速度。")
    except (OSError, ValueError, csv.Error, RuntimeError) as exc:
        print(f"未测量，{exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
