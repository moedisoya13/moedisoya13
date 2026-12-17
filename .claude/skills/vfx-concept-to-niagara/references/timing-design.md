# Timing and Multi-Attribute Curves

## Establish the time reference first

Prioritize user-locked moments, character actions, ability activation rules, and motion references. For every timestamp, specify whether it refers to footage time, elapsed time since an event, or the normalized age of one particle. If hard timing requirements conflict, identify the precise conflict. Never shift the activation point on your own. With still images alone, give the relative order first and keep trial times separate from measured times.

At normal speed, first judge whether the viewer can read one clear action. Then locate the last state before the action, the first visible change, the strongest moment, the first clear view of the complete main shape, the last moment of clear visibility, and complete disappearance. Preserve simultaneous events in the reference and allow for some states to be absent. A hit flash can be brief enough to register only as a sensation. For shapes that communicate direction or game mechanics, separately check whether the player has enough time to read them.

## Separate the changes within an action

The following example uses an ink sphere burst whose design is open. Preserve the activation moment and existing range. Test movement first with simplified color masses. Do not apply this example to effects requiring constant-speed expansion, a stable loop, or a match to specified curves.

| Visible action | Main controls | Intended sequence | Comparison to make if it looks wrong |
|---|---|---|---|
| Gathering energy | Motion radius, tangential speed, angular speed, center brightness | Stabilize the outer edge and tighten the interior. Leave brightness headroom for release. | Hold the radius fixed and vary rotational speed alone to see whether convergence comes from moving inward or speeding up. |
| First hit | Speed along the force axis, size, axial stretch | Establish a clear contact point, expand the main form quickly, then slow to let the silhouette register. | Keep start, end, and total duration fixed. Change only expansion speed in the middle. |
| Flash and shape recognition | Emissive multiplier, coverage, Alpha | A short flash accents the action. As brightness falls, leave time to recognize openings and outlines. | Shorten only the peak of the bright core. Check the first readable negative space after the flash. |
| Orbit and sweep | Rotation, angular speed, UV offset | Preserve detail as the thickest stroke crosses a bright background. Internal patterns can continue moving after the main arc passes. | Lock overall rotation to inspect the internal pattern, then reverse the test to confirm the gesture. |
| Opening and breaking | Distortion, dissolve threshold, edge width | Narrow bridges thin before breaking. Volume can hold briefly until only fragments remain. | Hold size fixed and sweep the threshold alone. Confirm that breakup is not being replaced by shrinking the whole form. |
| Eruption and aftereffect | Burst, Spawn Rate, velocity, drag, lifetime | Accentuate the burst center, then let large and small fragments depart at different times. Older particles retain independent inertia. | Change only the spawn distribution. Compare peak density with the moment the main shape becomes obscured. |

Decide first which relationships must be synchronized. To confirm a hit immediately, first light and initial outward motion may share a beat. To show interior structure, the shell can stay at its widest after brightness begins falling. Use visual evidence or established mechanics to judge whether spikes should lead the subject and whether fragments should detach from openings. Without evidence, propose alternatives that change the reading of the effect. Do not turn specific frame counts into universal rules.

Where timing is open, first [compare actions using the same assets](design-comparisons.md). Change just one timing relationship that determines impact. Do not impose alternative timing on a specified frame-by-frame match.

## Inspect curve midsections and transitions

- Compare displacement, silhouette changes, and glowing area over equal time intervals. Curves with the same endpoints can convey different weight through their middle sections. Inspect actual results between adjacent keys, interpolation, and overshoot. Observe expansion caused by direct scaling separately from particle displacement.
- Convert two layers to the same event time before comparing them. Suppose an ink pattern needs to appear 0.12 seconds after a hit. It spawns at 0.04 seconds and lives for 0.40 seconds. Its normalized age at the target moment is 0.20. With random lifetimes, a fixed normalized age cannot guarantee that every particle appears at the same moment. Use an existing shared time source or plan different spawn times.
- Check transitions on first spawn, cancellation, rapid retriggering, and continuous looping. Live particles can remain after spawning stops. To shorten the aftereffect, inspect the last batch's spawn time and lifetime first. Avoid changing an already aligned burst speed.
- When matching footage, compare at its normal playback speed and actual timestamps. If a brief flash was missed, first check sampling time, shutter, and time step. A camera push-in can create the illusion of accelerated growth. Use an anchor in the same scene to rule it out. Do not conceal timing differences by retiming the edit, dropping frames, or interpolating frames.

For specific controls, sampling sources, and random ranges, see [Niagara implementation](niagara.md). See also [Jason Keyser's block-in experiment](https://realtimevfx.com/t/block-ins-and-timing/29830).
