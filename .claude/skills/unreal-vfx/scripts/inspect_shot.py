"""Read one local render with an installed ffprobe, emit one UTF-8 JSON object."""
from fractions import Fraction
from pathlib import Path
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys


def inspect(path):
    path=Path(path).resolve(strict=True)
    if not path.is_file() or str(path).startswith(("//","\\\\")):
        raise ValueError("必须指定本地已有成片")
    exe=shutil.which("ffprobe")
    if not exe:
        raise ValueError("本机找不到 ffprobe，未取得逐帧解码证据")
    before=path.stat()
    cmd=[exe,"-v","error","-protocol_whitelist","file",
         "-format_whitelist","mov,avi,matroska,webm","-select_streams","v:0",
         "-show_frames","-show_streams","-show_entries",
         "stream=codec_type,width,height,avg_frame_rate,time_base:stream_disposition=attached_pic:frame=best_effort_timestamp",
         "-of","json",str(path)]
    p=subprocess.run(cmd,capture_output=True,stdin=subprocess.DEVNULL,
                     creationflags=subprocess.CREATE_NO_WINDOW if os.name=="nt" else 0)
    if p.returncode or p.stderr.strip():
        raise ValueError("视频读取或解码失败 "+p.stderr.decode("utf8","replace")[:300])
    raw=json.loads(p.stdout)
    st,=raw["streams"]
    if st["codec_type"]!="video" or st.get("disposition",{}).get("attached_pic"):
        raise ValueError("没有可用视频轨")
    def rational(x):
        f=Fraction(x)
        return [f.numerator,f.denominator]
    h=hashlib.sha256()
    with path.open("rb") as f:
        for b in iter(lambda:f.read(1024*1024),b""):
            h.update(b)
    after=path.stat()
    if (before.st_size,before.st_mtime_ns)!=(after.st_size,after.st_mtime_ns):
        raise ValueError("解码时成片发生变化，必须等写入结束再核对")
    return {"sha256":h.hexdigest(),"size":[st["width"],st["height"]],
            "fps":rational(st["avg_frame_rate"]),"time_base":rational(st["time_base"]),
            "pts":[int(f["best_effort_timestamp"]) for f in raw["frames"]]}


if __name__=="__main__":
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("render")
    try:
        print(json.dumps(inspect(cli.parse_args().render),separators=(",",":")))
    except (OSError,ValueError,KeyError,TypeError,ZeroDivisionError) as ex:
        print("STOP "+str(ex),file=sys.stderr)
        sys.exit(2)
