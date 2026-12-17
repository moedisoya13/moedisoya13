# Infer the approach from the visual output.

## Define the scope of the commission.

Each commission must specify its intended use, viewing conditions, main and supporting elements, spatial relationships, light and dark areas, and negative space. You must distinguish between camera, character, environment, post-processing, and VFX. New tasks or direction changes must be briefly described in the user's language, specifying what is retained, what follows the reference, and what allows for design. Mixed requirements must be evaluated separately by element. Revisions must first read [Comparison under Same Conditions](reference-match.md) and lock existing correct results. Attachments must not be automatically converted to reference production unless used solely as debugging evidence.

- **Standard Production** When adopting mature methods, recipes, or creating new work without reference, you must determine the primary action based on intended use, scale, duration, and [Mature Recipe](effect-recipes.md). Do not fabricate source clips, parameters, or personal styles. Parts not covered by the recipe can only be supplemented by combining existing techniques to meet technical needs.
- **Hand-to-Motion** You must read [Hand Sketch](art/sketch.md). Static original images serve only as a basis for visible relationships. Verify the deduced actions against the target shot; do not present self-invented timing as reference facts.
- **Video Replication** You must read [Comparison under Same Conditions](reference-match.md). First watch at normal speed, then locate contours, motion, timing, and key moments within the agreed range. You must separately check whether forms are connected, how internal light and dark areas move, and how each part exits. Aligning trajectories and peaks cannot substitute for these three items. Distinguish between visible facts and implementation inferences. Do not fake production by pasting original clips, frame-by-frame masking, frame-by-frame texture or mesh swapping, stacking static models, or frame-by-frame tracking and keying.
- **Autonomous Creation** Design only within the scope explicitly opened by the user, where new work is given only an effect name or where hand sketches do not specify options; alternatives must be independently retained. Terms like "continue," "optimize," or "look better" must not expand the creative scope. New works inherit only explicitly agreed-upon conventions. Do not write parameters, composition, and style from single cases as universal standards.

When revising, you must first locate the smallest segment where the difference first appeared. You must check changes before, during, and after along the original timeline, distinguishing time offsets, shape deviations, and light value deviations. Parts that are already correct must be locked; do not cover local errors by shifting an entire segment.

## Deconstruct and plan.

When reference exists, you must first define the characteristics to follow this time. When no reference exists, you must base decisions on intended use, viewing distance, duration, spatial constraints, and explicitly authorized changes. Revisions must first lock existing correct results and parts that must not be changed. Do not describe common practices as observed reference facts.

Form a brief plan before production. Determine the primary layer item by item based on "visual function, when it appears and disappears, driving inputs, existing assets, missing assets, and how to check." Distinguish between reuse, exclusive modification, and new creation, confirming dependencies and rollback paths. Record requirements for supporting layers first; do not produce any supporting layers before releasing the primary layer. Records are completed by the executor; do not let users write them on your behalf.

## Read the reference.

For dynamic references, you must first watch at normal speed, recording the initial focus, force, and main direction. Then slow down to find action boundaries, and finally check changes frame by frame. When the user requests frame-by-frame restoration, compare each valid frame or display time of the source clip one by one; keyframes serve as indices. First confirm frame rate, time baseline, whether frame rate changes, first frame number, repeated frames, editing, and camera motion. Constant frame rate can be calculated by dividing frame difference by frame rate. Variable frame rate must be handled by timestamp. Do not misjudge editing acceleration, camera zoom, or motion blur as particle acceleration or sudden size changes.

| Observation Item | Convert the image into a modifiable quantity |
|---|---|
| Trigger and Timing | Mark first visibility, maximum acceleration, contour peak, brightness peak, main shape exit, and final residue. Record their sequence. |
| Position and Volume | Use character height, ground contact point, and camera occupancy as scales. Draw the silhouette, internal voids, and motion center of gravity separately. |
| Light and Dark and Color | First view in grayscale, then compare areas of main color, transition colors, edge colors, and extreme bright colors. Distinguish original image color from overlay, fogging, and bloom. |
| Following Relationship | Track the same detail for several frames. Judge whether it follows the main shape, disperses outward, remains at the old position, locks to the screen, or slides along a surface. |
| Dissipation Cause | Distinguish overall fading, shrinking, breaking at thin areas first, edge peeling, landing, or leaving the view. Control each separately while retaining final motion inertia. |

Write each layer as one line. Fill only fields with evidence.

| Start/End Frame or Time | Visual Evidence | Main Shape and Material Feel | Preferred Approach and Alternative Interpretations | Drive and Exit | What to Check During Validation |
|---|---|---|---|---|---|
| Fill based on the source footage | For example, a stable silhouette with bright streaks converging inward | Ring-shaped, thin, hollow center | Ring grid with UV rolling, or many short lines moving inward | The former moves sampling coordinates, the latter moves particles | Whether there are separate line ends protruding from the boundary, and if it still holds after changing the view angle |

Simple and clear phenomena directly determine the approach. List distinguishable candidates only when key mechanisms are ambiguous, and verify with minimal trials. When silhouette, motion, and manual adjustment controls can all be preserved, you must choose the simple solution that meets requirements and is easy to adjust.

## First decide where the shape and motion occur

- **Continuous unfolding, flexing, and hinged movement of a single piece**. A single model with bones and skinning, placing pivot points at real folding locations. Local vibrations can be layered on existing material displacement. Avoid continuously spawning a string of complete grids with similar shapes to simulate the same object.
- **Silhouette remains unchanged, internal texture moves**. First check model UV unfolding and material sampling. Use translation, rotation, polar coordinates, flow maps, and masks. Layered differences in speed, phase, and scale can produce thickness.
- **External silhouette undergoes coherent changes**. Consider model motion, bones, deformation targets, or WPO with sufficient segments. Complex topology changes can select matching pre-baked data. Do not require a 2D texture to bear the true silhouette.
- **A single object moves along a controllable curve**. A main shape moves along an existing trajectory or spline. Companion points and trails take only necessary positions, orientations, or history.
- **After leaving the main shape, each follows its own path**. Inherit only required quantities such as start point, initial velocity, and color. After birth, move according to inertia, drag, gravity, and lifecycle. Different layers emitted from the same impact can start simultaneously and stop at different times.
- **Local detail topology changes rapidly**. Smoke cloud tumbling, foam fragments, and fire tongue breaking can use sequence maps. Static variant atlases randomly select one grid cell and maintain it, avoiding accidental playback as a jittering animation.
- **Surface or camera effects**. Ground contact traces consider decals or surface meshes. Camera shake, vignetting, and chromatic aberration must have reference or requirement support, separated from world-space main shapes.

## Migration Practice

| Effect | Methods Selected from Which Evidence | Where It Can Be Migrated To | Common Errors |
|---|---|---|---|
| Fire, Cold Flame | Fixed root with wandering tip can use a rooted grid plus longitudinal flow, mask restricting the root, and vertex displacement at the tip. Obvious curling and breaking can switch to local sequences, sending embers separately | Aurora, toxic gas, energy curtains, silk banners | Same speed and amplitude from root to tip, making the whole look like it is sliding |
| Arc | Clear anchor point, main arc determines direction, branches are shorter and darker. Re-select local paths as needed, separating brightness short pulses from endpoint light | Vines, crack expansion, energy connections | Resetting the entire line every frame causes spatial drift |
| Ice Crystal Growth | Solid has faceted surfaces; first determine growth root and orientation within the model. Cluster and reveal out of time, calculating separately after fine fragments detach | Crystallization, rock spikes, flower bud unfolding | All components scale up proportionally from the center |
| Healing and Shields | First distinguish volume boundaries, flowing patterns, internal floating points, and contact feedback. The shell determines space, grazing edge light serves only for emphasis | Portals, barriers, scanning volumes | Only a bright ring remains on the front, with no thickness on the side |
| Dust, Clouds | Low-level diffusion and rising rolling separate into layers; short fragments exit first, fine dust lags. Local areas can use low-frequency motion combined with frame animation | Steam, sand dust, pollen, snow mist | The whole group shares uniform speed and the same frame phase |
| Abstract Energy Burst | First let silhouette and brightness sudden changes express impulse, with direction lines, scattered points, and surface residues exiting out of time | Wind pressure, magic hits, rhythm feedback | All layers reach maximum brightness simultaneously and fade out in sync |

## Artist controls

First validate the main shape using a reduced screen and grayscale. Points, lines, and surfaces serve as medium-priority composition references. Add corresponding elements only when lacking specific information. Create a small amount of designed main shapes first, then add secondary clustered changes, and finally sparse high-frequency details. Avoid isometric distribution, equally thick rays, uniform circular edges, and purposeless noise.

Make changes associated. For example, heavy fragments start slowly with clear arcs, dust follows the wind longer, and occasionally one or two fine bright streaks cross the main shape. Separate random quantities by birth or by time; direction, quantity, and area must have boundaries. If intensity is insufficient, first check contrast before and after, speed changes, pauses, and trails, then decide whether to add lighting.

Base your work on [Riot's explanation of clarity and hierarchy](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) and [the producer's case study using spheres and ribbon meshes at different speeds to build spatial hierarchy](https://80.lv/articles/from-realism-to-stylization-game-vfx-production). Choose techniques based on visual mechanisms, but specific values must be determined for the current assignment and shot.

## Choosing techniques before prototyping the primary shape

First set an observable target from a trial within this special project, then check the corresponding technique. The trial tests the selected main shape; permissions and asset scope are still determined by [workflow](core/workflow.md). The following materials retain the original specific cases from the project, with values, platform parameters, texture names, and dynamic channels judged against the current physical object.

| Visual issues to resolve | Where to find solutions | Determine before reuse |
| --- | --- | --- |
| Unsure which layer to build first | [Layers](effect-recipes.md#layers), [shapes and layers](shipped-effect-anatomy.md#layer-roles-and-their-numbers) | Would the main action still work without it? Build the essential shape first. Do not generate the decorative parts of a recipe with the primary layer. |
| A still frame matches, yet the moving effect looks like a sticker | [Single card](shipped-effect-anatomy.md#the-single-card), [material animation](shipped-effect-anatomy.md#how-niagara-animates-the-material), [single-particle exercise](single-particle.md) | What stays fixed? Where do bright streaks go? Which area thins first? Establish relative motion between the main pattern and its boundary before deciding whether separate pieces are needed. |
| Trails break on turns or when a face flips | [Curved surfaces and ribbons](trail-effect-anatomy.md#the-fan-problem), [motion paths](niagara.md) | Distinguish path history from a predetermined shape. Use a Ribbon to record a trajectory. A strip with continuous UVs may work for a fixed contour. Inspect the actual material parent for compatibility. |
| Expand the scope, deforming edge width and patterns accordingly | [Material Techniques](effect-recipes.md#material-tricks), [Wavefront](fx-wave.md) | Test enlarging the entire piece, sweeping through fixed regions, and independently varying the leading edge bandwidth; do not apply one approach to all circles |
| Many small shapes fly out simultaneously without a sense of force | [Particle Variation](effect-recipes.md#per-particle-tricks), [Group Layer](shipped-effect-anatomy.md#swarm-layers) | First define the release location, main direction, and distance and dwell difference between length layers, then generate stable differences at birth |
| Large shapes and rhythm are established, yet the image remains thin | [Secondary Emphasis](trail-effect-anatomy.md#the-accent-layers), [Time and Color](shipped-effect-anatomy.md#timing-and-colour) | First check for missing supporting surfaces, direction transitions, light-dark connections, or lack of lingering momentum after departure; only supplement observable differences |

Points, lines, and surfaces serve as medium-priority references. Surfaces define volume and negative space; lines indicate direction, speed, and path; points supplement scale and lingering effects. First shrink to see the main shape and empty areas, then view brush belly, fine edges, and point groups at original size. The three do not need to be mechanically assembled.

**Test one piece before deciding whether to split it.** First let the outer shape handle turning and occlusion, using existing textures or simple partitions for material tests. Let a traceable light-dark line pass inside the boundary. If surface flow is desired, directional flow should still be visible even if the outer shape remains stationary. If handoff requires true front-back exchange or leaving the carrier, replace with independent curved surfaces or detached particles. Return to actual compositing at the same camera position and check the image before and after changes. Handle existing user corrections, pure statics, and single-item revisions within authorized scope; do not add motion inside them.

Specific quantities and dynamic channels in old cases belong to their original recipes. Use Guiyue to read [actual parent](guiyue.md) and find corresponding inputs based on visual quantities to change. Do not copy dissolve, brightness, or offset numbers from old Cards; do not run unattached example tasks.
