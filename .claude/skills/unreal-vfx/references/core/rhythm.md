# Timing · Arrange the audience's gaze first

At the start, you must clearly define the sequence of major changes, observable speed differences, and ending methods within `basis` and `criterion`. Delivering static corrections only verifies fixed results. When modifying a single segment, design only the affected parts and check that both ends connect back to the original action.

## How to read a single action

| Section | What to observe first | Which controls can be adjusted | How to check the primary layer |
| --- | --- | --- | --- |
| Onset | Sudden appearance or gradual build-up, where the eye lands first | Trigger moment, birth size, initial velocity, glowing or transparent entry curves | Whether the previous moment is clean, whether the first movement reads direction clearly |
| Continuation | What is moving, waiting, or building up force, when speed changes | Path tangents, local scaling, applied forces, resistance, emission timing, internal flow direction | Track the same tip or bright/dark edge, compare distance traveled within equal time intervals |
| Fall-off | Impact occurrence, retraction, dissolve, shattering, or retaining residual momentum | Contact events, size rebound, glow decay, erosion threshold, stop spawning and remaining lifespan | Where the last visible shape is, what remains after exit |

These three parts are used to judge time relationships. Do not increase actions to meet segment counts or arbitrarily split into three NS. Instantaneous actions can be placed within short turns; loops must check start, stable, cross-boundary, interruption, and re-triggering. Video must be located by evidence; intentional uniform speed and synchronization must be preserved. Handoff points not given in the manuscript are processed through design deduction.

## Place changes at different times

1. First select events that determine visual perception, such as contact, turning, or unfolding. You must simultaneously consider contrast before the event, the event itself, and inertia after the event. Check whether the upper layer covers the first movement of the lower layer.
2. Judge displacement speed, size, area of the brightest region, overall brightness, and dissipation boundary separately. First decide which changes must occur simultaneously, then decide who can lead or lag. For example, an explosion point flashes first, volume expands subsequently, detached objects continue flying, and residual smoke retreats last. Use this sequence only when compliant with the commission.
3. For large displacement of the main shape, observe world trajectory; for local flexion, observe scale per axis or vertex changes; for texture running, observe UV; for scattering, observe birth velocity and applied force. A change must have a clear primary driver. Multiple time sources must align at action connection points. Modifying emission rate only changes birth rhythm and cannot replace acceleration.
4. Fade-out must distinguish overall fading from local breaking. For the former, check if the area remains intact; for the latter, check where the break propagates. After contour dispersion, fragments must connect at corresponding positions and moments. Separate checks for detail appearance, stop spawning, and clearing.

For variable speed, turning, size, displacement, or rotation, read [Motion Curve](../motion-curves.md). For continuous motion and detachment, read [Emission and Motion](../niagara.md). For multi-path time or surface motion, read [Synchronization](../material-motion.md). For reveal and erosion, read [Dissolve](../fx-dissolve.md).

Verify using actual adjustable inputs and a segment of reviewable footage. If only the maximum frame holds but transitions are lost, you must correct the primary action and review before and after; do not first use auxiliary masking.

## Split one shot into sequential steps adjustable in curves

Center on the change the viewer should clearly see, first drawing its two states before and after. Using weighted unfolding as an example: before start, the contour slightly contracts, edges gather tightly first. Under force, the root begins pushing while the farthest point remains in place. Next, the middle section passes the fulcrum, and the tip follows last. When the main shape stops, the tip can travel a little more before stabilizing. If a clean stop is needed, tighten the end at the target point without rebound.

| Visual Issue | Which two events in the same segment to compare first | How to modify to show difference |
| --- | --- | --- |
| It appears to move at the same speed throughout | Measure how much the silhouette changes during continuous equal-time displacement | Preserve key connection points, shorten the time occupied by the strongest change, and allocate the saved time to building momentum or reading the shape. Do not convert every segment into identical ease-in and ease-out curves |
| Overexposure obscures the main shape | The moment of maximum brightness should coincide with the clearest color surface and silhouette | Constrain strong light to a shorter interval, or allow the main shape to be read clearly before letting the light pass. Verify that short flashes are still captured under the actual frame rate |
| End the effect like playing the creation process in reverse | The position where the main shape begins to retract versus the position where the tail is still advancing | Slow down the main shape after its force application has ended, allow an internal stroke to continue passing through, and keep detached parts moving in their original direction. Preserve the meaning of any actions that must be reversed |
| Many details exist but remain invisible | The moment supporting layers appear versus the period when the main shape coverage is strongest | First ensure supporting layers exceed strong light in space or are offset in time; if they remain invisible, verify their function. Do not hard-press bright areas by piling up quantity |

Contact positions, timing, and direction for the same event must align. What can be offset includes deformation, brightness, residue, and response after contact. Derive other changes from a single time baseline using existing curve offsets, widths, and tangents to control sequence. Different phases do not require separate clock setups. See [Curve](../motion-curves.md) and [Material Sync](../material-motion.md).
