---
name: visual-frame-auditor
description: Before any long or final render of a Noor reel, export PNG frames at every cut (before / on / after) and at the busiest moments, inspect them for artifacts, cropping and text contrast, fix, and only then render. Use for every preview, QA pass and before asking the user to approve a final render.
---

# Visual frame auditor

## Export
- Proxy video: `cd app-reel && PREVIEW=true bun scripts/render.ts video --lang ar --workers 3 --out ../out/preview/X.mp4`
  (540x960, 30 fps, 1 sample; about 17 min for 48 s on swiftshader).
- Cut frames: `PREVIEW=true bun scripts/render.ts qa --lang ar` -> `qa_frames/<t>_<id>_{a_before,b_on,c_after}.png` for
  every slot boundary and every in-plate cut (`cut` in the plate definition).
- Full-res stills: `bun scripts/render.ts stills --t a,b,c --lang ar --out ../out/<dir>` (about 20 s each).
- Contact sheet: `ffmpeg -pattern_type glob -i '*.png' -vf "scale=150:267,tile=15x6" -frames:v 1 sheet.jpg`, then look at it,
  and open single frames at full size for anything doubtful.

## Checklist (every frame)
1. Text: header, verse, tafsir and handle are fully readable (dark glow behind them; no sun, flare or white smoke behind).
   Tafsir present for the whole verse.
2. Cuts are hard (or dark dip); no muddy crossfade, no dead/black frames apart from the short dip.
3. No artifacts: shards, streaks, moire, aliasing combs at the horizon, ghosted double images, SDF overstep holes,
   NaN black pixels, banding.
4. Horses: whole, grounded, not sliced at the frame edge, no belly/leg/tail tearing (see 3d-horse-anatomy-qa).
5. Content rules: no depiction of Allah, the Prophet, angels; any human figure faceless; no reused plate; no day/night
   switch inside a verse; each shot shows its Ibn Kathir meaning.
6. Exposure: no frame clipped to flat white over large areas; blacks rich, not grey.

## Gate
Fix everything found, re-export the affected frames, and repeat until clean. Then send the proxy and a QA sheet to the user
and ask before any render longer than 20 minutes (the final 4K 60 fps render takes many hours).
