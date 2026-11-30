#!/bin/bash
# bake of the bare mannequin with mitten hands (fingers + thumb bones), same settings as out/bb
cd /home/user/moedisoya13/pixel-splat
export PYTHONPATH=.:examples/soldier
export MALLOC_MMAP_THRESHOLD_=4294967296 MALLOC_TRIM_THRESHOLD_=8589934592 MALLOC_TOP_PAD_=1073741824
PY=/home/user/moedisoya13/.venv/bin/python
$PY examples/soldier/soldier.py bake -o out/bb2 --splats 60000 --res 320 --views 56 --iters 300 --elev-lo -20 --elev-hi 35 && echo done > out/bb2/bake.done
