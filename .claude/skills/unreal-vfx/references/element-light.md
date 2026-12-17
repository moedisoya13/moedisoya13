# Light and energy

**Identifying features.** Distinguish between glowing solid surfaces, translucent thin layers, fine bright edges, and light-dark pulses. You must indicate where the glowing area covers and where it reveals underlying elements; color alone cannot determine the element.

## Create a colored glowing object.

First use [Single-Instance Layered](shipped-effect-anatomy.md#the-single-card) to distinguish the light source, illuminated surfaces, and halos in the air. Draw a cross-section cutting from the dark side to the bright side. Determine how the three connect by deciding where the base color must be preserved, where approaching white is allowed, and where complete transparency is required.

- **Glowing with solid entities.** First preserve the continuous colored shape and suppress the background side using actual controllable coverage mixing and masks. The lit edge should be narrow and hard, while the shadowed side should be wide and dark. Place the brightest point at a turning or stress point, leaving a complete intermediate color range toward the dark side. If relying solely on additive blending, the dark edge will be lost when moved to a bright background; first check if the layer itself can suppress the base color.
- **Thin and transparent light.** The outer halo comes from a wider, softer, lower-brightness transition. At transparent areas, constrain both coverage and glow. When needing thinness, first weaken the surface center while preserving boundaries that change along thickness. When the light source and outer halo share direction and duration, check if a single image partition is sufficient. If the halo should last one frame longer than the solid entity, provide an independent decay input.
- **A single strong flash.** First create a short action where the shape is clearly visible, then let the highest highlight occupy only a segment of it. Temporarily pull the exclusive instance glow multiplier back to a position where the inherent color remains distinguishable. If you can see colored surfaces, constrain the bright area and shorten the strong flash; if it remains a single white shape, fix the source image, mask, or stacked layers. After restoration, compare the first flash with the shape when brightness falls.

Identify large light-dark areas from small thumbnails, then view the boundary between bright and dark regions at original size. If a small thumbnail only shows a white hole, prioritize removing repeated bright surface coverage. If only a ring of lines exists, supplement the area in the middle of the gradient. See [Control Material Changes with Emitters](shipped-effect-anatomy.md#how-niagara-animates-the-material).

## Primary layer

First view whether intermediate brightness can form the main shape under target exposure along the direction orthogonal to the outer edge, marking inner regions, transition bands, bright edges, and gaps separately. Use a mask partitioned by channel or a suitable existing image to control surface width and bright edge width independently. Bright edges must obey the outer shape; do not replace wide surfaces with a single extremely bright line.

## Artist controls

Adjust main pattern contrast, boundary softness/hardness, and glow multiplier separately in the exclusive MI. In Niagara, use independent colors or dynamic components to control brightness peaks, which must be cross-checked separately from geometric peaks. When overexposure causes loss of patterns, first check stacked layers, multipliers, and sampling before adjusting the brightest region. Do not modify global exposure to mask issues.

## Comparison and correction

Compare pre-flash, peak, and afterglow simultaneously. Check the area of the brightest region, internal negative shapes, and afterglow range. When bright edges swallow internal structures, first constrain the bright area or reduce stacking, then check midtones.
