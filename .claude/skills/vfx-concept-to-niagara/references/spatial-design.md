# 3D Spatial Design and Multi-View Checks

First establish where the player can view the effect from. Preserve the concept's recognizable features in the target shot and maintain plausible volume, direction, occlusion, and movement from other accessible views. Changes in silhouette caused by perspective are normal.

## 1. Reconstruct space from evidence

- Record whether the camera can rotate, approach, or pass through the effect, along with the main view's pitch, field of view, distance, and background. Judge fixed sequences from their actual camera positions. For free cameras, cover the angles players can reach. If the camera is unknown, state the assumptions and make no promise of a match from every angle.
- In the same image, mark the ground, contact points, axis of movement, visual center, highest point, maximum outer diameter, and internal negative space. Use character height or a known object as a scale. Distinguish foreshortening, camera motion, and actual scaling. Align proportions before comparing images. An ellipse in the image cannot uniquely determine the actual radius and camera pitch.
- In the main view, inspect the large shapes and layers. From above, check paths, orbit radius, and spacing. From the side, check height, thickness, and suspension. From behind, check openings, mirroring, and joins. Infer only useful views. Mark unseen interior or rear details as design additions.
- When two explanations fit the concept, choose an observation that distinguishes them. For example, a dark arc may be a spherical surface pattern or a stroke traveling outside the shell. Prefer a separate arc if it needs relative parallax, extension beyond the silhouette, or occlusion as it passes behind. Prefer a spherical mask if it always hugs the same edge of an opening.

## 2. Define what each layer follows

For key elements, specify where they spawn → what they stay positioned relative to → when they detach → where they remain. The following are six design relationships. Niagara's Local Space only selects local or world coordinates.

| Reference | Typical use | Test action |
|---|---|---|
| Character or skeletal socket | Wind-up at the hand, attached decoration | Turn and move. Check for sliding before release. |
| Flying or orbiting subject | Components of the main form, inner core | Maintain local offset through turns and avoid applying rotation twice. |
| Historical positions in the world | Trail samples, detached fragments | Stop or move the subject away. Its old path should remain where it traveled. |
| Ground or supporting surface | Projection, twin lines, contact edges | Vary the subject's height. Check ground contact, width, and slope transitions. |
| Model surface | Flowing patterns, fixed openings, local erosion | Hold the pose and move only the UVs. Check whether anchored patterns move with them. |
| Camera view direction | Soft glow, brief starbursts, decorative lights | Freeze time and rotate the camera. Check whether changes in facing compromise direction or occlusion. |

Control the overall transform, structural opening and closing, surface flow, local deformation, and detached motion separately. If several share a curve, explain first when they should change together.

## 3. Choose a rendering method based on the most revealing view

Decide how many independent motion units are needed before choosing how to render each one. A single brushstroke in the concept may combine a pattern on a curved surface, motion history, and a few detached ink droplets. To translate that decision into facing, shared simulation, and material slots, see [Renderer selection and material overrides](renderers.md).

| Appearance to preserve | First choice and conditions for reconsideration |
|---|---|
| Clear graphics and brief flashes of light | Sprite or oriented card. Constrain facing for strongly directional elements. Switch to a Mesh with a cross section when the side is too thin or inner and outer occlusion is needed. |
| Fixed curvature, brushstroke, or vortex | Define the path, cross section, width variation, and twist with a curved Mesh. Use UVs to sweep along it and taper the tip. Check subdivisions, normals, and backfaces first. |
| Spherical shell, shield, or pipe opening | Establish where the openings and caps are and whether the inner wall is visible. Try a spherical mask at normal distance. When hole walls are visible in close-up, build large openings with actual thickness and use the material for smaller secondary holes. Check whether the far shell shows through. |
| Actual traveled path | Use a Ribbon to record history. Check the sampling source, separate Ribbon IDs, point order, and break timing. Test sharp turns, teleports, respawns, and different frame rates. If it flips sideways, check facing and available cross sections. |
| Ground response | An oriented Sprite can show a pattern on flat ground. Consider a surface-conforming Mesh when it needs to unfold along a path or change cross section. Uneven ground needs reliable surface data or a compatible decal. Check projection extent, slopes, walls, and accidental projection onto characters. |
| Independently scattered objects | Choose Mesh particles when their tumbling sides are visible. Small points of light can use Sprites. Inherit the necessary position and motion at spawn, then update independently. |

### Choose mesh resolution

Start with a simplified form that preserves the main silhouette, pivot, openings, and occlusion. Inspect the silhouette, angular bends, collapsed cross sections, and stretched UVs from the closest allowed view and at maximum deformation. Add subdivisions at bends, hole walls, or displaced areas only when discrepancies are visible. Try textures or materials first for surface cracks, changes in ink density, dry-brush gaps, and expanding notches. Both low-poly forms and large transparent cards can carry costs. Compare them in light of layering, draw calls, and the actual camera.

For instance, when the main opening in a central sphere needs close-up parallax along its wall, retain a large hole with thickness. Thin bridges that gradually break require a variable visible region or separable structure. If every small notch is rigidly modeled, rotating the whole object cannot change how openings connect. See [Material animation and dynamic edges](material-edges.md) to distinguish pattern movement from silhouette changes.

### Two error-prone connections

**Airborne subject and twin ground lines.** If the lines appear where the subject has passed, derive the center path from the same motion source. Project the center onto the ground, separate the left and right sides laterally in the surface tangent plane, and check the actual elevation on both sides. For straight travel on flat ground, a fixed lateral offset can suffice. On sharp curves, check for folding on the inside. Before sampling by distance, establish whether the component or a particle inside the system actually moves. Ribbons do not automatically supply ground height. When surface information is unavailable, state the limitation to flat ground.

**Spherical shell and orbiting strokes.** Give the front arc, rear arc, and shell distinct temporary colors. Rotate the camera and check whether occlusion changes naturally with the view. When translucent layers jump in front of one another, disable them one at a time to locate shell self-overlap, depth, or material blending problems. A fixed sort priority cannot represent one arc alternating between the front and back of the shell. Where compatible, use solid forms with depth relationships for key contours and add a separately controlled glow.

## 4. Verify in two passes

1. **Freeze time and rotate the camera.** At key moments such as the main shape becoming legible, maximum volume, and the start of breakup, compare the concept view and the angle most likely to expose a problem. With a free camera, also orbit continuously and inspect the silhouette, negative space, hole walls, near clipping, UV seams, backfaces, and front-to-back occlusion. List the actual angles checked if coverage was partial.
2. **Move the camera through the full action.** In the same scene with the same exposure, test following, lateral movement, moving closer, stopping, and repeated triggering. For a thin side view, check the cross section and facing first. For broken paths, check sampling and point order. For a whole layer disappearing suddenly, check bounds, culling, and lifetime. In close-up, also check transparency buildup and measured execution time. Emitter count cannot replace measurement.

See Epic's references on [local space and bounds](https://dev.epicgames.com/documentation/unreal-engine/emitter-settings-reference-for-niagara-effects-in-unreal-engine?lang=zh-CN), [Ribbon cross sections](https://dev.epicgames.com/documentation/unreal-engine/API/Plugins/Niagara/UNiagaraRibbonRendererProperties?application_version=5.8), and [translucency sorting](https://dev.epicgames.com/documentation/zh-cn/unreal-engine/using-transparency-in-unreal-engine-materials). For curved strokes, compare [the production experience of 2XKO VFX artists](https://www.vfxapprentice.com/blog/2xko-vfx-artists-interview).
