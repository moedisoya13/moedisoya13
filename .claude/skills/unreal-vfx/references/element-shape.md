# Graphics and other distinct shapes

**Identifying features.** Objects are distinguished by graphics, silhouettes, floral patterns, ribbon surfaces, or light-dark zones, lacking directly applicable material rules. You must write out actual identification features and select all existing applicable elements without omission.

## First create one distinctive turning point.

Select the widest variation, notch, or interpenetration that best allows recognition of the shape. Trace along the outer edge to preserve the proportions between long arcs, sharp turns, blunt surfaces, and pointed tips. First draw a large recognizable silhouette, then subtract gaps from the main shape, and finally put back narrow dark edges, color blocks biased to one side, and small bright blades. Do not trace the entire outer edge as a uniform-width bright line.

**Try a bent piece with an opening.** First decide what should be seen through it, which may be the background, a dark inner wall, or another moving object. Move your view from the front to the most slanted established pose. When covering one corner still reveals a thick edge or internal parallax, use a curved carrier and an independent inner side to establish depth. Use a mask only when printing shape-like transparent openings. The outer edge must change with angle; you must let curved surfaces or real edges participate. If a thin-sheet shape is already established under the target angle, retain the thin sheet.

When an opening is transparent on the main map but becomes solid after compositing, first view only the near surface, then add the far surface and inner layers. If the near surface is not transparent, check Alpha, threshold, and blending. If adding back the far surface blocks it, check double-sidedness and back-face color, back-layer position, and coverage area. If adding an inner layer blocks it, reduce the inner layer projection or lower the corresponding bright area. When maintaining gaps, overall reducing transparency weakens remaining solids. Rotate to the angle of strongest occlusion and verify whether the revealed content, opening shape, and depth relationship still match the target.

When separating components from a continuous pattern, first find the narrowest connection in the original shape, thin it using [Shape Definition](fx-form.md), then extend independent motion from [Break Edge](fx-breakup.md). Do not introduce unjustified deformation to stable icons.

[Movable and stable areas within the same graphic](material-motion.md#mapping-visible-motion-to-inputs).

## Primary layer

You must select one outer contour most affecting recognition, one internal negative shape, and a stable anchor point. Use simple cross-sections or channel masks to establish the main shape. Continuous surfaces must retain intermediate brightness, and cutouts must reveal the bottom. Confirm projections for 3D turns using curved surfaces first.

## Artist controls

You must ensure that proportions, revealed areas, and local variations have traceable adjustment controls. Select shape deformation, turning, or light value changes based on real actions; do not add uncommissioned motion due to subject names. Static inputs check only actual impact items.

## Comparison and correction

You must verify recognition after scaling down and original-size edges. When a corner is missing, first check texture boundaries, cropping, and occlusion. When line width thickens, check whether projection, UV, and brightness are collectively enlarged.
