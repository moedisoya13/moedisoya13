# Animated Material Shapes and Visual Expression

Use this guide to infer material motion from still concepts or address comments such as “the texture moves but it still looks like one rigid mesh” or “increasing distortion made it more chaotic.” In analysis-only work, propose candidate shapes and ways to test them. When a motion reference is available, prioritize its action, space, and timing.

## Describe the change the player will see first

Choose a feature that remains recognizable. Describe its change as an action, for example, “A thick dark stroke fills the lower edge of the sphere. A long slit then opens from the outside to reveal the cyan-white base. Finally, the tip splits into two strands.” Identify what must be preserved, such as the weight at the root, the large opening in the shell, and the moment of crossing the bright background. Separate design inferences from shapes directly visible in the concept.

When uncertain, reduce the state before the action, its most recognizable moment, and the exit to a few black and white masses each. Resolve thickness, direction, and negative space first. Then use internal patterns and color to convey surface quality. Follow the authorized scope separately for creating illustrations, changing textures, and editing the project.

| Intended sensation | What changes | What creates contrast | When to change approach |
|---|---|---|---|
| A stroke of ink flung outward | Reveal along the direction of force, stretch the outside, and break the thin areas first. | A dense root and dry-brush gaps of different lengths near the taper. | If only the surface pattern slides, inspect the input controlling the visible boundary. If both sides shake, reduce distortion at the root and inside. |
| A cloud of mist curling outward | Large dark surfaces roll outward first, followed by sections of the bright edge curling back. | A slow, continuous core and edges that gather and disperse. | If only small points flicker, enlarge a few curls first and reduce the frequency of fine noise. |
| A shell moving from intact to broken | A narrow bridge thins, breaks, and connects two holes. | The thick shell holds briefly while the inner color shows through the break. | If the entire form simply fades at a distance, check erosion regions, opening diameter, bright layer coverage, and visible duration. |
| A streak of energy traveling along a path | A short bright pattern passes through several fixed notches in sequence. | A stable frame and ground boundary, with darkness returning behind the bright pattern. | If the frame moves along, separate the samples. If the path reads backward, check head and tail values and the position of the leading edge. |
| A heat wave crossing the background | Background lines bend locally and recover. | The subject stays legible and deflection is concentrated in the hot area. | To change the subject's own pattern, inspect its UVs. If deflection makes the active area misleading, reduce the affected region or omit the effect. |

These are possible contrasts. Select the most valuable feature to emphasize according to the reference. Preserve any straight, symmetrical, or stationary regions required by the design. Making an entire layer curl, brighten, and break at once can easily deprive the player of a point of reference.

## Implement key shapes in textures and motion

1. **Start with the large shapes.** Mark the main stroke, one important gap, and the underlying color that should appear next. If a discrepancy is already present at rest, inspect the drawing, projection, unwrap, and occlusion first. Strength adjustments cannot create a missing gesture.
2. **Assign functions by region.** Choose gradients along the path, masks, vertex weights, or independent samples according to existing branches. Let large changes establish direction, medium notches vary density, and a few fine details emphasize texture. For different behavior on each side, compare notch depth and onset on opposite sides of the same cross section.
3. **Sequence the changes.** Keep a continuous dark area as the thickest part of the main stroke passes over the bright background. After the whole form slows, one internal pattern can continue forward before thin areas break. Make color or bright edges follow the openings to emphasize. Avoid lighting the whole perimeter simultaneously. See [Timing design](timing-design.md) for time references.
4. **Choose the simplest control.** Use relative UV displacement for internal patterns passing fixed notches. Use directional distortion and weights for local pulling. Use grayscale and thresholds for appearance, splitting, or disappearance. When motion must cross the geometry boundary or physically detach, revisit [3D structure](spatial-design.md). Choose features as needed.

### Judge the same action on different rendering surfaces

- **Sprite.** For an ink mass, fix card size, rotation, and position first. Observe whether the dense ink forms a continuous mass, whether dry-brush gaps stretch along the side, and whether thin bridges truly break. Move the camera to check for changes in fling direction caused by object orientation and facing mode. Judge a graphic used only for an instant flash by that specific task.
- **Curved Mesh.** Stop the surface and track the main pattern, both edges, and openings independently at the same cross section. Resume movement to check side and rear occlusion, curvature, and front-to-back intersections. Mesh rotation can carry the entire arc, but the branching of the ink itself should still be visible independently.
- **Ribbon.** Distinguish forward motion of the source, updates to old and new sample points, and scrolling within the strip. Use a fixed world position to check whether patterns on old sections slide as strip length changes. Inspect breakup, taper, and dissipation at the tail during turns and after spawning stops. If pausing simulation also stops material time, use comparable replays of the same trajectory.

## Make a purposeful version comparison

When trial adjustments are authorized and exploration is needed, compare the following states in a reversible preview. There is no need to build three separate asset sets for this. With one still frame, mark the movements that cannot be verified.

| State | How to compare | What to record |
|---|---|---|
| A. Original | Record the actual camera, time, seed, parameters, and image. Keep A when making a separate neutral comparison for one factor. | What reads now, where impact is lacking, and which correct results must be preserved. |
| B. Exaggerated trial | Hold all other conditions fixed. Increase one factor suspected of being too weak or reduce one suspected of being too strong. | When the feature becomes legible and when clipping, jitter, shape damage, or occlusion begins. Excessive values serve only to identify causes. |
| C. Artistic adjustment | Use B to choose the region, amplitude, and timing. Compare multiple adjustments one at a time and keep a recoverable state at each step. | Compare with A under the same conditions. Report the added sense of force, direction, or texture and what was lost. If there is no net gain, keep A or try another hypothesis. |

Watch at normal speed first, then inspect key shapes and adjacent moments. Isolate material motion and surface motion in turn, then restore all layers and normal post-processing. If disabling a feature only reduces clutter, consider weakening or removing it. If a change is visible in isolation but disappears in the composite, check color buildup, occlusion, and overlapping timing first. When subtle motion already matches the reference, do not chase greater amplitude. See [Parameters and visual response](material-response.md) and [Retesting under matching conditions](art-review.md).

See the combination of hand-painted dissolve and scrolling textures in the [2XKO VFX artist interview](https://www.vfxapprentice.com/blog/2xko-vfx-artists-interview), and the choices of thickness, edges, and speed in [Sparkball's style design](https://www.vfxapprentice.com/blog/creating-vfx-style-guides-for-games). The style and durations of these examples are not universal standards.
