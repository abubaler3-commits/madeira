# at-Takwir (81) — reel v2 ("نور" / light-plates)

New app `app-reel/`, the same engine as `app/` and `app-ar/` (three.js + headless Chrome + ffmpeg),
with one new scene (`src/scenes/reel.ts`) that gives every recited segment its own full-screen shader
plate (`src/scenes/plates.ts`) and a new typography layer (`src/scenes/reel-ui.ts`, `?lang=ar|da`).

## Tools and why
- **Engine (three.js + GLSL in headless Chrome)**: frame-exact, deterministic, already timed to the
  recitation. Shader plates give real light (HDR, bloom, halation, grain) instead of line drawings.
  Remotion was not used: it would also render in Chrome, without the HDR/bloom pipeline.
- **Canvas2D (in the engine)**: Arabic text in Amiri Quran (HarfBuzz shaping in Chrome), word fill
  timed from `data/lyrics.json`, verse end ۝ with Arabic digits.
- **ffmpeg**: x264 encode (BT.709), audio mux of `audio/noor.wav`, loudness check, light IG copy.
- **arabic-transcribe-online**: not needed: word timings already exist in `data/`.
- ElevenLabs / After Effects / Remotion skills are not installed here.

## Every slot gets its own plate (no picture reused; one time of day per verse)
| slot | verse | plate | time of day |
|---|---|---|---|
| intro | — | a point of light unfolds into an eight-fold rosette; brand + surah name | night |
| basmala | — | mihrab niche drawn in light on a stone wall, a lamp's glow | interior |
| s1 | 1 | the sun wound in dark bands like a ball of thread, its corona drawn in, dimming to an ember | space |
| s2 | 2 | stars come loose and fall in streaks; the field thins out | night |
| s3 | 3 | a mountain range breaks into dust and drifts like carded wool, leaving a flat plain | dusk-free grey night |
| s4 | 4 | an empty well-side camp: loose tethers swaying, troughs, tracks filling with sand | day (noon haze) |
| s5 | 5 | a murmuration of countless specks (birds, insects) converging to one place | overcast day |
| s6 | 6 | the night sea catches fire from the horizon toward the viewer | night |
| s7 | 7 | pairs of lights find their like and lock into twin orbits | space |
| s8 | 8 | night desert; the wind lifts the sand off one small light | night |
| s9 | 9 | cracked dry earth glowing red at the cracks (a threat to the killer); one white bloom untouched | night |
| s10 | 10 | scrolls unrolling through space, their lines of (abstract) writing lit | space |
| s11 | 11 | the star-sky peeled away from the top like a skin, nothing behind it | night |
| s12 | 12 | a pit of fire flaring, embers rising | night |
| s13 | 13 | a garden of light: rivers and trees, the view drawing nearer | luminous, no sun |
| s14 | 14 | countless points gathering into one crystal whose facets light up | space |
| s15 | 15 | retrograde loops of the planets traced across the night sky | night |
| s16 | 16 | star trails wheel round the pole and set behind a rock ridge | night |
| s17 | 17 | night settles over desert mesas from the top of the sky down, stars kindle | night |
| s18 | 18 | the first line of dawn over a flat horizon, the sky "breathing" in slow swells | dawn |
| s19 | 17 (repeat) | night over the open sea: the dark comes down to the water, stars mirrored | night |
| s20 | 18 (repeat) | dawn through a mashrabiya window: light shafts in a dark hall | dawn |
| s21 | 19 | lines of light descending through the layers of the sky (revelation as light; no figure) | night |
| s22 | 20 | seven nested celestial spheres seen from below: vastness and rank (no Throne depicted) | space |
| s23 | 21 | a straight beam passing through every ring without deviating (trust) | space |
| s24 | 22 | a girih pattern assembling itself into perfect order (soundness of mind) | interior |
| s25 | 23 | the clear, wide horizon filling with light (no figure) | dawn-lit horizon |
| s26 | 24 | a spring overflowing, its water spreading to every side | day |
| s27 | 25 | a lamp in a niche; dark smoke curls but cannot reach it | interior night |
| s28 | 26 | a maze of tracks in the desert, all leading off; one lit straight path | night |
| s29 | 25 (repeat) | an octagonal star-wall of light; dark particles break on it | space |
| s30 | 26 (repeat) | a compass needle swinging, then settling | interior |
| s31 | 27 | light running round the globe across every continent (the worlds) | space |
| s32 | 28 | a single straight line of light drawn across a dark landscape | night |
| s33 | 29 | a great spiral galaxy, pulling back into a field of galaxies | space |
| outro | — | fine rays from one centre, slow dust; brand + @nuuralhidayaa | night |

## Typography
- Verse: Amiri Quran 96 px, balanced rows, each word fills with gold right-to-left as it is recited,
  then settles to bone; ۝ + Arabic digits. Header: surah name, verse n of 29, progress hairline.
- Arabic edition: Ibn Kathir (al-Yasir) verbatim under the verse. Danish edition: the user's own
  translation (Cormorant) + Danish tafsir (Cormorant italic).
- Safe zones for Instagram: nothing important above y≈150 or below y≈1580; a scrim under the text.

## Render
`bun scripts/render.ts video --lang ar|da --q 0.6 ...` (q = plate resolution; text is always full res).
Software GL here: about 0.4 s per frame → ~50 min per edition at 1 sample (both editions ~1.5–2 h).
