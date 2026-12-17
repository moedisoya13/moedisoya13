# Scene, Free Perspective, and Positioning Deviations

## Establish comparison conditions within the target environment.

1. Verify level scale, character size, landing points, world axes, ground slope, primary camera position, and allowable approach distance. Use characters or known objects as scale references. When no explicit values exist, write provisional proportions as assumptions.
2. First observe the scene without VFX in user-specified environments to record main light direction, sky light, ground color and reflections, brightest and darkest areas behind the camera, fog, and existing post-processing. Only add necessary ground, scale objects, and lighting to empty scenes based on references. Limit modifications to the scope of task authorization.
3. Align camera position, height, pitch, field of view, aspect ratio, and target resolution. Separate perspective foreshortening from shape changes. Record viewport exposure coverage, camera post-processing settings, and level-activated post-processing volumes.
4. Formal comparisons must maintain deliverable exposure. When comparing materials separately, record the temporary exposure and restoration values used. Keep time, random seeds, cameras, and backgrounds consistent during comparisons. Restore game settings at the end and check for abnormal darkening, motion trails, and color shifts after strong flashing. Do not permanently alter global exposure to fix a single MI.

[Exposure and Game Viewport](https://dev.epicgames.com/documentation/unreal-engine/auto-exposure-in-unreal-engine?lang=zh-CN) and [Emissive and Bloom](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-the-emissive-material-input-in-unreal-engine) can be checked separately for metering, peaks, and halos. Unlit surfaces still affect exposure, tone mapping, applicable fog, and post-processing. High material brightness does not mean surrounding objects receive corresponding illumination. When environmental feedback is needed, first check if the ground and nearby models actually brighten with the effect before deciding to add a controllable, short-duration lighting layer.

## Free perspective observes spatial relationships.

Judgment criteria are whether different viewpoints can identify the same object, with credible perspective, occlusion, and motion direction. A cylinder shows a circular cross-section from above, the column body from the side, and front/back arcs with thickness from an oblique top view. Allow outlines to change with perspective. Check if openings or closures exist, whether thin walls require inner surfaces, and if tops and bottoms enter the camera frame. Retain point lights, fine dust, and soft fog facing the screen, but ensure key volumes can support side-view carriers.

Set temporary displacement and orientation keyframes for cameras in Sequencer only when multi-view requirements exist or spatial problems are discovered. Select corresponding cameras to observe front, side, back, and high/low viewpoints. Do not force viewport locking or rewrite original camera curves. Check backs, seams, flips, sorting, and boundaries. Do not claim 360° verification without surrounding observation. Fixed shots follow actual framing.

## Isolate variables by symptoms.

| On-site Symptoms | Initial Comparison | Priority Adjustment |
|---|---|---|
| Preview looks good but level appears gray/white | View game exposure, local exposure, post-processing, and fog on the same frame, then check overlay layers | Restore dark areas and main color hierarchy first, then adjust local peaks and halos |
| Dark areas normal but bright areas disappear | Place in the same level with shadowed and bright ground to check material blending and background contrast | Support shape using colored subjects, outlines, and light/dark differences, with minimal emissive emphasis |
| Hard lines or intersections appear on the transparent layer touching the ground | Hide one layer to check grounding depth, plate intersections, mask edges, and particle sorting | Depth fading only handles applicable boundaries. Modify shapes, spacing, or edge fading to avoid global top-level placement |
| Large surfaces show triangular blocks in fog | Check mesh density and parent fog settings, comparing different distances | Use compatible parents or locally densify the mesh. Do not modify the parent material's fog switch |
| Front arcs are smooth but side views look like origami | Turn off surface patterns to observe contours, normals, segments, and pivot points | Adjust geometry, WPO masks, and amplitude. Texture resolution cannot compensate for missing vertices |
| Flame slides with the object as a whole | Compare local and world coordinates when stationary, moving, and stopped | Check UVs and particle positions while root follows and detached embers retain inertia |
| Object suddenly disappears or lines cross during a camera rotation | Display the bounding volume and compare backface culling, distance field clipping, Ribbon ID, and sorting order | Fix based on the actual cause; boundaries must cover motion and displacement extremes to avoid infinite scaling |
| Incorrect only at high speed or continuous playback | Compare single frame with continuous replay, checking temporal history, particle sampling intervals, and motion blur | Adjust spawn intervals, tail segment lifespan, and bright peak duration; do not directly paint residual images into textures |

Check fog and transmission issues via [Epic Material Properties](https://dev.epicgames.com/documentation/unreal-engine/unreal-engine-material-properties?lang=zh-CN) and [Volumetric Fog](https://dev.epicgames.com/documentation/zh-cn/unreal-engine/volumetric-fog-in-unreal-engine). See [Ryan Rosanky's Production Interview](https://vsquad.art/blog/expert-interviews/ryan-rosanky-on-vfx-production-gameplay-clarity-and-making-effects-feel-right-in-games/) for the relationship between camera distance, occlusion, and transparent layer cost.

## What to Retain During Review

Retain reference and live footage at the same moment, normal playback and required slow motion, and angles that best illustrate spatial relationships. Record one primary difference, modification, and retest result per round. Establish a time comparison for covered intervals during frame-by-frame review of the entire sequence, marking intervals that cannot be matched or were not checked. Output detailed tables only when requested by the user.

## Evidence and Determination

Read-only audits must explicitly state whether live measurement occurred this time. If actual duration was not captured, clearly write "Not measured this time" and specify whether existing captures, static assets, or visual phenomena are available. Historical data must indicate its source and must not be treated as current measurements. If a baseline under identical conditions is missing, or if differences between old versions or before/after changes are smaller than repeat measurement fluctuations, determine the benefit as unconfirmed. Do not modify the project, disable effects, or alter user requirements due to insufficient measurement conditions.

## Identify Where Material Cost Is Spent

Performance comparisons must fix the camera, resolution, quality settings, instance count, playback start point, and seed. Warm up first, then measure segments under normal viewing distance, closest shot, and expected on-screen quantity. Retain baseline results with effects off and results with effects on, analyzing CPU, GPU, and peak moments separately. Ensure no compilation or import occurs during sampling. If no target device is available, list measured devices in a separate record; do not claim the target device passes.

| Observed Change | Perform Comparison Using Same Action Segment | Priority Retention |
|---|---|---|
| Cost Spikes After Getting Closer | Keep particles and patterns static, tighten large transparent negative space or disable a wide halo layer in a dedicated test build, then compare coverage, overdraw, and GPU time | Main silhouette, necessary soft edges, and range indicators. Grids fitting the silhouette may save pixels but increase vertices |
| Slower After Enabling a Branch with Same Layer Count | Test distortion, extra sampling, or background refraction separately in a compatible dedicated MI, verifying actual compiled branches and corresponding render time | First retain signals for direction, breaks, and timing; check if unclear details are worth retaining |
| Slower After Switching to High-Poly Segments or Displacement | When screen coverage is similar, test grid density and WPO separately, checking deformation extremes and clipping | Necessary segments, anchors, normals, and silhouettes along the bending direction |
| Slower After Copying Multiple Systems | Distinguish simulation, instance scheduling, Renderer submission, transparent sorting, and pixel cost. Test by reducing spawn count or disabling one group of renderers only | Core timing and motion, handled per [Simulation and Render Division](niagara.md) |

Use shader complexity and overdraw views to locate trouble spots. Make the final judgment by comparing individual timings and visuals under identical conditions in normal rendering. Repeat the measurement to gauge variability. Leave the conclusion open if the difference is smaller than the variation. Evaluate one large translucent particle, many smaller particles and a fitted mesh by their actual coverage and simulation cost.
