# Sustained effects and loops

**Identifying features.** Requirements must be stable, continuous, repeatable, or interruptible. Two similar actions occurring sequentially in the shot cannot be directly judged as a seamless loop.

## Ensure the continuous portion retains breathing room during repetition.

Separate single entry, true looping, occasional emphasis, and tails after stopping spawning. Choose a clearly identifiable light-dark boundary. If textures can tile, ensure they return to a position that connects seamlessly after one cycle while comparing direction and speed. Even if head and tail share the same brightness, a pause will occur at the junction if the previous segment was brightening and the next suddenly darkens. Fix tangents near the junction first. Re-exporting identical first and last frames will additionally stop for one extra frame.

**Two common approaches.** For pulses with a fixed cycle, allow thickness to bulge first, bright color to pass afterward, and thin edges to slowly retract. Place tracking points near the cycle boundary to test connection. For continuous smoke, rain, or fine debris, the goal is stable density and direction, usually without requiring individual particles to return to their original positions. Scatter birth phases so that when one batch exits, the next has already connected. Loops requiring frame-perfect seamlessness must actually align visible content at boundaries; checking density alone is insufficient. See [Continuous Spawning](niagara.md) and [Sustained Light Recipe](effect-recipes.md#aura--pickup-glow-looping).

When all regions breathing together appears mechanical, preserve the main shape cycle. Within the main shape, give local patterns or short peaks independent start points. If delivery mandates strict cycles, these small changes must also reconnect within the specified length. When interruption is needed, let existing particles exit along their original motion; do not cut off visible tails by turning off an entire layer. Follow the practical tests below for stopping spawning and true reactivation.

## Primary layer

First confirm the stable segment, cycle, presence of entry and exit, and the form that needs continuation at the loop boundary. Cross-boundary the primary layer alone, comparing phase, bright area size, speed, and emission count between the last segment and the next.

## Artist controls

You must separate loop drivers from individual particle lifetimes. For continuous flow streaks, verify tiling displacement against the cycle and check random processes for sudden density clearing or clustering. Pre-roll is only for starts with a confirmed stable state; do not cover the real onset.

### Distinguish between cycles and events.

Underlying layers requiring continuous operation must cross boundaries continuously. In references, any single obvious roll-over, lift, or bias must have another adjustable moment and amplitude. You must compare actual forms before and after crossing boundaries and separated by one cycle. If every change repeats mechanically according to the same short cycle, you must verify phase, cycle, and weight across different regions. Continuous flow can loop. Delegated requirements matching specific moments of independent peaks must be controlled by a time source locatable to that moment; you must check phase differences between jumps and continuous playback. Do not randomly swap key forms to disguise differences.

### Verify true re-triggering.

When a single lifetime track contains multiple Sections, you must confirm which intervals the current engine actually adopts. Verify on the same component the real output after first activation, stopping spawning, existing particle decay, and reactivation. Do not use second-segment readback, re-switching cards, or replaying the entire sequence as evidence of re-triggering.

If only the first segment is active, first check component binding, track evaluation, and head/tail behavior, then distinguish in independent tests whether the component can restart and whether the shot can restart via button press. If the component test shows restart capability but the shot still cannot restart, the shot fails. When planning explicitly for two independent deployments, verify their existence intervals, lifetimes, and bindings to prevent duplicate activation at the same moment. Do not use another instance to prove that the same instance can restart.

## Comparison and correction

You must verify cross-cycle, mid-entry, residual after stopping spawning, and re-triggering. Even if head and tail shapes are similar, compare speed before and after crossing boundaries. If the entire scene darkens when the cycle completes, first check synchronized lifetimes and system resets.
