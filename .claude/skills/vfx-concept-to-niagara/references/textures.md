# Derive Texture Requirements from Motion

First explain what carries the main shape, then decide which information must be painted into the texture. For a question about approach, give a plan and checks. When the user explicitly requests production, obtain, create, and inspect actual textures within the approved scope. Distinguish source image inspection, material trials, and verification in motion in UE.

## 1. List the required information first

Record concept location and purpose | stable features | changing parts | model and UVs | required signals | sourcing method | minimum verification as needed. Split information according to the need for independent control. One row does not necessarily represent one file.

| Desired change | What the texture needs to supply | Isolated test |
|---|---|---|
| Fixed tips and holes with a bright pattern flowing inside | Silhouette mask and a main pattern that can offset independently | Pan the main pattern alone. Tips and openings should stay in place. |
| A brushstroke writes itself from root to tip | Stroke shape and reveal order along the path. Skip an extra texture if an existing UV gradient can provide it. | Fix the overall transform and check the order in which the root, bend, and tip appear. |
| A spherical shell breaks gradually | Main openings, grayscale controlling which connections break first, and separable edge color | Sweep the threshold to see whether connected areas shrink or break as planned. |
| A dark outline wraps a colored subject | Colored artwork and an effective opacity silhouette. Separate the emissive area when it needs independent brightening. | Turn off bloom and switch between light and dark backgrounds. Inspect the black lines and negative space. |
| A line lengthens without stretching its ends | Separate ends, an extendable middle, and directional control | Use a short path and a long path to check the ends, line width, and pattern proportions. |
| Fragments fly out of a break | Atlas of shape variants and evidence for the break location | Check spawn position and timing near the actual break. A mask by itself does not pass coordinates to particles. |

## 2. Decide where assets come from

- **Existing resources.** Use assets specified by the user first. When free to choose assets, start with the available local Billfish library for general soft glows, noise, distortion, light sweeps, and similar textures. Look at thumbnails, then inspect the source files, usable channels, and tileable directions. Work only with selected, authorized files. Leave the library unchanged. Filenames are insufficient evidence of image content.
- **Custom artwork.** Distinctive starbursts, irregular outlines, openwork ornaments, and brushstrokes may be separated from an approved original or created with image generation and editing tools. Mark occlusion, cropping, and background contamination. Redrawn rear surfaces or missing sections are reconstructions. Do not place the entire concept in front of the camera to substitute for a 3D performance.
- **Precise data.** Reuse existing UVs, vertex weights, or parent branches when they can express directional changes directly. Build numeric gradients, rearranged channels, normals, flow fields, and motion data using their actual encoding, or obtain them from a reliable source. The colors of a generated image cannot establish that its data is valid. For a flipbook, check continuity frame by frame. For a random fragment atlas, choose the cell only at spawn.

## 3. Write a single-image generation brief

Specify purpose, reference region, silhouette to retain, view and unwrap, primary and secondary values, transparency or grayscale requirements, margins, tiling direction, exclusions, and acceptance criteria. Standalone graphics can use a transparent background. Make numeric masks grayscale on black as sampling requires. Choose canvas proportions and resolution from the effective pixel coverage and finest feature in the target shot.

Example for a dark orbiting stroke that sweeps past once.

> Using the thick blue-black arc sweeping across the front of the sphere in the reference, redraw a single unwrapped horizontal stroke in isolation. Keep the root on the left full, leave irregular negative space and a few cyan edges in the middle, and split the right end into tapered tips. Show the full stroke from left to right along U, with transparent margins above and below and no cropping. Remove the perspective curvature, sphere, background, fragments, text, cast shadow, and outer glow from the source image. Leave the spatial curvature to the model.

If continuous flow is also needed, make a separate internal texture tileable along U. Including the full beginning and taper in a looping texture makes the seam recur. Treat generated results as candidates until their transparency and tiling have been inspected.

## 4. Check whether the hand-painted shape holds up in motion

Select tests by purpose. Outlines, magic circle graphics, and painted color masses can retain hard edges. The channel controlling how an ink stroke dissipates needs grayscale designed around the order of breakup.

| Check | What to inspect | First adjustment for a discrepancy |
|---|---|---|
| Main shape at a distance | Reduce to the expected display scale. Read direction through the start, thickest part, turn, and taper. | If it still resembles a straight strip without the fine frayed edges, redraw the outline and negative space. Adding detail alone will not solve it. |
| Close-up brushwork | Distinguish the main ink mass, secondary forks, and fine strands. Check whether breaks follow the force direction. | If everything is broken up, reduce secondary gaps. If both sides undulate symmetrically, vary the density on one side according to the gesture. |
| Hard and soft edges | Check whether tips are clear, thin edges gradually reveal the background, and bloom obscures dark edges. | Separate the solid form from the softening weights. Avoid a uniform blur over the entire image. |
| Repetition and atlases | Track the interval between repetitions of a distinctive notch after tiling. Compare cell silhouettes in addition to hues. | Reduce the prominence of repeating markers, keep dedicated shapes for key strokes, and check margins and bleeding between cells. |

**Threshold sweep.** Choose the narrow bridge that should break first, the dense ink that must stay, and the gap that should appear last. Confirm the parent's threshold direction and effective range. Fix UVs, distortion, and overall opacity. Inspect the complete form, initial break, main rupture, remnants, and end as dissipation progresses. If several areas disappear together, check grayscale levels, clipping, and curve crossing speed separately. If the source order works but fails after import, inspect channels, sampling, mip levels, and material mapping first. Restore motion and check adjacent frames for an entire area vanishing in a flash.

### Paint intermediate shapes into grayscale

Use [Animated material shapes](material-shaping.md) to select the complete state, key break, and final surviving tip. If the parent hides values below the threshold and the threshold rises, paint the first narrow bridges to break darker and the thick ink that recedes later brighter. Define local outlines first, then arrange grayscale transitions. Areas of similar value will recede together near the same threshold. For abrupt changes, try stepped grayscale. For continuous retreat, paint a gradient in the retreat direction. If the threshold reverses, reassess the retention order.

Check whether one still image can support the action through one-way erosion. If a point remains visible only when its grayscale value exceeds the threshold, then with fixed coordinates and an increasing threshold, the retained area can split or shrink. Parts that have disappeared cannot grow back. If the tip also needs to extend outward, first leave enough margin on the geometry. Use a separate reveal, coordinate transform, or other existing input for extension. State the limitation when only a threshold is available. See [a layered grayscale example on Real Time VFX](https://realtimevfx.com/t/about-fire-from-infernal-velkoz/13491) and [a hand-painted dissolve texture breakdown](https://realtimevfx.com/t/nicholas-quackenbush-stylized-sketchbook/15639).

See [Ali Sorensen's hand-painted VFX texture course example](https://www.vfxapprentice.com/courses/hand-painted-textures-stylized-fx). The current reference determines the target shapes and thresholds.

## 5. Align UVs and material inputs

When reusing one image for multiple purposes, first give each layer a trackable stable feature and a different way to change. For the roles of ink masses, arcs, rings, and droplets and checks on moving boundaries, see [Material animation and dynamic edges](material-edges.md).

- Unwrap a long strip continuously along its length. For a ring, use one axis around the circumference and the other across the width. Keep polar stretch and seams on a sphere outside the main view. First use asymmetric arrows or a grid to identify flips, swapped axes, and stretching. Let a narrow bright stripe pass through a cross section to confirm actual scroll direction. Check edge wrapping in one-off reveals and the seam in looping textures.
- If multiple parallel lines need to cross the same section together, share progress along the path. If each must move at constant speed in world distance, unwrap according to individual arc lengths or convert the advancement speeds. Paths of unequal length starting together at the same speed finish at different times.
- Check actual Guiyue parent inputs for the main texture, mask, dissolve, distortion, edge color, and dynamic parameters. Determine whether channels can be selected, whether samples are independent, and whether UV transforms are shared. When a fixed silhouette and flowing main pattern need separate samples, putting them in different channels alone does not create two independent motions.
- When the artwork's colors must be preserved, check RGB and Alpha against the source color space. Pure data masks usually use linear sampling. Consider packing only when the parent can read each channel and requirements for resolution, color decoding, addressing, compression, and mip levels are compatible. Record actual channel meanings for every texture. Do not assume a universal RGBA scheme. If no suitable input exists, choose dedicated assets or a compatible parent. Keep shared resources read-only.

For an ink control texture with compatible sampling requirements, try storing the main stroke in R, erosion order in G, dry-brush gaps and fine strands in B, and broad softening weights in A. Mark the same tip in each channel and check whether grayscale changes can make it split and then disperse. If the main shape must stay still while dry-brush gaps slide along it, confirm the coordinate source of each of the two samples. A gradient already expressed through UVs can save a channel. If color and data decoding conflict, or samples or offsets cannot be separated, adjust the packing within the approved scope or choose another asset.

## 6. Verify each step from source image to motion

1. **Source image.** Inspect RGB, Alpha, and each channel separately. A black background does not establish transparency. Solid white Alpha may lack the desired shape. Place a transparent image over light and dark backgrounds to inspect white or black fringes, cropping, and stray colors. Repeat a tiling texture twice side by side along the target axis and check large shapes and brightness jumps.
2. **Functional data.** Use the threshold sweep and directional markers to check sampled grayscale, start and end points, and breakup order. Do not use 8-bit grayscale numbers directly as MI parameters. Check direction data against known directions, stationary areas, and the decoding method.
3. **Import and instance.** Check compression, sRGB, Alpha, sampler, addressing, distant mip levels, and atlas margins. Start with a static inspection of the dedicated MI. Enable one change at a time and connect Niagara dynamic inputs last. If a step is unavailable or unauthorized, record exactly what remains untested.
4. **In-engine shot.** Compare normal playback, the peak of the main shape, and the exit. Check close-up seams, thin lines disappearing at a distance, flipping surfaces, and color buildup. If the texture reads well but the side view remains too thin, return to the geometric cross section.

For technical background, see [Epic's texture mask and sampling guide](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-texture-masks-in-unreal-engine) and [an example of a one-off brushstroke on a curved mesh](https://realtimevfx.com/t/vfx-basics-mesh-soulercoasters/1987).
