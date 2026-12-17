# Niagara dynamic channels · Free v5.7.2

Numbering starts at 0. Follow the ParameterIndex, component, and switch wiring in the free master material. The table lists the switches to check for each dynamic branch.

| Channel | Function | Dynamic output name | Related switches |
|---|---|---|---|
| `0.X` | Main texture U offset | `U Offset MainTex` | `Dynamic ON` enabled |
| `0.Y` | Main texture V offset | `V Offset MainTex` | `Dynamic ON` enabled |
| `0.Z` | Primary mask U offset | `U Offset MaskTex` | `Mask ON` enabled, `Dynamic ON of Mask` enabled |
| `0.W` | Primary mask V offset | `V Offset MaskTex` | `Mask ON` enabled, `Dynamic ON of Mask` enabled |
| `1.X` | Standard noise intensity | `Noise Intensity` | `Noise ON` enabled, `Flowmap ON` disabled, `Dynamic ON of Noise` enabled |
| `1.Y` | Flow map intensity | `Flowmap Intensity` | `Noise ON` enabled, `Flowmap ON` enabled, `Dynamic ON of Noise` enabled |
| `1.Z` | Standard dissolve intensity | `Dissolve Intensity` | `Dissolve ON` enabled, `Dynamic ON of Dissolve` enabled |
| `1.W` | Directional dissolve intensity | `Dissolve Ramp Intensity` | `Dissolve Ramp ON` enabled, `Dynamic ON of Dissolve Ramp` enabled |
| `2.X` | Refraction intensity | `Refraction Intensity` | `Refraction ON` enabled, `Dynamic ON of Refraction` enabled |
| `2.Y` | Parallax intensity | `Parallax Intensity` | `Parallax ON` enabled, `Dynamic ON of Parallax` enabled |
| `2.Z` | Vertex offset intensity | `VertexOffset Intensity` | `Vertex Offset ON` enabled, `Dynamic ON of Offset` enabled |
| `2.W` | Directional color gradient intensity | `Ramp to UV Intensity` | `Ramp to UV ON` enabled, `Dynamic ON of Ramp Color Intensity` enabled |
| `3.X` | Dissolve texture U offset | `Dissolve U Offset` | `Dissolve ON` enabled, `Dynamic ON of Dissolve Offset` enabled |
| `3.Y` | Dissolve texture V offset | `Dissolve V Offset` | `Dissolve ON` enabled, `Dynamic ON of Dissolve Offset` enabled |
| `3.Z` | Unassigned | `None` | — |
| `3.W` | Non-looping sequence progress | `Sequence` | `Sub UV Model ON` enabled, `Non Loop` enabled, `Dynamic of Sub UV` enabled |

The four original output labels in group 0 each end in a single space. The table shows the displayed text. Use the group number and component for binding.

Dynamic offsets for the main texture, primary mask, and dissolve texture are added to the corresponding static offsets. Connect `1.W` to directional dissolve, `2.Z` to vertex offset, and `3.W` to non-looping sequence progress. Do not use `3.Z` to drive hue separation.
