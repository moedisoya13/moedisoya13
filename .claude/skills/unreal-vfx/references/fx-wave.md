# Wavefronts, ripples and propagation

**Identifying features.** There exists a trackable propagation front with distinct bright streaks, deformations, or delayed regions before and after.

## Clarify propagation using a walking wave.

Slice along the direction of motion to first draw the unaffected area, the steep rising front, the highest or brightest position, the slowly decaying tail slope, and the already calm position. Select a fixed landmark; observe the sequence as the front arrives, the peak passes, and the residual ripples fade. Track the front, the pattern, and the surface carrying it separately. The pattern remains stationary relative to the landmark, while the bright area may still be pushed through by a mask. When the front is stationary relative to the carrying surface, check whether the carrier translates as a whole, expands outward, or if vertex changes move the front to the next position.

- **Wave with maintained width.** Use a ring band that can define inner and outer edges separately, or a moving threshold within a fixed coverage area. Assume the outer edge expands from 2 to 6; if the bandwidth remains constant at 1, the inner edge should move from 1 to 5. Scaling the entire circle three times will also scale the width to 3. At this point, check radial coordinates and edge spacing, and do not add another bright ring with reverse scaling.
- **Wave that disperses while moving.** Let the front rush ahead first, with the trailing edge following more slowly. Define width and intensity as separate curves. Edge damage must move along with the wave, while ripples left in place decay independently based on elapsed time. Multiple waves can reuse the same cross-section, changing birth intervals, speed, and peak height while maintaining gaps near the source.
- **Rise with volume.** Provide sufficient segmentation for the wave peak along the propagation direction and stabilize weights at the grounded area. Examine the silhouette first before layering surface flow streaks. When the inner side of a curve bends forms a bright block, check UV density and geometric overlap. Refer to [Water Film](element-water.md) and [Ring Wave Recipe](effect-recipes.md#shockwave--ground-ring).

## Primary layer

You must mark the front, peak position, and tail end along the propagation direction first, then compare displacements at equal times. For ring waves, verify radius and ring width; for straight-propagating waves, check front curvature and speed on both sides. Distinguish between the wave moving outward and the carrier expanding as a whole.

## Artist controls

You must adjust front speed, wave width, and trailing edge decay separately. Use surfaces or ring bands to control the silhouette and masks to control delayed regions. Internal main patterns move along the actual flow direction, and when locally elevated, fix the grounded part. Multiple waves must appear according to observed intervals and speed differences.

## Comparison and correction

You must compare distances between adjacent wave peaks, inner area negative space, and thickness midway through propagation. When outer edges align but bandwidth gradually distorts, check first whether overall scaling has simultaneously enlarged the cross-section.
