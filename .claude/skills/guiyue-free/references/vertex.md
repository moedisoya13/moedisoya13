# 08 VertexOffset · Vertex offset and local deformation (WPO)

| Function | Switch | Original parameter names |
|---|---|---|
| Vertex offset and coordinate space | `Vertex Offset ON`, `World Space`, `Dynamic ON of Offset` | Scalar `Offset Intensity` |
| Per-axis intensity | `Offset XYZ ON` | Vector `Offset XYZ Intensity` |
| Displacement texture | `Invert ON of Offset` | Texture `OffsetTex`. Channel `OffsetTex Channel` |
| Displacement texture UVs | `Clamp U of Offset`, `Clamp V of Offset`, `Polar to VertexOffset` | Scalar `Shear U of Offset`, `Shear V of Offset`, `Polar Rotation of VertexOffset`. Vector `UV Control of OffsetTex`, `UV Offset of OffsetTex` |
| Deformation area mask | `Mask ON of Offset`, `Invert ON of Offset Mask` | Texture `Mask of Offset`. Channel `Mask Channel of Offset`. Scalar `Mask Intensity of Offset Mask`, `Mask Power of Offset Mask` |
| Deformation mask UVs | `Clamp U of Offset Mask`, `Clamp V of Offset Mask`, `Polar to Offset Mask` | Scalar `Shear U of OffsetMask`, `Shear V of OffsetMask`, `Polar Rotation of Offset Mask`. Vector `UV Control of Offset Mask`, `UV Offset of Offset Mask` |

The dynamic switch for standard vertex offset intensity is `Dynamic ON of Offset`, corresponding to [2.Z](dynamic.md). `UV Offset of OffsetTex` controls the sampling coordinates of the displacement texture.
