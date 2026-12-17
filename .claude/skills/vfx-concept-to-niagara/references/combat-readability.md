# Combat Readability

Use this guide when effects overlap, the camera changes, graphics quality varies, or gameplay information is misread. Start by asking what the player needs to judge at that moment. If the source, allegiance, area of effect, or activation time lacks evidence, mark it for confirmation. Never infer rules from a red-and-blue palette, ring width, or layout order.

## Where does the first misreading occur?

Watch once from the actual gameplay camera at normal speed. Record the first object seen, its direction, and the signal that it has ended. Then return to the moment when the main shape is clearest as needed. If feedback from others is required, preserve their wording and viewing conditions. Do not fill in someone else's judgment with a self-review. With design images alone, list risks using the table below without claiming any in-game tests.

| Comparison | Track | First adjustment if misread |
|---|---|---|
| One ability alone, then alongside the expected on-screen content | Who cast it, where it moves, and where it has taken effect | If it is unclear even in isolation, fix the head and tail or timing first. If the issue appears only in the composite, find the first decorative layer that obscures a key marker and clear space at that moment. |
| Freeze the flight phase, then resume at normal speed | Whether the projectile head and trail are easy to distinguish, and whether ground feedback extends ahead of the head | Preserve a directional tip or concentrated mass of color at the front. Narrow the highlight at the tail. Check the leading edge on the ground separately from the projection of the flight path. |
| A range indicator crosses dark ground, bright ground, and a busy background | Inside versus outside the ring, pending versus active, and the distinction between the end and lingering effects | Preserve the width, gaps, and duration that convey the boundary. Compress overly bright decoration. Do not change gameplay range without permission. |
| Oblique views, moving cameras, and character overlap | Front-to-back order, the interval in which the subject is exposed, and the contact point underfoot | Distinguish actual occlusion, facing, color buildup, and sorting first. Do not leave depth testing disabled so all layers cover the character. |
| Small frame, grayscale, and available color vision simulations | Whether direction, rhythm, or shape can still distinguish confirmed states when colors are similar | Try silhouette differences independent of hue. Grayscale helps locate value issues. It cannot serve as a color vision simulation or player test. |
| Actual project quality settings and distances | Which key cue disappears first when quality drops, and whether switching causes breaks or timing errors | Prioritize direction, the active boundary, and essential timing. List removable details based on the current reference. Ask the engineering side to check actual culling and performance. |

## Two contrasting examples

- **Twin lines left after passage.** The player should see the projectile head pass before two marks appear on the ground. If the bright lines reach a landmark before the head, check the motion source, projection, and trigger. If timing is correct but the lines still read as advance warnings, compare endpoint brightness and highlight length. The purpose of the ground feedback is known. Take its persistence from the reference or label it as a design inference.
- **Persistent healing area.** If gameplay requires the effective range to remain legible throughout, the outer ring may be the primary cue. Let interior lights fade first and protect the boundary until the actual end. Weakening the whole ring could remove key information.

The same arc can indicate direction in one task and serve as decoration in another. Preserve correct gameplay relationships first, then adjust [visual hierarchy](visual-hierarchy.md), [local value](color-value.md), and [timing](timing-design.md). When overlapping effects belong to different objects, limit trials to authorized objects.

## What the engineering team should replay

Describe camera and moment | key cue | isolated versus composite result | what must stay unchanged | first single-variable trial | where to replay after restoration. Mark inferences clearly in examples. If camera angles produce opposite conclusions, retain each finding and the view it applies to. Compare [Riot's explanation of visual hierarchy and direction](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/). Specific priorities follow this project's gameplay and brief.
