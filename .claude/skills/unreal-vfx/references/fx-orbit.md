# Orbit and rotation

**Identifying features.** The main shape orbits and rotates around an axis, or multiple objects maintain phase relationships along a shared orbit.

## Treat occlusion as the ruler for rotation.

Select a wide end or gap that can be tracked from the front side to the back side; first test the path with a curved strip having both ends. Imagine viewing the object being orbited from above and from the side. To pass around a solid object, the first half must cross over the surface, while the second half must be obscured or weakened according to transmission relationships. If only surface patterns are rotating, the patterns must slide along the curved surface and must not wrap back from outside the silhouette.

**Create a sense of wrapping.** Keep the front segment wide and close, gradually narrowing as it passes the side, and show the back side only where it should be visible. The rotation axis can be tilted, with variable radius and height above ground along the path. First retain one obvious opening for the audience to see inside. Large arcs change the silhouette; bright streaks advance along the arc, and detachment is allowed only after the tip loosens. Rotating an entire component carries away strokes attached to it; use independent along-path offsets when strokes must catch up to the front end.

If several strands maintain the same spacing and occlusion, first share a set of local transforms. If they will cross or loosen, separate their angle progress, radius, and time offset. Do not use equal-angle copies on identical arc segments to fake sequential interweaving. When circling like a flat turntable, first check for width changes and real front-back differences on both sides of the turning point. Breakouts appear only during compositing; check depth, double-sided rendering, and transparent sorting. Fixed sorting cannot replace spatial occlusion that reverses with viewpoint changes. See [Curved Strips and Openings](element-shape.md).

[How curved strips correspond in space and texture](uv-motion.md#defining-the-spatial-goal).

## Primary layer

First draw the axis, rotation axis, and trackable features; distinguish rotation itself from exposure along the circumference and UV sliding. First create an object to verify radius, front-back occlusion, and turning direction, then process the queue.

## Artist controls

You must separately control angle progress, off-axis distance, vertical movement, and own orientation. Use local axes and parent transforms to verify moving pivots. Multiple objects must determine stable phase differences at birth; do not re-extract them every frame.

## Comparison and correction

You must verify speed, width, and occlusion when passing through the front or back half-circle or actual visible arc segments. If reversal or sudden acceleration appears, first check angle cross-boundary interpolation and camera perspective.
