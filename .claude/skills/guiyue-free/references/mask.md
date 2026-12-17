# 03 Mask · Primary and secondary masks

| Function | Switch | Original parameter names |
|---|---|---|
| Primary mask | `Mask ON`, `Invert ON of Mask` | Texture `Mask`. Channel `Mask Channel`. Scalar `Mask Intensity`, `Mask Power` |
| Primary mask coordinates | `Mask UV2`, `Dynamic ON of Mask` | Vector `UV Control of Mask`, `UV Offset of Mask` |
| Primary mask boundaries and polar coordinates | `Clamp U of Mask`, `Clamp V of Mask`, `Polar to Mask` | Scalar `Shear U of Mask`, `Shear V of Mask`, `Polar Rotation of Mask` |
| Secondary mask | `Mask2 ON`, `Invert ON of Mask2` | Texture `_Mask2`. Channel `_Mask2 Channel`. Scalar `_Mask2 Intensity`, `_Mask2 Power` |
| Secondary mask coordinates | — | Vector `_UV Control of Mask2`, `_UV Offset of Mask2` |
| Secondary mask boundaries and polar coordinates | `Clamp U of Mask2`, `Clamp V of Mask2`, `Polar to Mask2` | Scalar `Shear U of Mask2`, `Shear V of Mask2`, `Polar Rotation of Mask2` |

`Mask UV2` selects the second UV set for the primary mask. To add a second mask, see `Mask2 ON`. The texture, channel, intensity, and UV parameter names for the secondary mask start with an underscore.
