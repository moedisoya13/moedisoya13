# 01 MainTex · Main texture, flipbook, and normals

| Function | Switch | Original parameter names |
|---|---|---|
| Main texture color and intensity | `Back Color ON` | Scalar `Color Intensity`, `Desaturation`. Vector `Main Color`, `Back Color` |
| Standard main texture and channels | — | Texture `MainTex`. Channel `RGB Channel`, `MainTex Channel`. Vector `RGB Refine Control of MainTex`, `Alpha Refine Control of MainTex` |
| Main texture tiling, speed, and offset | `Dynamic ON` | Vector `UV Control`, `UV Offset` |
| Clamping, shear, and polar coordinates | `Clamp U`, `Clamp V`, `Polar ON` | Scalar `Shear U`, `Shear V`, `Polar Rotation` |
| Flipbook sampling | `Sub UV Model ON` | Texture object `MainTex Sub UV`. Channel `Channel of Sub UV`. Scalar `U Tiling of SubUV`, `V Tiling of SubUV` |
| Sequence playback and selecting a still frame | `Non Loop`, `Play Back`, `Dynamic of Sub UV` | Scalar `Static` |
| Vertex color and skeletal mesh | `VertexColor ON`, `Skeleton Mesh ON` | — |
| Base color and surface properties | `BaseColorTex ON` | Texture `BaseColorTex`. Vector `Base Color`, `MSR` |
| Base color UVs | `Clamp U of BaseColor`, `Clamp V of BaseColor`, `Polar ON of BaseColor` | Scalar `Shear U of BaseColor`, `Shear V of BaseColor`, `Polar Rotation of BaseColor`. Vector `UV Control of BaseColor`, `UV Offset of BaseColor` |
| Normal map | `Normal ON` | Texture `NormalTex`. Scalar `Normal Intensity` |
| Normal map UVs | `Clamp U ofNormal`, `Clamp V ofNormal`, `Polar ON ofNormal` | Scalar `Shear U ofNormal`, `Shear V ofNormal`, `Polar Rotation of Normal`. Vector `UV Control ofNormal`, `UV Offset ofNormal` |
| Normals follow the main texture, base color, or refraction UVs | `MainTex/Self   UVFollow`, `BaseColor/Self   UVFollow`, `Refraction/Self   UVFollow` | — |

Use `MainTex` for a standard main texture. With `Sub UV Model ON` enabled, look up `MainTex Sub UV`. Find the sequence speed `Play Speed` in [02 Color Control](color.md) and dynamic sequence progress in [3.W](dynamic.md).

Each of the three `UVFollow` names contains three spaces between `Self` and `UVFollow`.
