"""Design numbers for the parkour clips: flight times, impact speeds, absorption depths, landing distances.
Pure arithmetic (g = 9.81); the inputs marked ASSUMPTION are design choices, not measurements.
    python3 ballistics.py
"""
import math

G = 9.81
FPS = 60
COM_STAND = 0.984   # BB centre of mass over the soles, standing (qc.rig_rest_com, de Leva masses)
COM_TOUCH = 0.93    # ASSUMPTION: CoM height at touchdown (legs nearly straight, toes pointed, arms up a little)
GRIP_REACH = 2.10   # BB knuckle line, arms up to the rig limit, flat feet (probe_rig.py)
GRIP_TIPTOE = 2.16
JUMP_STAND = 0.40   # ASSUMPTION: countermovement jump CoM rise of a fit untrained adult male (0.35-0.45 m typical)
JUMP_RUN1 = 0.50    # ASSUMPTION: one-foot running take-off reach gain


def flight(drop_com, v0y):
    """time until the CoM has fallen drop_com (m) below its take-off height, starting with v0y up."""
    return (v0y + math.sqrt(v0y * v0y + 2 * G * drop_com)) / G


def absorb(v, a_g):
    """CoM travel (m) to stop a vertical speed v (m/s) at an average deceleration of a_g x g (on top of gravity)."""
    return v * v / (2 * a_g * G)


print("DROPS  (CoM at take-off: walk step-off 0.95 m over the lip-top + small hop; run 0.98 m; sit-drop: hips on the lip)")
print(f"{'tech':10s} {'dH':>5s} {'v0x':>4s} {'v0y':>4s} {'t_air':>6s} {'frames':>6s} {'v_imp':>6s} {'x_land':>6s} "
      f"{'abs@2.5g':>8s} {'abs@3.5g':>8s}")
rows = []
for tech, v0x, v0y, com0_over_lip, start_back in (("step-off", 0.9, 0.4, 0.95, 0.10), ("run-off", 3.4, 0.9, 0.98, 0.35),
                                                    ("run-jump", 3.2, 1.6, 0.95, 0.40), ("sit", 0.6, 0.3, 0.12, -0.05),
                                                    ("hang-rel", 0.0, 0.0, -1.10, -0.35)):
    for dH in (0.3, 0.5, 0.8, 1.0, 1.3, 1.6, 2.2, 2.4, 3.0, 3.6):
        if tech == "hang-rel" and dH < 2.2:
            continue
        if tech == "sit" and not (0.9 <= dH <= 2.4):
            continue
        drop = dH + com0_over_lip - COM_TOUCH
        if drop <= 0:
            continue
        t = flight(drop, v0y)
        v = abs(v0y - G * t)
        x = start_back * -1 + v0x * t  # CoM distance past the lip at touchdown (take-off CoM start_back m before the lip)
        print(f"{tech:10s} {dH:5.2f} {v0x:4.1f} {v0y:4.1f} {t:6.3f} {t * FPS:6.1f} {v:6.2f} {x:6.2f} {absorb(v, 2.5):8.2f} {absorb(v, 3.5):8.2f}")

print("\nIMPACT SPEED BINS (vertical): free-fall height h -> v = sqrt(2 g h)")
for h in (0.3, 0.6, 1.0, 1.3, 1.6, 2.0, 2.2, 2.8, 3.0, 3.6):
    print(f"  {h:4.1f} m -> {math.sqrt(2 * G * h):4.2f} m/s")

print("\nCLIMB / JUMP-GRAB (grip at the lip needs the apex grip >= lip + 0.05 m hook margin)")
for lip in (1.2, 1.6, 2.0, 2.4, 2.5, 2.6, 2.8):
    need = lip + 0.05 - GRIP_TIPTOE
    t_up = math.sqrt(2 * max(need, 0) / G)
    v0 = math.sqrt(2 * G * max(need, 0))
    print(f"  lip {lip:3.1f} m: CoM rise needed {max(need, 0):4.2f} m "
          f"({max(need, 0) / JUMP_STAND * 100:3.0f}% of a standing jump, {max(need, 0) / JUMP_RUN1 * 100:3.0f}% of a running one), "
          f"take-off v {v0:4.2f} m/s, rise time {t_up:4.2f} s = {t_up * FPS:4.1f} frames")

print("\nVAULT (speed vault: CoM must clear obstacle top + ~0.35 m (hips sideways over, one hand on top))")
for h in (0.6, 0.7, 0.9, 1.0, 1.1):
    clear = h + 0.35 - COM_STAND  # CoM rise needed above standing CoM
    v0y = math.sqrt(2 * G * max(clear, 0.05))
    t = 2 * v0y / G
    print(f"  h {h:3.1f}: CoM rise {clear:5.2f} m, v0y {v0y:4.2f} m/s, air time (take-off->same height) {t:4.2f} s = {t * FPS:4.1f} f, "
          f"travel at 3.3 m/s {3.3 * t:4.2f} m")

print("\nRUN APPROACH REGULATION (stretch only the airborne frames of the last steps; run: 3.75 m/s, 6 of 20 frames per step airborne)")
air_per_step = 6 / 60 * 3.75
for k in (0.2, 0.3, 0.4):
    for steps in (2, 3, 4):
        print(f"  +-{k * 100:2.0f}% over {steps} steps: +-{k * air_per_step * steps:4.2f} m "
              f"(extra {k * 3.75 / 60 * 1000:4.1f} mm per airborne frame)")
print("  window to cover with ONE lead foot: +-1.25 m; with TWO (L/R touchdown): +-0.625 m")
