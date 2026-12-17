# Fading, erosion and reveal

**Identifying features.** Visible shapes must disappear zone by zone, reveal locally, or undergo a clear change in overall brightness.

## Draw the shape remaining halfway through the disappearance process.

First determine what remains at the end, then work backward to an intermediate cross-section. If a complete shape gradually darkens, use brightness or Alpha curves. If you must reveal the background, break it into segments, or detach from thin areas, encode the disappearance order into the mask. When edges thin first, local sections disconnect, and fragments continue moving, ensure all three behaviors can be adjusted separately.

**Create a grayscale image that determines the sequence.**

1. Use a wide gradient to separate the area that disappears first from the area retained last. The direction can follow the brush stroke, radiate outward from contact points, or extend from connection points in both directions. First check on a dedicated instance which end—the black or white—recedes earlier using three distinctly different thresholds. When the parent material has an inverted value or additional multiplier, arrange lightness and darkness based on the final output.
2. Draw interconnected thick blocks at mid-gray levels so that few narrow bridges disconnect first while thicker areas disappear later. Constrain flowing silk-like textures or small holes to regions requiring edge breaks. If only large scattered points remain after the threshold reaches halfway, reduce high-frequency influence first and reorganize the blocks and connections.
3. Sweep the threshold once with fixed noise phase, then move the noise while keeping the threshold fixed. The former checks position and sequence; the latter checks local rolling. If areas just disappeared repeatedly regrow, narrow the range of dynamic disturbance to preserve the primary directional sequence difference. Add a short bright edge only on glowing cross-sections, never brightening already empty areas.
4. Return to the time curve; if the complete form cannot be seen clearly, delay erosion slightly. When the end segment resembles an abrupt stop, check particle lifespan, spawn interval, and whether the mask tail grayscale reaches the limit first. Verify the [detach](fx-breakup.md) entry timing immediately after connections just disconnect.

[Select and draw sequence signals](assets.md) and [material dynamic inputs](material-motion.md) separately resolve "where to recede first" and "when to recede there." Textures handle differences, while native inputs provide artist-adjustable progress.

[Infer the mask from shapes midway through dissipation](assets.md#using-textures-to-control-reveal-and-breakup-order).

## Primary layer

You must track at least one retained area and the first changing area. When an entire outline fades uniformly, verify light values; when gaps shift, verify direction, threshold, and soft edges. Do not use global opacity to replace ordered local fragmentation.

## Artist controls

You must separate progress from noise movement. Use directional gradients to control sequence, noise to control gap size, and soft edges to control transitions. Protected areas must check threshold extremes; bright edges cannot swallow internal areas that should still be retained.

## Comparison and correction

You must examine the remaining shape and the last visible area at the midpoint. If all areas flash simultaneously, first fix the noise phase to verify thresholds, then restore the planned internal motion.
