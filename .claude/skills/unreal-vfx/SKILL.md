---
name: unreal-vfx
description: Design, build, revise, diagnose and review editable Niagara effects, materials and Sequencer shots in UE / Unreal Engine from sketches, videos, effect names or existing assets. Covers timing, shape and layering, noise, WPO, curves, Guiyue, Niagara Systems (NS) and asset adaptation. Handle gameplay integration separately.
---

# UE VFX production · V4.1.1

> This English version is a direct translation of the Chinese original. It has not been verified.

The first message in a new conversation must explicitly name the `$unreal-vfx` Skill and require strict adherence to its production workflow and technical specifications. Before production, confirm the loaded name, version and path, then read this file and every relevant specification in full. The operator must check the user's first instruction. Do not begin production if the Skill was not named explicitly or the workflow requirement is missing. Automatic discovery does not count as an explicit request. Do not ask the user to remind you at each step or fill out records on your behalf.

Stay read-only when the request is limited to analysis, planning, comparison, diagnosis or auditing. Leave the working environment untouched if asked to take no action. Stop when asked to pause. Production authorization covers only the target project and the specified effect. Do not independently install plugins, change global settings, integrate gameplay or add Blueprints or game code.

## Classify the task, then set the creative boundaries

| Request | Scope |
| --- | --- |
| Analysis, planning or audit only | Answer only what was asked. Do not create workflow records, write to the project or turn an audit into production. |
| New effect | Establish the target, permitted write scope and sources. Use the next table to identify fixed and open aspects. |
| Revision | Change only the requested items. Lock all other correct shapes, keys, timing and references. Use `local` for a single value or a curve on one input with no structural change. Use `revise` for multiple items or structural changes. Do not expand the scope. |
| Game adaptation | Read [adaptation](references/workflow/adapt.md) only when explicitly requested. Determine whether the task is read-only or involves production. Project protection, baseline cost checks and delivery requirements always apply. |

| Art direction | Required scope |
| --- | --- |
| Video match or restoration to an existing state, `reference` | Strictly preserve the specified reference's shapes, motion, order and handoffs. Read [reference comparison](references/reference-match.md). |
| Static drawing, `sketch` | Read [animating a sketch](references/art/sketch.md). Preserve visible shapes and the user's directions. Design unspecified depth, transitions and timing. Never invent an existing timeline. |
| New work specified by name only, `named`, or explicitly original work, `creative` | Design independently once the target and production scope are clear. A name alone does not authorize project access. Avoid asking the user for extra prompt details when you can decide the shapes or timing yourself. |
| Established methods, `standard` | Read [recipes](references/effect-recipes.md) when the brief calls for established techniques, a specific recipe or other work with no reference and no creative latitude. |
| Combined sources, `mixed` | Multiple examples of the same type retain that type. Use `mixed` only for different source types. Record each item's source and locked scope. Combine the relevant requirements. Do not invent details outside the open scope. Attachments provided only for troubleshooting must remain diagnostic evidence. |

Revision restrictions apply in every art mode. The user's latest explicit agreement takes precedence. “Continue”, “optimize” and “make it look better” do not extend creative or write permissions. Stop if the user asks to pause.

## Three core guides

1. **[Timing](references/core/rhythm.md)** · What attracts attention first, when does something change, what stops first and what keeps moving? For motion, establish a verifiable relationship between onset, sustain and release. Use appropriate curves or triggers for speed changes, emission, size, dissolve and detachment. Do not impose a fixed number of phases or Niagara Systems.
2. **[Layering](references/core/layers.md)** · Start with dark foundations, midtone masses, bright areas and negative space. Then track occlusion and independent movement. Infer meshes, UVs, textures, materials and spawning from motion. Points, lines and planes are compositional guides. Read [noise](references/tech/noise.md) whenever surface flow or noise is involved.
3. **[Workflow](references/core/workflow.md)** · Before production, read all three core guides and the applicable branches in full. Analyze and plan, prove the defining shape and movement, add layers to address observed gaps, then save, reopen and review. Each batch needs evidence before you proceed. Passing workflow checks alone does not establish visual quality.

**Workflow controls.** For every production task, first read the [workflow checks](references/workflow-gate.md) and run the [local checker](scripts/workflow_gate.py). Once analysis and planning pass `start`, obtain permission for the current stage with `writing` or `claim` before writing each batch. Include the current batch ID in an independent readback. Never reuse the starting baseline or another batch's results. Do not touch assets, layers or inputs absent from the current stage plan. Submit `main` and pass it before adding supporting layers. Submit `finish` and confirm `done` before reporting workflow completion. Do not bypass failures, retry blindly, combine stages into one unconditional operation or substitute assurances for evidence.

## Choose specialized guides from what is visible

Before prototyping the primary shape, use `studies` from `route` to find the first practical step in the selected guides. Element guides cover surfaces, edges, materials and negative space. Motion guides cover where events happen, their order and their handoffs. Apply both to the same visible feature. Make that feature work in motion first. Production examples explain choices and ways to try them. User-specified shapes, style, timing and revision scope remain binding. See [when to use existing techniques](references/design.md#choosing-techniques-before-prototyping-the-primary-shape) for the limits of earlier recipes.

Before production, select at least one item from each line below. Combine the visible characteristics and actual motion of the same subject. For compound effects, cover all relevant guides and record the subject and handoff time for each. Never guess from color, the skill name or a single frame. The number of guides must not dictate the number of systems, emitters or materials.

- **Elements and forms** · [Light and energy](references/element-light.md), [flames and embers](references/element-fire.md), [water and liquids](references/element-water.md), [arcs and electrical discharge](references/element-electric.md), [ice and crystals](references/element-ice.md), [wind, smoke and fog](references/element-air.md), [rock, soil and solid fragments](references/element-solid.md), [graphics and other distinct shapes](references/element-shape.md).
- **Motion and purpose** · [Area effects, magic circles and healing](references/fx-healing-zone.md), [gathering and charging](references/fx-charge.md), [flight and movement along a path](references/fx-flight.md), [trails and curved ribbons](references/fx-trail.md), [continuous connections and beams](references/fx-beam.md), [orbit and rotation](references/fx-orbit.md), [opening, holding and closing](references/fx-portal.md), [impacts, flashes and bursts](references/fx-impact.md), [wavefronts, ripples and propagation](references/fx-wave.md), [sustained effects and loops](references/fx-loop.md), [fracture and detachment](references/fx-breakup.md), [fading, erosion and reveal](references/fx-dissolve.md), [shaping, local changes and static corrections](references/fx-form.md).

When matching a reference, distinguish the persistent underlying shape from recognizable independent changes. Compare each change in direction, position and time. Do not use secondary details to compensate for missing primary motion. For full-shot delivery, link every final observation to the original sequence frame number in the decoded output. For every NS in a full shot, read back the component binding and actual activation source after reopening. Loop tasks require separate visual records of boundary crossing, starting partway through, stopping emission and retriggering.

The operator must record the basis for identification in the initial draft, use `workflow_gate.py route` to list the required reading, then read and register it in full. Check the defining feature of each item against the primary-layer visuals before planning supporting work based on observed gaps. At the end, identify each artist control, observation time, actual result and visual evidence from this stage. Reading lists and tool return values cannot replace observation.

One shape can perform different actions. For example, check a glowing ground ring under light and area effects. Add the wavefront guide only if a distinct front propagates outward. Detaching marks require the fracture and detachment guide. Do not select a portal for a circle without an opening. If a new action is discovered after work starts, stop affected writes. Record the omission and current state, repeat the analysis, verify the baseline and run the full workflow again for the revised scope. Never backfill evidence for previous steps.

## Minimum production and acceptance requirements

- Guiyue is the primary material system. Verify the actual parent first. Suitable project materials may be reused. Edit only dedicated instances and leave shared dependencies untouched. Check existing assets first. Do not swap textures or meshes frame by frame, project the entire reference, trace frame-by-frame keys, stack models to fake motion or replace native modules with custom HLSL or long expressions.
- Verify the primary shape and its dynamics from the target camera. Supporting layers must wait until the primary layer passes. Select Niagara, curve, material and mesh techniques according to the [production specification](references/workflow/build.md). Check actual changes, artist controls, visuals and outstanding failures against the [delivery specification](references/workflow/accept.md).
- Use Spawnables for new Niagara Systems and Cine Cameras in the shot. Keep scenery, lighting, post-process volumes, sky and Exponential Height Fog in the level. Bind existing objects if animation is needed. Key post-processing in Sequencer (SQ) and restore it afterward. Key camera transforms in SQ. Select the camera for viewing without forcibly locking the viewport.

**Stop conditions.** If you cannot load specifications, run the checker, identify the target, obtain real evidence or meet the acceptance criteria, stop affected writes and downstream stages. Record the failed step, technical cause, current state and recovery conditions. Resume by retesting the failed item. Do not report completion while it remains unresolved.

Before modifying this Skill, perform the [item-by-item review](references/revision-review.md). Do not independently relax existing requirements.
