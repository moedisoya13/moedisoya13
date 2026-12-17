# 07 Fresnel · Fresnel rim light and opacity

| Function | Switch | Original parameter names |
|---|---|---|
| Opacity Fresnel | `Alpha Fresnel ON`, `Fresnel Invert of Alpha` | Scalar `Power_Fresnel`, `Wipe Intensity of Alpha Fresnel`, `Power Invert_Fresnel` |
| Additive rim light | `Add Fresnel ON`, `Fresnel Invert of Add` | Scalar `Color Intensity of Fresnel`, `Power_Add Fresnel`, `Wipe Intensity of Add Fresnel`, `Power Invert_Add Fresnel`. Vector `Fresnel Color` |
| Fresnel texture | `FresnelTex ON`, `Invert ON of Fresnel` | Texture `FresnelTex`. Channel `FresnelTex Channel` |
| Fresnel texture UVs | `Clamp U of Fresnel`, `Clamp V of Fresnel`, `Polar to Fresnel` | Scalar `Shear U of Fresnel`, `Shear V of Fresnel`, `Polar Rotation of Fresnel`. Vector `UV Control of Fresnel`, `UV Offset of Fresnel` |
| Fresnel mask | `Mask ON of Fresnel`, `Invert ON of Fresnel Mask` | Texture `Mask of Fresnel Mask`. Channel `Mask Channel of Fresnel Mask`. Scalar `Mask Intensity of Fresnel Mask`, `Mask Power of Fresnel Mask` |
| Fresnel mask UVs | `Clamp U of Fresnel Mask`, `Clamp V of Fresnel Mask`, `Polar to Fresnel Mask` | Scalar `Shear U of FresnelMask`, `Shear V of FresnelMask`, `Polar Rotation of Fresnel Mask`. Vector `UV Control of Fresnel Mask`, `UV Offset of Fresnel Mask` |

For the brightness of the additive rim light, see `Color Intensity of Fresnel`. For its distribution along the edges, see `Power_Add Fresnel`.
