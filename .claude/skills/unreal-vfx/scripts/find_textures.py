"""Search local texture filenames. No writes, network calls, or UE dependencies."""
import argparse
import json
import os
from pathlib import Path
import re
import stat
import struct
import sys

FORMATS = {".png", ".tga", ".dds", ".jpg", ".jpeg", ".gif", ".bmp", ".psd",
           ".tif", ".tiff", ".webp", ".exr", ".hdr", ".ktx", ".ktx2"}


def grid_arg(s):
    match = re.fullmatch(r"([1-9]\d{0,3})[xX×]([1-9]\d{0,3})", s)
    if not match:
        raise argparse.ArgumentTypeError("使用列数 x 行数，例如 4x2")
    return tuple(map(int, match.groups()))


def dims(p):
    ext = p.suffix.lower()
    if ext not in {".png", ".dds", ".tga", ".psd", ".gif"}:
        return None
    with p.open("rb") as f:
        h = f.read(32)
    if len(h) < 18:
        return None
    if ext == ".png" and len(h) >= 24 and h.startswith(b"\x89PNG\r\n\x1a\n") and h[12:16] == b"IHDR":
        w, hgt = struct.unpack_from(">II", h, 16)
    elif ext == ".dds" and h.startswith(b"DDS "):
        hgt, w = struct.unpack_from("<II", h, 12)
    elif ext == ".tga" and h[2] in (1, 2, 3, 9, 10, 11):
        w, hgt = struct.unpack_from("<HH", h, 12)
    elif ext == ".gif" and h[:6] in (b"GIF87a", b"GIF89a"):
        w, hgt = struct.unpack_from("<HH", h, 6)
    elif ext == ".psd" and len(h) >= 22 and h.startswith(b"8BPS"):
        hgt, w = struct.unpack_from(">II", h, 14)
    else:
        return None
    return (w, hgt) if w and hgt else None


def main():
    parser = argparse.ArgumentParser(description="本地贴图检索，仅读文件名与部分格式的图片头")
    parser.add_argument("terms", nargs="+", help="文件名关键词，多个词按任一命中")
    parser.add_argument("--root", required=True, type=Path, help="指定本地素材目录")
    parser.add_argument("--folder", default="", help="相对目录包含文字")
    parser.add_argument("--limit", type=int, default=16, help="显示 1 到 200 条候选")
    parser.add_argument("--grid", type=grid_arg, help="仅保留可整分的已知尺寸，如 4x2")
    parser.add_argument("--json", action="store_true", help="输出 JSON 便于后续筛选")
    a = parser.parse_args()
    if not 1 <= a.limit <= 200:
        parser.error("--limit 应在 1 到 200 之间")
    terms = {s.casefold().strip() for s in a.terms if s.strip()}
    if not terms:
        parser.error("请给出非空关键词")
    root = a.root.expanduser()
    if str(root).startswith(("\\\\", "//")) or not root.is_dir():
        parser.error("请指定可读的本地素材目录")
    root = root.resolve()
    if root.parent == root:
        parser.error("请定位到具体的素材目录")
    folder = a.folder.casefold().replace("\\", "/").strip("/")
    issues, hits = [], []
    unknown = 0

    def eligible(p):
        if p.name.startswith(".") or p.name.casefold() in {"$recycle.bin", "__macosx"}:
            return False
        try:
            s = p.lstat()
            return (not stat.S_ISLNK(s.st_mode)
                    and (stat.S_ISDIR(s.st_mode) or stat.S_ISREG(s.st_mode))
                    and not (getattr(s, "st_file_attributes", 0) & 0x1406))
        except OSError as err:
            issues.append(str(err))
            return False

    for parent, dirs, files in os.walk(root, onerror=lambda e: issues.append(str(e)), followlinks=False):
        here = Path(parent)
        dirs[:] = [d for d in dirs if eligible(here / d)]
        if folder and folder not in here.relative_to(root).as_posix().casefold():
            continue
        for filename in files:
            stem, ext = os.path.splitext(filename.casefold())
            if ext not in FORMATS:
                continue
            matched = sorted(t for t in terms if t in stem)
            if not matched:
                continue
            p = here / filename
            if not eligible(p):
                continue
            try:
                size = dims(p)
            except OSError as err:
                issues.append(str(err))
                continue
            if not size:
                unknown += 1
            if a.grid and (not size or size[0] % a.grid[0] or size[1] % a.grid[1]):
                continue
            tokens = set(re.split(r"[\W_]+", stem))
            rank = (-int(stem in terms), -len(terms & tokens), -len(matched), len(stem), str(p).casefold())
            row = {"path": str(p), "size": size, "matched": matched}
            if a.grid:
                row["cell"] = [size[0] // a.grid[0], size[1] // a.grid[1]]
            hits.append((rank, row))
    hits.sort(key=lambda h: h[0])
    rows = [item for _, item in hits[:a.limit]]
    if a.json:
        print(json.dumps({"root": str(root), "total": len(hits), "unknown_size_before_grid": unknown,
                          "errors": len(issues), "examples": issues[:3], "results": rows}, ensure_ascii=False))
        return
    print(f"{root}  |  候选 {len(hits)}  |  显示 {len(rows)}  |  筛选前未知尺寸 {unknown}  |  读取异常 {len(issues)}")
    for r in rows:
        label = "×".join(map(str, r["size"])) if r["size"] else "未知尺寸"
        if a.grid:
            label += "  每格 " + "×".join(map(str, r["cell"]))
        print(f"{label}\t{r['path']}")
    for msg in issues[:3]:
        print(msg, file=sys.stderr)
    print("结果仅据文件名和文件头。请看原图确认内容、通道与格序。")


if __name__ == "__main__":
    main()
