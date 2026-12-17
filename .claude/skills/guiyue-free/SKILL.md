---
name: guiyue-free
description: Material parameter index for Guiyue Free v5.7.2. When making UE effects or using game-vfx, unreal-vfx, or Handoff, first confirm that the paid version of Guiyue could not be found locally. Then look up material instance switches, original parameter names, and Niagara dynamic channels for MM_归玥5_7_2 by feature. Do not switch automatically if a paid version has been found.
---

> This English version is a direct translation of the Chinese original. It has not been verified.

# Guiyue Free · Material Parameter Index

Use this index in production only after confirming that the paid version of Guiyue could not be found locally. Keep the original Skill's search scope and check the project and known local material libraries. If you find a valid paid master material, such as LTS Pro or Simple, return to the original workflow. Do not conclude that the paid version is missing locally just because it has not been imported into the project, the search is incomplete, or a directory is inaccessible. Zero-byte files do not count as valid assets.

The names below apply only to the free material `MM_归玥5_7_2`. Check the actual parent before use. If you cannot find the free version either, report the missing master material and return to the original Skill. Do not treat an index or archive as a loaded asset. Never apply the paid version's channel table to the free version.

## Look up a feature

- If you know the Chinese parameter name from the paid version, see [Common name mapping](references/lts-names.md).
- To drive the material from Niagara, see [Dynamic switches and channels](references/dynamic.md).
- For a single feature, open its module below. Enable only the switches required by the active branch. Never turn on a whole column of switches.

| Free version group | Feature | Look up first |
|---|---|---|
| [01 MainTex](references/main.md) | Main texture, flipbook, and normals | Main texture `MainTex`, flipbook `Sub UV Model ON`, backface color `Back Color ON` |
| [02 Color Control](references/color.md) | Color, overlay texture, and gradients | `Color Control ON`, `AddTex ON`, `Ramp to Color ON` |
| [03 Mask](references/mask.md) | Primary and secondary masks | `Mask ON`, `Mask2 ON` |
| [04 Noise](references/noise.md) | Noise distortion and flow maps | `Noise ON`, `Flowmap ON`, `Noise to MainTex` |
| [05 Dissolve](references/dissolve.md) | Dissolve, soft edges, and directional dissolve | `Dissolve ON`, `Dissolve Ramp ON` |
| [06 Refraction](references/refraction.md) | Refraction and refraction mask | `Refraction ON`, `RefractionTex ON` |
| [07 Fresnel](references/fresnel.md) | Fresnel rim light and opacity | `Add Fresnel ON`, `Alpha Fresnel ON` |
| [08 VertexOffset](references/vertex.md) | Vertex offset and local deformation (WPO) | `Vertex Offset ON`, `OffsetTex`, `Mask ON of Offset` |
| [09 Parallax](references/other.md) | Parallax mapping | `Parallax ON` |
| [10 Mirror Face](references/other.md) | Mirror reflections | `Mirror Face ON` |
| [11 Soft Particle](references/other.md) | Soft particles | `Soft Particle ON` |
| [12 Lambert Shadow](references/other.md) | Light-shadow transitions and shadows | `Lambert ON` |
| [13 ZTop](references/other.md) | Draw on top | `ZTop` |

## Vector component quick reference

| Parameter | R | G | B | A |
|---|---|---|---|---|
| `UV Control` family | `U Tiling` | `V Tiling` | `U Speed` | `V Speed` |
| `UV Offset` family | `U Offset` | `V Offset` | `Rotation` | `Centre Scale` |
| `Refine Control` in each group | `_Power` | `_HDR Intensity` | `_Soft HDR Intensity` | `_Lerp Intensity` |
| `Ramp to UV Axis`, `Dissolve Ramp Axis`, `Offset XYZ Intensity` | `X Axis` | `Y Axis` | `Z Axis` | — |
| `MSR` | `金属度` (metallic) | `高光度` (specular) | `粗糙度` (roughness) | — |
| `Ramp to Color Control` | `Alpha Power` | `Alpha Intensity` | `Lerp Shift` | `Rotation` |
| `Mirror Rotation` | `Rotation A` | `Rotation B` | `Rotation C` | — |

Names come from parameter nodes in `Content/归玥材质v5_7/MM_归玥5_7_2.uasset`. Nodes with the same name in different branches are listed together.
