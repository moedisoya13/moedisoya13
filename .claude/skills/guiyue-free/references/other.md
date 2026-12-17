# Guiyue Free · Parallax, reflections, soft particles, shadows, and drawing on top

## 09 Parallax · Parallax mapping

| Function | Switch | Original parameter names |
|---|---|---|
| Parallax intensity, texture, and sample step count | `Parallax ON`, `Dynamic ON of Parallax` | Texture object `Tex Object`. Scalar `Parallax Intensity`, `Min Step`, `Max Step` |

## 10 Mirror Face · Mirror reflections

| Function | Switch | Original parameter names |
|---|---|---|
| Environment, intensity, blur, and rotation | `Mirror Face ON` | Cubemap `MirrorTex`. Scalar `Mirror Intensity`, `Mirror Face Blur Intensity`. Vector `Mirror Rotation` |

## 11 Soft Particle · Soft particles

| Function | Switch | Original parameter names |
|---|---|---|
| Softening and inverting intersections | `Soft Particle ON`, `Invert Soft ON` | Scalar `Soft Width`, `Soft Intensity Power` |

## 12 Lambert Shadow · Light-shadow transitions and shadows

| Function | Switch | Original parameter names |
|---|---|---|
| Shadow boundary and color | `Lambert ON`, `Light Color toLambert ON` | Scalar `Soft toLambert`, `Offset toLambert`. Vector `Shadow Color toLambert`, `Light Color toLambert` |

## 13 ZTop · Draw on top

| Function | Switch | Original parameter names |
|---|---|---|
| Draw-on-top switch | `ZTop` | — |

The long name under `99 Tips` is a reminder only. For `ZTop` to take effect, enable “禁用深度测试” (Disable Depth Test) on the material.

## 99 Tips · Drawing on top

| Function | Switch | Original parameter names |
|---|---|---|
| Tip | `开启ZTop置顶显示需将材质“禁用深度测试”开启后生效` | — |
