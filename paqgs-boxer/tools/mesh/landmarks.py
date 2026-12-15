"""Landmarks. MESH: picked on gridded renders of the mesh's head (grid.head_cam at that yaw): name -> (yaw, u, v).
ART: per drawing of the head, the same names in sheet pixels. A name ending _R/_L is the figure's right/left;
`S` names are outline points seen from that side only."""
MESH = dict(infighter=dict(
    eyeR=(0, 255, 304), eyeL=(0, 387.5, 306), nose=(0, 322.5, 380), mouth=(0, 322.5, 414), mouthR=(0, 282.5, 420), mouthL=(0, 362.5, 417.5),
    brow=(0, 322.5, 290), chin=(0, 322, 488), hair=(0, 320, 200), crownF=(0, 302, 62),
    earR_outF=(0, 146, 280), earL_outF=(0, 461, 266), temR_F=(0, 173, 200), temL_F=(0, 440, 196),
    earR=(90, 302, 295), earR_top=(90, 300, 247), earR_lobe=(90, 315, 347),
    noseS_R=(90, 537.5, 357.5), lipsS_R=(90, 495, 410), chinS_R=(90, 478, 488), browS_R=(90, 520, 285), crownS_R=(90, 330, 62), backS_R=(90, 150, 260),
    earB_L=(180, 200, 285), earB_R=(180, 480, 278), crownB=(180, 330, 62), napeB=(180, 335, 290), sideB_L=(180, 205, 240), sideB_R=(180, 468, 240),
    earL=(-90, 358, 295), earL_top=(-90, 350, 248), earL_lobe=(-90, 340, 343),
    noseS_L=(-90, 102.5, 357.5), lipsS_L=(-90, 142.5, 407.5), chinS_L=(-90, 162, 487), browS_L=(-90, 122.5, 285), crownS_L=(-90, 330, 62), backS_L=(-90, 490, 260),
), outboxer=dict(
    eyeR=(0, 230, 440), eyeL=(0, 355, 437), nose=(0, 285, 508), mouth=(0, 292, 547), chin=(0, 300, 600), brow=(0, 292, 432),
    noseS_R=(90, 492.5, 505), lipsS_R=(90, 457.5, 545), chinS_R=(90, 445, 587.5), browS_R=(90, 475, 428), earR=(90, 265, 432),
    crownS_R=(90, 330, 65), backS_R=(90, 45, 420),
    # the jaw's lower edge (the outline of the face over the neck, seen from the front), two points a side
    jaw1_R=(0, 230, 559), jaw2_R=(0, 262, 588), jaw1_L=(0, 370, 563), jaw2_L=(0, 342, 589),
    # from behind: the ears, the hair's lower edge on the middle line, the neck's outline a little below
    earB_L=(180, 170, 445), earB_R=(180, 455, 455), napeB=(180, 330, 455), neckB_L=(180, 217, 569), neckB_R=(180, 436, 569),
))
ART = dict(infighter=dict(
    front=dict(src='infighter.webp', lm=dict(
        eyeR=(489.5, 125), eyeL=(532.5, 125.5), nose=(511.25, 153.5), mouth=(510, 166.5), mouthR=(497.5, 167.5), mouthL=(523.75, 167),
        brow=(511, 118.75), chin=(510, 191), hair=(510, 87.5), crownF=(509, 40),
        earR_outF=(452, 116.25), earL_outF=(568, 118.75), temR_F=(463.75, 87.5), temL_F=(556.25, 87.5))),
    side=dict(src='infighter_turn.webp', lm=dict(
        eyeR=(777.1, 241.7), noseS_R=(789.3, 255), lipsS_R=(785, 262.9), mouthR=(779.3, 264.3), chinS_R=(777.1, 280),
        earR=(745.7, 244.3), earR_top=(747.1, 234.3), earR_lobe=(747.1, 254.3), crownS_R=(747.1, 198.9), backS_R=(717.1, 232.9), browS_R=(786.4, 237.1))),
    back=dict(src='infighter_turn.webp', lm=dict(
        earB_L=(978.3, 246.7), earB_R=(1035, 245), crownB=(1006.7, 200.8), napeB=(1005, 245.8), sideB_L=(981.7, 223.3), sideB_R=(1032.5, 223.3))),
    q34=dict(src='infighter_turn.webp', lm=dict(
        eyeR=(504.3, 248.6), eyeL=(524.3, 249.3), nose=(516.4, 263.6), mouth=(515, 272.1), mouthR=(506.4, 271.4), mouthL=(520, 272.1),
        chin=(512.1, 284.3), earR=(476.4, 242.9), earR_top=(477.9, 235.7), earR_lobe=(478.6, 256.4), brow=(518.6, 246.4))),
),
    outboxer=dict(
        # jaw: the drawn jaw line (right: the dark stroke; left: the edge of the shadow the jaw casts on the neck). Without
        # them the drawing's wider, shorter jaw put that shadow on the face between the mouth and the chin
        front=dict(src='outboxer.webp', lm=dict(eyeR=(227.5, 102.5), eyeL=(258.75, 103.75), nose=(243.75, 120), mouth=(242.5, 126.25), chin=(244, 139), brow=(242.5, 95),
                                                jaw1_R=(225.5, 127.5), jaw2_R=(234, 136.4), jaw1_L=(254, 130), jaw2_L=(249.8, 137))),
        side=dict(src='outboxer_turn.webp', lm=dict(eyeR=(766.7, 126.7), noseS_R=(780.8, 140.8), lipsS_R=(771.7, 148.3), chinS_R=(766.7, 160), browS_R=(775, 120),
                                                   earR=(737.5, 125), crownS_R=(756.7, 65.8), backS_R=(692.5, 127))),
        q34=dict(src='outboxer_turn.webp', lm=dict(eyeR=(493.3, 134.2), eyeL=(512.5, 136.7), nose=(504.2, 149.2), mouth=(500, 155), chin=(499.2, 164.2),
                                                   jaw1_R=(481.4, 151.4), jaw2_R=(491.7, 161.7))),
        back=dict(src='outboxer_turn.webp', lm=dict(earB_L=(974, 132), earB_R=(1032.5, 132), napeB=(1005, 131.25), neckB_L=(984, 152), neckB_R=(1023, 152))),
    ),
)
