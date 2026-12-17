# 04 Noise · Noise distortion and flow maps

| Function | Switch | Original parameter names |
|---|---|---|
| Standard noise | `Noise ON`, `Invert ON of Noise` | Texture `NoiseTex`. Channel `NoiseTex Channel`. Scalar `Noise Intensity` |
| Switch to normal map sampling | `Normal Sample ON of Noise` | Texture `Normal NoiseTex` |
| Flow map | `Flowmap ON` | Texture `Flowmap`. Scalar `Flowmap Intensity` |
| Dynamic intensity input | `Dynamic ON of Noise` | — |
| Noise UVs | `Clamp U of Noise`, `Clamp V of Noise`, `Polar to Noise` | Scalar `Shear U of Noise`, `Shear V of Noise`, `Polar Rotation of Noise`. Vector `UV Control of Noise`, `UV Offset of Noise` |
| Distortion area mask | `Mask ON of Noise`, `Invert ON of Noise Mask` | Texture `Mask of Noise`. Channel `Mask Channel of Noise`. Scalar `Mask Intensity of Noise`, `Mask Power of Noise` |
| Distortion mask UVs | `Clamp U of Noise Mask`, `Clamp V of Noise Mask`, `Polar to Noise Mask` | Scalar `Shear U of NoiseMask`, `Shear V of NoiseMask`, `Polar Rotation of Noise Mask`. Vector `UV Control of Noise Mask`, `UV Offset of Noise Mask` |
| Weights for the main texture, masks, and dissolve | — | Scalar `Noise to MainTex`, `Noise to Mask`, `Noise to Mask2`, `Noise to Dissolve`, `Noise to UV Dissolve` |
| Weights for the overlay, refraction, gradient, and base color | — | Scalar `Noise to AddTex`, `Noise to Refraction`, `Noise to Refraction Mask`, `Noise to Ramp`, `Noise to BaseColor` |

When `Noise ON` is enabled, use standard noise if `Flowmap ON` is off and the flow map if it is on. For standard noise, use `NoiseTex` when `Normal Sample ON of Noise` is off and `Normal NoiseTex` when it is on.

`Noise Intensity` and `Flowmap Intensity` correspond to [1.X and 1.Y](dynamic.md), respectively. To check the targets affected, see `Noise to MainTex` for the main texture and `Noise to Dissolve` for dissolve. For background refraction, see [06 Refraction](refraction.md).
