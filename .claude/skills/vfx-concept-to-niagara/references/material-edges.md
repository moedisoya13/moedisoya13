# Material Animation and Dynamic Edges

Use this guide for texture reuse, opacity, flow, distortion, dissolve, and issues such as “looks like a rigid mesh,” “the edges are too regular,” or “only the whole layer rotates.” First find a feature you can track continuously, such as a notch at the root of an ink strip, a large opening in a shell, or the advancing front of a shockwave. Use it as a reference to describe changes on screen.

To design key shapes from wind-up to exit, read [Animated material shapes](material-shaping.md) first. If motion already exists but increasing a parameter produces no visible result, use [Material parameters and visual response](material-response.md) to diagnose it. This guide helps determine what should carry each action.

## 1. Decide what should move

| Observe | Possible controls | How to see that the division of work succeeds |
|---|---|---|
| Main body and spatial cross section | Mesh, particle orientation and size, and existing vertex animation when needed | Side and rear views show thickness, bends, and occlusion. The main silhouette remains recognizable in rotation. |
| Internal texture | Independently sampled main pattern, panning, shear, or flow direction | A bright streak can cross a specified notch while the outline stays stable. |
| Visible boundaries and holes | Stroke mask, local distortion weight, erosion grayscale, threshold, and edge width | The same section changes width, opening, or connectivity while the root and key negative space stay recognizable. |
| Strands, ink drops, and crystal fragments detached from the subject | Independent particles and, when necessary, a short Ribbon trailing the motion source | Detached parts retain their own velocities and lifetimes after the subject stops. |

Fixed magic circles, boundaries used to read information, and deliberately crisp graphics can stay stable. If the silhouette needs to move beyond the edge of the geometry, gain volume, or expose an inner wall, leave room on the rendering surface first. Then assess subdivisions, displacement, or independent structures. Changing surface UVs alone cannot draw pixels beyond the area covered by the mesh.

## 2. Get different results from one ink texture

Check the source for variations in ink density, breaks, forks, and grayscale along the stroke direction. Sweep the threshold to see whether fine strands, thin bridges, and dense ink disappear in the desired order. A binary silhouette lacks that sequencing information. Use an existing gradient or add a grayscale control texture. If the user permits only one image, start with the available UVs, vertex weights, and independent samples. State which motions still cannot be separated.

| Use of the same asset | Surface and sampling | Difference the viewer should see |
|---|---|---|
| Bursting ink mass | Sample a large continuous ink patch on a sphere or oriented card. Keep the main shape fixed and slowly shift the internal density. | A solid form appears at the burst point first. Thin areas open up and dense ink persists longer. |
| Thick arc of flung ink | Unwrap a curved strip Mesh along the gesture. Define the start and taper first. Advance the reveal front independently. | Stable root, passing dry-brush gaps in the middle, and a lengthening forked tip. |
| Ground ink ring | Use an unwrapped ring strip or an existing polar coordinate branch. Advance the front radially and vary local gaps around the circumference. | Clear outward direction, alternating density and negative space around the ring, and no jump at the seam. |
| Drifting ink drops and strands | Choose a stable crop, orientation, and aspect ratio at spawn. For a strand that needs to leave a real trail, generate a Ribbon from the moving source. | Speeds, directions, and lifetimes diverge. Detached parts no longer shrink in sync with the entire mass. |

Differentiate the layers first through composition, crop, direction, and erosion order, then adjust tiling, initial phase, and speed. If the same distinctive notch keeps repeating, change the sample region or add a few variations of the large shape. For a one-off stroke, use a reveal or sweep. Only loop a panning motion on seamless internal patterns. When channels in one file share one sample, packing them together cannot give them independent flow speeds. See [Texture design and production](textures.md) for detailed sampling and import conditions.

## 3. Match edges to the substance and direction of force

- **Ink strip.** Keep the root dense. Use varied negative space and dry-brush gaps in the middle. Stretch the tail into strands and break it along the direction of the swing. Vary the positions and strengths of notches on opposite sides. Start with a few legible large gaps, then add a little fraying. Uniform noise alone can produce an entire ring of sawtooth edges or high-frequency flicker.
- **Energy sphere.** Preserve the most recognizable opening. Erode the narrow connecting bands first, then connect neighboring holes. Make edge color follow the same break. If the image calls for a rupture, scaling down the entire sphere or decreasing global Alpha will only produce shrinkage or a fade.
- **Edges of different substances.** Keep the travel direction legible at the shockwave's leading edge and stagger breakup along the trailing edge. A stream of water retains a continuous main body, narrowing at the tip before flinging droplets. Let flames branch upward, smoke curl more slowly, and ice crystals grow along branches while retaining hard corners. Choose according to the reference and scale.
- **Range and decoration.** Keep the ground boundary of the active area legible. Restrict local light sweeps and erosion to decoration. When fragments along an edge must synchronize with an opening, use shared readable anchors or existing position data. When only a material threshold is available, distinguish rough synchronization from exact correspondence.

For a splash of ink, reveal the entire gesture rapidly and hold the main shape briefly. As the whole form slows down, let the internal ink pattern keep moving, accelerate erosion at the trailing edge, and leave a few droplets in flight at the end. Inspect the peaks of the main shape, brightness, openings, and detachments separately over time. Establish exact durations, threshold direction, and noise multipliers by testing the actual assets.

## 4. Give every action a clear control source

Work back from the desired change to the actual input. If one input intentionally drives multiple layers, record why they should change together. If two layers need independent movement, check whether they share the same UVs, time source, particle attribute, or MI. A parameter's name alone cannot establish that it drives a particular effect.

| What to control | Where to look first | Comparison |
|---|---|---|
| Stroke shape, tonal range, fixed mask, static branch | Actual parent and effective inputs of the dedicated MI | Keep motion fixed and check whether replacing a texture or changing color also affects another reference. |
| Ink fragment tile, starting angle, phase, aspect ratio | Stable initial values in Particle Spawn | Track the same particle and look for unintended tile changes and jitter. |
| Internal pattern movement, erosion, distortion weight, brightness falloff | Time source, dynamic parameters, and render bindings in Particle Update | Advance one value at a time. The root stays stable as the main pattern moves. Openings actually change as the threshold advances. |
| Two simultaneous layers with different materials | Existing branches or multiple Renderers sharing one simulation with separate MIs | Inspect bright and dark layers separately, then judge color buildup, occlusion, and cost in the composite. |
| Arc intersections, thickness of hole walls, inertia after detachment | Geometric cross section, particle pose, or independent motion source | Orbit the camera and move the spawn source away. Inspect front-to-back relationships and the world positions of older particles. |

For example, an ink arc swings out and then breaks apart. Separate progress along the arc from retention at the root. Let the internal pattern continue forward and begin eroding the tail's grayscale only after the main gesture reads clearly. Give flung strands separate spawn points and tangents. If an existing branch supports only one set of offsets, prefer available independent UVs or another compatible instance. State what still cannot be done.

For complex inputs, record key controls in the order visible feature | actual input and effective range | who writes it and when | who reads it | single-variable observation. Report only items inspected in the actual setup and tested by comparison as verified. See [Epic's material parameter expressions](https://dev.epicgames.com/documentation/en-us/unreal-engine/material-parameter-expressions-in-unreal-engine).

## 5. Trace the final material back to its animation inputs

1. **Check the final binding.** Follow [Renderer selection and material overrides](renderers.md) to confirm each slot's source, then inspect the dedicated MI, Parent, and enabled branches. Record blend mode and shading model separately. Unlit controls shading. Translucent controls transparent blending. When counting, state whether the unit is an instance, emitter, or actual draw layer. The number of translucent layers does not tell you whether the edges animate.
2. **Select the mode for brightness and occlusion.** For dark ink over a bright background, try Translucent + Unlit with variable opacity to preserve dense solid ink and locally thin edges. Pure Additive brightens and cannot darken the background. For sharp holes or stable depth occlusion, evaluate Masked or an Opaque structure with real openings, subject to compatibility. Check the parent's available outputs first. After switching modes, test holes, backfaces, and overlaps. Check sorting and overdraw if there are too many transparent layers.
3. **Verify coordinates.** Use direction markers to confirm the axes along the path and across its width. If UVs currently look up a color ramp, opacity, or other data, panning may change only the color or density. Retain necessary data, provide a separate unwrap for the stroke, and check whether the MI can select those UVs. Test the transparent margins with extreme offsets and distortion to prevent clipping and limit unused transparent area.
4. **Test inputs separately.** Lock the mask and move only the main pattern. Then lock the pattern and change only local distortion. Test distortion strength, distortion texture offset, the weight of each affected target, dissolve threshold, and dissolve texture offset separately. The threshold determines which areas remain. The offset changes where the decision is sampled. Trace final visibility to find what limits the outline. After one adjustment, check whether other samples move with it. Inspect edge width and softness to avoid a uniform bright line around the entire perimeter.
5. **Connect Niagara.** For branches supporting constant and dynamic inputs, first verify two distinguishable constants in the dedicated MI. Switch to dynamic test values and check the parameter index, component, Renderer binding, write stage, and time source. If only a dynamic path exists, diagnose directly with distinct dynamic constants. Use initial phase for spawn variation and update curves for progress along the path and erosion. Check whether built-in material time advances the effect a second time. In Guiyue projects, confirm channels against the actual version and leave the master material unchanged.

## 6. Retest the same feature

Keep camera, exposure, and time comparable. Choose tests based on the issue. When holding one quantity still, let other time sources under observation continue advancing.

| Symptom | Isolation test and evidence for revising the diagnosis |
|---|---|
| The ink strip looks like a single plastic ribbon | Hold overall rotation and scale still while advancing the material. Track both edges of the same cross section to distinguish passing patterns, local erosion, and translation of the entire strip. If only brightness changes when the boundary should move, inspect the visibility branch, weights, and UVs. |
| The pattern flows but the outer edge stays straight | Inspect the effective opacity silhouette alone. Check whether the mask always fills the mesh. If geometry clips the edge, adjust the margin and cross section first. |
| The bright edge overwhelms the ink or the subject disappears as it turns | Disable bloom, switch between light and dark backgrounds, and inspect front and rear layers separately. Distinguish exposure, translucent blending, sorting, surface orientation, and side-view thickness. |
| Rich detail up close but flicker at gameplay distance | Return to target resolution and normal speed. Inspect strand width in pixels, mip levels, noise frequency, and temporal sampling. Preserve the large shape and main openings first. |
| The ending looks like the whole object shrinks back | Compare frames around the appearance of gaps, the breaking of connections, fragment spawning, and the end of the main shape. Confirm that fragments have genuinely independent paths, then review the composite. |

For technical references, see Epic's [blend modes](https://dev.epicgames.com/documentation/unreal-engine/material-blend-modes-in-unreal-engine?lang=en-US), [shading models](https://dev.epicgames.com/documentation/unreal-engine/shading-models-in-unreal-engine), and [UV animation](https://dev.epicgames.com/documentation/unreal-engine/animating-uv-coordinates-in-unreal-engine?lang=en-US). For production examples, compare [RzFX on tail distortion and erosion](https://realtimevfx.com/t/rzfx-flow-trail-breakdown/6483) and [Spyro on different speeds with one texture and independent masks](https://realtimevfx.com/t/spyro-sketch-32/12006). Adapt only features the target parent actually supports.
