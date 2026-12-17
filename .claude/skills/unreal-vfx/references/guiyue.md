# Working with Guiyue LTS material instances

Guiyue is the primary material pack. First confirm that it fits the task. Check the actual project path, file validity, asset version, dependencies and material usage flags. Obtain the pack separately. Suitable materials already in the project may be used directly. The table below applies to the corresponding parents in v20261024. When changing versions or parents, inspect the connections again and confirm the actual response in the shot.

Guiyue_Pro_2607 supports Niagara Sprite, Mesh and Ribbon. Guiyue_Simple_2607 has its Ribbon flag disabled and cannot be used directly for Ribbons. Inspect the actual project assets before use. Edit only dedicated material instances (MIs). Leave parent material flags unchanged.

## Check the parent before creating the instance

1. Find a parent with the right material domain, blend mode, shading model, two-sided setting, depth behavior and usage flags. Inspect the actual Parent. For example, Decal1 inherits from VAT, while Decal inherits from the decal parent. Names only help you search.
2. Create a project-specific MI and verify its Parent path. For work in progress you may continue adjusting an existing MI confirmed to belong exclusively to that effect. Do not modify examples. Never save automatic changes to parent materials or shared dependencies. If a required renderer usage flag is missing, switch to a compatible parent.
3. Work through the main texture and channels, UVs, local color and masks, dynamic changes, overall output and scene compositing, in that order. Enable only the necessary branches first. Then decide if Dynamic is needed. Keep textures, intensity and feature configuration in the instance. Feed per-particle changes through existing inputs.
4. If the effect stays unchanged, check the instance override checkbox, master switch, internal switches, channel, Dynamic selection, renderer binding, parent output and camera compositing in order. Static switches select compiled branches. Parameters with the same name may affect several places. An MPC is shared and cannot serve as a private particle parameter. [Parameter expressions](https://dev.epicgames.com/documentation/unreal-engine/material-parameter-expressions-in-unreal-engine) · [Material instances](https://dev.epicgames.com/documentation/unreal-engine/creating-and-using-material-instances-in-unreal-engine) · [Material parameter collections](https://dev.epicgames.com/documentation/unreal-engine/using-material-parameter-collections-in-unreal-engine)

| Parent | When to use it |
| --- | --- |
| Guiyue_Pro_2607 | Complex flow, refraction, directional dissolve, vertex displacement and ribbons. Check Sprite, Mesh and Ribbon usage flags. Defaults to Translucent, Two Sided and Unlit. |
| Guiyue_Simple_2607 | General main textures, fog particles, fragments and simple dissolves. Never use it for ribbons if the Ribbon usage flag is missing. The name alone cannot establish that it is faster. |
| Guiyue_VAT_2607 | Inspect branch H when matching Houdini VAT or other supported baked data is available. Choosing this parent does not automatically run VAT. For regular skeletal meshes, first check compatibility with group Z. |
| Guiyue_Toon / Guiyue_Decal_260317 | Toon shading on solid forms and projection onto surfaces, respectively. Check receiving surfaces and render stage. |
| Guiyue_VDB / Guiyue_UI_260317 | The former requires matching sparse volume attributes. The latter is limited to the UI domain. |
| A_Post through E_Post and specialized post-process materials | For screen effects, first check the processing stage and collection dependencies. Do not change shared MPCs for a local effect. |

## Pro dynamic channels

This table applies only to the inspected Pro 2607. ParameterIndex starts at 0. X, Y, Z and W correspond to R, G, B and A. Recheck after switching versions or parents.

| Index | X | Y | Z | W |
| --- | --- | --- | --- | --- |
| 0 | Main texture U offset | Main texture V offset | Mask U offset | Mask V offset |
| 1 | Standard distortion strength | Flowmap strength | Dissolve strength | UV directional dissolve |
| 2 | Air distortion strength | Parallax strength | Vertex animation strength | UV color mapping |
| 3 | Dissolve U offset | Dissolve V offset | Hue separation strength | Sequence playback progress |

- The old annotation for index 1 differs from the actual wiring. 1.W connects to directional dissolve through StaticSwitch_5. Regular vertex animation uses 2.Z. The VAT version also uses this component in the Display Frame branch. 1.X may drive two distortion layers. To give them different timing, isolate switches or separate layers first.
- Verify with instance constants before enabling the target Dynamic input. Read back existing values and bindings for the target and other components in its group. Follow the [single-particle test](single-particle.md) to check offsets that are not whole cycles and to test curves. Connect the age curve only after confirming the entire chain. In the inspected branch, 3.W has 0.001 subtracted before clamping to 0–1. Verify the final frame.
- Main texture A and mask C can move independently. UV_Change selects coordinates. UV_Control handles tiling, offset, shear and related transforms. MF_Clamp generates a mask for the valid region at the bounds. For nonnegative signal x, Refine computes `lerp(x^R × G, x × B, A)` locally. When A is 1, R and G have no effect on this output.
- Distortion D changes the pattern. Air distortion F affects background sampling. The Pro Flowmap slot uses the Normal type, then extracts RG. If the flow direction looks wrong, recheck encoding and channels first. Do not use ordinary color noise directly as direction data.
- The standard dissolve branch E subtracts two soft thresholds to brighten the edge. At zero width the thresholds coincide, so increasing edge color intensity alone is unlikely to reveal a bright edge. Also check inversion, the dissolve mask and the UV direction branch.
- Fresnel G depends on normals and view direction. For regular displacement H, check the master switch, VA switch, vertex texture, mask and world-direction or normal path. In K, distinguish depth fade near a surface from UV edge fade. N depends on the existing scene stencil. In outline group O, verify which input actually drives width. If the collection is disconnected, use the connected local width. Do not write if you cannot identify the input.

## Check for conflicts before combining animations

- Trace and read back each link from the effect-specific MI through the selected branch, coordinates and channels, dynamic index and component, actual writing module and renderer. For each written value, record its original value, units, source, change over time and other consumers. When one component controls multiple places, use static branches and local test values to determine whether they can be adjusted independently.
- Check whether A and C in Pro 2607 share a coordinate transform. If the boundary still moves with 0.ZW fixed, check upstream UVs, built-in panning and distortion. In E, test the 1.Z threshold and the 3.XY dissolve texture offset separately. The distortion strength at 1.X and flow strength at 1.Y are not independent playback clocks for those patterns. Follow the actual results for the current version.
- At the same time point, compare MI constants with dynamic values. Check whether default offsets, built-in time, Spawn assignment and Update overrides all contribute. If the current interface cannot separate two changes, first try a suitable signal or a dedicated instance of a compatible parent. Split renderers or simulation only when independence is genuinely required. Review the composite with [material motion and timing](material-motion.md).

## Adapting external recipes to Guiyue

Card below refers to the V1 material template. Remap even those parents that have parameters with the same names. Identify the intended appearance before comparing components. The commercial materials in the case studies have separate definitions.

| Visual intent | Original Card input | Candidate in Guiyue Pro 2607 |
| --- | --- | --- |
| Pan the main texture | 0.Z, 0.W | 0.X, 0.Y. Using 0.Z and 0.W moves the mask. |
| Local erosion | 0.X Erode | 1.Z dissolve. Check whether 1.Z is already bound, then test threshold direction and edge width. For a directional wipe, also check 1.W. |
| Brightness boost | 0.Y Boost | Check whether the active branch multiplies by Particle Color. Then choose a particle color curve or the MI's exposed base brightness. Guiyue 0.Y controls main texture V. |
| Extra distortion | 1.Z ExtraDistort | 1.X standard distortion or the flow branch actually used in the project. Recalibrate scale and strength. |
| Noise position | 1.X, 1.Y | Check UV inputs on the relevant noise branch. If there is no matching per-particle input, use an available mask or carrier. Never substitute distortion strength for offset. |

**Reading the values.** Dynamic Parameter indices start at 0. Module labels Param 1–4 correspond to X, Y, Z and W in order. For example, regular vertex animation 2.Z means the third component at Index 2. First inspect the current module's actual name, input mode and renderer binding. Static switches select branches in the MI. Connect curves only to dynamic inputs actually read by that branch.

**When animation does not respond.** Fix the time and viewing angle. Test the instance constant, distinguishable dynamic test values and the curve separately. For a page-turn deformation, check H vertex animation, the VA sub-switch, vertex texture and UV index, Dynamic, 2.Z, direction and mesh subdivisions. The master switch alone cannot prove that the effect is active. A texture may contain colored artwork or only weights. Check whether Particle Color is read before deciding where to supply color. Do not force Niagara to supply every color.

## Protecting parent materials and earlier versions

- Before the first write, inspect actual object paths, asset types, parents, consumers and related dirty packages. Identify the writable effect directory and specific instances. Check whether modifying a shared MI would change another effect or an earlier version. When needed, isolate only the MI for this effect and redirect the new version while retaining the original Guiyue parent.
- Guiyue parent materials, functions, parameter collections, sample instances, source textures, curves and other dependencies are read-only. Do not resolve compatibility by editing a copied graph, adding Usage flags, changing defaults or rebuilding the parent. Check renderer support before use to avoid automatic parent changes.
- Save only approved dedicated assets. Never use Save All. If a protected object becomes dirty, stop related writes. Do not save it or undo user changes independently. Report the object and triggering step. Compare before and after states, using disk hashes as supporting evidence when needed. Identical files on disk cannot exclude unsaved editor changes.
- Check the MI's Parent, branches, dynamic channels, textures and the final material in each renderer. For Mesh, check the override switch and material slots. If a parent is incompatible, first check other Guiyue versions or an existing compatible parent in the project.
