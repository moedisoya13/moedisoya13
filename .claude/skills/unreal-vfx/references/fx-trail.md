# Trails and curved ribbons

**Identifying features.** Visible head-tail relationships, trails that retain history during turns, or arc bands revealed along fixed paths.

## First determine what the trail remembers.

Read [Arc Surface Unfolding and Erosion](trail-effect-anatomy.md#the-ribbon-and-its-erosion). Compare the same intersection point before and after the head turns. The three types of tails—those remaining in places passed through, those revealed along a predetermined curve, and those always adhering behind the main shape—require different approaches.

| Shapes to Preserve | How to Execute for the First Item | Changing Approach Based on What Is Seen |
| --- | --- | --- |
| Historical Path | Leave ordered sample points in the correct space for actual motion points. Check inner and outer side curvature using a Ribbon or existing trajectory data, with the tail end fading away based on sample point age | The head stops, taking old turns along with it. First check local space and historical sampling |
| Fixed Arc | Lay a ribbon with an adjustable cross-section along the path, unfolding the longitudinal axis by arc length and arranging the pen abdomen and thin edge on the transverse axis. Sweep using the exposed leading edge and trailing position respectively | The arc band remains in the old location after the motion trajectory temporarily changes. Use path sampling instead when actual requirements follow history |
| Attached Fringe | The root follows the attachment point, while the tip lags. A fixed contour can use bent pieces under local coordinates, with internal light and shadow sweeping along the length | Old segments must be left during turns while the whole piece rotates. Local carriers can only express the attached part |

**Make intersections truly occur.** First draw an intersection that passes from front to back and then emerges, pick an edge and follow it to the tail end. If the intersection point remains stationary and the viewpoint is fixed, a single texture can carry the intersection. If the intersection point moves along the path, occlusion swaps, or two strands separate, use bent bands with separately controllable phases. First use two plain wide surfaces, adjust front-back distance and flip angle, then let the same stroke take different segments on both strands, reverse width or offset timing. Changing only color leaves completely in-phase contours.

**When acting like a hard rubber strip.** First let a dark wide surface support the volume, then leave an off-center bright streak on the stressed side. The bright streak can branch when passing the waist and rejoin the wide surface when turning out. Pull one end's pen tip along the path to scatter one side edge. After stopping emission, track the dark gap in the middle section. If the gap sticks to a fixed ratio, only the texture has been stretched. If the target is to pass from head to tail, let internal features truly pass that location according to [Arc Length and Streak Speed](uv-motion.md).

## Primary layer

Must first judge whether the tail should remain in place, move with the head, or disappear along a fixed arc after the head stops. For real historical trajectories, first verify Ribbon data source, sorting, and space. For established contours, first verify flip side, width, and break using bands with forward UV.

## Artist controls

Must adjust head position, arc length range, width curve, and tail fade separately. When requiring constant speed flow, verify UV correspondence with actual arc length. At turns, first check tangents, orientation, and sampling intervals; do not treat increased sampling as a fix for all twists.

### When the band surface looks like a rope.

Must check along the transverse direction before the bend, at the widest point, and at the ending point for how much the bright core, semi-transparent band surface, and fine strands each occupy. If the main core and contour remain parallel, must verify in reference whether light and shadow switch sides, edges tear open, or local areas split from one strand into multiple strands. Must control separately using width curves, transverse masks, and along-path varying disturbances. Do not copy the entire line at the same magnification to add layers.

### How to restore the band surface after bright core alignment.

1. Must divide the cross-section at the same turning point into bright core, visible middle tone, and thin edge gradually blending into background. Temporarily view only the main streak's Alpha. When only a few equally spaced fine lines remain, must first create wide light-dark surfaces. Along the longitudinal direction, retain low-frequency undulations; along the transverse direction, let one side tighten quickly while the other slowly spreads, swapping the lit side at turning points. Split fine strands from wide surfaces only where actual branching occurs.
2. When the form has rolling but stable contours, must fix the outer edge mask within carrier coordinates and let the main streak flow along the path. Use low-frequency noise of different phases to affect local width and narrowness, fixing roots and contact points by weight. Narrow geometry will cut off fog edges; must check transparent width retention. Do not use lens bloom or overlay entire bright lines to impersonate semi-transparent wide surfaces.
3. Multiple strands meeting must track bright heads, last continuous point, and final residual tail for each strand separately. Compare previous frame, meeting frame, and next frame to distinguish whether it is crossing, brief contact, or maintained connection. If the ending drags out fine lines in reverse, must verify UV head-tail wrapping, reveal mask, end soft edges, and geometry return before deciding which item to change. Contraction occurring only at the end must not darken the entire line.

## Comparison and correction

Must check head-tail spacing and texture slip at turns or obvious changes. After stopping emission, check whether the end is dragged away as a segment, instantly cleared, or remains. Fixed arc bands without detach history must be checked for actual visibility and invisibility.
