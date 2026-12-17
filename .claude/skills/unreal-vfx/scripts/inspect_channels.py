"""Inspect local texture channels without changing the files. Requires Pillow."""
import argparse
from pathlib import Path
import stat
import sys
import warnings

UNC = "\\\\"
EXTENSIONS = {".png", ".tga", ".bmp", ".jpeg", ".jpg", ".webp", ".tif", ".tiff"}


def sweep_channel(rgba, channel, thresholds):
    plane = rgba.getchannel(channel)
    print(f"  {channel} 原图阈值（含等号）   像素占比   有信号的列   有信号的行")
    for level in thresholds:
        mask = plane.point([0] * level + [255] * (256 - level))
        cols, rows = mask.getprojection()
        fraction = mask.histogram()[255] / (mask.width * mask.height)
        print(f"  ≥{level:3d}   {fraction:8.2%}   {sum(cols)}/{mask.width}   {sum(rows)}/{mask.height}")
    print("  各行或列有一个像素通过即计入。计数不表示图形连通或引擎可见。")


def inspect(path, Image, sweep=None, levels=()):
    path = path.expanduser()
    if str(path).startswith(("//", UNC)) or path.suffix.lower() not in EXTENSIONS:
        raise ValueError("仅支持明确指定的本地 PNG、TGA、BMP、JPEG、WebP、TIFF 图片")
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode) or getattr(info, "st_file_attributes", 0) & 0x400:
        raise ValueError("请指定普通图片文件，不处理目录或链接")
    physical = path.resolve(strict=True)
    if str(physical).startswith(("//", UNC)):
        raise ValueError("请使用本地图片")
    with Image.open(physical, formats=("PNG", "TGA", "BMP", "JPEG", "WEBP", "TIFF")) as im:
        if im.mode not in ("1", "L", "LA", "RGB", "RGBA", "P", "PA"):
            raise ValueError("当前模式 " + im.mode + " 需在原始位深的查看器中核对")
        source_alpha = "A" in im.getbands() or "transparency" in im.info
        pixels = im.width * im.height
        print(f"{path.name}  {im.width}×{im.height}  {im.mode}  首帧，解码至 8 位")
        rgba = im.convert("RGBA")
        values = rgba.getextrema()
        print("  " + "   ".join(
            f"{channel} {lo}–{hi}" if lo != hi else f"{channel} 恒为 {lo}"
            for channel, (lo, hi) in zip("RGBA", values)
            if channel != "A" or source_alpha))
        alpha = values[-1]
        if not source_alpha:
            print("  缺少源透明信息。转换时补出的 Alpha 不含轮廓。")
        elif alpha[0] == alpha[1]:
            print(f"  Alpha 恒为 {alpha[0]}，不能区分前景和背景。")
        else:
            hist = rgba.getchannel("A").histogram()
            print(f"  Alpha 有变化。全透明 {hist[0]/pixels:.1%}，完全不透明 {hist[255]/pixels:.1%}。")
        changing = [c for c, (lo, hi) in zip("RGB", values[:3]) if hi != lo]
        if changing:
            print("  可逐一查看 " + "、".join(changing) + "。有变化不等于适合取形。")
        else:
            print("  RGB 各通道均为常量。")
        if sweep is not None:
            if sweep == "A" and not source_alpha:
                raise ValueError("缺少源 Alpha，无法做 A 通道阈值检查")
            sweep_channel(rgba, sweep, levels)


def main():
    p = argparse.ArgumentParser(description="只读检查指定本地图片的首帧通道，不联网、不连接引擎")
    p.add_argument("images", type=Path, nargs="+", help="一张或多张本地原图路径")
    p.add_argument("--sweep", type=str.upper, choices=list("RGBA"), help="检查指定通道在不同阈值下的覆盖")
    p.add_argument("--levels", help="用逗号分隔的 0 至 255 整数，默认 32,64,128,192,224")
    args = p.parse_args()
    if args.levels is not None and args.sweep is None:
        p.error("--levels 需与 --sweep 一起使用")
    try:
        levels = sorted({int(v) for v in (args.levels if args.levels is not None else "32,64,128,192,224").split(",")})
    except ValueError:
        p.error("阈值应为逗号分隔的整数")
    if min(levels) < 0 or max(levels) > 255:
        p.error("阈值须在 0 至 255 之间")
    try:
        from PIL import Image
    except ImportError:
        print("当前 Python 缺少 Pillow。请在现有图像查看器中逐通道核对。", file=sys.stderr)
        return 2
    warnings.simplefilter("error", Image.DecompressionBombWarning)
    failed = False
    for path in args.images:
        try:
            inspect(path, Image, args.sweep, levels)
        except (OSError, ValueError, SyntaxError, Image.DecompressionBombError,
                Image.DecompressionBombWarning) as exc:
            failed = True
            print(f"{path.name}  未检查，{exc}", file=sys.stderr)
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
