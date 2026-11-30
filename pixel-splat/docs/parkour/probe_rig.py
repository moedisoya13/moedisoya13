"""Read-only probe: BB's dimensions (metres) from rig.py, plus reach by forward kinematics."""
import json, math, sys
import numpy as np
import rig
from rig import H, GROUND
M = 1.75 / H
SK = rig.SKELETON
idx = SK.index
def h(p): return (p[1] - GROUND) * M
out = {}
out["stature_m"] = H * M
for k, s in (("shoulder", rig.SHOULDER[1]), ("hip", rig.HIP[1]), ("knee", rig.KNEE[1]), ("ankle", rig.ANKLE[1]),
             ("pelvis_root", rig.PELVIS), ("waist", rig.WAIST), ("eye", rig.EYE), ("chin", rig.CHIN)):
    out[k + "_h_m"] = round(h(s), 4)
out["thigh_m"] = rig.THIGH_LEN * M; out["shin_m"] = rig.SHIN_LEN * M
out["leg_hip_to_sole_m"] = h(rig.HIP[1])
out["foot_len_m"] = rig.FOOT_LEN * M; out["foot_w_m"] = rig.FOOT_W * M
out["shoulder_width_joint_m"] = 2 * rig.SHOULDER_X * H * M
out["hip_width_joint_m"] = 2 * rig.HIP_X * H * M
up = np.linalg.norm(rig.ELBOW[1] - rig.SHOULDER[1]); fo = np.linalg.norm(rig.WRIST[1] - rig.ELBOW[1])
ha = np.linalg.norm(rig.FINGERTIP[1] - rig.WRIST[1]); kn = np.linalg.norm(rig.KNUCKLES[1] - rig.WRIST[1])
out["arm_shoulder_to_fingertip_m"] = (up + fo + ha) * M
out["arm_shoulder_to_knuckle_m"] = (up + fo + kn) * M
# FK: arms straight up (shoulder flexion to the limit), clavicle shrug to its limit
def pose(arm_pitch, clav_roll=0.0, foot_pitch=0.0, toe=0.0):
    rots = {}
    for side, s in rig.SIDES:
        rots["upperarm" + side] = rig.local_rot("upperarm" + side, pitch=arm_pitch, roll=s * 0 if False else 0.0)
        rots["clav" + side] = rig.local_rot("clav" + side, roll=(clav_roll if s > 0 else -clav_roll))
        rots["foot" + side] = rig.local_rot("foot" + side, pitch=foot_pitch)
        rots["toe" + side] = rig.local_rot("toe" + side, pitch=toe)
    for side, s in rig.SIDES:
        rots.update(rig.grip_rots(side, 0.6))
    return rots
def tip_heights(rots, root=np.zeros(3)):
    W = SK.world_mats(rots, root_offset=root)
    res = {}
    for nm, p0 in (("fingertip", rig.FINGERTIP[1]), ("knuckle", rig.KNUCKLES[1]), ("wrist", rig.WRIST[1])):
        bone = "hand" + "L"
        Wm = W[idx[bone]]
        p = Wm[:3, :3] @ p0 + Wm[:3, 3]
        res[nm] = p
    return res
for lab, ap, cr in (("arms_up_170", -170.0, 0.0), ("arms_up_170_shrug20", -170.0, 20.0), ("arms_up_180_check", -180.0, 0.0)):
    r = pose(ap, cr)
    bad = rig.check_limits(r)
    t = tip_heights(r)
    out[lab] = {k: round(h(v), 3) for k, v in t.items()} | {"limit_violations": len(bad)}
# standing on the balls of the feet: foot pitch +45 at the ankle with the toes flat (toe -45)
r = pose(-170.0, 20.0, foot_pitch=35.0, toe=-35.0)
W = SK.world_mats(r)
toe_w = W[idx["toeL"]][:3, :3] @ rig.TOE[1] + W[idx["toeL"]][:3, 3]
lift = (rig.TOE[1][1] - toe_w[1])  # how much the ball dropped below its rest height -> raise the root by that
t = tip_heights(r, np.array([0.0, lift, 0.0]))
out["tiptoe_35_arms_up_shrug"] = {k: round(h(v), 3) for k, v in t.items()} | {"root_lift_m": round(lift * M, 3)}
# CoM height in rest (qc de Leva)
try:
    import qc
    c = qc.rig_rest_com()
    out["com_rest_h_m"] = round(float(c[1]), 4) if c[1] < 3 else None
    out["com_rest_raw"] = [float(v) for v in c]
except Exception as e:
    out["com_err"] = str(e)
print(json.dumps(out, indent=1, default=float))
