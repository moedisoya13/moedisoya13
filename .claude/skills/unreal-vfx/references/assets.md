# Material, Model, and Project Organization

## Start from the Original Image

First check the user-specified material and project directories, then verify the specified local folder or Billfish. Cross-check content using thumbnails against original images, select a small number of reusable assets, and run the tool using the current real path. If no indexing software is available, use clearly specified material directories. You must not modify the original library, index, or tags; you must not import, upload, or scan unrelated paths for the entire library.

First consider what signal is needed. For example, "torn soft edges," "discontinuous highlights stretched longitudinally," or "transparent outer ring with bright center," then combine Chinese, English, filenames, and directories to search.

| Purpose | Priority Search | Confirm When Selecting Image |
|---|---|---|
| Independent Main Shape and Variants | Wenli, Color, Sub | Complete silhouette, top-down or side view, pivot, transparent background, flip capability |
| Periodic Flow and Distortion | Tile, Normal, NosRGB | Tiling, direction, flow data meaning, neutral value, speed gradient |
| Dissipation and Local Control | Mask, SDF, Ramp | Grayscale distribution, edge thickness, whether desired gaps remain during thresholding |
| Path and Direction Lines | Trail, Daoguang, Ring | UV start and end, left and right side fading, seams, curvature and stretching |
| Smoke and Local Explosions | Sub, Particle, Aura | Continuous frames or random variants, rows and columns, order, valid cells, last frame and margin |
| Atmosphere and Contact | Spark, Flare, Decal | Extremely bright area, Alpha, dark edge, ground fusion and decal reception range |

The optional [find_textures.py](../scripts/find_textures.py) only reads filenames and local image headers. Use Python 3.9+, run within the Skill directory, and replace the example after --root with the actual selected material directory. Billfish can directly search and locate original images. The tool does not decide texture rights or usage.

```text
python scripts/find_textures.py fire flame --root "TextureDirectory" --folder Sub --limit 12
python scripts/find_textures.py flowmap --root "TextureDirectory" --folder Normal
python scripts/find_textures.py smoke mist --root "TextureDirectory" --grid 4x4 --limit 8
python scripts/find_textures.py petal --root "TextureDirectory" --limit 12
```

Keywords hit in any part of the filename are sufficient; directory filtering performs substring matching on relative directories. Grid filtering only checks if known pixel dimensions can be evenly divided, with column count first. Results are for filtering only. Open the original image to check structure and channels; do not assert a material does not exist just because the filename did not hit.

## Image Supplement Strategy

- When existing images are close, first test channels, tiling, rotation, hue, and layering to meet requirements. If the original image direction, brightness distribution, or silhouette is fundamentally different, change the image.
- When local resources are insufficient, select network resources with clear usage conditions, user-provided original images, or GPT-generated images and editing based on the task. You must not upload user local materials to third-party websites yourself. Reference screenshots are for observing boundaries, layers, and occlusion; you must not cut out reference main shapes to serve as production materials. Missing details must be independently produced according to commission and marked with source.
- For generated image requests, clearly state purpose, viewpoint, shape, negative space, Alpha, tiling direction, style, and prohibited items. Independent patterns can request orthogonal view, complete centering, transparent bottom, no projection, and no text. Flowing streaks should prioritize axial continuity. If a slot reads grayscale signals, you can switch to black background grayscale and specify which channel to read.
- Verify displacement and topological continuity frame by frame for sequences; random atlases select cells at birth. When rigorous timing is needed, prioritize existing sequences, manual refinement, or suitable baking solutions. Do not determine that normal, flow, motion vector, or VAT data are correct based solely on similar appearance.
- Check color, transparency, and numerical data separately. Numerical masks generally read in linear space and must also be compatible with the parent's existing Sampler Type. Check compression, transparent edges, addressing, Mip, distant shrinking, and atlas bleeding. You must not modify the parent material to accommodate textures. See [Epic Texture Masks](https://dev.epicgames.com/documentation/unreal-engine/using-texture-masks-in-unreal-engine?lang=en-US) and [Sequence Baking](https://dev.epicgames.com/documentation/en-us/unreal-engine/niagara-flipbook-baker-quick-start-guide-in-unreal-engine).

## Test one image before batch replacement

Test an instance using the final material instance, Renderer, and camera distance. Inspect RGB and Alpha separately to verify which input of the parent material actually controls color, emission, and transparency. If the thumbnail outline is correct but the viewport displays a solid white square, first check if only the unselected channel contains the outline. For example, if splashes are drawn in Alpha while RGB is entirely white, and the current material samples only RGB for emission, additive blending will light up the entire surface patch. You can instead use a mask channel supported by the parent material or write the grayscale shape into an actual read channel in an independent copy. Preserve the original image and other uses of existing channels. Then review the edges after scaling down and the overlay effects before reusing for similar particles.

## Deriving the mesh from motion

Select Path, Local Speed, and Deformation relationships according to [Spatial Target and UV](uv-motion.md). First establish the correspondence between cross-sections, then proceed with segmentation and unfolding. If you plan to change UVs, list all patterns, masks, vertex displacements, and other material slots using that coordinate to prevent breaking artwork or weights when correcting flow speed.

Verify available tools and export formats. For modeling, you must first evaluate the approach of sweeping simple patches, arc ribbons, or surfaces using outline curves. Real folding and articulation require corresponding structures. Surface flow requires UV animation first. When outlines need local undulations, you must first verify low-frequency motion noise, weights, and WPO on a simple model. Do not perform meaningless sculpting; subdivision must be determined based on outline and deformation needs.

- First clarify the direction of motion, root, axis, units, normals, backface visibility, and the expected closest camera. The model outline must remain recognizable from all angles. Densify only in areas requiring outlines, bends, vertex displacements, and interpolation; do not specify a universal polygon count.
- Unroll long strip meshes continuously along the flow direction, with the other axis controlling the cross-section. Check ring UVs and normals at the start and end. Tiling can intentionally repeat, but exclusive patterns must avoid accidental overlap. First verify stretching, mirroring, and seams using grid squares and direction arrows. When vertex colors are needed, arrange them according to the actual channels used by the existing parent.
- Use a unified mesh with skeleton hierarchy and weights for overall opening and closing, ensuring the root is stable and the end can bend; check for clipping in extreme poses. When using WPO for local fluctuations, fixed parts must be anchored. VAT pairs only with matching meshes, data, frame rates, boundaries, and import settings.
- First read the project's current import habits and target version requirements. After export, read back dimensions, axes, pivots, triangulation, normal tangents, UVs, vertex colors, skeletons, and animations. Confirm model animation playback paths, Niagara bindings, and material inputs separately. Refer to [Static Mesh Pipeline](https://dev.epicgames.com/documentation/unreal-engine/fbx-static-mesh-pipeline-in-unreal-engine) and [Skeleton Mesh Pipeline](https://dev.epicgames.com/documentation/en-us/unreal-engine/fbx-skeletal-mesh-pipeline-in-unreal-engine).

## Naming

Adhere to the existing rules of the target project. When conventions are missing, use type prefixes, effect names, layers or stages, and variant numbers. Examples include `Mat/MI_Aurora_Veil_01`, `Tex/T_Aurora_Band_01`, `Vfx/NS_Aurora_Loop_01`, and `Mesh/SM_Aurora_Arc_01`. Skeleton meshes can use SK_. NS_ is an example prefix here; maintain consistency if the project adopts FXS_. Do not rename original libraries or parent materials.

## Select Guiyue input from texture signals

When channel information is missing, you can use [inspect_channels.py](../scripts/inspect_channels.py) to inspect the first frame of a specified local image. The script is read-only, uses Python with Pillow, and does not require launching UE. Without Pillow, verify channels separately in an existing viewer. No need to change the project environment for this.

```text
python scripts/inspect_channels.py "TextureDirectory/bright-edge.png" "TextureDirectory/distortion.tga"
python scripts/inspect_channels.py "TextureDirectory/bright-edge.png" --sweep R --levels 32,96,160,224
```

- The result is the range after decoding to 8 bits. Distinguish between source-less Alpha, constant Alpha, variable Alpha, and main shape located in RGB. A few outlier pixels can also widen extremes. Visually inspect independent channels, transparent edges, atlas margins, and actual scaled-down images again. High bit-depth data, compression, color management, and engine sampling require separate checks. Tools cannot infer import options or UE's actual output.
- If there is a bright edge on a black background with full white Alpha, first check which channel (R, G, or B) retains the required outline, or check grayscale sampling available in Guiyue. Do not treat complete Alpha as a bright edge mask. Main outlines and internal shading can use different signals.
- Preserve the artwork colors and transparency of colored illustrations. Multi-channel value masks must be verified against actual encoding and usage for linear sampling. Flow, normals, vertex maps, and VAT rely on actual encoding, UVs, and parent samplers. Do not uniformly enable or disable sRGB for all textures. When sampling is incompatible, switch to suitable dedicated resources without changing shared assets.
- The ribbon unfolds continuously along the circumferential direction, with another axis representing width. Polar coordinate patches first check the angle axis, radius axis, and center. Fix the outer silhouette to test the motion direction. Page flipping and local undulations allow UV0 to take patterns and UV1 to take weights, provided the target branch indeed uses a second set of coordinates and is not covered by automatically generated UVs after import.

## Using textures to control reveal and breakup order

1. First determine the quantity the texture must express. When retaining drawing colors, check original colors against transparent edges. To control disappearance order, check grayscale sorting. When creating direction fields, record two components, positive/negative directions, and neutral values. When controlling vertex displacement, mark positions that should be fixed versus those that should move, confirming the actual sampled channels, vertex density, and UV.
2. For dissolve maps, first mark positions for "break first," "break later," and "retain." Fix the sampling coordinate and test several levels along the threshold direction of the real branch, verifying gap order, width, and remaining connected regions. If one grayscale occupies most of the area, a slight threshold push may cause an entire patch to mutate suddenly. Check signals before adjusting time curves. Ordered gradients along one axis determine the major direction, local grayscale differences determine order, and low-frequency partitioning determines which blocks will disconnect together. Optionally select a map that already possesses the required variation.
3. Use `--sweep R` and similar tools to check original channels. It statistics the area of pixels greater than or equal to each threshold level, as well as the number of columns and rows where at least one pixel passes. When U runs along the horizontal direction, check columns; when V runs along the vertical direction, check rows. Rotation and atlases must verify valid regions. It statistics the entire image, including RGB under transparent pixels. Brightness in every column cannot prove continuous contours; gaps and positions must still be checked. Identical histograms may correspond to completely different shapes.
4. Align two candidate maps or multiple channels according to actual UV, comparing bright band positions, widths, gaps, and overlap areas. High overlap suits bright cores with soft edges. For independent breaking, first try masks with spatial differences, then consider phase shifts. Do not determine the existence of independent details solely based on file count, value ranges, or correlation coefficients.
5. Original image values must undergo color decoding, channel selection, sampling, compression, Mip, remapping, and other masking. You must not treat 8-bit thresholds directly as Guiyue dissolve parameters. Check fine gaps and grayscale in both near and far scenes. Data sharing RGBA must be compatible with the same resource sampling settings. Check direction data to see if it has been decoded by a normal sampler to avoid double mapping. Verify axial direction, intensity, and static zones at several known locations, with compatibility determined by [Guiyue actual parent](guiyue.md).
  
## Offline base maps can be reused.

[vfx_tex.py](../scripts/vfx_tex.py) is provided as an optional tool. Run it only for your specified inputs and new output paths. For example, call the script's shape noise, shape streaks, shape band, or shape ring functions in a Python-independent asset workspace to prepare offline tileable noise, ribbon, trails, or ring masks. First use info to check whether shapes are stored in RGB or Alpha. Do not treat automatically generated base maps as finished products suitable for all scenes. When static contours already contain reflections or fine textures, check whether the final combined shape and dynamic parts are separated. Existing materials may still have highlights where the original mask is zero.
