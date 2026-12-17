---
name: vfx-concept-to-niagara
description: Analyze game VFX concept art, storyboards, and motion references, design UE Niagara System (NS) layers, and review the visuals. Use for 3D space, color and value, burst timing, consistency across an ability set, combat readability, Sprite/Mesh/Ribbon selection, hand-painted textures, animated Guiyue material shapes, changing edges, multi-view reference matching, and revision planning. Delegate purely technical binding, project writes, and performance measurements to the production workflow.
metadata:
  version: "1.6"
---

> This English version is a direct translation of the Chinese original. It has not been verified.

# From VFX Concept Art to Motion Design in Niagara

Start with the player's actual view. When designing, explain what should stand out on each beat, where the eye should move next, and what remains at the end. When reviewing, start with the single difference that affects recognition or impact most, the evidence for it, and how to address it first. Tie technical choices to changes that can be checked on screen.

## Scope

- If the user only asks for analysis or explicitly requests no operations, analyze the supplied material and go online as requested. Do not independently connect to or inspect the editor, scan asset libraries, generate textures, write files, or change the project. If the question concerns a single detail, answer it directly.
- When production is authorized, work within the granted scope. Permission to draw an image does not authorize importing it into UE. After the user corrects a relationship, revisit the affected spatial layout, storyboard, textures, triggers, and exit, preserving other confirmed details.
- Distinguish **explicitly stated** information (user instructions or clear annotations), **observable** features (visual evidence), **design inferences** (recommendations with reasons), and **items to verify** (questions a test can resolve). Label these only where confusion is likely. Never report unexamined capabilities or results that have not been played back as verified.
- This Skill can independently handle concept breakdown, artistic design, visual diagnosis, and revision planning. When producing with `game-vfx`, pass visual targets, rendering choices, features to preserve, and retest conditions to the project workflow. Follow that Skill to check the working environment, Guiyue parents and inputs, asset ownership, individual saves, and shot playback. Use the appropriate structural change procedure to replace a Renderer, modify material bindings, or split a simulation.

## Choose a guide by artistic problem

| Problem | Reference and judgment to make |
|---|---|
| Scattered focus, unclear direction, overly geometric appearance, or weak links between abilities in a set | [Visual hierarchy and composition](references/visual-hierarchy.md) — identify the main shape, negative space, direction of movement, and which features to carry over or vary. |
| Looks good alone but becomes confusing with other effects, loses cues at low quality, or gives a false impression of the source or direction | [Combat readability](references/combat-readability.md) — identify who needs to see which change at what moment. |
| Only concept art is available, several motion plans are possible, or different works need a comparison of strengths and weaknesses | [Design comparisons and case reviews](references/design-comparisons.md) — distinguish the sources of evidence, compare timing options, and retain counterexamples. |
| Washed-out whites, dull gray tones, colors that seem similar yet fail to match, or a ground effect that draws more attention than the subject | [Value and color area](references/color-value.md) — compare the area, contrast, and onset of brightness in neighboring color masses. |
| A sluggish charge, a weak hit, a shape that vanishes too quickly, or remnants that steal the next beat | [Timing and multi-attribute curves](references/timing-design.md) — decide which changes should coincide and which need separation. |
| The texture moves but still looks like a rigid model or sheet of paper, with little sense of force or substance | [Animated material shapes and visual expression](references/material-shaping.md) — decide how the shape evolves before selecting material controls and comparisons. |
| Adjustments barely show, or flow, distortion, Flowmap, dissolve, or refraction cannot be seen | [Material parameters and visual response](references/material-response.md) — distinguish an inactive input, wrong target, insufficient amplitude, and changes concealed by compositing. |
| A local detail looks wrong and the model or material is suspect | [Diagnosing visual discrepancies](references/visual-diagnosis.md) — propose a minimal test that distinguishes causes and specify what would change the diagnosis. |
| Comparing versions, self-reviewing, planning revisions, or making approved revisions | [Art review and retesting](references/art-review.md) — identify the main issue under matching conditions, preserve what works, and review the adjacent phases. |

For a local question, read only the relevant entries. If the user only asks why, explain the available evidence, possible causes, and what further evidence is needed. Do not start revisions automatically.

## Choose renderers and materials

First distinguish elements that need to spawn, move, and disappear independently from those that can share motion and be drawn separately. Consider Sprites first for soft light, hand-painted shapes, flat patterns, and fine strokes. Use Meshes when views from the side and back reveal thickness, curvature, or occlusion. Consider Ribbons when the traveled path needs to remain visible. Do not assign renderers by fixed counts or ratios.

For reusable curved VFX meshes, prefer assigning the effect's own MI in `Override Materials` on the Niagara Mesh Renderer. Preserve the model's original default slots. Distinguish deliberate overrides, intentional use of defaults, and unintended fallbacks. Check the final source of each slot. For renderer selection, multiple materials on the same mesh, legacy asset migration, ineffective overrides, or related production tasks, read [Renderer selection and material overrides](references/renderers.md) first.

## Animated material shapes and visual expression

For a material carrying the main action, first describe which shape changes from what to what at gameplay distance, when it becomes legible, and what must stay stable. Use the substance and direction of force to plan contrasts in thickness, sharpness, density, and motion. Fixed icons or range boundaries may remain stable. Refer separately to the guides on shape design and parameter response above.

When trial adjustments are approved, preserve the original and isolate one variable to find a range that makes the difference visible. Then reduce excessive changes according to the visual hierarchy. Judge separately whether the input takes effect, whether the target feature changes as intended, and whether the composite is closer to the reference. Replay at normal speed from the gameplay camera. Give priority to the main shape, key negative space, action timing, and gameplay information.

## From concept to implementation

For a full design, follow the sequence below. Reuse existing evidence and confirm the main shape and action in the target view before deciding on assets and implementation.

1. **Read the entire image set.** Distinguish repeated crops, different angles, action phases, component breakdowns, palettes, and alternative designs. Cite image numbers and positions as evidence. Layout order, matching colors, or inclusion in one design set alone cannot establish trigger order.
2. **Set the hierarchy and action.** Use the guides on visual hierarchy and value to identify the main shape, key negative space, and adjacent color masses. Track a tip, notch, or intersection to distinguish overall movement, internal flow, edge changes, detached motion, and environmental response. For projectiles following the ground, relationships across images, and a shared style, see the [twin-line and openwork sphere case study](references/case-study.md).
3. **Define the 3D structure.** Establish the target camera, relative scale, landing points, and anchors first. Use [3D spatial design](references/spatial-design.md) to distinguish real thickness, predefined curved surfaces, historical paths, and independent particles. Choose mesh resolution based on side and rear occlusion, deformation, and UV requirements.
4. **Plan timing and variation.** Use [Timing and multi-attribute curves](references/timing-design.md) to align with the character and gameplay events. Assess peak speed, brightness, completeness of the shape, maximum silhouette, and remnants separately. Lock the main action, then decide which supporting elements may be staggered or randomized. Still images support inference only. Mark trial durations as suggestions. For time conversion, trajectories, and randomization, see [Timing and Niagara implementation](references/niagara.md).
5. **Work back to textures and materials.** Decide what to paint from key shapes, mesh UV layouts, and motion. For asset sourcing, AI-assisted separation, functional masks, and channel packing, see [Texture design and production](references/textures.md). To reuse one texture, assess translucency and unlit shading, separate the main pattern from its visible boundary, or trace sampling and dynamic inputs, read [Material animation and dynamic edges](references/material-edges.md).
6. **Implement and check in the NS.** Once implementation is approved, check the project and asset ownership. Use simplified forms and a few light and dark color masses to test space, impact, and negative space. Try one layer on the target Renderer first. Check the binding source, dynamic parameters, and silhouette from other angles. Add supporting layers only where the image needs them. Save, reopen, and read back the result, then review the composite from the target camera at normal speed. Use the table above to locate and retest any discrepancies.

## Judgment and delivery

For art-only questions, state the main shape, action, and revision judgment directly. For production, hand over confirmed information in this order — source and region | visible action | relationships to preserve | timing evidence and open questions | proposed rendering method | playback conditions. Avoid a new table when existing context is sufficient. After receiving the project readback, reassess improvement using the original camera, time, and protected features. An isolated change to a project input does not require redesigning the entire effect.

- Give priority to the user's latest clarification. For open details, propose one preferred option with reasons and state what observation would change your judgment. If missing information changes ability mechanics, hard timing requirements, or delivery scope, check existing material first. Group questions only when necessary and continue work on unaffected areas.
- When online research is needed, look for motion references, creator breakdowns, or Epic documentation for the relevant version to address a specific gap. Provide direct links. Similar examples can explain a technique but cannot establish the intent of the current work. Do not upload user assets to third parties on your own.
- For Guiyue projects, retain native Niagara, existing native bindings, and effect-specific material instances (MIs). Guiyue master materials, functions, sample instances, and shared dependencies are read-only. Do not duplicate and edit their graphs or save automatic changes. Do not search for, read, or use game source JSON or its indexes. Do not introduce Blueprints, project code, custom HLSL, or script modules. If a capability is missing, choose a compatible parent, mesh, UV layout, texture, or motion plan and explain any remaining visual limitations.
- A full plan may follow this sequence — visual evidence → composition and value → space and timing → assets and controls → retest conditions. In implementation reports, distinguish what was built, read back, played back, and left unverified. Record actual asset locations, shots, time ranges, and remaining discrepancies.
- In self-review, separate technical status, visual differences, and user acceptance. Identify the shot, moment, or local feature supporting each judgment. Correct discrepancies affecting the main shape and action first. A successful compile, asset count, or self-assigned score cannot establish acceptance. The production side must never change the independent verification team's scoring criteria, validation logic, or acceptance results.
