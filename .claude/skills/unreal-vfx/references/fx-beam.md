# Continuous connections and beams

**Identifying features.** The ends are constrained, with the main body spanning two positions while maintaining a connection between them.

## First establish connectivity, then send a single pulse through.

First select actual contact points at both start and end, separating orientation, length, and width. Use narrow faces pivoted on the start or tubular carriers with cross-sections for straight beams; use path strips when seeing winding paths around obstacles. When turning causes the main face to gradually disappear, first check strip-face orientation relative to the pivot axis at the target angle, then decide whether to add thickness or adjust orientation. Do not use thickening to mask lateral disappearance.

- If lighting up the entire line simultaneously, establish the main connection first, then have internal small peaks traverse through. If there is an arrival process, control the front end via along-path revelation; junction feedback triggers only upon actual arrival. If both ends stretch while moving, decide whether to maintain texture size in world space or a fixed number of patterns between ends—the former increases tiling count, the latter allows pattern elongation. Use the same bright stripe to verify that propagation speed is not inadvertently altered.
- Give the pulse a trackable leading edge and trailing region. Compress the leading edge and extend the residual color backward; when passing a junction, let the end locally light up while the main returns to a weaker value for the next pass. At bend-beam segments where bright stripes fluctuate in speed, rearrange length using [Along-Path UV](uv-motion.md). Lateral disturbances must be recovered at fixed ends.
- When disconnecting, distinguish between full-segment extinction, withdrawal from one end, and breakage starting from the middle. For mid-segment breaks, let both cross-sections retreat toward their respective ends; first separate two progress values before adding a brief edge fracture. When jump-flash branches appear, then check [Arc](element-electric.md).

[Verify pulse speed across curved surfaces](uv-motion.md#measuring-changes-in-speed).

## Primary layer

Must verify the space and sampling moment for each start and end point respectively. First connect both ends using strips or beams of adjustable width; when checking length changes, verify whether the start retreats and the end exceeds bounds.

## Artist controls

Must distinguish between endpoint positions, along-path advancement, lateral disturbances, and width pulses. Fix deformation weights at both ends as needed. When length changes, separately verify texture tiling count and flow speed. Junction feedback must appear only at actual arrival moments.

## Comparison and correction

Must check for broken lines, face flips, stretching, and junction drift near shortest, longest, and turning regions; when approaching zero length, do not pull out long strips along uncertain directions—must verify actual shutdown moment or visible range instead.
