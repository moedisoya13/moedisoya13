# Common name mapping · Guiyue LTS → Free v5.7.2

Use this table to find the free version input serving the same purpose. In the LTS column, “·” separates the parameter name from its feature group. Several LTS switches may map to a single entry. Check values, default states, and branch conditions against the actual parent.

| Purpose | LTS name | Free version name | Type | Free version group |
|---|---|---|---|---|
| Main texture | `主贴图 · 主贴图` | `MainTex` | Texture | [01 MainTex](main.md) |
| Main texture | `颜色 · 主贴图` | `Main Color` | Vector | [01 MainTex](main.md) |
| Main texture | `颜色强度 · 主贴图` | `Color Intensity` | Scalar | [01 MainTex](main.md) |
| Main texture | `反面颜色 开关 · 主贴图` | `Back Color ON` | Switch | [01 MainTex](main.md) |
| Main texture | `反面颜色 · 主贴图` | `Back Color` | Vector | [01 MainTex](main.md) |
| Main texture | `Refine 通道控制 · 主贴图` | `Alpha Refine Control of MainTex` | Vector | [01 MainTex](main.md) |
| Main texture | `UV 控制 · 主贴图` | `UV Control` | Vector | [01 MainTex](main.md) |
| Main texture | `UV 偏移 · 主贴图` | `UV Offset` | Vector | [01 MainTex](main.md) |
| Main texture | `U 限制 · 主贴图` | `Clamp U` | Switch | [01 MainTex](main.md) |
| Main texture | `Dynamic 开关` | `Dynamic ON` | Switch | [01 MainTex](main.md) |
| Flipbook | `Sub UV 模式 · 主贴图` | `Sub UV Model ON` | Switch | [01 MainTex](main.md) |
| Flipbook | `主贴图Sub UV · Sub UV 主贴图` | `MainTex Sub UV` | Texture object | [01 MainTex](main.md) |
| Flipbook | `U 数量 · Sub UV 主贴图` | `U Tiling of SubUV` | Scalar | [01 MainTex](main.md) |
| Flipbook | `V 数量 · Sub UV 主贴图` | `V Tiling of SubUV` | Scalar | [01 MainTex](main.md) |
| Flipbook | `动画速度 · Sub UV 主贴图` | `Play Speed` | Scalar | [02 Color Control](color.md) |
| Flipbook | `静帧 · Sub UV 主贴图` | `Static` | Scalar | [01 MainTex](main.md) |
| Mask | `C 遮罩` | `Mask ON` | Switch | [03 Mask](mask.md) |
| Mask | `遮罩 开关 · 遮罩1` | `Mask ON` | Switch | [03 Mask](mask.md) |
| Mask | `遮罩贴图 · 遮罩1` | `Mask` | Texture | [03 Mask](mask.md) |
| Distortion | `D 扭曲` | `Noise ON` | Switch | [04 Noise](noise.md) |
| Distortion | `扭曲图 · Noise 扭曲` | `NoiseTex` | Texture | [04 Noise](noise.md) |
| Distortion | `扭曲 强度 · Noise 扭曲` | `Noise Intensity` | Scalar | [04 Noise](noise.md) |
| Distortion | `UV 控制 · 扭曲` | `UV Control of Noise` | Vector | [04 Noise](noise.md) |
| Distortion | `影响 溶解 强度 · 扭曲影响` | `Noise to Dissolve` | Scalar | [04 Noise](noise.md) |
| Distortion | `遮罩 开关 · 扭曲遮罩` | `Mask ON of Noise` | Switch | [04 Noise](noise.md) |
| Distortion | `遮罩图 · 扭曲遮罩` | `Mask of Noise` | Texture | [04 Noise](noise.md) |
| Distortion | `Dynamic 开关 · 扭曲` | `Dynamic ON of Noise` | Switch | [04 Noise](noise.md) |
| Dissolve | `E 溶解` | `Dissolve ON` | Switch | [05 Dissolve](dissolve.md) |
| Dissolve | `溶解 开关 · 溶解` | `Dissolve ON` | Switch | [05 Dissolve](dissolve.md) |
| Dissolve | `溶解图 · 溶解` | `Dissolve` | Texture | [05 Dissolve](dissolve.md) |
| Dissolve | `溶解 强度 · 溶解` | `Dissolve Intensity` | Scalar | [05 Dissolve](dissolve.md) |
| Dissolve | `UV 控制 · 溶解` | `UV Control of Dissolve` | Vector | [05 Dissolve](dissolve.md) |
| Dissolve | `边缘 软硬度 · 软溶解` | `Soft Edge Width` | Scalar | [05 Dissolve](dissolve.md) |
| Dissolve | `溶解遮罩 开关 · 溶解遮罩` | `Mask ON of Dissolve` | Switch | [05 Dissolve](dissolve.md) |
| Dissolve | `遮罩图 · 溶解遮罩` | `Mask of Dissolve` | Texture | [05 Dissolve](dissolve.md) |
| Dissolve | `遮罩反向 · 溶解遮罩` | `Invert ON of Dissolve Mask` | Switch | [05 Dissolve](dissolve.md) |
| Dissolve | `Dynamic 开关 · 溶解` | `Dynamic ON of Dissolve` | Switch | [05 Dissolve](dissolve.md) |
| Fresnel | `G 菲尼尔` | `Add Fresnel ON` | Switch | [07 Fresnel](fresnel.md) |
| Fresnel | `叠加 菲尼尔 开关` | `Add Fresnel ON` | Switch | [07 Fresnel](fresnel.md) |
| Fresnel | `边缘 强度 · 菲尼尔叠加` | `Power_Add Fresnel` | Scalar | [07 Fresnel](fresnel.md) |
| Fresnel | `颜色 强度 · 菲尼尔叠加` | `Color Intensity of Fresnel` | Scalar | [07 Fresnel](fresnel.md) |
| Vertex | `H 顶点动画` | `Vertex Offset ON` | Switch | [08 VertexOffset](vertex.md) |
| Vertex | `VA 开关 · VA 顶点动画` | `Vertex Offset ON` | Switch | [08 VertexOffset](vertex.md) |
| Vertex | `顶点图 · 顶点动画` | `OffsetTex` | Texture | [08 VertexOffset](vertex.md) |
| Vertex | `顶点强度 · 顶点动画` | `Offset Intensity` | Scalar | [08 VertexOffset](vertex.md) |
| Vertex | `UV 控制 · 顶点动画` | `UV Control of OffsetTex` | Vector | [08 VertexOffset](vertex.md) |
| Vertex | `顶点图 遮罩 开关 · 顶点动画 遮罩` | `Mask ON of Offset` | Switch | [08 VertexOffset](vertex.md) |
| Vertex | `遮罩图 · 顶点动画 遮罩` | `Mask of Offset` | Texture | [08 VertexOffset](vertex.md) |

In this table, “C 遮罩” corresponds to the first mask, “D 扭曲” to noise, “G 菲尼尔” to additive rim light, and “H 顶点动画” to standard vertex displacement. For other branches, see the [module index](../SKILL.md).
