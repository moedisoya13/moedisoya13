# Flames and embers

You must read [Noise and Disturbance](tech/noise.md) when dealing with flow, disturbance, or vertex deformation, and verify the main streak, local offset, and stable area separately.

**Identifying features.** Fixed or moving fire sources must exhibit continuous growth, curling, thinning, or breaking of flame tongues; brief bright flashes cannot be treated as flames directly.

## Create a rooted curled flame segment for testing.

Review [Cyclic Flame Recipe](effect-recipes.md#fire-looping) and [Curling in Fixed Shapes](trail-effect-anatomy.md#procedural-masked-flames). First, draw the fire source contact surface wide, pick out a long tongue on the force direction side, and leave short flames on the other side. Test tracking only the root, waist, and tip, avoiding reliance on spark shape completion.

1. Place the root to tip along a continuous UV axis. Paste the contour mask in place and narrow the bright core gradually along the inner side of the main tongue. Use continuous blocks for the main streak with length differences that can cut out curved notches; when pushing up, check if the bottom flame can continue connecting. If the root is excavated and broken segment by segment, reduce root erosion and inspect the main streak start and end.
2. Lock the movement speed first, then use large-scale noise to squeeze the waist to one side and fold the tip backward. Use dense small noise only for areas near breaking. When the shape resembles waterweed swaying as a whole, let height weights increase gradually from the stable root, changing the phase relationship between the tip and waist. The outer contour must use surplus curved surfaces and WPO when moving out of the original carrier.
3. Observe long tongues surging upward, necks narrowing, tips detaching, and bottoms rising again. If the exit resembles pulling a curtain, fix the outer edge threshold first and repair the connectivity of light and dark blocks. If the break looks like a sawtooth, retain the large silhouette and reduce high-frequency disturbance. See [Continuous Segment](fx-loop.md) for stable combustion connections.

## Primary layer

You must lock attachment positions and thermal core width first. Use narrowing curved surfaces or face patches that can read silhouettes to carry the main tongue, fixing root weights. Move the main streak upward along the growth direction, using low-frequency disturbance of another scale to push side edges. Control root width, waist bias, and tip breaking separately based on visible changes; do not translate entire patches up and down to fake growth.

## Artist controls

Exclusive MI must allow adjusting main streak flow speed, tongue length, and edge erosion. When obvious swing amplitude exists, check height weights and WPO first; texture and geometry must not twitch synchronously. Partition inner core and outer edge by reference light and dark zones. Ashes can only be generated from actual cracks after the primary layer is established and detachment gaps are confirmed.

### When flames have motion but do not resemble references

You must partition along root width, comparing which area rises first, which is excavated, and where the bright core extends at the same moment. First control one or two distinguishable undulations using height or vertex weights, then let the main streak pass from bottom to top. When tips have only short teeth lacking curling back, you must verify the ratio of diagonal long blocks and notches in the main streak, height differences in horizontal disturbance, and flow speed. You must distinguish low continuous bottom flames from individually raised long tongues. When references have long tongues, use independent narrow surfaces or partitioned masks to control their root, tip, and folding moments, adjusting curves at birth, raising, tipping, and breaking points. You must preserve transparent zones between front and back thin flames. Do not raise entire patches only. When the center turns white, first narrow the high-brightness area, retain the darker semi-transparent outer tongue, then verify spark detachment positions.

### When backgrounds are seen through thin flames

You must separately verify the brightest thermal core, thin flames that still have color but allow background visibility, and detached darker fragments. Colors follow commission requirements. First subtract areas that should allow background visibility from the main silhouette to avoid entire patches being equally bright. If thin edges disappear completely, first check if mask grayscale is suppressed by thresholds. Long tongues must grow continuously from the root, checking width changes and tip curvature before and after extension. Fragment and fine-line ash surface widths and disappearance speeds must be verified separately.

## Comparison and correction

You must track the same tongue tip from swelling to detachment, comparing root drift, left-right bias, and whether adjacent tips are mechanically in phase. If it resembles a shaking cloth, first check if internal flow and contour changes are locked by the same offset.
