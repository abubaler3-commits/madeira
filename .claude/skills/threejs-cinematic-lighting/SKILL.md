---
name: threejs-cinematic-lighting
description: Commercial-grade lighting for the Noor reel engine (three.js + GLSL plates in app-reel). Use when building or restyling any plate/shot - PBR materials, volumetric dust and fog, shallow depth of field, raking side-light, smooth 60 fps camera curves.
---

# Cinematic lighting for app-reel plates

Plates are GLSL `vec3 shade(vec2 p)` in `app-reel/src/scenes/plates-*.ts`; p is logical px (+-540, +-960, +y up); output is
linear HDR (values above ~0.6 bloom). Everything must be a pure function of time (`T` global, `L` slot time, `WS[k]` word
starts in slot time). Never `Math.random`; use `hash*`, `vn`, `fbm`, `vfbm`.

## Light
- One motivated key light per shot (`SUNL`, `SUNC`), a weak fill (`SKYC`, about 10-25 % of key), never flat front light.
- Raking side-light for texture (stone, sand, cracks): key elevation 5-15 deg, from the side (|SUNL.x| > 0.8). Grooves need a
  soft shadow march toward the light (12-24 steps, `sh = min(sh, k*d/t)`), so their far walls fall black.
- Backlight for silhouettes, breath, dust: put the key behind the subject (SUNL.z > 0.7 when the camera looks +z) and add
  a rim term `pow(1 - dot(n, -rd), 3) * max(dot(rd, SUNL), 0)`.
- Never put the sun disc or a hot core behind the header (y > 760) or the verse block (y -100..300): aim it to a side or
  low in frame, or clamp it.

## Materials (PBR-ish)
- Metal (gold): albedo 0, F0 = (1.0, 0.74, 0.32), Schlick fresnel, two specular lobes (pow 400 x 30 + pow 40), plus a
  studio env (`env8` style softboxes) for reflections. Dark background so rims read.
- Dielectric stone/basalt: albedo 0.08-0.2, a small spec lobe (pow 30) scaled by the shadow; fleck with `h21(floor(x*900))`.
- Water: fresnel `0.03 + 0.97*(1-cos)^5`, reflect the sky; clamp so it never exceeds ~1.1 (no glare washing the text).
- Obsidian/glass: black albedo, strong fresnel, sharp env reflection, emission only through cracks.

## Volumes
- Dust/fog: `DUSTK`, `DUSTH`, `HAZE`; keep `HAZE` <= 0.015 in readable shots (more turns the frame grey).
- Light shafts: march 16-44 steps along the ray, accumulate `exp(-r^2/R^2)` around the beam axis, jitter the start with
  `h21(p + fract(T)*17)` to hide banding.
- fbm is about [-1, 1]: use `0.5 + 0.5*fbm` for densities.

## Depth of field
- Fake DOF in a single sample: darken and soften by `blur = |t - focus|/focus` (`col *= exp(-blur*blur*k)`), or average
  4 jittered rays for the background only. Keep the hero subject razor sharp.

## Camera (60 fps smooth)
- Camera position and target are C1-continuous in L: use `ease_`, `ss`, sin with low frequencies; no step changes inside a
  shot. Shots change only on hard cuts at word times (`cut: [[word, offset]]`, shader cuts at `WS[k] + offset`).
- Each shot moves (push, track, orbit, crane). Speeds: macro 0.02-0.1 m/s, close 0.3-1 m/s, wide 1-10 m/s.
- Whip-pan: rotate fw quickly over about 0.12 s with motion blur (render samples) and cut in the middle of the blur.
- Subjects fully inside the frame (9:16 half-width = tan(fov/2) * 9/16 * distance) and clear of the text zones.

## Grade
- `adGrade()` then `band()`; keep shadows near-black (0.004) and highlights under ~3 before bloom; warm key, cool fill.
