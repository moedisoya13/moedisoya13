# Infer the model and UV from surface motion

First, select a feature on the reference that can be tracked continuously, such as a bright spot, gap, or bent line. Mark the start point, intermediate cross-sections, stop point, and stationary anchor. Decide the quantity to preserve before modeling or selecting a model. Reuse an existing model if it meets the requirements.

## Defining the spatial goal

| Surface relationship to maintain | Model and UV requirements | Minimum validation |
|---|---|---|
| Multiple bright lines pass through the same cross-section simultaneously | Define the cross-section and cumulative distance using a common centerline; inherit the same U for corresponding vertices across each ribbon. The horizontal V can be partitioned. Synchronize starting phase, tiling along the path, and offset | Fix overall motion; move one horizontal narrow ribbon to check for misalignment on the inner and outer sides of a bend |
| Different arcs move at constant speed along their respective surfaces | Unfold each arc according to its own arc length. Use a unified U increment per unit length, or convert and advance speed separately based on each arc's length | Mark points at equal times and compare distances within the model units. Normalize all arcs to 0 to 1 and share one curve; they will reach the endpoint simultaneously, with longer arcs moving faster |
| A bright streak pauses at one point, then shoots forward | Vary local U density if speed changes on every pass. Use a time curve if the change belongs to one action only. | Check stationary pattern width before movement timing. Locally compressing the UVs also narrows the pattern. |
| A fixed gap in a ring, with a line of fire running around it | Use one UV axis for circumference and the other for width. On a polar card, also check the center, angular zero and radial axis. | See whether the main map drags stationary marks along. Test crossing zero, a full turn and the radial extremes separately. |
| The pattern changes but the bend stays fixed | Give artwork and weights separate coordinate sources. Align the pivot and bend with mesh subdivisions and keep root weights stable. | Change the artwork with the overall pose fixed, then change displacement with the artwork fixed. Observe the root, outline and back. |

First confirm whether the current goal is horizontal synchronization or constant speed. Actual distances differ between the inner and outer sides of a bend. Accept speed differences between inner and outer sides for horizontal alignment. Allow misalignment if each arc must maintain the same physical speed. Follow user-specified priorities first. If multiple arcs need to be synchronized in speed and arrival, check whether length and departure time can satisfy the requirement

## Measuring changes in speed

Examine only one monotonic UV path. Select center points Pᵢ at the same pose and along-path coordinates Uᵢ in topological order. For flat ribbons, take midpoints on both sides of the corresponding cross-section first to confirm UV interpolation on the cross-section. Directly connecting points via triangle indices or vertex array order may cross ribbons. To compare world lengths, account for import units, component transforms, and non-uniform scaling

- Adjacent point length is `Δs = |Pᵢ₊₁ − Pᵢ|`, local density is `|ΔU| / Δs`. When a fixed texture feature advances along the base UV at a rate of `|dU/dt|`, the local path speed is approximately `|dU/dt| × Δs / |ΔU|`. The farther a same U increment travels, the faster the pattern moves and the wider it becomes along the path
- First verify actual sampling coordinates. If `q = k × U + b(t)`, the fixed pattern q corresponds to `dU/dt = −b′(t) / k`, where k is a non-zero constant. Placing offset before tiling, shear, twist, reverse sampling, or world projection will change results. Test direction using asymmetric arrows and small offsets
- Let sᵢ be the cumulative length from the start point to the i-th point, and L be the total length. Keep candidate U values for both ends as `Uᵢ = U_start + (U_end − U_start) × sᵢ / L`. If you only want to modify one location, check transition segment density and tangents to avoid sudden jumps at joints after finishing a bend. Keep shared grids unchanged and test on effect-exclusive models with authorization
- When UV cannot be modified, a single controllable bright edge can calculate distance based on the target moment, then reverse-check the original U and convert to real input. When multiple pattern segments appear simultaneously at different densities, a single common time curve makes it difficult for all segments to move at constant speed

## Use read-only tools for verification

Use [uv_arc.py](../scripts/uv_arc.py) to check a permitted model centerline. Requires only Python 3.9+ standard library. Run in the skills directory; input is explicitly specified local UTF-8 CSV. Each row represents a continuous cross-section, using the same coordinate system. When advancing along V, place the value of that axis in the u column

```csv
x,y,z,u
0,0,0,0
1,0,0,0.5
4,0,0,1
```

```text
python scripts/uv_arc.py "测量/中心线.csv" --bins 2
python scripts/uv_arc.py "测量/中心线.csv" --show-u
```

In the example above, two segments with equal U cover 25% and 75% of the total length, with a length ratio of 3. The second command outputs only a candidate coordinate table to the terminal, changing intermediate U to 0.25. The tool does not modify the model or write to the project. Without measurement data, mark points at equal U positions using available modeling tools and record unquantified items

- Measure only one continuous curve at a time. U must be strictly monotonic and may decrease. When tiling across boundaries, first expand continuous values such as 0.95, 1.00, and 1.05. The closed-loop endpoint returns to the starting position while U maintains its full span. Merge adjacent duplicate points and segment at mirrored, branched, or broken sections. Do not stitch different curves into a single line.
- Default to 20 segments for equal division along the polyline with interpolation based on cumulative length. Overly coarse segmentation masks local changes, and increasing the segment count cannot recover details missing from the original model. When comparing the original version with a candidate, fix the point list, segment count, and total span while focusing on where anomalies appear. A length ratio of 1 indicates only that each segment is equal in length for this specific statistical pass.
- Compare the spatial positions, normals, tangents, and weights of repeated vertices at the ring head and tail. Check the actual material tiling period, addressing, and mask boundaries. For loops, also compare the displacement and direction from the last frame to the first frame of the next round. A single sweep can hide breakpoints within stable gaps.
- Return to [Guiyue existing branch](guiyue.md) to verify whether UV indices, vertex colors, or weight maps are actually being read. Check if grid re-imports, LODs, retained vertex colors, and a second set of UVs are being overwritten. Add segments along the bending direction to complete subdivision, noting that adding only horizontal subdivision may be ineffective.
- Compare the centerlines during rest, maximum deformation, and recovery. Bones, WPO, or non-uniform scaling all alter surface distances. When vertices after deformation cannot be captured, use on-screen markers for verification to clarify the limitations of measurements on the original mesh. Finally, restore the camera, size, age curves, and occlusion to cross-check displacements between adjacent moments on screen. See [Ribbon and Point Sequence](niagara.md) for real-time historical trajectories.
