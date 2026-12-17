# Create and revise based on reference materials

## Fix comparison conditions

Video time and frame count requirements apply only to actual dynamic assets. Static sketches are locked to visible conditions via [Sketch to Motion](art/sketch.md) for continuity verification with newly produced motion. Existing asset revisions must verify available original states against agreed targets. Do not write missing source footage as viewed.

1. You must confirm the scope of specified references. Revisions without external references must use approved modification targets and pre-modification actual states as comparison. When capturing timing, do not copy color and styling. You must distinguish between observed facts, inferred methods, and engine readbacks. You must record time baselines, frame start numbers, aspect ratios, camera positions, and occlusions. Variable frame rates are governed by timestamps.
2. First watch the complete action at original speed, then locate onset, sudden acceleration, direction turns, contact, form peaks, brightness peaks, and last visible moments. Mark only actual events. You must separately check before, during, and after events. Continuous effects must be checked in stable segments and cross-boundary areas; do not apply a single burst rhythm.
3. You must compare at the target camera, same moment, and same magnification. First shrink to see main/subordinate elements and negative space, then view key details at original size. Select at least one evidence point that distinguishes two methods. User-specified per-frame intervals must cover completely; do not change speed, shift peaks, cut failed frames, or use blank backgrounds to improve scores.

### Identify the few changes in reference that truly determine action

Continuous effects must first separate stable base forms, repeated small changes, and unique large actions of this shot. Mark the most distinctive form changes within the same aspect ratio, stating which side they occur on, from where to where, original versus later widths, and what the other side was doing. Continuous burning, flowing, or spiraling cannot use "always moving" as the standard.

Primary layer acceptance must verify these changes one by one at the same moment. First check change direction and peak sequence, then relative amplitude, finally texture. If overall force is similar but left/right order is reversed, local parts never separate, or a segment is missing in the middle, you must correct the primary layer. Control silhouette, local weight, or material progress based on key reference changes; leave fragmented random changes for details. Do not track per-frame keying, trace contours, or use random perturbation to replace actions with definite moments.

## What does the main shape verify first

| Screen Symptoms | Must Distinguish | Control Items to Verify First |
| --- | --- | --- |
| Correct start/end, incorrect middle | Path bends, speed changes, camera motion, axis offset | Observe same feature point, compare displacement over equal time periods. [Motion Curve](motion-curves.md) |
| Edges close, main shape empty or too thin | Real gaps, transparent surfaces, local bright edges, occlusion | Contrast width at two cross-sections along vertical motion direction, verify actual width, orientation, continuous light/dark, and fixed boundaries |
| Main shape unclear, many bright spots | Main shape coverage range, internal/external brightness hierarchy, peak sequence | You must separately view brightest areas, large forms of intermediate brightness, dark areas, and negative space. Do not directly increase brightness or particle count to cover missing contours |
| Pattern moves, boundary follows | Overall transformation, texture flow, mask, deformation | Fix one item separately, check independent UV, phase, texture tiling, local weight, dynamic input, and post-write coverage |
| Still carried away after stopping | Continuous connection, real history, already detached | Compare head/tail positions, verify binding space, birth sampling, start/stop spawning, inherited speed, and actual lifespan |
| Whole group expands and retracts simultaneously | Whether time difference exists between root, main shape, outer edge, and detached layer | Verify pivot points, axis peaks, partition weights, and independent exit moments. Do not use whole-scale scaling to replace local actions |
| Actions appearing multiple times are identical | Length/bias in reference, contact position, bright area proportion | When reusing base resources, separately check rhythm and changes for each action; do not mechanically copy |

## After aligning action moments, how to find true differences

In reference and current results, you must take frames before, at handoff, and after handoff under the same camera. First shrink to identify large forms, then track same bright area, gap, or contour turn at original size. Only verify features actually visible in reference; do not fix a certain shape as standard for all effects.

| Observe the area | How to determine | After confirming differences, modify what first |
| --- | --- | --- |
| Handoff between two motions | Follow the direction of motion from the end of the first part to the beginning of the next. If the reference is continuous, check for exposed background at the narrowest point and for breaks after occlusion ends. | Check source position, emission cutoff, the lifetime of the first tail and where the next part appears. Preserve intentional gaps. See [seam checks](niagara.md). |
| Similar outline, empty interior | Take cross sections at the widest and narrowest parts of the bright face. Identify broad midtones, thin bright edges, sharp highlights and true gaps. If only a wireframe remains at thumbnail size, recheck the main shape. | Check surface orientation, mask coverage and main texture width. Do not stack bright edges to fill solid areas or force a solid surface into line art. |
| Static frames are close but motion is stiff | Track outer edge rotation, cross-section width variations, and relative positions of internal bright streaks. If the silhouette flips sides, occlusion and shading change together. Only texture wandering keeps the outer edge stable | First determine if it is local rotation, bending, axial scaling, or internal flow, then select the corresponding control item. Do not merely scale up the entire effect |
| The match rapidly deteriorates after the peak | Compare the first opening, separation of the largest piece, retreat of the center, falloff of the outer edge and last remnant, in order. Find the first change that diverges from the reference. | Use [regional exits](material-motion.md) to correct the earliest error and recheck the transitions on either side. Do not set the end frame solely by extending the lifetime of the whole layer or fading it uniformly. |

Reinspection must point out originally missing visual relationships, actual modification entry points, concurrent results, and remaining differences. Local corrections must not alter other already correct relationships. Defects outside the original scope must be listed in a separate review, and do not expand the scope opportunistically.

### Before revision, check the earliest divergence

You must first find the first small interval where motion changes from matching to different on the original timeline. Capture frames before, during, and after this change to observe when contours cross anchors, which area changes first, and which part remains. Actions that recur must be registered sequentially. Upon delivering the entire shot, list these positions in the corresponding specialized frames and group explanations by event in the result.

Differences at the same location must be distinguished by early appearance, fast progression in the first half, inherently long shape, or excessive brightness during fade-in. First fix other sources, then verify entry clock, simultaneous displacement, original silhouette, and opacity. Only repair already identified inputs while preserving already correct handoffs. If overall peaks are aligned, do not shift an entire segment to accommodate local issues. Reinspection must check if differences shrink and whether adjacent correct segments are damaged.

## Correction sequence

1. When the main shape is invalid, you must first fix spatial position, scale, shading, or motion. Do not create any supporting layers before the primary layer passes acceptance. Each new layer must have an identifiable visual target and an independently modifiable entry point.
2. Continuous surfaces must be verified for light transmission between sides, thickness, breaches, layering, and variations along the path. Select Ribbon or fixed surface based on whether motion history is recorded, checking visible backfaces, fixed roots, and tip deformation. When repeated sharp teeth, equally spaced bright points, straight cross-sections, seams, or background reveal appear, you must first check UVs, sampling, mesh connections, and weights.
3. You must separately inspect the main silhouette, bright streak positions, brightest moment, outer edge breach, detachment, and complete disappearance. After the main shape leaves, you must check the original position. Do not modify aligned entire segment speeds or uniform fading to fix a single local exit.
4. Create shot effects only when supported by references or commissions. You must distinguish object-local specular highlights from cross-object shot changes. When shot changes are needed, verify pre-values, peaks, and recovery values using [Shot Specifications](shot-review.md).
5. Minor changes check only affected windows; full-shot checks occur upon completion or user request. You must record the moment differences occurred, visible differences, corresponding controls, and reinspection results under identical conditions. The last clearly visible and nearly disappeared states must be checked separately. When background, exposure, occlusion, or compression affect sampling, you must mark evidence boundaries in independent records and do not alter original acceptance standards.

## Boundaries and Motion

- When translating the primary pattern, retain independent edge controls. Check one critical moment for mesh heads/tails, side edges, UV seams, and curled backfaces. When seeing square patches, broken tails, or jumps back, first separate fixed masks from flowing UVs, checking mask coordinates, texture addressing, edge fading, and parent material switches. When seeing grid lines, first locally disable displacement for comparison, verifying split vertices, normals, vertex weights, UV seams, and sampling. Confirm the cause before adding subdivision.
- Patches, droplets, thin sheets, hollow small rings, and starbursts perform different visual tasks. First examine the contour softness, aspect ratio, and clustering methods; a small set of reusable atlases suffices. Distinguish coordinate spaces between details moving with the main shape and those moving freely after detachment. Do not allow every fragment to appear as an identical group of equally sized bright spots.
- Follow the ribbon along the trajectory to observe real history, start and end points, width variation along the path, intermittent rhythm, and brightness distribution. Once a historical trajectory is formed, do not translate it with the source as a whole; after stopping emission, allow time for dissipation. If unintended straight lines form, the ribbon stretches to the origin, or jumps occur at inflection points, check world space, sampling, birth delay, binding, sorting, and reset timing.

## Completion delivery or designated acceptance inspection

- Whole-shot delivery must be played back and rendered using the actual deliverable camera. During the first render, inspect the first frame, second frame, motion start point, areas around the cut points, last visible frame, and end frame. If black borders appear, the first frame shows an incorrect view, or materials are not ready, check Camera Cuts, Spawn intervals, pre-roll, and Movie Render Queue warm-up. Re-render the affected interval using the same start and end points to confirm the timeline has not been shifted forward. Do not copy other frames or delete the first frame to cover up issues.
- Quantification is for positioning only. For the same local area, observe changes in bright area size, trajectory, visibility, and highlight sequence. Background, character, exposure, Bloom, or compression will affect thresholds; visually confirm the effective range first. Do not use full-frame background similarity to substitute for VFX scoring. When ambiguity arises, review the original footage.
- Record in one line the correct results to retain for this round, maximum difference, targeted modifications, and same-frame re-verification. Verify that the starting bright spots of adjacent segments each fall in their correct positions. For each type of residue, separately check the last moment of obvious visibility and near-disappearance, paying special attention to sequence order. Do not judge restoration success solely because the subject or tool is identical.
