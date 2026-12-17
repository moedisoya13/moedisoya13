# Water and liquids

You must read [Noise and Disturbance](tech/noise.md) when dealing with flow, disturbance, or vertex deformation, and verify the main streak, local offset, and stable area separately.

**Identifying features.** Visible continuous liquid surfaces, curved water films, curling waves, liquid droplets, or foam moving along wet boundaries.

## Try creating a water film that is pushed up and then falls back.

First connect the empty space bypassed by the leading edge, the thickest dark side, and the thinnest bright edge. Pull a cross-section along the water flow direction, entering from a gentle slope near the ground to a steep water back, then curling out a suspended thin edge. Connect the surface to adjacent cross-sections so that wave crests vary in height across the width. Subdivide areas for curling and undulations, keeping simple surfaces for gentle areas. Clearly distinguish between the fixed shoreline and the contact line moving with the water.

- **Main Shape and Weight.** Let the wave root advance along the path, lift the wave shoulder first, have the front lip catch up and fold forward before thin water spreads outward near the landing point. Use local height, inclination angle, and vertex weights to create front-back differences. Overall scaling changes both the root and peak position simultaneously and cannot be used alone for folding.
- **Internal Displacement.** Arrange along the flow axis according to surface arc length; the cross-axis determines where several streams merge. Use wide, soft, directional light-dark streaks passing through the wave shoulder. Use low-frequency noise to offset UVs on both sides and limit vertex offset of the contact line. Apply foam masks over curled edges, using local fine noise to tear out connected small gaps. If the wave peak advances while the pattern slides backward, isolate the path first and verify texture pass direction once along the arc length.
- **Thickness and Direction.** Thick surfaces rely on large dark areas and smaller internal bright regions; thin edges rely on transparency and short bright broken lines. First check if the background behind the water can be seen, then adjust brightness. After a curled edge breaks, liquid droplets inherit the tangential velocity at the moment of detachment, with nearby thick droplets and distant mist falling back separately. Only add supporting layers when actual gaps are needed.

If the goal is still water broken by a point, keep the contact surface and switch to [Cross-Section in Propagation](fx-wave.md). For a closed liquid mass, fix the outer shape to test internal bright streaks, then use low-frequency deformation to change the stressed side; do not let the entire mass and interior rotate around an axis at the same speed. See [Model and UV](uv-motion.md) for surface velocity.

[Measure actual surface speed first when the wave head slips](uv-motion.md#measuring-changes-in-speed).

## Primary layer

You must clearly draw the liquid surface receiving area, curled edges, and transparent areas. Use a flow-aligned surface to carry the water film, subdividing according to the bending direction. Stabilize the contact line and control WPO using gradient weights. Main streaks follow the flow direction; low-frequency noise handles wide light-dark areas, and broken masks act only on actual curling regions.

## Artist controls

Expose flow direction, main streak speed, deformation amplitude, and edge erosion separately in dedicated MI. Overall progression is controlled by paths or particles; texture drift must not be re-propagated. Droplets must depart from actual detachment positions starting at the moment of detachment; do not spray evenly over flat areas.

## Comparison and correction

You must verify relative displacement between stable edges, highest wave crests, and falling back. When the water surface acts like a hard shell, first check if darkness can move along the curved surface, then check if the silhouette has local phase errors. If the grounding area lifts, check vertex weights and axes.
