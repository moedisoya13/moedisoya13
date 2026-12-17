# Flight and movement along a path

**Identifying features.** The main shape must have independent motion, an arc trajectory, or clearly defined start and end points.

## Push the entire flight segment from a single leading point.

First review [how existing flight layers are divided](trail-effect-anatomy.md#effects-carried-by-a-projectile). Select the actual leading location, which may be the front tip, the brightest streak segment, or the volume center. Use it to decide when to detach, when to pass landmarks, and when to arrive. If the model origin is in the middle, turning and stretching will change the distance from the front tip to the origin. Let the attachment point follow the true tip first, without letting trails or the camera create a sense of speed for the main shape.

**Draw one acceleration.** Preserve the short distance before applying force, then release it so that equal-time distances become significantly wider. The silhouette stretches along the path while tightening horizontally. When approaching the target, decide based on the action whether to abruptly cut off, pass through, or slow down while staying close. If the front end has already contacted but the center has not yet arrived, take contact for the hit event, and let the tail continue at its original speed or return. When moving along an arc, first set progress along the line, then let the pose change along the tangent or a specified direction. Using only start-end corner interpolation may cause sliding across corners at inflection points.

**Where it passes, the environment responds there.** Distinguish between mobile reflections following directly underneath, imprints left in place after passing, and previews arriving before the main shape. Use the same travel progress for synchronization relationships, assigning height, horizontal spacing, width, and fade-out time separately. On flat ground, with a fixed start point and increasing length, measure from the start point to the true front end and convert stretching based on the carrier's original length. On curves, traces must follow the already traveled path; check terrain projection for slopes; connecting start and end directly will take a shortcut. See [ground range](fx-healing-zone.md).

Assume the main shape and imprint each travel from 0 to 100, and at the same intermediate moment the main shape travels 30 while the imprint travels 50. Even with the same endpoint, there remains a lead of 20. First verify world coordinates at the same time, then check visible differences caused by texture edge retention. If the front edge gradually runs away due to stretching, first check the pivot, length, and local-to-world conversion. If it runs away only in the middle, first check time sources on both sides, entry/exit tangents, and interpolation. Align according to [curve midpoint sampling](motion-curves.md#6-practical-verification); do not rely on per-frame keyframe patching.

## Primary layer

You must first define the main shape's trackable points and spatial coordinates. Mark actual events such as detachment, turning, highest point, or contact at the original moment. Separate path shape from speed advancing along the path, first verifying projection, then depth and orientation.

## Artist controls

Overall displacement must be driven by a single primary source; in Sequencer, check each axis Location curve, entry/exit tangents, and unkeyed intermediate positions. Adjust main shape turning, local stretching, and trail delay separately. Mobile targets must verify relative position at the contact moment.

## Comparison and correction

You must compare equal-time displacement for each representative segment, continuity on the inside and outside of curves, and before and after contact. When the middle segment deviates, first check axial interpolation and coordinate space; do not cover path errors by increasing trail brightness.
