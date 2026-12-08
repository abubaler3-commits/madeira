# Noor al-Hidayaa — Quran Reels as code

Vertical Instagram Reels (1080×1920, 60 fps) of Quran surahs recited by Saud ash-Shuraym, for the
accounts **@nuuralhidayaa** (Arabic) and its Danish profile. Every frame is a pure function of time,
rendered by a TypeScript + three.js engine in headless Chrome and piped to ffmpeg. The engine is
`pdoom-video` by Giacomo Magnanini (MIT, see `LICENSE-pdoom-video`), adapted to 9:16.

## Layout
- `app/` — **Danish edition**, one concept: "plotter sheet" (gold pen on dark graph paper, the camera
  flies between 35 stations, Arabic words lit in the sheet, the user's own Danish translation under
  them, Ibn Kathir in Danish in a panel). Scenes: `src/scenes/sheet.ts`, `sheet-art.ts`, `sheet-geo.ts`.
- `app-ar/` — **Arabic edition**, several concepts crossfading by movement of the surah
  (`src/timeline.ts`):
  - `atoms.ts`: 16 000 particles morphing between formations. Used for the intro, verses 7–14 and the finale.
  - `gravure.ts`: a scratchboard-engraving shader, verses 1–6.
  - `orrery.ts`: 3D wireframe heavens, verses 15–18 and the repeats.
  - `paper.ts` + `paper-art.ts`: ink on engineering paper, verses 19–28 and the repeats.
  - `ar-ui.ts`: the shared Arabic overlay (header, verse, tafsir panel).
- `data/` — shared by both apps (served at `/data`):
  - `lyrics.json`: line 0 is the basmala, lines 1..N are the recited segments with word times.
  - `audio.json`: duration and loudness envelope.
  - `segs_<surah>.json`: the source timing.
  - `text.json`: the Danish translation `da` and Danish tafsir `tf`, keyed by real verse.
  - `tafsir_ar.json`: Arabic tafsir excerpts keyed by segment.
- `audio/noor.wav` — the soundtrack: 3.6 s intro silence, then the recitation and an ambience bed.
- `tools/make_data.py` — builds `audio/noor.wav`, `data/audio.json` and `data/lyrics.json` for a new surah.

## Setup and render
```
cd app            # or app-ar
bun install
bunx vite         # preview at http://localhost:5173  (?t=12.5 to jump)
bun scripts/render.ts stills --t 7,12.4,20 --out ../out/wip          # look at these PNGs before any video
bun scripts/render.ts video --samples 4 --shutter 0.25 --preset medium --crf 17 --out ../out/Surah.mp4
```
- Chrome's GL backend is picked per OS (`metal` on Mac, `d3d11` on Windows, `swiftshader` on Linux).
  Override it with `PD_ANGLE=...`.
- With software GL, a frame costs about 0.7–1 s, so a 2-minute Reel takes around 2 hours. On a real
  GPU it runs many times faster.
- Long renders can be split: `--from 0 --to 58.5 --noaudio` and `--from 58.5 --noaudio` (cut on
  whole frames). Join them with the ffmpeg concat demuxer (`-c copy`), then add `audio/noor.wav`
  with `-c:v copy -c:a aac -b:a 256k -shortest`.
- The files that get shared must stay under 400 MB. If needed, re-encode with `-crf 18 -tune grain`.
  For an Instagram-friendly copy, use `-crf 22 -preset veryfast`.

## A new surah
1. Get word timings. Use the `arabic-transcribe-online` skill (`.words.json`) or forced alignment.
   Then check verse boundaries against loudness dips. **Detect repeated verses**: Shuraym sometimes
   repeats a verse or a pair. Each repeat becomes its own segment `n`, with the real verse in `vn`.
2. Write `data/segs_<surah>.json` (format in the header of `tools/make_data.py`). Then run
   `python tools/make_data.py --voice rec.wav --amb amb.wav --segs data/segs_<surah>.json`.
3. Tafsir comes **only** from the user's PDF "اليسير في اختصار تفسير ابن كثير", verbatim, with
   "…" for omissions. It goes in `data/tafsir_ar.json` keyed by segment. The Danish edition uses
   Danish renderings of those same excerpts in `text.json → tf`.
4. New art for **every** segment, repeats included (see the rules below). Reuse the machinery, never a picture.
5. Render stills at the busiest moments, look at them, fix, then render the video.

## Rules (from the user; never break them)
- **Never depict** Allah, the Prophet ﷺ, angels or Jibril, and draw no glowing human figure standing
  in for them. Prophets, if they ever appear at all, are faceless. Prefer cosmic, natural,
  architectural, instrument and abstract imagery.
- **No reused scenes or plates within a video**: each verse, and each repeated verse, gets a new
  idea. Within one verse, do not switch between day and night.
- **Do not invent** tafsir, hadith or historical facts. Quote the PDF; mark omissions with "…".
- **Translations**: never copy a copyrighted translation (Madsen's Danish Ahmadiyya translation was
  declined). The user's own Danish wording is allowed and is used in `text.json → da`.
- Arabic verse text uses the Amiri Quran font (`public/fonts/AmiriQuran.woff2`, OFL), with words lit
  as they are recited and a verse-end marker showing the number in Arabic digits.
- Intro: about 3.6 s with the brand "نور الهداية" and the surah name. Outro: the brand and @nuuralhidayaa.
- Each video ships with a caption, hashtags and tafsir comment(s), each under 2200 characters.
  Hashtags are broad, not niche, and new ones each time. The user sometimes wants 4 tags first and
  the rest after the text.
- The user disliked a comic style. Keep the craft high: look at stills before rendering a whole video.

## Engine notes (see app/docs if present, or the pdoom-video README)
- A scene is a class with `render(f, out)` writing linear HDR. Values above about 0.6 bloom. It must
  be deterministic: use `hash`/`noise1`, never `Math.random`.
- `LineBatch` draws GPU line segments (2D screen or 3D with a camera). `Layer2D` is a Canvas2D
  overlay. `FSPass` is a full-screen GLSL pass (with `engrave`, `hatch`, `fbm`, `snoise` and the
  palette constants `C_INK`, `C_BONE`, `C_SIGNAL`...).
- The palette is in `src/engine/palette.ts` (ink-blue night, bone, gold signal).
- Timeline entries that overlap crossfade automatically.
