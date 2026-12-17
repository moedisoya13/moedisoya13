# 02 Color Control · Color, overlay texture, and gradients

| Function | Switch | Original parameter names |
|---|---|---|
| Overall brightness, saturation, and opacity | `Color Control ON` | Scalar `All Color Intensity`, `All Desaturation`, `All Opacity` |
| Hue | `HueShift ON` | Scalar `Shift Intensity` |
| Overlay texture input and channels | `AddTex ON` | Texture `AddTex`. Channel `RGB Channel of AddTex`, `Alpha Channel of AddTex`. Vector `Color of AddTex` |
| Effect of the overlay on color and opacity | `To Color ofAddTex ON`, `To Alpha ofAddTex ON`, `Add of AddTex ON`, `Lerp of AddTex ON` | Scalar `Lerp Intensity of AddTexColor`, `Lerp Intensity of AddTexAlpha` |
| Overlay UVs | `AddTex Self UV`, `Clamp U of AddTex`, `Clamp V of AddTex`, `Polar ON to AddTex` | Scalar `Polar Rotation of AddTex`. Vector `UV Control of AddTex`, `UV Offset of AddTex` |
| Refine overlay brightness and opacity | — | Vector `RGB Refine Control of AddTex`, `Alpha Refine Control of AddTex` |
| Sequence playback speed | — | Scalar `Play Speed` |
| Pixelation | `Pixel Model ON` | Scalar `Pixel Intensity` |
| Gradient source and mapping | `Ramp to Color ON`, `Ramp to UV ON`, `Alpha/UV of AddTex`, `Use AddTex Alpha` | Vector `Ramp to Color Control` |
| Color at each gradient stop | `Color ABC ON` | Vector `Color A`, `Color B`, `Color C` |
| Directional gradient | `Dynamic ON of Ramp Color Intensity` | Scalar `Ramp to UV Intensity`, `Ramp to UV Width Power`. Vector `Ramp to UV Axis` |

`All Opacity` controls overall opacity. For local erosion, see [05 Dissolve](dissolve.md).
