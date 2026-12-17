# Renderer Selection and Material Overrides

For a question about causes, first explain exactly where the binding is, why it behaves that way, and which layers are affected. Limit production and readback steps below to the approved scope. Use existing evidence for analysis. Mark unavailable binding details for checking.

## 1. How many particles and draws for one stroke?

Choose an action that distinguishes the approaches. For instance, the main ink arc passes behind a sphere while strands flung from its tip keep flying forward. The curved surface determines front-to-back occlusion, the mask determines how gaps expand, and detached strands have their own speed and lifetime.

| Feature to preserve | Try first | Observation that changes the choice |
|---|---|---|
| A four-pointed star, soft glow, or glint reads clearly in the camera | Use one Sprite. Let the outline and bright core fade separately. | If the star must remain aligned to the struck surface when the camera moves, use a fixed orientation. Keep a Mesh for the subject when its thickness is visible. |
| An ink pool, magic circle, or start of a straight line sits on a plane | Use an oriented Sprite. Draw the pattern in the actual plane and let the camera produce perspective. | If the outer edge rises in side view, give the raised rim a Mesh. For slopes and steps, check the surface data separately. |
| Radial spikes grow outward from the root | Put the Sprite pivot at the root of the pattern. Stretch radially and lock the main direction. | If long spikes look too thin from the side or need to interweave in depth, keep the main spikes as Meshes. Short spikes can use Sprites. |
| Fine dry-brush streaks, light fragments, and residual ink disappear at staggered times | Use independent Sprites. Set atlas cell, aspect ratio, and initial phase at spawn. | Use Mesh particles when tumbling facets must show up close. Sample the path for persistent trails that need to turn continuously. |
| Arcs weave around the sphere and its holes reveal the core | Use curved surfaces for spatial relationships and textures and thresholds for flow and opening or closing. | Sweep fixed gestures along UVs. For paths actually traveled in real time, let a Ribbon connect ordered historical points. |

One particle can have several Renderers. When a bright core and outer halo share position and lifetime, first consider a shared simulation with separate bindings for independently controlled size, color, or material inputs. If both Renderers read the same attribute, changing it affects both layers. Adding a material slot alone will not draw the same surface a second time.

If a group of fine strands is combined on one mesh, switching Renderers alone will not give each strand its own trajectory. Define the spawn area and timing distribution first, then spawn several particles from one emitter. Consider separate emitters when triggers, sampling sources, or update logic differ. For timing and persistence, see [Layering and synchronization](niagara.md).

## 2. Sprite facing and stroke direction

`Facing Mode` determines which way the surface faces. `Alignment` sets the up direction of the pattern. Mark the root, tip, and up direction when painting. Use an asymmetric test image to confirm the long axis and pivot. Inspect attribute bindings on the actual Renderer.

- **Camera-facing starbursts.** Use Face Camera or Face Camera Plane to keep the shape legible. Try Unaligned first when using Sprite Rotation to adjust the angle in the image plane. A dark outline needs a blend mode that can darken the background. Reserve pure brightening for the bright core.
- **Ground patterns.** For horizontal ground in world space, try Custom Facing Vector with `Particles.SpriteFacing = (0,0,1)` and a custom facing mask of `(1,1,1)`. Then use Custom Alignment and set `Particles.SpriteAlignment` to a forward direction in the ground plane, such as `(0,1,0)`. On slopes, use the actual normal and a stable forward direction projected onto the tangent plane. Express vectors and positions in the spaces used by their respective bindings. Rotate the camera to check whether the pattern follows the rotation or lifts off the ground.
- **Flying strands and rays.** Try Velocity Aligned when motion determines the stroke direction. For stationary spikes, abrupt stops, or a projected direction near zero, use Custom Alignment with a radial or tangential direction stored at spawn. Look straight along the motion axis and check for flipping, collapse to a point, or drift from the root.
- **Shape variants.** Confirm that the current material supports atlas sampling. Pick an integer cell for random variants at spawn to avoid blending across cells. Advance the cell with age only for continuous animation. Use size, opacity, and existing material inputs to control stretching, erosion, and exit. Check atlas margins, color bleed at a distance, and empty transparent space.

When changing from Mesh to Sprite, set `Particles.SpriteSize` using the actual width and height of the original visible silhouette. Rebuild aspect changes and rotation along the emission direction. Do not copy three-axis mesh scale values directly into card dimensions. Preserve the original position, velocity, lifetime, and event times. Check whether existing particle update modules still write old attributes. Compare screenshots at the same time to check the origin, maximum silhouette, and exit.

## 3. Reuse the same curved surface

Compare pivot, cross section, bend direction, width variation, UVs along the path, vertex colors, and required subdivisions for deformation first. Prefer reusing geometry when only color, texture, or dissipation speed differs. Consider a dedicated model when the cross section, hole walls, path, or input data do not match. If the model UVs look up color ramps or weights, substituting ordinary planar UVs changes the sample results.

| Difference | Where to control it |
|---|---|
| Only the initial phase, speed, or opacity of one stroke varies | Reuse a compatible MI and pass values through existing particle attributes or dynamic material parameters. |
| Two layers need different textures, static branches, or independently editable appearances | Share the Mesh and override the material with a different dedicated MI in each Mesh Renderer. Confirm compatibility of parents, usage flags, and actual outputs. |
| Two layers must be visible at the same time and move identically | Try existing branches in one MI first. If they need separate blending, consider multiple Renderers and verify color buildup on the same surface, depth, and sorting. |
| The same geometry changes position, orientation, or lifetime | Consider independent particles and existing transform bindings. Let each layer spawn and exit at the required time. |

For example, dark ink and a cyan light sweep can use the same curved surface. Both advance along the same gesture. A mask preserves the varying thickness of the dark ink while the light sweeps through only a short section. If the textures must be replaceable independently, override them with two separate MIs. If two Renderers point to the same MI, editing fixed parameters on that asset still affects every reference.

## 4. Identify the effective material in each slot

For a reusable VFX Mesh, prefer assigning the effect's MI in **Mesh Renderer → Override Materials**. Do not modify default slots on a shared model for one emitter. A dedicated model explicitly intended to share the default appearance may retain its model slots. Describe the scope of the dependency. When the user explicitly requests overrides, apply each target slot individually. Do not substitute the default slot. For Sprite and Ribbon, check Material and its bindings on each Renderer directly.

**List expectations first.** Confirm the NS, emitter, Renderer, Mesh actually selected, material slot indices and names in use, default materials, expected sources, and target MIs. With multiple Meshes, check each candidate separately. Mesh Index selects the model. The material slot index selects its material. Check the section-to-slot mapping for the actual LOD.

**Trace the source.** Read `bOverrideMaterials`, the matching `OverrideMaterials` entries, and any material parameter bindings. For runtime bindings, trace the value supplied by the current component. Flag unknown bindings for verification. A static slot alone cannot establish the result. The table assumes no additional runtime replacement.

| Switch and matching slot | Actual source | Judgment |
|---|---|---|
| Off, even if the array still contains an MI | Default model material | Expected only if that slot explicitly calls for the default material. |
| On, slot missing or None | This slot falls back to the default model material. | Record the fallback. If an override was required, the slot fails even if the default MI happens to have the same path. |
| On, slot contains a valid MI | This slot uses the override. | Check the target asset's full path, parent, compatibility, and actual sampling. An incorrect MI is still a discrepancy. |

For example, slot 0 is the ink body and slot 1 the bright rim. Both require overrides. If the array has only one entry after overrides are enabled, check the MI in slot 0 first. Slot 1 still reads the model's default material. Even if the rim happens to look right, do not report that both slots were overridden successfully.

**Check inputs.** Distinguish the Renderer's material selection, the MI's overrides of parent parameters, and values supplied by dynamic particle parameters. After changing the rendering method, recheck UVs, vertex colors, size and orientation attributes, color, and dynamic parameter indices and components. Keep shared Guiyue resources read-only. Never change master material usage flags to pass a compatibility check.

**Check production tools.** Before reusing a legacy script, check whether it writes only model slots, forces overrides off, reads only slot 0, or checks only the checkbox state. If so, correct the authorized production path first. Never alter independent verification logic, criteria, or results. If external validation conflicts with actual bindings, retain the original result and report the specific slot and evidence.

## 5. Migration and retesting

Start with one representative layer and hold the camera, time, exposure, and seed fixed. Check whether enabling overrides will also activate other leftover entries. Protect non-target slots and existing user parameter bindings. Once migration is approved, enable overrides on the target Mesh Renderer. Fill the corresponding array entries for the actual material slots with the required MIs. If the interface cannot write or read back that slot, state the specific limitation. Do not silently change the model's default material as a substitute.

For a binding-only migration, first override with the previously active MI. Keep the model's default slots and existing dynamic inputs intact. Check for unintended visual changes. Confirm that another effect referencing the same model still looks the same. Judge material style changes separately from binding migration.

Save the approved target assets. After reopening, trace each target slot back from the Renderer and check textures, switches, curves, and actual visuals. Record emitter and Renderer | model and slot | expected source | source and material read back | image at the same moment | unverified items. If MI inputs are missing after reloading, suspend further saves of the abnormal state, check unsaved edits and the disk version, troubleshoot under the project workflow, and then retest.

Move to side and rear views at the peak and exit to inspect arc occlusion, star facing, fragment inertia, and old trails. When comparing cost, examine transparent coverage, Shader Complexity, Quad Overdraw, and measured time at target viewing distance. The override switch, Sprite count, and polygon count cannot individually establish performance gains.

See Epic's [Niagara render modules](https://dev.epicgames.com/documentation/unreal-engine/render-module-reference-for-niagara-effects-in-unreal-engine?lang=zh-CN), [multiple Renderers and shared simulation](https://dev.epicgames.com/documentation/en-us/unreal-engine/scalability-and-best-practices-for-niagara), and [measuring performance in Niagara](https://dev.epicgames.com/documentation/en-us/unreal-engine/measuring-performance-in-niagara). Check specific options against the target project's version.
