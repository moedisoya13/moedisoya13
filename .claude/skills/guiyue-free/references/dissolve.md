# 05 Dissolve · Dissolve, soft edges, and directional dissolve

| Function | Switch | Original parameter names |
|---|---|---|
| Dissolve texture and threshold | `Dissolve ON`, `Invert ON of Dissolve` | Texture `Dissolve`. Channel `Dissolve Channel`. Scalar `Dissolve Intensity` |
| Edge color, width, and softness | — | Scalar `Edge Width`, `Soft Edge Width`. Vector `Edge Color` |
| Dissolve UVs | `Clamp U of Dissolve`, `Clamp V of Dissolve`, `Polar to Dissolve` | Scalar `Shear U of Dissolve`, `Shear V of Dissolve`, `Polar Rotation of Dissolve`. Vector `UV Control of Dissolve`, `UV Offset of Dissolve` |
| Dissolve area mask | `Mask ON of Dissolve`, `Invert ON of Dissolve Mask` | Texture `Mask of Dissolve`. Channel `Mask Channel of Dissolve`. Scalar `Mask Intensity of Dissolve Mask`, `Mask Power of Dissolve Mask` |
| Dissolve mask UVs | `Clamp U of DissolveMask`, `Clamp V of DissolveMask`, `Polar to Dissolve Mask` | Scalar `Shear U of DissolveMask`, `Shear V of DissolveMask`, `Polar Rotation of Dissolve Mask`. Vector `UV Control of Dissolve Mask`, `UV Offset of Dissolve Mask` |
| Dynamic switches for dissolve intensity and coordinates | `Dynamic ON of Dissolve`, `Dynamic ON of Dissolve Offset` | — |
| Directional dissolve | `Dissolve Ramp ON`, `Dynamic ON of Dissolve Ramp` | Scalar `Dissolve Ramp Intensity`, `Dissolve Ramp Width Power`. Vector `Dissolve Ramp Axis` |

Intensity, direction, and sampling position have separate inputs. Look up `1.Z` for standard intensity, `1.W` for directional intensity, and [3.X / 3.Y](dynamic.md) for the dissolve texture offset. `Invert ON of Dissolve` inverts the dissolve texture. `Invert ON of Dissolve Mask` inverts the dissolve mask.
