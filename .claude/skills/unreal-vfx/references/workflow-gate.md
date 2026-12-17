# Workflow checks for automated production

This page is for the agent carrying out production. The user specifies the Skill and the target as described in the README. Do not ask the user to fill out records, remind you of steps or run tools manually. If there is no actual production request, stay read-only and create no records.

## Starting each batch

Use [workflow_gate.py](../scripts/workflow_gate.py) before writing in every production batch. It uses only the Python standard library and records state in the working directory. It does not start UE, access the network or install dependencies. Continue using the existing editor interfaces. The operator is responsible for checking scope, gathering evidence and judging visuals.

1. Prepare a dedicated record directory in the current workspace, outside both the project's Content directory and the Skill directory. Use relative filenames. Include only actual evidence from this run. Append records only. Never overwrite evidence, delete records, switch directories to start over or reuse a pass from another run. Numbers in filenames are examples.
2. Write the current stage description as UTF-8 JSON and run `python -B scripts/workflow_gate.py submit workdir/01.json`. Run subsequent commands from the Skill root as well, or use the script's actual absolute path. Read each result before deciding what to do next. On a nonzero exit code or `STOP`, stop writes for that stage. Check the current stage with `python -B scripts/workflow_gate.py status workdir`.
3. **Obtain permission for the batch before each write.** When using the native UI or calling editor tools directly, first run `python -B scripts/workflow_gate.py claim workdir main target`. Substitute the stage and target. The target must match the record exactly. Do not write if the command fails. A permit covers one batch of operations in this stage only. Read back immediately. The state is now `review` and further requests to write will be denied.
4. For custom automation, put the permission check inside the process performing the write. Wrap one stage as follows, without a separate `claim`. Use actual paths and first confirm that importing the called script causes no writes.

```python
import runpy
gate = runpy.run_path(str(skill_root / "scripts" / "workflow_gate.py"))
begin_batch = gate["writing"]
with begin_batch(run_dir, "main", target) as batch:
    build_primary_layer()
    # Record batch at the top level of this readback. Preserve the engine's return values.
```

`claim` returns the current `batch`. The `writing` context manager yields that ID. Include it at the top level of the readback for this batch. The initial baseline is independent and must carry no previous ID. If there is no new operation after the primary layer passes, `finish` reuses the primary batch ID and supplies an independent readback after saving and reopening. The reopened readback must have a separate file, genuinely new evidence and a timestamp or session identifier for this read. Do not rename, copy or rewrite earlier readbacks. A repair needs a new ID.

An exception leaves the workflow blocked. An interrupted process cannot automatically get a second permit. Perform the check in the process that actually submits the write. If that process cannot read the workflow directory, do not submit. Recheck the state once access is restored. Never wrap primary layers, supporting layers and acceptance into one unconditional batch. Saving selected assets counts as a write and must be completed with the objects in the authorized batch. Verification after reopening is read-only.

## Submission steps

Determine the objects and operations for each batch before obtaining permission. Waiting for import, compilation or rendering and making read-only queries do not constitute new writes. Asynchronous callbacks may continue only operations already listed for this batch. If a preview suggests another adjustment, first submit the batch readback and differences. Use `inspect` to approve the repair scope, then obtain a new `repair` permit. Do not group repeated trial edits under one permit or expand the original scope through repairs.

| Stage | Minimum record | What may follow |
| --- | --- | --- |
| start | Actual project and scope, target, items to preserve, success criteria, motion types and state before writing | New work or structural revision opens only `main`. A single local adjustment opens only `local`. |
| main | Primary-layer readback, observed visuals, motion evidence, adjustment controls and a clear judgment | Open `details` only after meeting the criteria. If the primary layer is complete, proceed directly to acceptance. |
| finish | Actual save, readback, changed interval, editing controls and limitations. Check playback for a full shot. | Only `done` allows the automation to report workflow completion. |

There must be an actual pause, observation and decision between `main` and `details`. If the primary layer meets every requirement, there are no supporting items and no writes remain, submit `finish` with `"no_more_changes": true`. If supporting layers are needed, claim `details` before creating them. For a single existing value or a curve on that input with no structural change, complete analysis and planning in `start`, use `local` for production and acceptance of that item, and check its main action, actual visuals and save result in `finish`. Do not label a complete production run as `local`. Separate multiple shots by independent deliverable, without creating a workflow for each particle.

### Selecting specialized guides and checking results

1. Use the main file's index and the actual visuals to identify elements, actions and handoffs. Run `python -B scripts/workflow_gate.py catalog` to list filenames. In the starting draft, `specialties` uses document names as keys. Each value identifies the object and observable evidence. Include at least one `element-` and one `fx-` entry. List every object affected by the same guide. Standard production follows the brief and recipe. For revisions, register only the affected scope. Never use a generic entry to conceal a clearly applicable guide.
2. First run `python -B scripts/workflow_gate.py route workdir/draft.json`. Prepare the draft like `start`, initially omitting `read` if necessary. The command lists the minimum required reading and the `studies` technique index for the declared task. It writes no state and grants no permission. The index points to prototype sections and existing techniques for each specialty. Read all of `required` in full. A chapter alone does not qualify as the whole document. Read those files and any other applicable rules completely before entering their actual names in `read` and submitting `start` separately. A loop needs both `loop` in `motion` and `fx-loop`. Detachment needs both `detach` and `fx-breakup`. If an entry is missing, misnamed or inconsistent, recheck the visuals and correct the draft. Do not remove real actions to pass the check.
3. Both `main` and `finish` require a top-level `specialties` object. Keep the exact keys from `start`. Each value is now an object with `control`, `at`, `result` and `view`. Record the real adjustable input, the corresponding frame or time, the visual judgment and an original filename from this stage's `views`. If multiple entries share a preview, describe each observation separately. For static items, specify the state and camera. If a supporting action has not yet been built at the primary stage, inspect its trigger location and timing on the primary layer. Record the actual gap in `extra_plan`. Never build it early or claim to have seen it. Recheck the final contribution and handoff in `finish`. For `local`, check the item directly in `finish`.
4. The tool checks declarations, specification digests and links to evidence. The operator must separately check for omitted objects, observation times and authenticity. Reject incorrect references, duplicates, copied starting justifications and judgments unsupported by the images. If a record is wrong, consult the original evidence and submit a separate correction. If the actual result fails, inspect and repair the failure, then check the item and affected handoffs again. If you discover a missing specialty during work, archive the original record. Use the actual current state as the new baseline and link the original directory and failed items in a new revision workflow. Never clear a failure by changing directories.

### 01 · Starting record

The following illustrates fields only. Replace all example content with actual task information. Do not reuse the example's decisions or judgments. `before.json` holds an independent readback of the working state, with the same `target` and a populated `state` object. A raw stack or binding can replace `state`. For non-Niagara work, `state` must be a nonempty object. Keep raw arrays in the corresponding object properties. A Niagara stack or binding may retain a nonempty raw array. Before creation check the parent directory, template, occupancy and conflicts. Check for write conflicts. The `conflict` field of `before.json` must be an observed boolean. If it is missing or true, do not begin.

```json
{
  "step": "start", "target": "【Unique identifier of this deliverable】",
  "invocation": {"skill": "$unreal-vfx", "first_message": true, "strict": true, "source": "【Actual source of the first instruction】"},
  "context": "【Actual project and writable scope】", "scope": "new", "deliver": "asset",
  "goal": "【Requested objective】", "keep": "【What must be preserved】", "criterion": "【Observable success criterion for the main action】",
  "approach": "reference", "basis": "【Observed main action and timing in the reference】",
  "asset_plan": "【Reused and new assets, motion responsibilities and adjustment controls】", "material": "guiyue",
  "specialties": {"element-light":"【Visible light and dark areas】","fx-healing-zone":"【Movement of the area boundary】"},
  "read": ["core/rhythm","core/layers","core/workflow","workflow/build","workflow/accept","element-light","fx-healing-zone","SKILL","workflow-gate","design","assets","ue-compatibility","reference-match","guiyue","niagara","motion-curves"],
  "primary": ["【Primary object or input identifier】"], "systems": ["/Game/FX/NS_Example.NS_Example"], "motion": ["curve"], "before": "before.json"
}
```

- Verify that the user's first message named `$unreal-vfx` and explicitly required strict adherence to the workflow and technical specifications. Fill in `invocation` from that check. Automatic loading, examples, later messages and operator declarations do not qualify as the user's first instruction. Record its actual source. For independent tests, retain the original test brief. Never attribute a forwarded test prompt verbatim to the user. Stop production if any condition fails.
- Set `approach` to `reference` (video), `sketch` (static drawing), `named` (new work specified only by name), `creative` (explicitly original work), `standard` (a specified recipe or other fixed design) or `mixed` (different sources for different parts). A sketch allows you to complete the motion. Undrawn parts of one sketch need no separate creative declaration. Use one type for multiple references of that type and identify each portion in `basis`. Only `mixed` adds `sources`, with at least two distinct types from `reference`, `sketch`, `standard` and `creative`. Describe each part in `basis`. For a straightforward revision of an existing asset, use its current appearance as `reference` without assuming a source video exists. Submit no records for read-only work. For adaptation, use `adaptation` to specify the scope explicitly requested by the user. When using noise add `"noise": true`. Set `material` to `guiyue`, `existing` or `none`. Record the basis for the breakdown in `basis` and the asset plan in `asset_plan`.
- In `read`, list the names of specifications fully read, without extensions. Always include `SKILL`, `workflow-gate`, `design`, `assets`, `ue-compatibility`, `core/rhythm`, `core/layers`, `core/workflow`, `workflow/build` and `workflow/accept`. For sketches add `art/sketch` and `reference-match`. For adaptation add `workflow/adapt` and `scene`. For surface motion, fire, water, airflow or noise add `tech/noise`. Use forward slashes in subdirectories and omit the `references/` prefix. For mixed sources use the union of the lists. Standard production adds `effect-recipes`. References, mixed production and revisions add `reference-match`. Shots and revisions add `shot-review`. Add `guiyue` for Guiyue, `niagara` for Niagara, following and loops, `motion-curves` for curves, `single-particle`, `uv-motion` and `material-motion` for surface movement, and `niagara` and `material-motion` for detachment. Read and list any other applicable specifications in full as directed by the main file. The checker compares documents, version digests and declarations. Never enter an unread document.
- The `sequence` returned by `route` gives stage guidance. `write_permit` is always false. Submit `start` first and request permission for each batch. A list of available documents does not prove they were read.
- Use `new`, `revise` or `local` for `scope`. Match `deliver` to the brief. Use `asset` for asset-only delivery or a local correction, and `shot` for delivery of a full shot. `local` describes only the change scope. It does not waive full-shot rendering and playback. List real paths for primary-layer Niagara Systems in `systems`. If there are none, use an empty list and explain why in `no_ns`. In `primary` list specific objects, emitters, tracks or inputs authorized for the primary layer, with identifiers that distinguish layers. List exactly one item for `local`.
- Full-shot delivery requires `shot`. Set `camera` to the real camera or camera cut track identifier, `range` to the first and last frame numbers inclusive, `size` to width and height, and `fps` to the frame rate numerator and denominator. Each of the last three fields must be an array of two integers.
- In `motion` select any applicable combination of `curve`, `loop`, `anchor`, `detach`, `surface` and `other`. Use `static` only for tasks without motion. Never omit an existing action to reduce the checks.

### Local curve revisions

Select `curve` when revising a curve in `local`. Both the pre-write `before` and the reopened `proof` must contain a top-level `curve` read from the same actual input.

- `control` must equal the single specific input identifier in `primary`. Record the real axis or component in `axis` and the time source and units in `time_source`. All three must match before and after.
- List the full channel in `keys` as ordered [time, value] pairs. The selected `span` must contain the times of two adjacent keys. Provide at least two distinct [time, observed value] pairs inside that segment in `inside`. Keep at least two common unkeyed sample times before editing and after reopening. If moving keys, first choose times in the overlap of the old and new segments. If there is no comparable interval, first identify a comparable affected segment. Never pass different times off as a same-time comparison.
- Set `interpolation` to the actual interpolation, `Linear`, `Constant` or `Cubic`. For `Cubic`, `tangents` must contain the outgoing slope of the left key (`leave`), the incoming slope of the right key (`arrive`) and their `unit`. Keep `weights` when using weighted tangents. Auto is a tangent mode and cannot stand in for interpolation.
- Corresponding fields in `checks.curve` at `finish` must match the reopened readback. Add `comparison` describing displacement at matching times, speed, the original discrepancy and the visual recheck. Do not pass if only the sample points changed, the wrong component was read or the original curve is missing.

### 02 · Confirm the primary layer

```json
{
  "step": "main", "target": "【Unique identifier of this deliverable】",
  "proof": "main-readback.json", "views": ["early.png", "late.png"],
  "observed": "【Actual time, observed relationships and differences from the target】", "matched": true,
  "control": "【Specific track, module or instance input】",
  "extras": [], "extra_plan": {}, "reason": "【Whether supporting layers are needed, based on primary-layer observations】", "additional_systems": [],
  "specialties": {
    "element-light": {"control":"【Light value input】","at":"【Check time】","result":"【Observed coverage of bright areas】","view":"early.png"},
    "fx-healing-zone": {"control":"【Area input】","at":"【Check time】","result":"【Edge position and negative space】","view":"late.png"}
  },
  "checks": {
    "curve": {
      "control": "【Actual input】", "axis": "【Actual component】", "time_source": "【Actual time source】",
      "interpolation": "Linear", "span": [1, 5],
      "inside": [[2, 0.2], [4, 0.8]], "finding": "【Whether speed and direction match expectations】"
    }
  }
}
```

- When the primary layer passes, complete `extras` and `reason`. If supporting layers are necessary, list each new identifier in `extras` and new systems in `additional_systems`. For every matching identifier, record the visual `gap`, the driving input (`driver`) and the exit condition (`exit`) in `extra_plan`. With no supporting items planned, `extras` must be an empty list and `extra_plan` an empty object. Do not request `details`.
- The `proof` record needs a list of actual changes (`changed`) generated from differences between readbacks before and after the operation. Include only `primary` items at the primary stage. Final acceptance covers the primary items and approved supporting items. Match identifiers one-to-one with the plan. Never present a copied plan as a real readback. Do not combine different emitters in one NS under a generic identifier.
- Point `proof` to an independent, actual readback file. Preserve native compile and stack results and their original status values. For one system retain the real `asset`, `compile` and `issues`. For multiple systems, use the same `target` and a `systems` object keyed by path. Each entry contains the raw `compile` and `issues` or `stackIssues` objects returned by `GetSystemCompileState` and `GetStackIssues` respectively. Record checks on protected items (`protected_ok`) and bindings (`bindings_ok`) in `proof`. A pass is `true`. Wait for actual results. Never fill unknowns with zero. Unresolved errors, pending compilation and stale results block a pass. Explain the effects of warnings in `warnings`. For non-Niagara tasks supply a `state` object with concrete properties and bindings instead. Record unplanned changes in `unexpected_changes`.
- Point `views` to real previews or final footage. For a moving effect use original images at two distinguishable times or a real recording. One image suffices for a static item. PNG, JPEG, EXR, WebP, BMP and common MP4, MOV, AVI or WebM files are accepted. Reuse valid previews. Avoid rendering the whole shot for every intermediate step. The operator must inspect the actual visuals independently. File digests alone do not establish visual acceptance.
- In `checks`, include only the declared actions. For `curve` record one decisive curve with at least two different input positions and corresponding values between two keys. Never add keys at these positions just to pass the check. For other actions, record what you actually see under the action name. For `loop` check cycle boundaries and stopping midway. For `anchor` check endpoints or following. For `detach` compare before and after separation, and record the actual source, sample time and coordinate conversion in the event's `origin_source`. For `surface` check the silhouette and texture movement. For `static` check the specified static result. For `other` state the specific check.
- Set `matched` to `false` if this stage fails its criteria. Visual acceptance is a separate judgment. If evidence is unavailable, stop approval and record the blocker in the workspace. Never fabricate previews, readbacks or times.

### 03 · Completion record

Complete the same fields again with real evidence from this stage. Change `step` to `finish` and add `handoff` describing changes, human decisions and adjustment controls for the artist. Point `proof` to a separate readback after saving, with both booleans `saved` and `reopened` set to `true`. If reopening is impossible, stop acceptance and retain the saved work. Reopen and read it again after resolving the blocker. Do not close an editor containing other unsaved work on your own. For `local`, confirm `structure_unchanged: true` in the readback. For a full shot also describe the camera, checked range and observations in `playback`. Retain the actual rendered video, reference it in `views` and include `played: true` in the readback. Only `done` permits reporting that workflow checks passed. List actual changes, full-shot playback and fulfillment of the brief separately. In `local`, `matched` covers only the local criteria registered at the start. If the deliverable is `shot`, describe all remaining visible discrepancies in `playback`. When the user requires independent scoring, use the independent result to judge the requested score. Do not report a pass without the score.

For a full shot, also provide `frames` in each `specialties` entry at `finish`. List actual key moments checked using original sequence frame numbers. This must be a nonempty, strictly increasing list of unique integers inside the registered start and end frames. For an entry covering several independent actions, identify the frames for each action. Explain what happened at each moment in `at` and `result`. Every `view` must point to the final video decoded for this delivery. Additional detail screenshots may be included in `views`. Never replace the final review with older previews. For incorrect or out-of-range references, recheck the original footage using the original frame numbers. Do not shift or shorten the delivery range. Primary-stage and asset-only tasks still require verification of original visuals for the current stage as described above.

### Additional checks from production

- For a full shot with Niagara Systems, `proof` at `finish` must include `shot_bindings`. Use the original paths in `systems` and `additional_systems` to list the binding arrays verified after reopening, with one entry per independent placement. Each needs `actor` (sequence path and parent binding ID), `component` (component binding ID), `auto_activate` (actual boolean from the final template or existing instance), `activation` (activation source, lifecycle interval and findings) and `single_start` (true when duplicate activation has been ruled out). Distinguish objects by sequence and actual component identifier. Record actual readbacks without copying the construction plan. Stop delivery for unresolved components, duplicate starts or unverified template state.
- If `motion` includes `loop`, `proof` at `finish` must contain `loop_test`. Its four fields are `wrap` for crossing a cycle boundary, `seek` for entering midway, `stop` for how existing particles exit after emission stops at steady state, and `restart` for leftovers or duplicate emissions on retriggering. Each requires `at` (actual time or order of operations), `result` (specific observation) and `view` (a real preview from this stage's `views`). A single test recording may cover multiple operations. Use a preview or a planned isolated test. Preserve the delivery duration. Simply ending playback does not test stopping emission. Run missing checks. On failure, recheck the lifecycle and time source before retesting.

### Decoding evidence for a full shot

Fill in `camera` in `proof` from actual playback and attach the frame-by-frame decoding readback in `decoded`. Obtain that object by running the [shot inspection tool](../scripts/inspect_shot.py) on the actual final video listed in `views`. Run `python -B scripts/inspect_shot.py path-to-final-video`. Standard output is JSON with the video digest, dimensions, actual frame rate, time base and presentation timestamps for each frame. Use it as returned. Never copy values from the plan, rewrite the decoded results or present the reference as the output.

Before starting a full shot, confirm that `ffprobe` runs locally. If the tool is missing, exits with a nonzero status, reports a decode error or gives results inconsistent with the original plan, stop full-shot acceptance. Never install dependencies without permission. After recovery decode and replay the entire actual output again, then submit new evidence. Asset-only delivery does not trigger full-shot decoding.

## Failure or interruption

- If a native call fails, times out or succeeds only in part, immediately submit `{"step":"error","target":"【Current target】","symptom":"【Actual failure】"}`. Exceptions inside the Python wrapper block progress automatically. First inspect the stack, dependencies, keys, bindings and dirty packages to determine what took effect. Do not retry blindly.
- In `review` or `blocked` submit `{"step":"inspect","target":"【Current target】","after":"after.json","delta":"【Actual changes from the original state】","repair_only":"【Only the parts to correct】"}`. The `after` file must retain the failed write's `batch`, the same target and a nonempty actual state. Verify again that there is no write conflict and record `conflict: false`. A target name alone or empty fields are insufficient. Approval opens a single `repair` within the original stage's target and scope. If ownership is unclear, preserve the current state and report the blocker.
- After `claim repair`, make only the confirmed corrections. Resubmit `main` or `finish` for the failed stage. Supplement real evidence with a new record only when the state is still `review`, fields are missing and the actual write succeeded. In `blocked`, run `inspect` first and then `claim repair`. If no change is needed, only recheck the batch. Do not repeat the write. Never rename or overwrite original evidence.
- If Python, local execution or record writing is unavailable, stop production writes and list the missing capabilities in the task record. Check the last state first after recovery. Do not continue writing by substituting verbal claims, skipping the script or replacing acceptance criteria.
