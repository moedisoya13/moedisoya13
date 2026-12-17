# UE editor operations and write checks

## Before each batch

1. Verify the current editor, version, actual project, map, target assets and scope. If there are several editors and you cannot identify the target, do not write. Never start a second process to write to the same asset.
2. Check the connected native editor tools first. If the official MCP lists only discovery tools, use `list_toolsets`, `describe_toolsets` or `describe_tools` to inspect current definitions. Check the names, input structure, enums, target types and actual ability to write. Do not infer support from a version number or tool name.
3. Separate creation from modification. Record the modules, stages, inputs, bindings, references and unsaved items before the operation. Obtain unique references for duplicate names. Avoid queries that create an object when it is missing. Never probe an interface by deleting, rebuilding or saving everything.
4. Write scripts must obtain [current-stage permission](workflow-gate.md) before their first side effect. Check whether imports, default arguments or batch loops could create, clear, overwrite or save objects too early. Only editor automation is allowed. Do not introduce runtime dependencies.

## Niagara

- Read the system, emitter, script stage, module, input path and Renderer index before changing a known existing target. If the lookup fails, read the actual stack again and check the stage and duplicate-name suffixes. Do not create missing items automatically unless the plan explicitly calls for creation.
- When creating a module, specify the stage explicitly and read back the name and reference actually assigned by the engine before writing inputs. The display name, script asset name and module instance name may differ.
- After writing, compare emitter count, module order, input types, dynamic bindings, renderers, materials and any unplanned changes. Wait for compilation to finish and check `GetSystemCompileState` and `GetStackIssues` separately. Block progress if compilation is stale, incomplete or in error, if either result is missing, or if stack dependencies are unmet. Assess every warning. Fail the check if a warning affects the target.
- Use the active parameter list even within the same engine version. Use the following names to locate migration points in older scripts.

| Tool | Old script parameter | UE 5.9.0 CL 61469031 parameter |
| --- | --- | --- |
| SetEmitterData | emitter | emitterRef |
| RemoveEmitter | emitterToRemove | emitterRef |
| SetRendererData | renderer | rendererRef |
| RemoveRenderer | rendererToRemove | rendererRef |
| RemoveModule | moduleToRemove | moduleRef |

## Materials and shots

- Use inputs actually read by the current parent. Do not copy V1 Card dynamic parameter layouts, fixed sRGB settings or expression examples directly. Check both texture encoding and the actual sampler for mask signals.
- Read existing spawnables, components and tracks in the sequence first. Create only planned items that are actually missing. Distinguish display frames, internal ticks, object lifetimes and simulation intervals. An available interface does not establish that a binding exists or that playback works. Preserve the hierarchy of bindings, tracks, sections and channels when comparing after reopening. List duplicate names separately. Never strip indices and use only the channel name as a dictionary key. Check total entry count and uniqueness before and after comparison. If entries have been merged or are ambiguous, do not report that only one item changed.

## Failure criteria and recovery

| Trigger | Required action | Block progress while |
| --- | --- | --- |
| Write error, timeout, interrupted call or unclear response | Freeze this batch. Read the original objects, stacks, references, modified packages and save results again. Compare each item with its pre-operation state. | You cannot determine which operations took effect. |
| Unplanned object or input | Confirm unique ownership and retain a recoverable version. Undo only confirmed mistakes from this batch, then check the original object and adjacent items again. | The object cannot be identified uniquely, differences remain or someone else's unsaved changes are involved. |
| Save failure, inconsistent results after reopening or missing visuals | Keep existing evidence, record the blocker and recovery conditions, then repeat acceptance checks on affected items after recovery. | Only in-memory values, compile state or historical previews are available. |
| A tool cannot perform the required operation | Record the missing operation and return value. Stop production that depends on it. | The original acceptance criteria remain unmet. |

[Unreal MCP](https://dev.epicgames.com/documentation/unreal-engine/unreal-mcp-in-unreal-editor) · [Niagara and shots](https://dev.epicgames.com/documentation/unreal-engine/production-considerations) · [Lifecycle](https://dev.epicgames.com/documentation/unreal-engine/controlling-your-niagara-systems) · [Asset redirectors](https://dev.epicgames.com/documentation/unreal-engine/asset-redirectors-in-unreal-engine)
