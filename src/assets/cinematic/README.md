# Cinematic artwork

These files are illustrative scene assets, not screenshots of shipped products.
Existing local provenance records identify them as generated with the built-in
image generation tool, using a private concept board for art direction.

| File | Role |
| --- | --- |
| `environment.png` | Rocky environment and dark sky |
| `foreground.png` | Transparent terrain layer |
| `planet.png` | Transparent poster before WebGL and for fallback |
| `planet-surface.png` | Original equirectangular texture source |
| `planet-surface.webp` | Optimized runtime sphere texture |

`ASSETS.json` records source byte hashes. Astro creates responsive derivatives
of the poster and environment layers at build time. Detailed prompts, machine
paths and the private concept board are excluded from this snapshot.

The bundled display font is licensed separately; its original SIL OFL notice is
preserved in `../fonts/OFL.txt`. This file does not grant a license to the artwork.
