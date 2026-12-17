# UE VFX production · V4.1.1 · unreal-vfx

> This English version is a direct translation of the Chinese original. It has not been verified.

In the first message of a new conversation, explicitly name the `$unreal-vfx` Skill and require strict adherence to its production workflow and technical specifications. Reference analysis, asset planning, production steps and acceptance checks are mandatory. Before production, confirm that the Skill has loaded and read the relevant specifications in full. The Skill's acceptance requirements define completion.

## Example first message

> Please use the $unreal-vfx Skill and strictly follow its production workflow and technical specifications. Confirm it is loaded and read the relevant specifications in full. Complete the reference analysis and asset plan, then build and review the effect in the prescribed order. My goal is [effect and purpose]. You may modify [project and directories]. Preserve [parts that must stay unchanged].

Before production, analyze the intended use, action and viewing conditions. For discussion only, add “Analyze first. Leave the project unchanged.” For a local revision, specify what to adjust and which parts you already like.

## What can the artist design?

| Your request | What the operator must do |
| --- | --- |
| Follow a video or change one part of an existing effect | Lock the reference or revision scope. Preserve everything the user has not opened to revision. |
| Animate a sketch | Keep clearly drawn and explicitly specified relationships. Design the movement and transitions the drawing leaves open. |
| Give only a name for a new effect or explicitly request original work | Decide unspecified shapes and timing independently. Follow the specified recipe if an established recipe is required. |
| Analyze only or perform a separate technical adaptation | Keep analysis read-only. Limit adaptation to the requested scope. Leave other assets unchanged. |

Creative freedom does not change project safeguards or acceptance requirements. For example, “Follow the sketch, preserve the gaps inside and design the transitions yourself” or “Change only the existing trail width. Keep the rest unchanged.” Distinguish the sources for each item when the brief combines several.

[Timing](references/core/rhythm.md) covers pace, peaks and exits. [Layering](references/core/layers.md) covers values, space and independent motion. [Workflow](references/core/workflow.md) covers scope, asset safety, editability and acceptance.

## Choosing specialized guides

You only need to specify the effect, scope of the reference and what to preserve. The operator must select guides based on visible form and action, then compare every selected item. Green alone does not imply healing, and a bright circle could be an expanding wave. Look at where the boundaries are, what moves and when it changes.

For example, if an electrical current continuously connects two ends, check the arc shape and contact points first. An independent flash at the endpoint also requires checking the impact time and falloff. Delivery should show the actual curves, modules or material parameters changed, together with the visuals at the relevant times. All guides install together under `$unreal-vfx`.

For full-shot review, the operator must supply original sequence frame numbers that can be located in the delivered video. For a continuous loop, also check cycle boundaries, starting partway through, the tail after emission stops and restarting.

For a revision, you can say “Continue with this version. Preserve what is already correct and fix discrepancies against the reference.” The operator must locate the earliest divergence, describe what happened early, went missing or lingered too long, and explain how that moment and both sides of it changed after revision.

## UE 5.9 and upgrade notes

The original v4.1.0 has a record of full-shot Niagara and Sequencer acceptance in UE 5.9.0 (CL 61469031). Before production, follow the [compatibility notes](references/ue-compatibility.md#niagara) to check the current editor's interfaces, parameters and ability to write. If required capabilities are missing, stop the affected writes and recheck after recovery.

The workflow record checks the script fingerprint. Keep the original script and records for work in progress. Use the fixed version for new tasks. If a submitted readback belongs to a different batch or lacks a batch ID, stop writing, check the current stage and obtain a real readback for this batch again. Never rewrite earlier evidence.

## License

Original work by Alex_yu, DaxingVFX and moyksk001 is released under the [MIT License](LICENSE-MIT.txt). The [original license](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.txt) are unchanged. Redistribution has been authorized for `inspect_channels.py`, `uv_arc.py` and `find_textures.py` from `game-vfx`. The team's MIT License excludes these three scripts and other third-party content.

## Checking the result

- Before production, identify the source, the criteria for judging the main action and the assets to reuse or create.
- Check the primary-layer visuals and readback first. Supporting layers must wait until these checks pass. Review the affected interval for a local adjustment.
- Production must use the included workflow checker. The agent organizes the evidence. Never ask the user to fill it in. Stop the relevant stage if evidence is missing or a check fails.
- When revising a curve, show values and visual changes before and after for the same input. For a full shot, verify the actual rendered video's resolution, frame rate, frame count and timeline. Deliver the adjustment controls and conclusions from the actual visuals. Workflow status alone cannot establish visual acceptance.

The workflow checker uses Python 3. Before delivering a full shot, confirm that the local `ffprobe` can read the video. If decoding is unavailable, stop full-shot acceptance. Do not install tools without permission.

See [SKILL.md](SKILL.md) for all requirements and [workflow checks](references/workflow-gate.md) for automated execution.

## Finding a technique from a problem

Start with [choosing techniques before prototyping](references/design.md#choosing-techniques-before-prototyping-the-primary-shape). If a water wave looks like a moving plank, see how the shoulder rises and the lip curls back in [water and liquids](references/element-water.md). Check the speed and width of the leading edge in [wavefronts](references/fx-wave.md), then check independent surface flow in [noise](references/tech/noise.md). If the request is to fix one parameter on the crest, inspect just that change and its affected transitions.

When the sketch leaves intermediate motion open, read [inferring motion from a still](references/art/sketch.md). If you need to reuse a technique, the core workflow and specialized guides point to the applicable recipe sections.
