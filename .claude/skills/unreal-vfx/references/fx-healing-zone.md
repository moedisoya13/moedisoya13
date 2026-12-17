# Area effects, magic circles and healing

**Identifying features.** Range boundary, area reveal, or rising marker attached to the ground or a specified plane; healing is determined by the commission.

## Create depth within the range.

Read [Range Recipe](effect-recipes.md#area-skill--ground-slam-card-led) and [Material Animation Instance](shipped-effect-anatomy.md#how-niagara-animates-the-material). First distinguish which edge determines the effective range and where only lighting or decoration applies. When the target is a surface, use a continuous inner zone with depth to support the area initially. When the target is a hollow ring, the center must remain visible to the original ground. When a suspended main shape is present, leave an area beneath it that indicates height through contact feedback.

**Test a variation from edge to center.** First lay down a large base color that does not distract, then leave an uneven transition along the inner side and select a segment of the edge to elevate contrast. Wide inner stripes can slowly slide across a fixed range, while local narrow bright streaks can follow a turning point. If symbols and outer edges must maintain orientation, use stable sampling coordinates for them. First leave a clear edge on the near side, then check if it gets compressed into a line by perspective on the far side. If the image looks like a whole record spinning, first fix the layer representing the actual range before moving decorations.

**How the ground and above respond to each other.** Transfer points are determined by the original action. When moving from ground upward, the ground area brightens first, then content detaching reveals an underlying region that gradually darkens. When moving from above downward, there is first a sweep or fall, followed by an outward response generated from the contact point. Space, occlusion, or motion requiring independent control must be separated. When the inner zone and boundary have sequence priority, arrange entry and exit separately; intentional synchronized rises and falls must be preserved. When both are separated by a dark band in the target image, verify that the dark band remains distinguishable at its brightest point. When staying transitions to looping, connect via [Loop](fx-loop.md), and handle energy continuing outward via [Wavefront](fx-wave.md).

## Primary layer

First determine plane normal, center, projection viewpoint, and near/far edges. Mark the moments when the range is first established, covers widest, and edges disappear. Project solid areas, gaps, inner/outer rings, and breaks onto the same plane for comparison; do not use a circle facing the camera to disguise as ground-adhering.

## Artist controls

First determine whether the ring band expands as a whole, sweeps within a fixed boundary, or lights up locally along the circumferential direction. Use radius curves for expansion, radial masks for sweeping, and check UV seams for circumferential propagation. Constant-width rings must check the difference between inner and outer radii during growth. Symbols should maintain orientation relative to the target or rotate with the ring. Upward detachment markers must spawn at actual positions and times.

### In what order do patterns appear.

You must separately check whether the outer edge or inner zone appears first, whether patterns display individually or as a group gradually brightening, and which markers remain after boundary disappearance. When main shape reveal and overall brightness are driven by the same progress but exhibit sequence errors, you must split the actual control areas. Use channels, partition masks, or grouped spawn times to control interleaving; do not stack an emitter for each symbol. When symbols are arranged continuously, check circumferential seams, near/far edge thickness, and actual orientation.

### When patterns are clear but the area looks like a hard sticker.

You must compare brightness at the center, transition zone, and edge along the radius. When the center flashes while internal flow remains weak, you must separate control of short bright peaks and long afterglow. Use large low-contrast main stripes with soft masks to form a base color, then perturb according to actual direction. When overly clear concentric lines appear, check main stripe frequency, opacity falloff, and layering; do not fill gaps by adding fine circles.

When boundaries exit, separately check where the near arc and far arc last remain. When local gaps appear first, use gradients along the plane or circumferentially to determine initial break and end positions; noise only alters gap shape. Pattern interval changes must verify occupied width, gaps, and sequence of batched disappearance within the same sector. Do not replace partitioned exit with whole-synchronous fadeout.

## Comparison and correction

You must compare near/far edge spacing, negative space within the area, and sequence of center brightening versus outer appearance. When patterns look like a sticker, verify whether internal progression is driven solely by overall scaling. For crowded images, first check masks, same-layer sorting, and peak offset.
