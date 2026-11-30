# Parkour actions for the BB play page — design spec

Status: design, nothing implemented. Written read-only against the repo at `6e718d5` while two other agents
were editing `motion.py` / `moves.py` (main checkout) and `index.html` / `play.py` (worktree). Every number
says where it came from: **[measured]** = computed from repo code by a probe in this folder, **[derived]** =
arithmetic on measured numbers, **[assumption]** = a design choice or outside knowledge I could not measure
here, **[practice]** = common parkour / biomechanics / game-dev practice, quoted from memory (not looked up).

Probe scripts and outputs (all in this folder, all read-only on the repo):

| file | what |
|---|---|
| `probe_rig.py` | BB dimensions and reach by forward kinematics of `rig.py` |
| `ballistics.py` | flight times, impact speeds, absorption depths, jump-grab needs, run regulation capacity |
| `probe_terrain.py` | copy of `play.walk_grid` + a ray-marching classifier (first attempt; too noisy, see 2.1) |
| `probe_edges.py` | **the proposed bake** (analytic faces + rocks), prints segments, writes `*_edges.json` |
| `probe_walls.py` | thin plateaus (walls) as vault obstacles |
| `draw_edges.py` | top-down PNG of a bake result (`current_edges.png`, `course_edges.png`) |
| `parkour_course.json` | proposed test course (validates with `level.validate_layout`: no problems) |
| `layout_plus.json` | `layout.json` + the two proposed main-map additions (validates) |
| `current_edges.json`, `course_edges.json`, `course_probe.txt` | probe outputs |

Run any probe from `pixel-splat`:
`PYTHONPATH=.:examples/soldier:examples/map:<this folder> ../.venv/bin/python <this folder>/probe_edges.py [layout] [out_prefix]`

---

## 0. Decisions in one page

1. **Four kinds of height change** (user's list) become five action families: *drop* (low and big), *climb*
   (mantle for chest-high, climb-up for over-head), *vault* (low obstacle you go over), plus *step-up*
   and *hop-over* later. Thresholds come from BB's measured body (stature 1.75 m, hip joint 0.93 m,
   shoulder 1.43 m, standing grip reach 2.10 m) and are in one table (section 1.3).
2. **Drops work at any height** (0.15–3.6 m walk, 0.15–1.8 m run in phase 1): the page computes the
   free fall exactly (g = 9.81) between a take-off clip tied to the lip and a landing clip tied to the
   ground. **Going up uses standard heights** (0.35, 0.8, 1.2, 1.6, 2.4 m, each ±0.15 m; vaults 0.65 and
   1.0 m): sprites cannot stretch a hand onto a lip at an arbitrary height. Other heights behave as walls
   and the bake warns about them. This is the classic "level metrics" approach. **This is the one
   gameplay decision the user should confirm** (section 8).
3. **Automatic trigger**: walking into any edge stops BB 0.50 m from it (new "stop line"; it also fixes
   today's front toe hanging 0.18 m over cliff lips). Keep pushing toward the edge for a short time
   (0.12 s up / vault, 0.25–0.6 s for drops, more for bigger drops) and the careful version starts from the
   idle stance. When running straight at an edge from far enough away, the dynamic version starts on a
   footfall without stopping. Diagonal pushes snap the facing to the edge normal. J and turning are
   ignored during a move.
4. **Only 4 facings** (E, S, W, N) for parkour sprites; parkour faces must be axis-aligned (±10°).
5. **Shared pieces**: moves are chains of segments (take-off head, page-timed flight, landing). Landings
   and flights are shared between moves. Run moves need left- and right-foot heads. Mismatches are absorbed
   only where no foot or hand is on anything (flight), so contacts never slide.
6. **Rendering**: a per-frame *anchor* (the ground point under the pelvis, or a virtual plane in flight)
   plus the existing per-pixel depth handles occlusion unchanged. The figure's sun shadow is stored as its
   own rectangle and re-projected onto the real ground (−21.5, +26.1) px per metre of height difference.
   The camera follows the pelvis (continuous), low-passed vertically.
7. **Budget, phase 1** (drops + vault 0.65 + climb 1.6, walk and run): about 620 distinct frames per
   facing × 4 = **~2,500 frames, ~6.7 Mpx in a second atlas page, +4.3 MB (build ≈ 14.7 MB), ~19 min of
   render**. Mantle and vault 1.0 (phase 2) push the build to ~16.6 MB. Cuts are listed in 6.4.
8. **Order**: spike, then bake, then page skeleton with stand-in sprites, then motion toolkit, then drops,
   vault, climb (section 7). About 13–14 working days for phase 1.

---

## 1. Traversal classes

### 1.1 BB measured (`probe_rig.py`, rig.py H = 1.80 units = 1.75 m; 1 unit = 0.9722 m)

| quantity | value | note |
|---|---|---|
| stature | 1.750 m | [measured] |
| eye / chin | 1.638 / 1.523 m | [measured] |
| shoulder joint | 1.432 m | [measured] |
| hip joint | 0.928 m (= leg length to sole) | [measured]; iliac crest ≈ 1.0 m [assumption] |
| knee joint | 0.499 m | [measured] |
| thigh / shin | 0.429 / 0.431 m | [measured] |
| foot length / width | 0.266 / 0.096 m | [measured] |
| shoulder / hip joint width | 0.350 / 0.179 m | [measured] |
| arm, shoulder → fingertip / → knuckle line | 0.770 / 0.678 m | [measured] |
| standing reach, arms at the rig's limit (upperarm pitch −170°), fingertip | 2.19 m | [measured] FK, no limit violations |
| standing **grip** reach (knuckle line, where a mitten hooks over a lip) | **2.10 m**; on tiptoe (foot 35°) 2.16 m | [measured] FK. Clavicle shrug +20° added < 1 cm (it rotates the shoulder forward more than up) |
| centre of mass, standing (de Leva masses, `qc.rig_rest_com`) | 0.984 m (56 % of stature) | [measured] |
| pelvis (root) height: standing / guard idle | 0.963 / 0.859 m | [measured] |
| guard stance (idle = first one-two frame) | left ankle 0.25 m ahead of the anchor, right 0.20 m behind; **left toe tip 0.435 m ahead**, right toe 0.315 m to the right | [measured], `moves.Moves.guard` |
| hang length (grip → sole, arms straight overhead, shoulders pulled up by the load) | ≈ 2.20 m | [derived] 2.10 + ~0.08 shoulder elevation under load [assumption] |
| run loop | 40 frames; stance 14 frames per foot (L down frames 0–13, R 20–33), airborne frames 14–19 and 34–39 | [measured] `moves.run_frame` |
| walk loop | **in flux**: committed `moves.py` 48 frames; the working-tree `motion.py` (being edited) gives 60 | [measured]. Walk-versions here start from idle, so they do not depend on it |

Not measurable from the rig (no muscle model), so assumed: **standing countermovement jump: centre of
mass rises 0.40 m; one-foot running take-off 0.50 m** [assumption: a fit, untrained adult man is typically
0.35–0.45 m]. Apex grip = 2.16 + 0.40 = 2.56 m standing, 2.66 m running.

### 1.2 What decides a class

* **Δ (height change)** between the ground the move starts on and the ground (or obstacle top) it ends on,
  measured 0.30 m on each side of the face.
* **Face shape**: a near-vertical face (the height changes within ≤ 0.15 m of horizontal distance). Slopes
  are never parkour. They stay walkable or blocked as now. The pond banks are slopes.
* **Top**: "standable" if the top surface is walkable for ≥ 0.6 m past the lip (then it is a ledge);
  otherwise it is an *obstacle* (vault) if the ground behind it is within 0.15 m of the near ground.
* **Lip**: up-classes need a level lip (≤ 0.02 m change per 0.25 m along it) and a face normal within ±10°
  of E/S/W/N. Ramp sides have sloped lips: drops only.

### 1.3 The table (all thresholds live in one Python dict in `parkour.py`, exported to the manifest)

**UP onto a ledge** (palette heights; outside every band = wall + bake warning)

| class | design Δ | accepted | walk = careful | run = dynamic | why these limits | phase |
|---|---|---|---|---|---|---|
| `step_up` | 0.35 | 0.15–0.55 | high step, no hands | one stance on the edge, keep running | 0.55 ≈ 1.1 × knee height: above it people use hands [practice] | 3 |
| `mantle` | 0.80 | 0.65–0.95 | hands on lip, hop to straight-arm support, knee on lip, stand | plant, hands + lead foot onto lip, run on ("step-up mantle") | lip at hip-joint height (0.93) or below: a small hop reaches straight-arm support | 2 |
| `mantle_hi` | 1.20 | 1.05–1.35 | same, bigger hop (chest to lip) | same | below the shoulder (1.43): still no feet on the wall | 3 |
| `climb` | 1.60 | 1.45–1.75 | jump to "cat" (hands on lip, feet on wall), climb-up, stand | one foot steps on the wall, catch, continuous climb-up, run on | ≤ stature: the feet on the wall replace the hang | **1** |
| `climb_hi` | 2.40 | 2.25–2.55 | standing jump-grab (needs 0.29 m of the 0.40 m jump), cat, climb-up | wall-step, catch | 2.55 = apex grip 2.56 standing minus a hook margin | 3 |
| wall | — | > 2.55 (and the gaps 0.55–0.65, 0.95–1.05, 1.35–1.45, 1.75–2.25) | blocked | blocked (a wall-run to ~2.9 m: future) | | |

**DOWN off an edge** (continuous: the page times the fall)

| Δ | walk = careful | run = dynamic | impact speed (`ballistics.py`) |
|---|---|---|---|
| ≤ 0.15 | walking (as now) | walking | — |
| 0.15–1.00 | **step-off drop**: step over the lip, small push, land on both feet (soft or deep landing chosen by impact speed) | **run-off**: last footfall before the lip, slightly stronger push. Lands on one foot and keeps running if v ≤ 4.2 m/s (Δ ≲ 0.8 m), else two-foot absorb + step-out | step-off 1.0 m: 4.5 m/s, absorb 0.41 m at 2.5 g |
| 1.00–2.20 | **sit-and-drop**: crouch, sit on the lip, push off (fall is Δ − 0.55 m), deep landing | run-off with absorb + step-out up to **1.80** (6.1 m/s, absorb 0.54 m at 3.5 g = the rig's deepest squat). 1.80–2.20: run is not armed; careful version only | sit 2.2 m: 5.2 m/s |
| 2.20–3.60 | **hang-drop**: turn, lower to a hang, let go (fall is Δ − 2.2 m ≤ 1.4 m) — phase 3; **refused in phase 1** | 2.2–3.0: jump + roll — phase 3 (the roll is a rig risk, 3.6) | hang 3.6 m: 5.6 m/s; run 3.0 m: 7.8 m/s |
| > 3.60 (walk) / > 3.0 (run, phase 3) | **refuse**: BB stays at the stop line, HUD says why | refuse | |

The landing is chosen by **vertical impact speed**, which the page knows exactly: walk `soft` ≤ 3.6 m/s
(free fall ≤ 0.66 m), else `deep` (hands touch the ground when v > 5.0). Run `run-through` ≤ 4.2 m/s,
else `absorb`. Absorption depth targets an average deceleration of 2.5–3.5 g on the centre of mass
[assumption; landing forces of several body weights are normal in practice landings, quoted from memory].

**OVER an obstacle** (top not standable; ground on both sides within 0.15 m)

| class | height h | depth d (along the approach) | walk | run | phase |
|---|---|---|---|---|---|
| `hop_over` | 0.15–0.45 | ≤ 0.50 | step over | hurdle stride | 3 |
| `vault` | 0.45–0.85 (design 0.65), or 0.15–0.45 when 0.5 < d ≤ 0.9 | ≤ 0.90 | **step vault** (hands + one foot on top) | **speed vault** (one hand, legs pass to one side) | **1** |
| `vault_hi` | 0.85–1.15 (design 1.0) | ≤ 0.90 | step vault | speed vault | 2 |
| not vaultable | > 1.15, or d > 0.90 | | blocked (a kong vault for 0.9–1.6 m depth at run: future) | | |

For rocks (half ellipsoids) h and d are the **local crest height and chord along BB's actual line**,
computed when the move fires (section 2.1). Approaching a rock off-centre therefore meets a lower,
shorter obstacle, as in reality.

### 1.4 Never parkour

Tree trunks, water (no landing in water or the pond), slopes, the level rim (0.35 m band), faces not
within ±10° of a cardinal direction, any landing corridor that is not clear (section 2.1), and any
up-height outside the palette.

### 1.5 Worth doing first

Phase 1 = **drops (walk + run), vault 0.65 (walk + run), climb 1.6 (walk + run)**. These cover the
user's four items on the current map: the 0.8 m ledge and the 1.6 m plateau for drops, the plateau for the
climb, rocks for the vault. Phase 2 = mantle 0.8 (the ledge ↔ plateau step) and vault 1.0. Phase 3 =
step-up, hop-over, climb 2.4, hang-drop, roll.

---

## 2. Level analysis and the traversal bake

### 2.1 Algorithm (`examples/map/parkour.py`, called by `play.py build`; prototype = `probe_edges.py`)

Ray-marching the 0.25 m terrain grid (`probe_terrain.py`) was tried first and rejected. It sees pond banks as
steps, reads the side of a round rock as a short low obstacle, and duplicates every edge 8 ways. The
level is analytic, so use the elements:

1. **Faces.** For every `plateau` and `ramp`, take its 4 sides (respecting `rot`). Cut each side into
   0.25 m pieces. For each piece, read `level.height` 0.30 m inside and outside; skip it if |Δ| ≤ 0.15. Top =
   higher side, `n` = normal from top over the lip. **Dedupe** pieces with the same position (±5 cm) and
   normal: a face shared by two elements (ledge ↔ plateau at x = 6) appears twice in the prototype.
2. **Thin plateaus** (smaller side ≤ 1.2 m, or a standable top shorter than 0.6 m) are *obstacles* across
   their thin axis (`probe_walls.py`).
3. **Classify** each piece with 1.3: `down` from the top side, `up` from the low side. Up only if the lip is
   level, and only in a palette band. Mark sloped lips.
4. **Corridors.** For each piece and variant, sample a corridor of ±0.30 m lateral on the walk grid. Every
   point must be walkable and at the expected level ±0.15 m:
   * walk drop: top from −0.60 to −0.30 m (stand), bottom +0.40 … +1.10 m (land, settle);
   * run drop: top −4.0 … −0.30 m (run-up, regulation), bottom +0.6 … (max x_land for Δ, 1.25 m
     take-off window) + 1.6 m step-out;
   * walk up: bottom +0.35 … +0.90 m, top −0.40 … −1.00 m; run up: bottom to +4.5 m, top to −2.0 m;
   * no tree trunk within 0.4 m of the corridor centre line.
   This **trims ends near corners** automatically: 0.5 m at each convex corner in the probe, more where a
   neighbour wall stands.
5. **Merge** consecutive pieces with equal (class, direction, facing, walk-ok, run-ok, sloped) into segments.
   Store Δ as [min, max] over the segment (ramp sides vary).
6. **Rocks** are exported as ellipses (`at`, semi-axes, rot, base height, h). The page evaluates the
   crest height and chord along BB's line at fire time:
   `h_eff = h · sqrt(1 − (l / r_lat)²)`, where `l` is the lateral offset from the centre line along the
   cardinal and `r_lat` is the semi-axis across. Chord depth comes from the ellipse. Landing and run-up are
   checked at run time with ~20 walk-grid lookups. (The bake pre-computes nothing per lane; this avoids
   making the player line up within ±0.15 m.)
7. **No-trap check.** Build a graph of walk-connected regions (`scipy.ndimage.label` on the grid) linked by
   the parkour segments enabled in the current phase. Warn if a region can be entered but not left.
   Example: the proposed watchtower is left by its 0.8 m drop to the plateau, while its 2.4 m drops are
   refused in phase 1.
8. **Stop lines.** Every face with Δ > 0.15 (parkour or not) gets a stop line 0.50 m from the lip on the
   side(s) BB can stand on. These are full face length, not trimmed. Rocks get a run-time stop distance of
   0.50 m from the near chord point along BB's line. 0.50 = guard front toe 0.435 m + 6 cm. Today BB stops
   at the walk-grid band (0.25 m), so in the idle guard its left toe overhangs a cliff lip by ~0.18 m:
   a visible existing bug this fixes. **[measured]**
9. **Warnings** (Korean, like `validate_layout`): "plateau 'x' 높이 1.0 m는 표준 높이(0.8/1.2 ±0.15)가 아니어서
   벽으로 막힙니다", "벽 'w' 앞 착지 공간이 0.4 m뿐이라 달리기 버전이 꺼집니다", "갇히는 곳: …".

### 2.2 Data (manifest `parkour` section)

```jsonc
"parkour": {
  "version": 1,
  "classes": {"climb": {"dir": "up", "design": 1.6, "min": 1.45, "max": 1.75, "walk": "climbW", "run": "climbR"}, ...},
  "drops":   [{"max": 1.0, "walk": "dropW_step", "run": "dropR"}, {"max": 2.2, "walk": "dropW_sit", "run": "dropR", "run_max": 1.8}, ...],
  "landings": {"walk": [{"vmax": 3.6, "seg": "landW_soft"}, {"vmax": 99, "seg": "landW_deep"}],
               "run":  [{"vmax": 4.2, "seg": "landR_run_{lead}"}, {"vmax": 99, "seg": "landR_absorb"}]},
  "edges": [{"id": 12, "cls": "big_drop", "dir": "down", "facing": 90, "a": [6.62, -4.0], "b": [10.38, -4.0],
             "top": 1.6, "bot": 0.0, "dh": [1.6, 1.6], "walk": true, "run": true, "sloped": false}, ...],
  "stops": [{"a": [...], "b": [...], "n": [0, 1], "d": 0.5}, ...],        // one per side of every face with Δ > 0.15
  "rocks": [{"at": [-2.2, 1.3], "ab": [0.4, 0.35], "rot": 60, "base": 0.0, "h": 0.6}, ...],
  "sun_shift_px_per_m": [-21.5, 26.1],                                     // see 4.3
  "tuning": {"stop": 0.5, "confirm": {...}, "tol_deg": {...}}              // section 5 constants
}
```

Animation entries for parkour use new kinds and a facing subset. `play.check` must accept
`facings` per anim:

```jsonc
"pk_climbW_a": {"kind": "pk_clip", "facings": [0, 90, 180, 270], "frames": [[...], ...4],
                "frame_of": "origin",                 // root track relative to O (edge) or "start" (BB at fire)
                "root":   [[fwd, left, up], ...],      // pelvis, metres, per frame
                "anchor": [[a, w, gnd], ...],          // anchor height (m, rel. to the TOP level), bottom-follow weight, support level 0 top / 1 bottom
                "contact": [[footL, footR, handL, handR], ...], "v_out": [fwd, up], "fps_src": [60, 30]},
"pk_fallW": {"kind": "pk_air", "facings": [...], "frames": [[6 ids], ...], "anchor_drop": 1.10}
```

### 2.3 What the probe finds on the current `layout.json` (`current_edges.json`, `current_edges.png`)

| where | class (walk / run) | notes |
|---|---|---|
| plateau 1.6 m, N face z = −14, x 6.6–19.4 | big drop + climb 1.6, both ✓; run ✗ on two 1.5 m strips near trees (17, −12), (9, −11) | run-up corridors on top cross tree trunks |
| plateau S face z = −4, x 6.6–10.4 and 15.6–19.4 (either side of the ramp) | big drop + climb 1.6, walk ✓ run ✓ (x 17.6–19.4 walk only) | rock (19, 6) is in the long run-up |
| plateau E face x = 20, z −13.4…−4.6 | big drop walk ✓ (run ✓ on 3 strips); climb from the east walk ✓, run ✗ | run-up/landing near the map rim and rock (18.5, −7) on top |
| plateau W face x = 6, z −7.4…−4.6 (south of the ledge) | big drop + climb, walk ✓ run ✓ | |
| plateau ↔ ledge, x = 6, z −13.4…−8.6 | drop 0.8 (low) walk ✓ run ✗; **mantle 0.8** up walk ✓ run ✗ | ledge is 3 m wide: no run-up. Mantle is phase 2: phase 1 reaches the ledge only by dropping |
| ledge 0.8 m (x 3–6, z −14…−8): W face x = 3, N z = −14, S z = −8 | low drop + mantle 0.8; walk ✓, run ✓ on the 2 m N/S strips | |
| ramp sides x = 11 and 15, z −4…+1 | drop, continuous 0.2 → 1.56 m (step-down, low, big), **walk only** | sloped lips: no up-classes (the probe shows their palette strips only to show the problem). Ramp is 4 m wide: no run-up across it |
| rock (−2.2, 1.3) 0.8 × 0.6 × 0.7, h 0.60, chord 0.72–0.77 | **vault**, walk ✓ all 4 directions, run ✓ N/S | the only cleanly vaultable rock |
| rock (−6.5, 5.5) 0.9 × 0.5 × 0.8, h 0.50, chord 0.81–0.89 | vault, walk ✓ from the east only | pond / path neighbours block the other corridors |
| rocks h 1.1/1.0/0.8 with chords 1.07–1.55 m; rocks h 1.2/1.9/2.6 | not vaultable (too deep / too high) | |
| pond banks | none | slopes (smoothstep bank, max slope 0.66: grid-blocked but not an edge) |

### 2.4 Test course — `parkour_course.json` (separate map, 64 × 40 m) — recommended

Put the course in **its own layout** and build it with the existing options:
`graybox.py build --density 3 --layout examples/map/parkour_course.json -o out/map_45x3_pk` then
`play.py build --bake out/map_45x3_pk -o out/play_pk`. This leaves the main build's size and audits alone.
(Merging it into `layout.json` would mean growing `size` from [48, 40] to about [48, 72]. Coordinates are
centred, so the map grows on both sides: +80 % level bake, about +0.7 MB.)

Contents (47 elements; `validate_layout` → no problems; probe result in `course_probe.txt`, picture `course_edges.png`):

| row | elements | tests |
|---|---|---|
| 1, z = −10 | **tower stair**: five 3 × 8 m towers side by side, 0.8 / 1.6 / 2.4 / 3.2 / 4.0 m | N/S ends: drops 0.8, 1.6, 2.4, 3.2, 4.0 (refuse) with 8 m run-up on top; climbs 0.8 (mantle), 1.6, 2.4, walls 3.2/4.0 from the ground (5 m run-up); mantle 0.8 between neighbours |
| 1 | **drop ramp** 16 × 2.5 m, 0 → 4.0 m westwards | its two sides are every drop height: x(Δ) = 4 − 4Δ. Boundaries 0.15 / 0.50 / 1.00 / 1.80 / 2.20 / 3.60 sit at known x; west end = 4.0 m refuse |
| 1 | **piers** 2.5 × 9 m at 1.79 and 1.81 m | run-drop phase-1 limit: run ✓ at 1.79, run ✗ at 1.81 (probe confirms) |
| 1 | **rocks** h/chord 0.6/0.8, 1.0/0.6–0.8, 0.7/0.88, 0.7/0.92, 0.4/0.5 | vault, vault_hi, depth limit ✓ at 0.88 / ✗ at 0.92, hop_over |
| 2, z = 0.75 | **20 boxes** 1.4 × 1.5 m: 0.24 0.26 0.54 0.56 0.64 0.66 0.94 0.96 1.04 1.06 1.34 1.36 1.44 1.46 1.74 1.76 2.24 2.26 2.54 2.56 | just under/over every up band: the probe gives exactly off/step/step/off/off/mantle/mantle/off/off/mantle_hi/mantle_hi/off/off/climb/climb/off/off/climb_hi/climb_hi/wall |
| 3, z = 9 | **13 walls** 2 m long, 0.4 m deep: 0.24 0.26 0.40 0.44 0.46 0.70 0.84 0.86 1.00 1.14 1.16, plus 0.70 m blocks 0.88 and 0.92 deep | hop / vault / vault_hi / not-vaultable and the depth limit. Run-ups: 7 m north, 9 m south |

The probe shows one design point to keep: on the 1.4 m boxes only a 0.25–0.5 m strip in the middle passes the
±0.3 m corridor, so they are walk-only threshold tests. Run tests use the towers, piers and walls.

### 2.5 Minimal additions to the main `layout.json` (`layout_plus.json`, validates)

```json
{"type": "plateau", "name": "fence",      "at": [-8.5, 3.1],  "size": [0.4, 2.6], "height": 0.65, "rot": 0},
{"type": "plateau", "name": "watchtower", "at": [17, -15.5],  "size": [3, 3],     "height": 2.4,  "rot": 0}
```

* `fence` sits across the main path west of the start: a clean vault 0.65 (`probe_walls.py`: vault). Players
  can still walk around it (the path is 1.8 m wide; the fence is 2.6 m long).
* `watchtower` touches the plateau's north face: mantle 0.8 from the plateau top, climb 2.4 from the E/W
  meadow (phase 3), and 2.4 m drops (phase 3; refused in phase 1, with the 0.8 m drop back to the plateau
  as the way out).
* The 1.6 m plateau, the 0.8 m ledge, the ramp sides and rock (−2.2, 1.3) already cover phase 1.

---

## 3. Motion design

### 3.1 Common machinery (`examples/soldier/parkour_motion.py`; `moves.py` only imports it)

* **Synthesis**: procedural keyframes, like the walk and run. Joint-angle key poses at key frames, quintic
  in-betweens (slerp of local rotations, smootherstep weights). Contacts are enforced by IK afterwards:
  * feet: `motion.leg_ik` / `pin_legs` as in transitions;
  * **hands: a new two-bone arm IK** (shoulder–elbow–wrist; elbow pole chosen per phase: down-back for
    support, out-back for pull) with the palm frame aligned to the surface. Mitten fingers come from one
    grip scalar: lip hook 0.6, press 0.2, ground touch 0.0, guard as the one-two (≈ 1). Grip changes
    ≤ 0.1 per frame.
* **Root in flight from physics**: in every frame with no contact, solve the pelvis so that the
  **whole-body centre of mass** (de Leva masses, `motion.com_of`) follows the parabola from the take-off
  state (same fixed-point step the walk balance uses). Horizontal CoM speed is constant. Hold whole-body
  angular momentum roughly constant: no mid-air "swimming" rotations; the roll is phase 3.
* **Segments** join at identical poses (cut ≤ 4°, pelvis jump ≤ 1 cm, CoM velocity jump ≤ 0.3 m/s).
* **Frame of reference**: `frame_of: "start"` segments are relative to where BB stood or touched down;
  `"origin"` segments are relative to O = the lip point on BB's line (edges) or the near face point
  (obstacles), at the top level.
* **Anchor and level-follow** (the key rendering contract, section 4): per frame `anchor = [a, w, gnd]`.
  World anchor height = `h_top + a − w·(Δ_actual − Δ_design)`. `w = 0` means the pose follows the top level
  (hands on lip, feet on the wall: the wall belongs to the top), `w = 1` means it follows the bottom. `w`
  may ramp from 0 to 1 only across frames with no contact; that is where height tolerance (±0.15 m) goes.
  The rule: anchor plane ≤ lowest body point − 1 cm; the anchor sits on the support ground, or on a virtual
  plane when the feet hang below the lip.
* **Page-timed flights** (`pk_air`): N pose frames (6 by default) picked by flight fraction u = t/T.
  The page computes x(t), y(t) exactly and places the anchor at `pelvis_y − anchor_drop` (1.10 m).
* **Authoring rate**: fast parts (take-off, flight, catch, impact) at 60 fps; slow parts (sitting, rising,
  pulling, settling) authored at 30 fps and shown twice. The page already shows a clip frame until its
  time has passed, so a 30 fps segment just lists each frame twice and costs half the atlas.
* **Lead foot** for run moves: entry on the run touchdown of L (phase 0) or R (phase 0.5) → `…_L` / `…_R`
  heads. Shared after the first point where the legs can converge.
* **Entry from walk** never happens directly: walk → stop at the stop line → idle → move. This keeps walk
  moves independent of the walk loop's length, which another agent is changing (48 → 60/64 frames).
  **Exit**: walk moves end on idle frame 1 (guard); the existing `start` clip takes over if input is held.
  Run moves end entering the run loop at a stated phase at 3.75 m/s, so the existing r2w/stop chain works
  when input is released.

### 3.2 Clips (O = origin; frames at 60 fps from the fire frame; "→" = page-timed flight)

**`dropW_step`** (walk, Δ 0.15–1.00; anchor 0.50 m behind the lip; `frame_of` origin)

| frames | what | contacts | anchor |
|---|---|---|---|
| 0–17 | guard → hands down to the sides (grip 1 → 0.3); weight onto the front (left) foot; pelvis forward 0.25 m, down 5 cm | both feet | top, w 0 |
| 18–25 | right foot swings out over the lip; left knee 35° → push; arms forward to shoulder height; toe-off at 25, v_out (0.9 fwd, +0.4 up) m/s | left foot (ball ≥ 3 cm behind the lip) | virtual top − 0.15 (right foot below the lip), w 0 |
| → `fallW` | legs come together and reach down (knees 20°, ankles pointed 30°), arms out 60° | none | pelvis − 1.10 |
| → landing | `landW_soft` / `landW_deep` by impact speed | | bottom, w 1 |

Flight 0.30 s (Δ 0.3) to 0.50 s (Δ 1.0). CoM lands 0.17–0.35 m past the lip (`ballistics.py`).

**`dropW_sit`** (walk, Δ 1.00–2.20; 72 authored frames, 42 distinct)

| frames | what | contacts |
|---|---|---|
| 0–29 (30 fps) | crouch to a deep squat facing the drop; hands reach the top beside the feet | feet, then hands |
| 30–59 (30 fps) | sit down: buttocks on the top 5 cm behind the lip, legs swing over and hang (knees 90° → 30°), hands beside the hips (wrist extension ≤ 70°, needs the rig's "human" limit set) | hands + seat on top; anchor virtual top − 0.70 |
| 60–71 | lean forward, push with hands, slide off; release at 71, v_out (0.6, +0.3) | hands until 71 |
| → `fallSit` | seated → legs extend, arms lift off the lip | none |
| → landing | `landW_deep` (soft below Δ ≈ 1.2 m) | |

Fall of the feet ≈ Δ − 0.55 m → 2.0–5.2 m/s.

**`landW_soft`** (36 f → 25 distinct) — touchdown on the balls of both feet (heels 3 cm up, left 0.15 m
ahead, stance 0.25 m wide, knees 25°); heels down by 4; CoM down 0.20 m by 8 (≈ 3 g); hold to 14; rise
14–35 at 30 fps into the guard. The right foot steps back 0.3 m into the guard stance during 20–32. Ends
on idle frame 1. Horizontal speed dies within 10 frames (≤ 5 cm). Feet pinned throughout.

**`landW_deep`** (54 f → 40 distinct) — touchdown as above. CoM down 0.35–0.50 m by frame 12: knee ~115°,
hip ~100°, trunk forward from the hips. **Heels stay up** (the rig's ankle allows only 20° dorsiflexion).
Hands touch the ground in front at 10–20 (grip 0). Rise 20–54 into the guard.

**`dropR_L` / `dropR_R`** (run, Δ 0.15–1.80; 14 f each; `frame_of` start) — the stance of the entry foot
as in the run loop. Knee flexes 10° more at mid-stance, swing leg drives forward, arms wider. Toe-off at
13, v_out (3.4, +0.9). Fires on the **last touchdown whose stance foot will be ≥ 0.05 m behind the lip**;
any take-off distance within that 1.25 m step works because the flight is computed. **`fallR_L/R`** (6
each): first 30 % as run flight, then both legs swing forward and down, arms out. Landings:

* **`landR_run_L/R`** (20 f, v ≤ 4.2): one-foot landing into a run stance with 55° knee (run's own ~40°),
  exits into the run loop at that foot's stance phase + 20/40.
* **`landR_absorb`** (36 f, v 4.2–6.1): two-foot landing, CoM down 0.35–0.50 m by 10 (hands near the
  ground above 5.6 m/s). Left foot steps out 14–26, accelerating at ≈ 5.6 m/s² back to 3.75 m/s. Exits at
  run phase 0.

Landing x varies by up to 1.25 m (take-off window) + Δ effect (run-off lands 0.9–2.0 m past the lip for Δ
0.3–1.6). The bake's corridor covers the whole range.

**`vaultW`** (walk step vault, design 0.65, accepts 0.45–0.85; anchor 0.50 m from the near face; 56 distinct)

| frames | what | contacts | w |
|---|---|---|---|
| 0–14 | left foot steps to 0.20 m from the face, arms forward | feet | 1 |
| 15–24 | both hands on top 0.15 m past the near face (grip 0.2) | feet + hands | split 0.5 (≤ ±0.1 m error, ≈ 2 px) |
| 24–36 | right foot steps up onto the top between the hands | hands + right foot on top | 0 |
| 36–50 | weight over hands and foot, left leg swings over, push; release at 50, v_out (v_x, +0.6) | top | 0 |
| → `fallV` (6) | legs come together, reach down | none | ramp 0 → 1 |
| → `landW_soft` | (impact from 0.65 m ≈ 3.0 m/s) | | 1 |

The page picks v_x in [0.8, 1.8] m/s so the flight clears the far face + 0.3 m. The bake rejects
obstacles needing more (depth ≤ 0.9 always fits).

**`vaultR_L/R`** (run speed vault; 64 distinct over both leads) — head 14 f (touchdown regulated so the take-off foot
plants ≈ 1.0 m before the face; v_out (3.3, +1.2)) → `vairR` bridge (4 frames, page-timed, see 5.4) →
**contact 8 f** (`frame_of` origin, w 0): the hand opposite the take-off foot plants 0.15 m past the
near face, hips rise and turn ~60° toward the hand side, legs tucked to the other side. Release, v_out
(3.0, +0.5) → `vairR2` (6) → `landR_run_*` → run. Body yaw is rendered inside the sprite; the facing stays
the edge normal.

**`climbW`** (walk, design 1.6, accepts 1.45–1.75; anchor 0.50 m from the wall; 144 authored, ~96 distinct)

| frames | what | contacts | w |
|---|---|---|---|
| 0–17 | left foot steps to 0.30 m from the wall; arms down-back; squat (pelvis −0.15) | feet | 1 |
| 18–25 | push both feet, arms swing up; take-off at 25, v_out (0.3, +2.0) (CoM +0.20 m) | feet | 1 |
| 26–33 | flight, hands reach (fixed frames, not page-timed) | none | **ramp 1 → 0** (absorbs ±0.15 m: ≤ 1.9 cm/frame) |
| 34–47 | **catch**: both hands on lip (grip 0.6); right foot on the wall 1.0 m below the lip (36), left 0.9 m (40); "cat": hips 0.45 m off the wall, knees ~90°, elbows give 30° | hands + feet on wall | 0 |
| 48–71 (30 fps) | legs drive, arms pull: hips rise 0.55 m to the lip level, elbows ~120° | same | 0 |
| 72–95 (30 fps) | press to straight arms (support), hips lip + 0.10, **right knee onto the lip** (kneel, not foot: hip flexion limit 120°) | hands + knee | 0 |
| 96–119 (30 fps) | left foot up, stand; anchor ref switches to the top when the left foot takes weight (~106) | top | 0 |
| 120–143 (30 fps) | one step forward 0.35 m, settle into guard = idle frame 1 | top | 0 |

**`climbR_L/R`** (run, 1.6; ~142 distinct over both leads) — head 14 f (take-off foot plants ≈ 1.0 m from
the wall; v_out (2.8, +2.6)) → bridge 4 → **wall-step** 8 f (the other foot plants on the wall at 0.6 m;
bottom-tied, w 1; push up, CoM v_y +2.5 m/s) → fixed flight 6 f (w ramp 1 → 0) → **catch** without a cat
pause, momentum carries the hips up: pull + press 0–30, knee/foot on the lip 30–42 (legs converge to a
lead-free pose by catch + 12, rest shared) → stand and run out 42–66 → run loop at phase 0.

**Phase 2/3 sketches.** `mantleW` (~60 distinct): hands on lip, hop (6 airborne frames carry the ±0.15),
press, knee, stand. `mantleR` (~92): plant 0.5 m from the wall, hands + lead foot onto the lip, run on.
`vault_hi`: as vault with v_out +0.3 m/s up. `dropW_hang`: crouch, turn 180° in-sprite, kneel, hands on
the lip, lower legs over, hang (w 0), release (page-timed fall of Δ − 2.2), land; **ends facing the wall**
(the page sets the facing to normal + 180). `rollR`: two-foot touch, diagonal shoulder roll 0.6 s, run out
(see 3.5).

### 3.3 Joining clips

| cut | how | target (existing standard) |
|---|---|---|
| idle (any frame) → walk move frame 0 | like `start` (the move begins from the guard) | ≤ 2–4° |
| run loop entry frame → run head frame 0 | entry on touchdown phases 0 / 0.5 only | ≤ 12.8° (one run frame) |
| head → flight → landing | equal poses at the joins; CoM state carried exactly | ≤ 4°, pelvis ≤ 1 cm |
| landing → idle frame 1 / run loop phase e | pose equals the target frame | ≤ 4° / ≤ 12.8° |

### 3.4 QC (extend `qc.py` and `moves.report`; each a test)

* Planted foot slide ≤ 2.0 mm/frame (transitions today: ≤ 1.6; quick stops ≤ 2.0).
* Hand on lip: slide ≤ 2 mm/frame; knuckle line 0 … +2 cm above the top; no mitten point > 1 cm inside the
  face or top.
* Foot on wall: sole ≤ 1 cm from the wall plane; slide ≤ 3 mm/frame.
* Flight frames (no contact), composed at the design height: CoM vertical acceleration −9.81 ± 0.3 m/s²;
  horizontal CoM speed constant ± 0.05 m/s.
* Contact phases with feet (and hands on a top) as supports: ZMP inside the support polygon, margin
  ≥ −3 cm (`qc.ZMP_TOL`). Hanging/pulling phases (hands above the CoM): skip ZMP. Instead the hand load
  m(g + a_y) ≤ 1.6 × body weight when only hands hold, and a pull lasts ≥ 0.25 s per 0.5 m of rise.
* Landings: average CoM deceleration ≤ 3.5 g, peak ≤ 5 g (finite differences, Savitzky–Golay as in qc.py).
* Joint jump between displayed frames ≤ 13° at every cut; inside clips ≤ 15° except take-off arm swings
  ≤ 20° (flagged, listed).
* `qc.jerk`: no spikes away from contact events (±2 frames).
* `rig.check_limits(limit_set="human") == []` every frame.
* Self-intersection: the existing mesh/elbow-clearance audit (`import_pose.mesh_checks`) on every frame.
  Hands through the chest is the risk in the press.
* Body vs level: bone capsules never > 2 cm inside the design obstacle/plateau box.
* Anchor rule (lowest body point ≥ anchor − 1 cm) and the sprite window never touched (`crop_frame`
  already raises).

### 3.5 Rig-limit risks (`rig.LIMITS`, measured)

| joint / limit | where it bites | plan |
|---|---|---|
| wrist extension 30° (default) / 70° ("human" set) | flat-palm press and sit-drop hands need ~90° | use the "human" set (as the one-two does), lean the forearm 20°, hook the fingers over the lip edge (grip 0.5) |
| hip flexion 120° | foot onto a chest-high lip | kneel onto the lip, then stand |
| ankle dorsiflexion 20° | deep landings with heels down | land and absorb on the balls of the feet, heels up (normal in parkour) |
| trunk flexion 25° (waist turntable), neck 20° + head 25° | rolls, 4-point landings | 4-point: flex at the hips; **roll postponed**: it would look like a stiff log |
| shoulder flexion 170° | full hang | fine: arms 10° short of vertical, body hangs slightly off the wall |
| shoulder extension 50° | sit-drop push, end of a mantle press | hands beside, not behind, the hips |
| mitten (no fingers) | gripping | the grip scalar is enough at 48 px |

---

## 4. Rendering and compositing

### 4.1 Anchor

A sprite frame is drawn relative to its anchor (`ox`, `oy`) and its depth offsets are relative to the
anchor's depth, exactly as now. The difference: today the anchor is always `(S.x, heightAt(S.x, S.z),
S.z)`. For parkour frames it is `(anchor_x, anchor_y, anchor_z)`:

* `anchor_xz` = O + fwd·n + left·t from the frame's root track (`frame_of`), set **absolutely** every frame,
  not by `tryMove`, so there is no drift and no wall-sliding mid-move. The bake guarantees the corridor.
* `anchor_y` = `h_top + a − w·(Δ_actual − Δ_design)` for clip frames, and `pelvis_y − 1.10` for page-timed
  flight frames. `h_top` and `Δ_actual` come from the edge record. Do **not** use `heightAt` near a lip:
  its bilinear blend smears the cliff over one 0.25 m cell.

`play.py` renders each parkour frame with `strip_root` generalised: subtract the anchor's design position
(x, y, z) instead of only (x, z). The sprite stage is still the flat meadow at the anchor plane. The rule
"anchor ≤ lowest body point" keeps the body above that meadow, so it is never clipped.
`SpriteRenderer.AY` (126 px at ×3) covers kneeling on a 2.4 m lip (≈ 80 px above the anchor). Let
`crop_frame`'s edge check decide whether a later move needs 150.

### 4.2 Occlusion (no change to the rule, two inputs change)

Per-pixel depth already does the right thing:

* **north-face climb** (BB behind the plateau): the plateau hides BB until the head clears the lip;
* **south face**: BB in front of the lit-bounce wall;
* **E/W faces**: seen edge-on (they have no screen area); BB is beside them;
* **palm on the top surface**: nearer than the surface behind it, so drawn;
* **fingers over the edge**: in front of the face, so drawn.

Two changes:

* `GROUND_NEAR`'s foot height becomes the frame's **support level** (`gnd`: top or bottom). Otherwise feet
  standing on a lip while the anchor is still the bottom (w = 1) would lose the ground allowance and
  flicker.
* `BIAS` 0.15 for objects stays.

Level design note: a 4 m tower hides 4 m of ground behind it (README: h × 1.0 at 45°), so a BB climbing a
north face is invisible for ~1 s. Prefer south/E/W faces for showcase climbs.

### 4.3 Shadow

The baked self-shadow lies on the anchor plane. In flight that plane can be > 1 m from any real ground,
and the shadow is 0.63 m sideways per metre of height (sun altitude 57.7°). So:

1. **Separate rectangle.** For parkour frames whose anchor is > 0.3 m below the lowest body point, store the
   shadow mask as a separate atlas rectangle (manifest frame gets `[sx, sy, sw, sh, sox, soy]`). Combined
   crops would be mostly empty: a body 3 m up throws its shadow ~70 px away.
2. **Re-projection** in the page. For each shadow pixel p (on the anchor plane, height y_a), read the level
   height h(p) from the level depth (`UY` row, already there). With δ = y_a − h(p), move to
   q = p + δ·**(−21.5, +26.1) px/m**. Iterate once more with h(q), then darken q if it is ground, lit, and
   its depth matches the point's depth (±0.35 units, as now). The px/m vector is derived from
   `graybox.sun_direction` (0.531, 0.845, −0.066) and the camera matrix. The ground shift is
   (−0.628, +0.078) m per metre of drop, and the lower ground appears 24.2 px/m lower on screen.
   `play.py` exports the vector as `sun_shift_px_per_m`.
3. The figure canvas becomes the union of body box and shadow box. FIGW/FIGH come from both.
   Measure the frame time again: at most ~90 × 110 px instead of 78 × 69.

Cliff faces receive no BB shadow (as today: only ground pixels do). Whole-body shade still comes from
`sunAt` of the support ground under the pelvis. It can pop the frame the support level changes; walking
into shade pops today too.

### 4.4 Camera

Follow `project(pelvis_x, y_cam, pelvis_z)` with `y_cam` = pelvis height − 0.9625 m, low-passed vertically
(τ = 0.25 s; dead zone ±0.25 m so vaults do not bob the view). The existing horizontal lag and 0.75 px
hysteresis stay. The pelvis is continuous even where the anchor switches planes, so there is no camera jump.
Outside parkour the target equals today's anchor (standing pelvis − 0.9625 = ground). A 1.6 m drop moves
the view 39 px over ~0.5 s. The lag clamp (0.3 × view) is never reached.

---

## 5. Page logic

### 5.1 State additions

```text
S.pk = null | {move, seg, segIdx, t, k, O:[x,z], n, top, dAct, lead, flight:{x0,y0,vx,vy,T}, land:{...}}
S.arm = null | {edge, kind:"walk"|"run", push:0, plan:{td, corr, perAir}}   // before firing
```

`update()` order: if `S.pk`, advance the move (input is ignored except to choose the exit at the end).
Else run today's logic plus edge handling (5.2–5.4). `requestAction()` returns at once while `S.pk`
(J ignored, not queued). `turnTowards` is skipped while `S.pk`.

### 5.2 Stop lines and the careful (walk) trigger

* `canStep` also refuses a step that crosses a stop line (point-segment distance < d, moving inward). The
  existing axis-sliding in `tryMove` then slides BB along it.
* Walking into a stop line, BB stops properly. While blocked by a stop line with input still pointing
  inward, the goal becomes idle and the existing "blocked: leave from the nearest entry" path plays
  `stopA`/`stopB`. Today, pushing into a wall freezes the walk pose mid-stride, because the gait only
  advances with distance covered.
* In idle at a stop line (anchor within 3 cm of it), a **push timer** accumulates while
  |input| ≥ 0.5 (keys = 1) and the input is within the tolerance of the edge normal. When the input leaves,
  the timer decays at twice the rate.

  | class | tolerance | push time to fire |
  |---|---|---|
  | up / vault | ±50° | 0.12 s |
  | drop ≤ 1.0 m | ±30° | 0.25 s |
  | drop 1.0–2.2 m | ±30° | 0.45 s |
  | drop 2.2–3.6 m (phase 3) | ±30° | 0.60 s |

  The ±30° for drops means a diagonal push (45° off) along a cliff slides along it and never drops.
* On fire: facing := edge normal. It is applied even when 45° off: one 45° pop, as normal turning does
  every 50 ms. If 90° or more off, wait until `turnTowards` has turned BB.
* HUD while pushing: "낙하 1.6 m — 계속 밀기", "오르기 1.6 m"; refused: "너무 높아요 (4.0 m)",
  "표준 높이가 아니에요 (1.0 m)". Plain text in the existing HUD line; no new sprites.

### 5.3 The dynamic (run) trigger

* **Arming** needs all of these:
  * `S.anim === "run"` (not during a transition);
  * |input| ≥ 0.8 (stick) or Shift;
  * input within ±30° (drops) / ±40° (others) of the normal for ≥ 0.25 s;
  * the edge's `run` flag, and Δ within the run limits;
  * for up / vault, a feasible regulation plan (5.4).

  Otherwise BB meets the stop line and the careful rules apply, which is a natural "too short run-up"
  fallback.
* **Drops**: fire on the last run touchdown (phase 0 → `_L`, 0.5 → `_R`) whose stance foot will be
  0.05–1.30 m before the lip. No regulation is needed: the flight is computed.
* **Up / vault**: fire on the planned touchdown (5.4).
* Facing snaps to the normal at fire. After the move, the run continues in the input direction.

### 5.4 Run approach regulation (no foot slide)

Real runners adjust their last 2–4 strides to hit a take-off spot [practice: long-jump approach
regulation]. Here, adjust only while airborne. From the arming moment (≤ 5 m out), predict the touchdowns
(every 1.25 m, alternating L/R). Choose the one, either lead, whose take-off distance error e to the move's
design take-off is smallest: |e| ≤ 0.625 m.

* Spread e over the remaining **airborne frames** of the run loop (6 per step), at most ±25 % extra travel
  per airborne frame (±1.6 cm/frame). Three steps give ±0.28 m.
* Put the rest into the page-timed **bridge** between take-off and first obstacle contact (time-stretch
  ±30 %: ±0.35 m).
* If the total capacity is less than |e| (the run started too close), do not arm.

The gait phase keeps following `moved / stride` of the un-stretched travel, so the legs do not change.
Only the anchor moves a little further while the feet are in the air. (`ballistics.py` prints the
capacities.)

### 5.5 Playing a move

* **Clip segments**: frame k from the clip clock (same `shownAt` / LEAD as clips today). Anchor from
  section 4.1. Root track applied absolutely.
* **Flight**: solve T from the take-off state and the landing height (exact: the first time the pelvis
  reaches `h_land + pelvis_touch`). Frame = `floor(N·t/T)`. For drops, the landing segment is chosen when
  the flight starts (impact speed is known then).
* **End**:
  * walk moves → `playLoop("idle", 1, over)`;
  * run moves → `enterGait("run", exit)` (+ the existing r2w/stop if input is gone);
  * hang-drop → facing += 180.

  Assert `walkable(S.x, S.z)` at the end. If not: `nearestWalkable` + an on-screen error in test builds.
* **Collisions**: none checked during the move (the bake did it). Enemies or other dynamic objects later
  need a corridor check at fire time.

### 5.6 Touch

The single stick stays; [원투] stays. "Push" = stick beyond 0.5; run = beyond 0.8 (existing `RUN_AT`). The ±30°
drop tolerance is wider than a thumb's typical wobble (assumption; check on the phone). Keep the push
timer's twice-rate decay so a brief thumb slip does not reset it to zero.

### 5.7 Debug hooks (for tests)

* `bbDebug.state()` gains `pk` (move, seg, k, t), `arm`, `edgeNear`.
* `bbDebug.edges()` returns the baked records.
* `bbDebug.fire(edgeId, variant)` and `bbDebug.pkAnchor()` (anchor xyz, pelvis xyz, camera target).

---

## 6. Budget

### 6.1 Today (measured from `out/play4`)

| item | value |
|---|---|
| distinct frames | 5,366 |
| mean packed area | 2,899 px (53 × 53 incl. the 1 px gap) |
| atlas | 4096 × 3851 = 15.77 Mpx, 98.6 % full (limit 16.78 Mpx = 4096²) |
| sprites (webp + data png) | 9.12 MB, **1.70 KB per distinct frame**; build 10.26 MB |
| render | play4: 1,840 frames in 13 min (4 workers) ≈ 0.42 s per frame wall-clock |

The other agent's walk change (+12 to +16 walk frames × 8 facings, plus re-rendered transitions) will push
the main atlas to the 16.78 Mpx line. **Parkour goes on its own atlas page regardless**:
`sprites_pk.webp` + `sprites_pk_data.png`, manifest frames `[..., page]`. Reuse the other agent's
multi-page format if theirs lands first.

### 6.2 Phase 1 (4 facings)

| segment | authored | distinct / facing |
|---|---|---|
| dropW_step + fallW | 26 + 6 | 32 |
| dropW_sit + fallSit | 72 + 6 | 48 |
| landW_soft / landW_deep | 36 / 54 | 25 / 40 |
| dropR_L/R + fallR_L/R | 28 + 12 | 40 |
| landR_run_L/R / landR_absorb | 40 / 36 | 40 / 36 |
| vaultW + fallV | 50 + 6 | 56 |
| vaultR_L/R (+ bridges) | 64 | 64 |
| climbW | 144 | 96 |
| climbR_L/R | ~170 | 142 |
| **total** | | **≈ 619** |

× 4 facings ≈ **2,480 frames**:

| | |
|---|---|
| area | ≈ 2,700 px each [assumption: taller bodies but no shadow in the box when the shadow is split] → **6.7 Mpx** (page 4096 × ~1,640) |
| bytes | at 1.70–1.80 KB/frame → **+4.2–4.5 MB → build ≈ 14.5–14.8 MB** (+ manifest ≈ +0.15 MB of per-frame metadata) |
| render | ≈ 2,480 × 0.42 s ≈ **18–20 min**; iteration reuses the frame cache |
| iOS memory | the page decodes each atlas to two RGBA arrays: page 2 adds ≈ 54 MB (today ≈ 126 MB). Decode page 2 after first paint |

### 6.3 Phase 2 (+ mantle 0.8 walk/run, vault_hi walk/run)

≈ 270 / facing → +1,080 frames → +1.9 MB → **≈ 16.6 MB, over 15 MB**.

### 6.4 If over — cut in this order

1. Author every slow walk segment at 30 fps (rise to guard, sit, pull): −8 %.
2. `climbR` shares `climbW`'s press-and-stand after the catch (the dynamic climb pauses ~0.3 s): −45/facing.
3. Phase-2 `mantleR` reuses `mantleW` from the hop on (the run version stops for a beat): −50/facing.
4. Data atlas: store depth as a residual from a per-frame plane fit (smoother, packs better; still exact).
   Estimate −20–30 % of the data PNG [assumption: not measured].
5. Not acceptable as cuts: fewer than 4 facings (light and shadow are not mirror-symmetric, so no flipping);
   dropping the L/R run heads (regulation cannot cover ±1.25 m); lossy colour (pixel art must decode exactly).
6. Or raise the budget to ~17 MB (user's call).

---

## 7. Tests, phases, risks

### 7.1 Tests

* **Python** (`tests/test_parkour.py`, no `out/` needed):
  * class table boundaries (each threshold ±0.01);
  * bake on `parkour_course.json`: the row-2 / row-3 / pier / rock expectations listed in 2.4;
  * dedupe of shared faces; corridor trimming at corners; stop lines on every Δ > 0.15 face;
  * no-trap check (a closed pit → warning);
  * manifest/`check()` with facing subsets and page indices;
  * motion QC of 3.4 on every segment, at design and at ±0.15 m (up) / at 0.3, 1.0, 1.8, 3.6 m (drops).
* **Page** (headless Chromium, the small level + red-card sprites, as `test_play_page.py`):
  * stop at a drop edge, toe not over the lip;
  * no fire before the push time; fire after it;
  * a 45° diagonal push slides and never drops;
  * up fires on a diagonal push and snaps the facing;
  * run arming needs ≥ 0.25 s aligned input; a too-short run-up falls back to stop-and-confirm;
  * J during a move is ignored;
  * end position = bake landing ±2 cm and walkable;
  * pelvis/camera continuous (≤ 2 px/frame camera move) across anchor switches;
  * shadow re-projection lands on the lower ground at the expected px;
  * north-face climb hidden until the lip;
  * 60/120/30 Hz frame repeat/skip as today;
  * 4× CPU slowdown frame time (median < 1.5 ms, 95 % < 4 ms) with the bigger figure box.
* **Slow** (real build): every class on `out/play_pk` via `bbDebug.fire`. Contact sheets per move ×
  facing (PIL grid) and GIFs for eyeballing; measured J-free latency from arm to fire.

### 7.2 Phase plan (each step testable on its own; estimates are working days)

| # | step | done when | days |
|---|---|---|---|
| P0 | **Spike**: one hand-made drop (pose keyframes only) rendered in 1 facing; page anchor + shadow split/re-projection + camera on `out/play4` with a debug key | drop looks right over the plateau edge; anchor rule holds | 0.5 |
| P1 | **Bake**: `parkour.py` (from `probe_edges.py`/`probe_walls.py`), manifest section, overlay PNG, warnings, no-trap check; course file added | python tests on course + current layout pass | 1 |
| P2 | **Page skeleton** with stand-in sprites (red cards per segment): stop lines, push timer, arming, regulation, segment player, flight, exits, HUD | page tests pass with stand-ins | 2 |
| P3 | **Motion toolkit**: arm IK, hand/foot/wall pins, CoM-parabola root, segment join checker, qc.py hand supports + new checks, `moves.py report` extended | QC runs on a dummy segment | 2 |
| P4 | **Drops** (walk step/sit, landings, run heads/landings), render 4 facings, page integration | drop tests + QC + contact sheets | 2.5 |
| P5 | **Vault** 0.65 walk/run (walls + rocks with run-time crest/chord) | vault tests | 1.5 |
| P6 | **Climb** 1.6 walk/run | climb tests, occlusion test | 3 |
| P7 | Budget check, iPhone check (memory, touch tolerance), README section (Korean, footnotes) | build ≤ 15 MB, phone OK | 1 |
| | **Phase 1 total** | | **≈ 13.5** |
| P8 | Phase 2: mantle 0.8, vault 1.0 (+ budget cuts) | | 3 |
| P9 | Phase 3: step-up, hop-over, climb 2.4, hang-drop, roll (roll only if the rig gets more trunk curl) | | 5–6 |

### 7.3 Risks

1. **Looks robotic.** Hand-keyed parkour on a stiff rig (trunk 25°, neck 20°) can read as wooden, even at
   48 px. Mitigations: references; the project's video-mocap path (`mocap.py`) for one or two moves.
   Public mocap with parkour exists, but licences vary (some are non-commercial / no-derivatives); check
   before use.
2. **Atlas/iOS.** A second page plus a bigger figure box; coordinate the multi-page format with the other
   agent.
3. **Parallel edits.** `motion.py` (walk period changing now: 48 → 60/64 frames) and `index.html`
   (iPhone touch work). Mitigations: walk moves start from idle; run moves use only run-loop touchdowns
   (40-frame loop, so far unchanged); put the page code in a separate, clearly delimited section with small
   hooks into `update`/`draw`/`canStep`/`follow`.
4. **Palette rule frustrates level-making.** Off-palette heights are walls; the bake warns in Korean.
5. **Feel of auto-trigger.** The push times and tolerances are guesses [assumption]; tune them on the phone.
   Keep them in `tuning`.
6. **Shadow re-projection edge cases** (shadow split between top and bottom across a lip): pixels are
   handled independently, so it splits correctly in principle; verify on the course.
7. **Untested assumptions**: jump height 0.40 / 0.50 m; absorption targets 2.5–3.5 g; frame-area estimate
   2,700 px; 1.7–1.8 KB per frame for parkour frames.

---

## 8. Questions for the user

1. **Standard heights for climbing up.** Is it OK that only 0.35 / 0.8 / 1.2 / 1.6 / 2.4 m (±0.15 m) can be
   climbed (and 0.65 / 1.0 m vaulted), while other heights act as walls? Drops work at any height.
   More heights cost about 0.5–1 MB each.
2. **Size budget.** Phase 1 fits under 15 MB (≈ 14.7 MB). Phase 2 (mantle, high vault) would be ≈ 16.6 MB:
   allow ~17 MB, or accept run versions that briefly pause (cuts 6.4-2/3)?
