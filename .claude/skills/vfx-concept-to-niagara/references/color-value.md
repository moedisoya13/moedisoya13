# Value, Color Area, and Adjacent Relationships

## Compare what colors do in the image

Locate the main shape, neighboring layers, and background at the same phase. Pick a boundary that determines recognizability, such as dark ink against a cyan-white shell or a pink rim separating a blue core. Record the brightest mass, the darkest, the largest, which ones touch, and how long each stays bright. A concept palette indicates the range of colors. Swatch width does not directly determine screen area.

| Observation | Distinguish causes | Try first |
|---|---|---|
| Hues are similar but the subject still looks flat | Compare lit surfaces, transition colors, dark openings, and highlights. If large areas merge in grayscale, check the light and dark regions first. | Keep clear midtones, narrow the brightest regions with a local mask, and leave darkness inside the openings. |
| A thin rim draws more attention than the core | Check whether it forms a complete circle, stays against a dark background for a long time, or reaches peak brightness before the core. | Keep the necessary boundary and radius. Test the continuous length, width, or duration of the decorative bright rim, one at a time. |
| The ink arc is very dark yet hard to see | Look under its thickest part. Is it over the bright sphere or dark ground? Then inspect its opacity, overlap, and bloom. | If the projection is misplaced, adjust the pose first. If it remains transparent on a bright background, inspect the mask and blending. |
| Cyan and pink turn white when glowing | Compare the layer's own output, overlap areas, and nearby light spill. Check whether several bright layers cover the same area at once. | Isolate the largest contributor first. Try reducing its output or shortening its peak while retaining the color transition. |
| Grayscale is clear but color is locally confusing | Check whether saturated colors spread across several areas simultaneously or fine lines of contrasting colors intersect at a distance. | Keep one primary accent and reduce saturation or pattern frequency in secondary areas. Preserve established color meanings. |

## Four observations, four questions

1. **Target viewing distance.** Read the focus in the actual composition first. If only a close-up is available, inspect a thumbnail and note that line width, mip levels, and anti-aliasing at gameplay distance remain unconfirmed.
2. **Grayscale.** Check whether light and dark support the silhouette. Restore color to inspect hue, saturation, and meaning. States distinguished by color must still be judged in color.
3. **Before and after bloom.** When matching images exist or a temporary preview is permitted, compare details with Bloom disabled and restored. If the silhouette is lost in both, trace upstream materials, layering, and occlusion. Do not change global exposure to hide a local problem.
4. **Dark and light backgrounds.** Check dark edges, light edges, and translucent boundaries against permitted backgrounds. If only a gray background preview is available, state that adaptation to other backgrounds still needs verification. Do not permanently modify the scene for a check.

Only estimate area when the region and exposure are comparable. You can record bright coverage in the same local area. Specify the selected region, sampling time, threshold, and whether bloom is included. When frame size, tone mapping, background, or cropping differs, favor relative descriptions. Never use screenshot colors directly as linear material parameters or set a single project-wide area ratio or similarity threshold.

## Example

If a bright sphere appears together with the pool rim, first hold the sphere's value and timing fixed and reduce only the bright decorative section along the pool. If the eye returns to the sphere first and the ground outline stays clear, the continuous bright edge was a major distraction. If the ground still draws attention first, undo the trial and check the sphere's projected size and the main arc's placement. Without comparison images, these are proposed tests.

For sampling, blending, and parameter controls, see [Material animation and dynamic edges](material-edges.md).
