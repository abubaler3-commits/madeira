---
name: 3d-horse-anatomy-qa
description: QA and fix rules for the rigged Arabian horse used in the Noor reels (data/horse, scratchpad rig pipeline, GPU skinning in plates-adiyat). Use whenever the horse mesh, skin weights, gallop cycle, tail or hoof contact changes, or a horse appears in a shot.
---

# Horse anatomy and rig QA

The licensed horse model lives only in the private repo `abubaler3-commits/noor-assets` and in `data/horse/`
(gitignored). Never commit it to madeira.

Pipeline (scratchpad `rig/`): `bones.py` (skeleton), `gallop.py` (weights + gallop keys), `skin.py` (weights, smoothing,
32 frames), `cull.py` (drops torn triangles), `export_engine.py` -> `data/horse/horse.bin|json`. Run with `python3 -I`.

## Anatomy targets (Arabian war-horse)
- Topline: short back, high tail carriage. Underline: deep girth behind the elbow rising to a clear tuck-up at the flank
  (belly line climbs about 8-12 cm from girth to stifle). No sag, no flat or bloated barrel.
- Barrel slightly narrower than the hips; chest broad, forearms muscular.
- Fine head, flared nostrils (breath steam emits from `meshNose()`).

## Skinning rules
- Trunk vertices (above the elbow/stifle line, between the legs) belong to `body` only; the upper leg bones (`*1`) take
  only the leg column; lower leg bones never take vertices above their joint (penalty `clip(z - head_z + 0.04) * 6`).
- Smooth weights over the welded surface (about 12 Laplacian passes, hair excluded) so no triangle spans a hard boundary.
- Tail hair: weights by height down the tail only (smooth gaussian bands), never mixed with the legs.
- Check: max edge stretch over the 32 frames. Body triangles over 1.8x mean a weight problem, fix weights, do not cull.
  Cull only torn tail-hair triangles; holes in the trunk read as shards.

## Motion and contact
- Gallop is a 4-beat cycle (HL, HR, FL, FR offsets). The stance hoof is planted: its world position stays still
  while it is on the ground (no sliding), and its height equals `sandH()` at contact (`meshHoof()` gives it).
- The horse never floats: `HP.y = sandH(HP.xz) + 0.72*HSC`, and the ground shadow (`meshShadow`) touches the hooves.
- Sand bursts / sparks spawn at `meshHoof()` positions on contact frames only.

## Framing QA (every horse shot)
- The whole horse is inside the frame unless the shot is an intentional macro (legs/head), and then the crop is clean
  (crop at a joint line, never at the belly).
- The horse never covers the verse block (y -100..300 logical) or the header.
- Look at stills at 3 phases of the stride (phase 0, 0.33, 0.66). Check the belly, elbows, stifles, tail root and tail
  tips at full resolution.
