"""Thin plateaus (walls / blocks whose top is too small to stand on) as vault obstacles: SPEC section 2 rule."""
import json, math, sys
sys.path.insert(0, "examples/map")
import level as lv
from probe_edges import VAULT
L = lv.Level.load(sys.argv[1])
for e in L.of("plateau"):
    su, sv = e["size"]
    thin, length, axis = (su, sv, 0) if su <= sv else (sv, su, 1)
    if thin > 1.2:
        continue
    h = e["height"] - float(L.height(e["at"][0] + (thin / 2 + 0.3) * (axis == 0), e["at"][1] + (thin / 2 + 0.3) * (axis == 1)))
    cls = next((n for n, lo, hi, dmax in VAULT if lo <= h <= hi and thin <= dmax), None)
    why = cls or ("too_deep" if any(lo <= h <= hi for n, lo, hi, d in VAULT) else ("walk" if h <= 0.15 else "not_vaultable_h"))
    print(f"{e.get('name'):16s} h {h:4.2f} depth {thin:4.2f} length {length:3.1f} -> {why}")
