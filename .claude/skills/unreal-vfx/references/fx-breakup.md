# Fracture and detachment

**Identifying features.** Generate independent fragments, sparks, droplets, or rising markers after a local detachment.

## Connect from an edge that remains attached to the moment it truly flies away.

Treat the area about to separate as a single material. Draw the crack along the thinnest part, determine which corner is missing after separation and where that corner will go. First perform thinning, gap connection, and loss of connection within the original carrier. True detachment assistance must wait until the primary layer passes. Do not fabricate a break if there is no material about to rupture and sparks only pop out at contact points; instead, take the contact position and corresponding force direction.

**Ensure the departing shape is recognizable as its source.** Maintain continuity using a segment of identical texture, similar cross-sectional width, and tangential direction. Large blocks first retain their pre-detachment outline and orientation, then flip to another face via their own angular velocity. Thin strips gradually shorten after being pulled out along the tangent. Dust is added with low-contrast volume only when edges loosen. Within the same direction, determine groups of length and speed, leaving empty space on the other side. Distributing every piece outward at the same angle will wash away the force direction.

**Distinguish precise handoff from group changes.** When key fragments require readable start points and destinations, take anchors, orientation, and actual displacement velocity at the moment of departure, then use independent curves or native force control for subsequent motion. Secondary scatter points use existing grids or static variants from the same group, spawning with restricted direction, lifespan, size, and spin. Long line extension follows speed changes; shorten it when speed decreases and do not continue dragging the same length. Reference [Group Layer](shipped-effect-anatomy.md#swarm-layers) and [Detachment Sync](material-motion.md).

Check if a piece remains in place while another flies out immediately after detachment. When ghosting appears, first verify how much of the original mask remains at the same moment. When frame skipping occurs, first verify sampling time and local-to-world conversion. Color carried during departure can change with material, but motion after departure cannot be brought back by scaling out of the original shape's exit.

## Primary layer

You must define the separation area and detachment time on the carrier. Distinguish between darkening in place, moving cracks, and true detachment. First verify release position and timing on the main shape; independent supporting particles must wait until the primary layer passes before being created.

## Artist controls

You must verify whether position is sampled at birth or continuously followed. Detachment must convert to the correct space, with initial velocity set according to actual direction and inheritance amount, while subsequent force is controlled independently. When multiple batches of detachment exist, spawn according to appearance time; do not wait transparently for a long duration.

You must use visible detachment positions and moments on the original image as verification basis. When using sector approximation from [Material and Particle Sync](material-motion.md), you must measure deviation from the real crack per sector. You must verify preceding and following frames and oblique sides under diagnostic conditions with random scattering and initial velocity disabled, then restore and re-verify the deliverable video. If sector coverage exists without moment correspondence or if deviation changes the visible start point, it is judged as failed. Do not write unverifiable per-pixel correspondence as verified.

### High-low layers and remaining particles.

You must select one representative particle that leaves first, reaches the highest point, and remains visible last. Observe appearance position, highest point, and moments of shortening or darkening along time. When high areas disappear too early while low areas still accumulate, you must first distinguish among three causes: height not reached, insufficient lifespan after reaching height, and fading out after reaching height. Verify speed and drag, spawn batch and lifespan, size and opacity curves separately. Do not repair a single layer by extending lifespan globally.

When one part of the same batch is short bright lines and another part is slow-falling scatter points, you must check if they come from two reusable motions. First check using birth size and velocity range, stretching by speed and shrinking with age. Split only when independent timing or force control is truly needed. Oblique camera angles must compare distribution on the near side, far side, and both wings to prevent replacing real ground clearance with vertical offset on screen.

## Comparison and correction

You must compare relative distance and direction before separation, immediately after separation, and after source movement. When fragments are dragged away as a whole, first check local space and continuous binding; when sudden position jumps occur, first check repeated transformations.
