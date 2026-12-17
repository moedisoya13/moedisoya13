# How noise alters flow

Fire, water, smoke, surface flow, disturbance, or noise-driven dissolve and vertex deformation must be checked on this page. First verify the actual channels, range, time source, and UV of existing parent materials. Guiyue is the primary force; continue using its dedicated instance adjustable parameters; do not rewrite shared parents. Do not write custom code to redraw patterns first.

## Distinguish three types of motion

| Changes to observe | Where to adjust | Check separately |
| --- | --- | --- |
| Main pattern travels along the surface | Main texture tiling, UV direction, Panner speed, or existing offset curves | Isolate disturbance first; track the direction and time for the same graphic crossing seams |
| Local shifts inside graphics | Scale, contrast, flow direction, and offset intensity of tiled noise. Apply offset to main texture sampling UV; fixed areas are held down by weights | Fix main texture translation; observe whether different regions change according to noise; roots and boundaries must maintain agreed states |
| Local undulations on outer silhouette | Vertex distribution, weights, displacement direction, and amplitude of [WPO and grid](../uv-motion.md) | Verify contour extremes, fixed lines, vertex seams, and boundary cropping. Changing sampling coordinates alone cannot move real vertices |

## Let graphics flow first, then adjust strength and weakness

1. According to [Material Rules](../assets.md), find existing tileable low-frequency images and directional textures first. Determine sampling color space, available channels, and actual neutral values. Main pattern determines discernible light and dark surfaces; fixed masks protect boundaries. Do not treat noise that only changes brightness or opacity as UV disturbance.
2. Confirm which time source drives main texture translation. Then give noise independent speed, direction, or scale to desynchronize adjacent regions. Fire and water requiring flow undulations must simultaneously verify main texture movement and local UV disturbance; do not deliver by translating a single static image only. Isolate the mask first when main texture and mask drift together.
3. Under identical tiling, sampling range, and offset gain, low light-dark contrast usually results in smaller local displacement differences, while high contrast makes them larger. You must adjust around the actual neutral values used by the parent; check overall offset and truncation. Offset intensity adjusts distortion amplitude; translation speed adjusts passage time. Increasing contrast cannot replace accelerating flow rate. Grayscale provides only one quantity; two-dimensional direction depends on parent mapping; do not assume any noise can independently control two directions by default.
4. Flame stabilizes roots first, then observe tongue tip deflection and internal traversal. Water stabilizes contact lines first, then observe wide light-dark surfaces passing, rolled edges, and local fractures. Reduce high-frequency contribution for overly fragmented effects; separate main texture and noise phase like an overall slider. During verification, reuse local previews from the same camera; necessary isolation adjustments must be executed within permissions and restored.
5. When parent lacks required inputs, first verify compatible parents and existing assets. If no usable control is found, stop affected writes and record gaps. After restoration, you must recheck flow direction, deformation amounts, and stable regions.

Technical basis is in Epic's [Panner Coordinate Input](https://dev.epicgames.com/documentation/unreal-engine/coordinates-material-expressions-in-unreal-engine), [UV Animation](https://dev.epicgames.com/documentation/unreal-engine/animating-uv-coordinates-in-unreal-engine), and [Vertex Offset](https://dev.epicgames.com/documentation/unreal-engine/world-position-offset-material-functions-in-unreal-engine).

## Select an image that truly pushes texture forward

Test with an edge that can be tracked. If noise shrinks to only gray, large blocks determining shape are insufficient. If identical spots arranged repeatedly are visible at first glance, check tiling count and texture repetition first. Find images that seam tile; test boundaries once before deploying for large areas.

| Required changes | What to find in the image | How to test in the first round |
| --- | --- | --- |
| Slight shaking of large surfaces | Large soft clouds, low contrast, slow transitions | Stop main texture first; slowly shift noise. Create different offset amounts between adjacent areas; keep the pivot point stationary. Increase effective contrast or offset amount only if differences are not visible |
| Drawing streaks, twisting | Long patterns following flow direction, containing dark grooves of varying widths | Let main texture move along UV first, then desynchronize disturbance phase. If long patterns look like horizontal fences, rotate texture direction or check UV first; do not increase speed first |
| Local bubbling, raised edges | Grouped cells, connected ridges, holes of different widths | Use independent masks to limit thin areas. Noise changes breach shape; threshold decides when breaches connect. Let only thin areas move first, then verify how much remains in the thickest region |

**A single test to distinguish the issue.** Fix exposure, main texture, tiling, and gain, then compare the deformation of the same noise when contrast is lowered versus raised around an effective neutral value. If only a global shift occurs, first check whether the grayscale center is off. If amplitude increases while detail flow rate remains unchanged, strength and propulsion are separated. Then adjust only the Panner speed and watch the time for a dark spot to pass a fixed position. If the main image and noise move at exactly the same speed and direction, you may only see one already distorted image moving. Stop one layer to confirm, then select relative speed. All temporary comparisons must be conducted only within approved pilot ranges, and restore official values upon completion.
