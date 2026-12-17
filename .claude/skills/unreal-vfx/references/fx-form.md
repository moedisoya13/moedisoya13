# Shaping, local changes and static corrections

**Identifying features.** Establish the silhouette, apply local scaling, attach variations, or make single static adjustments. You must specify the affected scope and never omit existing independent actions.

## Determine how to deform based on a fixed position.

First select a pivot point, an edge to maintain, and the tip farthest from it. Move only one control to observe the response of all three. Use parent transformation for overall placement; use correct local axes and root pivots for elongation from root to tip; edges offset like fabric must have segmentation and gradient weights along the bending direction. When only lighting changes while the outer edge remains fixed, keep the variation in sample coordinates and masks. Whether edge trembling is needed depends on the material. Applying a single Scale to the whole leaf scales the connection ports, thickness, and all textures simultaneously. If rotation around a fixed axis can complete the task, do not introduce additional deformation.

**Test with an open leaf shape.** Draw a curve along the midrib and add surfaces on both sides to form an arched cross-section. The primary UV runs from root to tip; a second set of UVs or vertex colors defines the stationary connection zone, transition zone, and free edges. On a material verified to read this weight, keep the root fixed, bend the middle section first, and let the tip swing back with a slight delay. Whether edge trembling is needed depends on the material. Applying a single Scale to the whole leaf scales the connection ports, thickness, and all textures simultaneously. If rotation around a fixed axis can complete the task, do not introduce additional deformation.

From folded to unfolded, observe the narrowest point midway, the largest sun-facing surface, and the first position where the back flips out. When moving the root, check the axis and weights first; when folding the tip into a right angle, check the bending segmentation first; if textures are stretched horizontally, check the UVs first; if parts disappear locally, check the back, boundaries, and sorting order. See [Models and Motion](uv-motion.md) and [Noise and Local Deformation](tech/noise.md).

When performing only static correction, focus on the specific proportion mentioned. If brightening an edge also squeezes the internal aperture smaller, first verify whether width and brightness share a threshold, and protect unmentioned parts according to the original commission.

[How overall transformation, local axes, and vertex deformation divide labor](motion-curves.md#2-choosing-where-to-control-motion).

## Primary layer

You must lock the axis and fixed edges, compare multiple cross-sections and negative shapes before and after deformation. Static correction must first record original values, protected areas, and target readings. Do not fabricate a segment of animation to select a specific item.

## Artist controls

Check overall scaling against local axes and axis multipliers; check local deformation against height weights, UVs, vertex colors, and WPO influence areas. Single-item revision must modify only the target input and verify downstream bindings.

## Comparison and correction

You must compare against the same camera and affected area. For dynamic changes, verify extremes and intermediate forms; for static changes, verify before and after at the same moment. If bottom sliding or floating appears, check the axis first; if local breaking occurs, check subdivision direction and weight transitions.
