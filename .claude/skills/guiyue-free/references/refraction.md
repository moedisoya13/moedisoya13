# 06 Refraction · Refraction and refraction mask

| Function | Switch | Original parameter names |
|---|---|---|
| Refraction mode and intensity | `Refraction ON`, `Only Refraction ON`, `Dynamic ON of Refraction` | Scalar `Refraction Intensity` |
| Separate refraction texture | `RefractionTex ON`, `Invert ON of Refraction` | Texture `RefractionTex`. Channel `RefractionTex Channel` |
| Refraction texture UVs | `Clamp U of Refraction`, `Clamp V of Refraction`, `Polar to Refraction` | Scalar `Shear U of Refraction`, `Shear V of Refraction`, `Polar Rotation of Refraction`. Vector `UV Control of RefractionTex`, `UV Offset of Refraction` |
| Refraction mask | `Mask ON of Refraction`, `Invert ON of Refraction Mask` | Texture `Mask of Refraction`. Channel `Mask Channel of Refraction`. Scalar `Mask Intensity of Refraction`, `Mask Power of Refraction` |
| Refraction mask UVs | `Clamp U of Refraction Mask`, `Clamp V of Refraction Mask`, `Polar to Refraction Mask` | Scalar `Shear U of RefractionMsk`, `Shear V of RefractionMask`, `Polar Rotation of Refraction Mask`. Vector `UV Control of Refraction Mask`, `UV Offset of Refraction Mask` |

`Only Refraction ON` keeps only refraction. The original U shear parameter for the refraction mask is `Shear U of RefractionMsk` and the V shear parameter is `Shear V of RefractionMask`.
