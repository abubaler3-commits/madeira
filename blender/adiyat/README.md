# al-ʿĀdiyāt, concept 5: one story in one valley (Blender, Eevee)

One desert valley from first light into the morning. The same four horses run down it (v1), over a flint ridge
striking fire (v2), over the crest at sunrise (v3), raise the dust (v4) and break into the midst of a camp of low
tents (v5). Then the empty camp: gifts left untouched (v6), the trail of hoofprints kept (v7), a jar of gold (v8),
the graveyard at the valley's edge heaving and breaking open (v9, repeat), the wind tearing the tents open (v10,
repeat), and one rise over the whole valley (v11). No people.

- `valley.py` builds the set; `story.py` holds the shot list and the per-frame update; `render.py` renders stills or frames.
- Needs `blender` 4.0 with numpy, Mesa EGL for headless Eevee, and the licensed horse data packed as `horse_bl.npz`
  (from the private noor-assets repo; never commit it here).
- `blender -b --python render.py -- stills 7.5,10.5 OUTDIR` or `-- frames FROM TO FPS OUTDIR [scale]`.
