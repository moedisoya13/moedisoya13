# Hierarchy · Transform flat intent into movable structures

At the start, you must first define the main shape, strength relationships, primary voids, and spatial depth in `basis`, then clearly specify what each element is supported by in `asset_plan`. The primary layer refers to the necessary collection that carries recognizability and active motion, which can consist of multiple overlapping parts. The criterion for judgment is whether removing it changes the main shape, causality, direction, or handoff. Parts added solely for richness must wait for primary layer approval.

## Organize the image from dark to bright

- Scale down to a size where the whole is visible at a glance; first identify the largest dark base and the voids that need to be seen through, then place colored intermediate large shapes, and finally arrange high highlights only at emphasized edges, cores, or turning points. You must check whether the brightest areas swallow colored areas, if contrast is sufficient, and if dark areas can be read. If existing environment or the back of the main shape can provide dark areas, do not stack extra transparent sheets to artificially create light-dark layers.
- You must select the blending mode based on the occlusion, transparency, and material relationships of the target image. Adding glow via overlay can only increase light quantity. When you need to darken, verify the actual blend and mask; do not use black additive sheets to fake occlusion. Do not rely on changing scene lighting, exposure, or locking the camera to save the main shape.
- Then find an outer edge and one internal junction at the original size. Compare the width, hardness/softness, light/dark, and motion direction of front and back layers. When both front and back move at the same speed or have the same brightness, isolate and judge which layer loses distinction first. Only add layers when there is a clear gap.
- Points, lines, and surfaces are medium-priority composition references. If the large outline cannot be read after scaling down, first check the surface ratio and negative space. If direction cannot be seen, check linear trends. If scale reference is missing, then look at sparse point clusters. Do not add resources to complete all three types if there are no gaps.

## First deduce motion, then divide assets

| Observe Problem | Decide How to Produce | Phenomena Sufficient to Overturn Current Practice |
| --- | --- | --- |
| What must be maintained when turning to the side or covering a corner | Use simple curved surfaces to preserve silhouette and depth. Segment according to bending and deformation direction, fixing the root, contact line, and fulcrum | Side disappears, front and back invert, thickness relies entirely on bright edges |
| Does the outer edge stay fixed while the interior moves? | Model UV defines direction; separate main texture, perturbation, and masks; open instance speed and amplitude | Texture can only move with the whole; even fixed parts drift |
| Will voids expand, join, or be covered? | Distinguish geometric openings, transparent erosion, front-back misalignment, and grazing silhouettes. Verify poses most likely to break immersion | Voids are filled by light; during rotation only planar decals remain |
| Do parts always follow, leave trails, or separate from a certain moment? | Arrange attachment, history sampling, birth sampling, and independent lifespan separately | Old trails are carried away after turning; debris follows the main body back upon turning |

Surface flow must read [Noise & Perturbation](../tech/noise.md), bending and deformation read [Model & UV](../uv-motion.md), and temporal connection reads [Timing](rhythm.md). First verify the most recognizable relationships within the primary layer using minimal load, then apply established practices to similar parts. Check compositing at the target camera; use local observation with an unchanged formal shot to confirm any spatial doubts.

## How to decompose a single image into adjustable layers

Try one feature on a small scale. Follow the most recognizable boundary from outside in. Identify dark shapes, dominant colors, narrow bright turns, places where the background shows through and areas of haze. A dark edge might be the back of a solid object or a gap cut from a luminous graphic. The former must cover the underlying color, while the latter leaves the background visible. Decide this before painting the glow.

| Visual differences to preserve | What to do first with the first piece | When to decompose again |
| --- | --- | --- |
| Dark areas are stable, concentration varies inside | Sample boundaries and main textures separately. Test a directional texture with varying thickness, letting bright segments pass through fixed edges | Bright streaks passing should change the outer contour, or edges must roll up independently and detach |
| When overlapping, one stroke presses down on another | Make thick brush bodies in the near area, taper at grazing points, and leave low-contrast contrast on the far side. Verify intersection points along front-back order | Two strokes must exchange occlusion, change phase, or end independently, becoming independent movable carriers |
| Small shapes set off large shapes | Leave an opening that reveals the back layer, letting directional small shapes transition from thick edges to sparse areas | Small shapes must have independent inertia or stay after leaving, using new birth sampling and lifespan |

### Handle shots like logo stickers.

- Step back first to observe the relationship between the large and small areas. When both areas are similar in size and brightness, merge one into the main surface based on the primary shape, while keeping only the transition for the other. Create dense interlacing on one side and leave longer continuous edges on the other.
- Move closer to track a hard edge until it thins or breaks, and check if adjacent color surfaces still have thickness. When bright lines maintain equal distance from the silhouette throughout, try pushing the bright areas toward the stressed side and let the backside reveal its base color. If the original clearly specifies equal width or symmetry, preserve this design.
- Observe an intersection point during motion. Have the entire group expand or contract together, first checking whether shapes that should pass each other are baked into the same image. Use channels or a single instance to control shared motion. Provide independent geometry or emission methods only when mutual occlusion or separation is needed.
- After the silhouette is established, examine the midtones separately. When space appears empty, determine if it lacks a wide surface to support the primary shape, surface variation, or traces indicating scale. Only add remedial elements for the third case. See [Layer Usage](../shipped-effect-anatomy.md#layer-roles-and-their-numbers).
