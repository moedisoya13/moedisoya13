# Separate motion first, then systems and emitters.

### Inputs are displayed but cannot be written to.

When the interface lists only module resources while the input list is empty, you must verify planned module instances within the target phase, read the actual input tree and parent switches. Do not treat incomplete asynchronous requests as empty results. You must wait for request completion, compilation finish, and expiration check before inspecting stacks and visuals at different moments under the target camera. Do not create unrelated modules to probe.

When an input name appears in the list, you must first verify module instances, control modes, and parent static switches. If the current mode scales by axis, do not write curves to hidden uniform multipliers. You must first obtain actual effective components and input types from the current instance, then select according to original axial intent. Only adjust parent switches when modification is explicitly planned; after adjustment, you must refresh and re-read the input tree. Stop the item if returning an empty structure, unable to distinguish same-named components, or still hidden; do not guess paths for repeated writing. After repair, you must re-read intermediate values of the representative segment and re-verify visuals.

## Decision order

| Actual Relationship | Organization Method |
|---|---|
| Trigger moments, coordinate sources, cancellation, duration, or mutual reuse are independent | Split systems by phase. Charging, flight, hit, and ground continuous zones can trigger independently. If only one phase exists, implement only that segment. |
| Same event requires internal time synchronization | Prefer one system containing several emitters. Split layers by birth shape, simulation method, space, time, or exit method. |
| Sharing positions, velocities, and lifetimes of the same batch of particles | You must first evaluate single emitters with multiple Renderers, such as entity plus soft glow. Check if different visible periods are needed. |
| Same source but tails record history, debris detach, or smoke delays | Independent emitters receive necessary source data or share starting anchors. Do not let detached parts continue to be pulled by the main shape. |
| Changing only surface patterns | Use masks, scrolling, perturbation, sequences, or gradients in allowed MI. First verify if new simulation is needed. |

According to [Niagara Organization and Performance](https://dev.epicgames.com/documentation/unreal-engine/scalability-and-best-practices-for-niagara), judge emitter count and simulation overhead considering multiple renderers, instance counts, and usage scenarios. Do not create systems to fit fixed layer counts.

When involving model scaling, particle speed variation, and staggering, first verify local axes, lifetime progress, axis peaks, and actual interpolation against [Motion Curves and Intermediate Displacement](motion-curves.md).

## Place design in the correct phase

- Systems or emitters handle triggering, looping, delay, duration, and stopping. Set batched Burst, continuous emission, or distance sampling according to actual appearance moments. When shortening long fully transparent wait segments, preserve original motion phases, mask progress, and tail frames. If preheating is required to generate trails or events, first verify necessity.
- Particle Spawn determines initial position, direction, velocity, size family, atlas variant, random phase, and stable difference amounts. Preserve fixed random results per particle, avoiding changing maps or speeds every frame. Particle Update handles curves with age, forces, drag, color, size, and animation progress. Verify solution order to avoid simultaneously writing positions and integrating velocities causing accumulation. Before automated editing, confirm phase, modules, and input names against the current emitter's actual stack. If a module cannot be found, first verify script phase and actual name; do not create during query.
- First consider the relationship between local space and world space. Sample emission points at birth for free motion afterward, suitable for Mars, debris, and dust points. Patterns always sticking to surfaces continuously follow. Parent body movement tests directly distinguish both.
- For sheet-like particles spreading outward from an impact center, use ring or disk internal sampling, radial velocity, slight tangential deviation, stable drag per particle, and independent self-rotation. Decide landing, surface sticking, or floating based on visuals. Bind to rings only when long-term adherence to expanding boundaries is needed.

When involving debris flying out from dissolve edges, multiple emitters flashing at the same moment, or age peak offsets, check actual transferable data, first frame, and subsequent simulation against [Shared Position and Time](material-motion.md). Select several visible positions for re-testing, record alignment methods and errors.

## Sustained effects and loops

1. You must first determine if it is continuous stability, strict cycle, continuous emission, or a one-time action. Do not treat loops as clearing and rebuilding every round. For one-time triggers, check stopping emission and the exit of the last particle.
2. Strictly determine a common timing source for the cycle. You must align the start and end of textures to tileable phases, and you must check geometry and brightness values and speeds before and after cycle boundaries. Random states must satisfy user repeat requirements. Loop playback must check crossing points with their surrounding frames; do not compare only the first and last repeated frames.
3. When cutting in mid-sequence, you must verify generated objects, pre-roll, simulation history, and current phase. You must test whether playing from the start and cutting in directly meet the same requirements. When replaying, stopping early, or re-triggering, you must separately check generation, survival, afterglow, clearing, and residue.
4. Continuous connection must allow both ends to update correctly in space with anchors. When detaching from a layer, you must sample actual position, orientation, and required velocity at the event; do not inherit parent transforms repeatedly afterward. Re-verify moving anchors to confirm connections have not loosened and detached parts have not been pulled back.

### Detached positions must have a source.

- You must record the event timestamp, coordinate source, local-to-world space conversion, and actual receiver. Prioritize reading explicitly bound components, slots, source particles, position events, or anchors in sequences; do not simply write "born from correct position".
- For straight connections with known breakpoint ratios, interpolate breakpoints using world positions of both ends at the same moment and the breakpoint ratio. For curved paths, you must take real positions along the path; do not fake them with straight-line interpolation between ends. When topology, coordinates, or timestamps are unreadable, resolve data sources first; do not approve detached layers before verification.
- You must verify positions before, during, and after the event. First fix scatter and initial velocity to check the emission point, then restore motion and move the original anchor to confirm the detached layer is no longer continuously driven.

## Paths and trails

1. When only one main shape exists, use a single Mesh Particle or an existing movable model. Along existing splines that can be bound, take positions and tangents by distance, distinguishing time curves from spatial curvature. Check space transformations, start/end points, direction, and turn roll. First confirm [Spline Data Interface](https://dev.epicgames.com/documentation/unreal-engine/API/Plugins/Niagara/UNiagaraDataInterfaceSpline) can read real components in the current host; without a bound source, do not treat manual curves as connected splines.
2. Continuous trails must record past positions. Clearly identify the sampling source: center, local edge, bone slot, or specific particle. A single source can leave short-lived sampling points along its path. For multiple sources, ensure each trail has its own Ribbon ID, with point order stably increasing within each trail; check for crossing during rebirth, sharp turns, teleportation, and stopping.
3. When using traditional event methods, the source emitter must confirm CPU simulation and enable Requires Persistent IDs, emitting position events in the update phase, while the receiver uses an Event Handler to generate sampling points. Group by source identity, verify received positions and actual carried attributes. For GPU paths, first check read-particle or shared data schemes supported by the current version, or place only a small number of sources and trails on CPU; do not assume traditional events work directly on GPU. [Events and Handlers](https://dev.epicgames.com/documentation/en-us/unreal-engine/events-and-event-handlers-in-niagara-effects-for-unreal-engine)
4. Use width, transparency, UV along the path direction, tiling distance, and particle lifetime to determine head-thick-tail-thin, residue, and broken tails. After the main shape stops, let generated trail points complete their lifetime. Ribbon strips facing the camera may roll sideways; when evaluating circular cross-sections, assess mesh band thickness or available ribbon shapes in the current version. [Ribbon Attributes](https://dev.epicgames.com/documentation/unreal-engine/API/Plugins/Niagara/UNiagaraRibbonRendererProperties) and [Ribbon Cases](https://dev.epicgames.com/documentation/en-us/unreal-engine/how-to-create-a-ribbon-effect-in-niagara-for-unreal-engine)

### Breaks appear at continuous trajectory handoff points.

First distinguish whether breaks come from geometry, visibility, or lifecycle. View before and after handoff using original velocity, then check along the same time axis.

- When the carrier has disconnected, you must verify path sampling moments, source world positions, generation times of the first and last particles, indices, and grouping. In high-speed segments, first check distances between adjacent sampling points; do not cover breaks by adding random particles.
- When the carrier is continuous but bright streaks break, you must verify along-path UV, endpoint fading, texture addressing, and dissolve boundaries. Increasing emission at this time cannot fix incorrect edge masks.
- When breaking upon hitting a target, you must check the sequence of source stopping, tail disappearance, and next-stage takeover. The main shape can stop, but already generated trails must continue to decay as agreed. During re-verification, simultaneously check head access, rear residue, and whether intentional gaps are preserved.

## Take short impact as an example

First determine the impact moment and orientation. Use irregular models or brief surface expansions for large shapes. Pull out speed with a few directionally clear scale groups, add trails to some bright spots, and let the rest depart freely. Use independent decals or dust for contact positions, leaving only the slowest-decaying layer at the end. If the silhouette is stable while the interior tumbles, stack local sequences to avoid baking all volume into large screen-aligned patches following the camera. Keep only layers supported by references.

## Complete the inspection.

- Compare the correct Niagara Renderer, material usage markers, particle colors, dynamic parameter groups, actual bindings, and switches. Mute layers one by one to determine whether the issue lies with assets, materials, emitters, or combinations.
- Check first playback, repeated triggers, stopping during movement, or cutting shots according to shot needs. Verify necessary loop resets, tails, boundaries, and large-area transparent overlays. Perform individual tests only when anomalies exist or performance conclusions are required.
- When downgrading is needed, first compress distant weak details, screen coverage, and repeated sampling while preserving the main silhouette, direction, timing, and necessary range hints. Independent triggering, placement in the level, and connection to game logic are three separate matters; describe them according to their actual completion status.
- When migrating to another engine, first find corresponding features for spawning, updating, rendering, history sampling, parameters, and atlases. Migrate motion principles and recheck modules and limitations. For example, [Unity Atlas Animation](https://docs.unity3d.com/6000.0/Documentation/Manual/PartSysTexSheetAnimModule.html) can separately control start frames and time-based frame playback, so UE parameter indices cannot be copied directly.

## Distinguish between long strips, arc ribbons, and moving trails.

- When start and end points are known in advance and the path remains stable by design, you can directly use ribbon meshes with continuous UVs. When bright streaks on a fixed arc ribbon fluctuate in speed, first [measure equal U distances](uv-motion.md) before modifying time curves. Consider Beam or corresponding ribbon solutions only when two anchor points remain continuously connected. Use Ribbon when truly recording continuous history and check the point order read by the host.
- After a turn, if shapes fan out like equally spaced straight lines, first check whether each long mesh patch retains only the spawn direction. Draw source positions to verify whether the centerline can change continuously along the curve. Adding random tilt angles may expand the fan shape; prioritize correcting sampling and continuity, then use a small number of independent scattered points to supplement timing.
- Verify distance-based sampling at low speeds, stopped states, extremely high speeds, and jumps. Compare segment lengths under different frame rates for frame-based sampling. Distinguish between model normals, ribbon orientations, and particle motion coordinates. When the parent rotates, check whether world velocity is rotated again. Segment during teleportation and limit instantaneous inheritance amounts.
- Trail front exposure, along-path decay, and end convergence can be controlled separately. First confirm bandwidth, UV scale, head-tail direction, and material sampling conventions. Do not assume that automatic offset by age remains effective when tiling by distance. Texture height or brightness can form local detachment via soft thresholds, while overall opacity is responsible for general termination. Whether color is determined by particles or MI must be verified by checking actual material branches.

## Performance verification.

First determine test conditions based on target platform, closest shot, and on-screen quantity. Examine CPU costs for system instances and emitters separately, along with simulation and vertex overhead, screen coverage, semi-transparent layers, material sampling, and sorting. When timing and control amounts can be preserved simultaneously, compare mesh arrays with stable indices, single emitter with multiple renderers, and distance-based downgrading. Use measured data from target devices to decide trade-offs. Do not derive budgets from emitter counts, single-particle ratios, or one-time compilation results.
  
## Manual adjustable judgments.

After modifying a start point, hit moment, or landing point, identify which areas need corresponding adjustments. Arrange the main shapes, trails, hit anchors, and surface decay that should coordinate on clear tracks. Preserve local coordinates and attachment relationships. Objects spanning stages must remain continuous; check position, size, velocity, opacity, and the final trail segment. Hiding delays within numerous Alpha curves makes overall reordering difficult. Do not share an emitter that cannot be independently adjusted among different simulation responsibilities, nor build separate emitters for every particle with the same logic.
