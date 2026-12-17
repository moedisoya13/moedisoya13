# Art Review, Version Comparisons, and Revisions

## Define the question

- **Concept review.** Identify visual relationships and suggest actions. Without an in-engine result, you cannot judge how closely it matches. Without a continuous reference, mark timing as an inference.
- **In-engine review.** First judge whether the main shape, movement, and direction are clear from the target view. When given only screenshots, limit your judgment to the visible moments. A single frame cannot establish movement, the cause of an applied force, or stability across frames.
- **Version comparison.** Compare against the same goal under matching conditions. Describe improvements, losses, and remaining uncertainties separately. One aspect can improve while another regresses.
- **Authorized revision.** Confirm what already works and must be kept, the user's hard constraints, and what may change in this revision. A review recommendation alone does not authorize changes to assets or acceptance criteria.

## Make the comparison valid

1. **Choose what to compare.** Match the subject, opening, boundary, or point of force in the concept to the same area on screen. Review abilities shown separately on their own. Only compare occlusion between layers that actually trigger in the same scene.
2. **Align the conditions.** Keep the camera, projection, viewing distance, exposure, background, sampling interval, and seed fixed where possible. Align by the same event and actual elapsed time, retaining the original timing of both versions. When adjusting timing, examine both the same instant and each version's key poses to avoid selecting only similar frames. If conditions differ, state which differences cannot be attributed to a cause.
3. **Review the whole image first.** With video, watch at normal speed for focus and impact before examining the onset, lead-in to the peak, complete main shape, key transitions, and remnants. If a frame-by-frame breakdown of a motion reference is requested, cover the entire assigned interval. Use still art as evidence only for relevant visible features.
4. **Examine local details next.** Find the first meaningful discrepancy. Use neighboring moments to distinguish a brief flash, camera occlusion, and a persistent problem. Return to gameplay distance and the side or rear view most likely to expose it. Before orbiting a frozen image, make sure material time can also be held comparable.
5. **Limit conclusions.** With different camera positions, compare only the relative relationships that are legible. Local width, bright-area coverage, and the times of first appearance and disappearance can help locate a problem. State the evidence and measurement conditions. Full-frame background similarity, particle count, compile status, and self-scores cannot replace user acceptance.

## Iterate after production is authorized

Check the main shape and key negative space, then the main action. Use one representative layer to inspect brushwork and material motion. After compositing, add support only where gaps remain. Reuse local features that already meet the target. Each time, choose one variable most likely to explain the discrepancy. Specify what should change, what must remain, and what result would call for another approach.

Keep the original version A. Change only the chosen factor in trial B. If the input changes but the image stays the same, first verify that the input takes effect. Reject a change that improves the front view at the cost of already confirmed side or rear occlusion, timing, or gameplay boundaries. Preserve the correct parts and test another cause. Restore temporarily isolated elements and review the normal composite and affected adjacent actions. For random variation in position, initial phase, and similar properties, diagnose under reproducible conditions first. Then try other seeds to check robustness.

For material expression, follow [Animated material shapes](material-shaping.md) to compare the original, an exaggerated trial, and the artistic adjustment. Record three findings separately. Did the input actually change? How much did the intended feature change during its main visible interval? How did this help motion and surface quality after restoring the composite? Report only what was confirmed. Use visible differences to guide revisions without introducing a universal score or an independent acceptance threshold.

Where simulation caches are available and approved for use, reuse them to compare material or camera differences under identical movement. Changes to spawning, trajectories, or timing require a fresh simulation. A cache cannot establish that unrecorded material time or external inputs were identical. See [Epic's notes on determinism and simulation caching](https://dev.epicgames.com/documentation/unreal-engine/caching-and-reusing-your-system).

## When the image looks good but communicates the wrong thing

Use [Combat readability](combat-readability.md) to compare isolated playback and playback alongside other effects. If the action is misread when the background changes, abilities overlap, or graphics quality drops, record the first meaningful misreading and its conditions. Without combat footage, only propose risks and comparisons. Keep counterexamples when applying experience across works. See [Design comparisons and case reviews](design-comparisons.md).

## Report to the user

Match the length of the answer to the problem. Start with the largest discrepancy and the evidence, then explain what to do and how to judge the result. For complex iterations, a one-line record can cover phase and camera | features to keep | visible difference | suspected cause | single change | result and side effects under matching conditions | open questions. For analysis alone, describe proposed experiments. Never present an expected outcome as an observed result.

> Example. The thickest stroke in the concept sweeps across the lower half of the bright sphere. In the supplied front-view sample, this section overlaps the dark pool and the openings remain clear. Keep the shell and openings. First try changing only the main arc's starting phase. If the thick stroke still looks too thin as it crosses the bright background, check the stroke mask. The current sample cannot confirm occlusion at the back.

When the user specifies an independent review, list its status separately under the original criteria and independent findings. The production side supplies evidence and corrects its own work. Do not mark missing, unperformed, or failed items complete. Leave scoring criteria, verification logic, and results unchanged.
