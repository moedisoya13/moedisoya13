# Timing and Niagara Implementation

## Choose a time reference

When you first need to design the weight of an action, order its peaks, or diagnose a weak impact, see [Timing and multi-attribute curves](timing-design.md). This guide implements the chosen motion relationships through triggers, particle ages, trajectories, and independent simulations.

Mark any established moments in the character action, release, actual activation, stop, or cancellation. When travel time varies, schedule changes after impact relative to arrival. For a looping effect, distinguish entry, stable loop, and exit. Check what remains when stopped midway. Instant feedback can start at its peak.

With a motion reference, judge attention, impact, and hold time at normal speed first. In slow motion, track fixed landmarks to rule out apparent changes caused by camera movement, edits, or exposure. For constant frame rates, divide the frame difference by the frame rate. For variable frame rates, read timestamps. If a frame-by-frame review is required, cover the specified interval and identify missing frames.

With only still concept art, establish the relative order of events first. When the visual design allows creative choices, propose a timing plan to try and explain the action the player should read.

| Observed discrepancy | Try first | What to look for in playback |
|---|---|---|
| The charge drags | Settle the outer silhouette and accelerate the inward flow of internal patterns. Leave brightness headroom for the main peak. | Progress remains visible throughout the charge. |
| The burst feels loose | Keep activation time fixed. Concentrate the main expansion into a shorter interval and reduce interference from the previous beat. | One clear burst reads at normal speed. |
| Strong action but an illegible graphic | Allow the complete main silhouette to remain visible briefly before enlarging openings or dissolving it. | The key shape from the concept is recognizable. |
| The exit leaves too much behind | Reduce highlights and broad solid shapes first, allowing a few dim fragments to continue moving. | Focus is clear when the next action begins. |
| The loop feels mechanical | Keep the main form stable. Vary local flow speed, phase, and intermittent changes. | No obvious jump appears across several loops and key beats stay synchronized. |

Use simplified forms to compare two timing versions that differ in one respect. Keep a few key colors where layers depend on color differences for recognition. If the silhouette is clear but lacks force, first compare displacement over two equal intervals. Then check whether the main shape is hidden at peak brightness.

## From storyboard to controls

Describe each layer's action in one sentence first. For example, “The gap in the outer ring stays in place. A bright pattern travels around it once, releasing debris as it passes.” Assign a position source and time source to each action. Test assumptions about space, UVs, or materials on a single layer first.

| Action | Controls to check first | Minimum check |
|---|---|---|
| Start, sustain, cancel | System and emitter life cycles, loops, delays, Burst, or continuous spawning | Count spawns on the first trigger, repeated triggers, and early interruption separately. |
| Spawn position and initial variation | Set anchor, direction, lifetime, initial size, and fixed variant in Particle Spawn. | A particle in motion does not switch images or pick a random direction every frame. |
| Movement, expansion, deceleration | Position, size curves, forces, and solver order in Particle Update | Check whether direct position writes and velocity integration both apply. |
| Surface reveal and breakup | Fixed MI settings, particle dynamic inputs, and Renderer bindings | Lock the main pattern to check the threshold. Then lock the threshold to inspect pattern motion. |
| Historical paths and detached remnants | Sampling source, world position, historical point order, inherited velocity, and independent lifetime | Remnants should stay behind when the subject turns or moves away. |
| Dark strokes and glow | Choose a blend mode that retains dark colors. Control glow coverage separately. Pure Additive cannot darken the background. | Switch between light and dark backgrounds to check outlines. Orbit the camera to inspect translucency sorting. |

### Layering and synchronization

- Consider separate Niagara Systems (NS) when trigger positions, life cycles, and cancellation times can vary independently. Layers sharing one event may reside in the same NS. When layers share the same particle transforms and lifetimes, first consider multiple Renderers in one emitter. Consider splitting the simulation for independent paths, spawning methods, or lifetimes.
- A single Sprite or Mesh particle can represent an entire layer. To separate grouped flying strands on an old mesh into independent particles, first decide how many spawn at a time, how long spawning continues, and when it stops. Preserve the main stroke gesture and event timing before staggering details. Check looping and repeated triggers. Distinguish particles spawned per event, particles actually alive, and particles visible on screen.
- Normalized particle age describes only that particle's life. If the curve takes `Particles.NormalizedAge` as input, the target key position is `(target time − spawn time) / lifetime`. To synchronize at 0.30 seconds, a particle spawned at 0.10 seconds with a lifetime of 0.40 seconds uses 0.50. A particle spawned at 0 seconds with a lifetime of 1 second uses 0.30. If the target falls outside the live interval, change the spawn time or lifetime. When lifetimes vary randomly but peaks must align, first consider existing shared time or action bindings.
- For a hit, cancellation, or early stop, define which layers end immediately and which stop spawning and dissipate naturally. Check whether the actual component remains alive. If the component is removed immediately, extending particle lifetime alone cannot preserve the aftereffect.

### Decide which variations may be random

| Control level | Common elements | Judgment |
|---|---|---|
| Locked | Hit position and time, main direction, effective radius, distance between twin lines, and the most recognizable opening | After changing the seed, the player still reads direction, range, and main action correctly. |
| Limited range | Thick arc phase and width, spike length, initial crystal fragment velocity, and local erosion along an opening | Preserve the main composition and motion trend. Limit lateral deviation, maximum size, and occlusion time. |
| Wider variation allowed | Ink dots, embers, light fragments, and trailing strands | Spawn region and total brightness still support the main action. Avoid clumps that cover the focal point or cut short the aftereffect. |

For example, when crystals fly off a sphere, determine the outward direction from the spawn position and burst center first, then allow a small tangential deviation. Assign initial velocity, drag, gravity, spin, and independent lifetime to each particle as needed. To stagger flight, spawn several particles in one emitter and select consistently from a few Mesh variants. Merging the entire ring of fragments into one rigid Mesh particle means global scaling can only change the size of the group. It cannot make each fragment fly and rotate independently.

Set stable variations such as size, variant, and initial phase at spawn. For continuous perturbations, prefer time-continuous noise or curves. Repeated random draws every frame can cause jitter. First fix the seed, time step, and framing to reproduce an issue. Then change seeds to recheck occlusion, empty areas, and peaks. Do not rely on a fixed seed for identical results across frame rates. See [Epic's emitter settings](https://dev.epicgames.com/documentation/unreal-engine/emitter-settings-reference-for-niagara-effects-in-unreal-engine).

### Whose path does the Ribbon record?

- Distinguish a connection between two endpoints, a predefined curved stroke, and a path left behind by movement. Consider a Beam or controlled strip for the first. For a fixed gesture, try a curved surface with a progressive reveal. For historical trails, try a Ribbon first. A single effect can combine a Mesh main arc with secondary Ribbons flung off it.
- Check the actual sampling source. When the component moves, consider spawning by distance traveled. If the component is stationary and the projectile head is an internal particle, obtain the head or orbiting source position first. Do not assume Spawn Per Unit on the component will read the internal particle's path. For traditional Niagara location events, check CPU simulation, Requires Persistent IDs, the sending module, and the receiver. For other approaches, check the target version's existing data access capabilities.
- For a double trail, first orbit two sources around the same flight axis at different phases. Check their individual paths before connecting them into strips. Assign distinct RibbonID values to multiple paths in one renderer and maintain RibbonLinkOrder within each path. Use strip width, lifetime, facing, and UVs along the path to control the head-to-tail transition. For tiling along a path, check world distance and seams. For stretching over the whole length, check pattern deformation.
- When movement stops, let old points expire according to lifetime. Test sharp turns, teleports, respawns, and different frame rates separately. Check for old points being dragged along, links across breaks, sideways flips, and broken strips. For ground trails, also check the height source. See [3D spatial design](spatial-design.md), [Epic's Ribbon rendering properties](https://dev.epicgames.com/documentation/unreal-engine/render-module-reference-for-niagara-effects-in-unreal-engine?lang=en-US), and [location events](https://dev.epicgames.com/documentation/en-us/unreal-engine/events-and-event-handlers-in-niagara-effects-for-unreal-engine).

### Translate a storyboard into modules

Consider a single irregular starburst. If the star must be immediately recognizable at impact, use one Spawn Burst Instantaneous in Emitter Update for the subject. Set initial facing and size in Particle Spawn. Adjust size, color, and material visibility separately in Particle Update. Choose a Sprite for a fixed view or a Mesh when side views need thickness. Let the points read clearly before driving breakup through an existing Dynamic Material Parameters channel. Simulate fragments separately only when they actually detach. If turning off the soft glow makes the shape clearer, reduce the glow's coverage or brightness first.

### When dynamic parameters do not change as expected

In analysis-only work, mark unknown parents, switches, and channels for checking. Once inspection is authorized, follow [Renderers and material overrides](renderers.md) to find the MI actually in use. Then inspect Parent, blend mode, renderer compatibility, active branches, and sampling channels. Confirm that an input works using two clearly different constants before checking parameter index, component, Renderer binding, and curve time source. Avoid copying channel numbers directly from another instance or version.

If one curve moves two patterns at once, hold the main pattern and mask still in turn. Check for shared coordinate transforms, built-in time, and duplicate writes in Spawn and Update. If breakup occurs in the correct area but fragments are misplaced, verify whether the actual spawn source supplies the corresponding position, direction, and time. A material threshold cannot directly provide a 3D spawn point.

## Verification order

After production is authorized, first check the blockout silhouette, main movement, and negative space at the target camera and scale. Isolate a single layer to check movement, then replay the composite. Judge readability at normal speed, inspect misalignment frame by frame, and look for intersections from side, rear, and moving cameras. For multiple instances, check screen coverage, translucency overdraw, and measured execution time against the project budget. Report only actual views, intervals, and test results.

For technical details, see Epic's documentation on [particle update and normalized age](https://dev.epicgames.com/documentation/zh-cn/unreal-engine/particle-update-group-reference-for-niagara-effects-in-unreal-engine), [emitter stop behavior](https://dev.epicgames.com/documentation/en-us/unreal-engine/emitter-update-group-reference-for-niagara-effects-in-unreal-engine), [shared simulation and multiple renderers](https://dev.epicgames.com/documentation/zh-cn/unreal-engine/scalability-and-best-practices-for-niagara), and [material blend modes](https://dev.epicgames.com/documentation/unreal-engine/material-blend-modes-in-unreal-engine?lang=zh-CN). Use module names and options from the target project's version.
