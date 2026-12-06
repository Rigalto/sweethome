# FractalJob

Classe `FractalJob` · groupe `simu-components` · source [`components/simu-components/simu-fractals.mjs`](../../components/simu-components/simu-fractals.mjs)

Un dessin en cours, fait par morceaux (`work`), image par image. Deux sortes :
- `raster` (Mandelbrot, Julia, attracteurs, bruit) : une image `pixels` (RGBA) de `width` × `height`, à afficher
  agrandie ;
- `vector` (L-système, courbes) : des segments dans le monde, `drawn` d'entre eux sont à tracer.
Le travail est découpé par le temps (budget par image) et, en tracé progressif, par la vitesse.

## Méthodes

### constructor({kind, settings, view, width, height, resolution = 1, data = null})

| Paramètre | Type | Description |
| --- | --- | --- |
| `options` | object |  |
| `options.kind` | string | La fractale. |
| `options.settings` | object | Les réglages (voir `fractalsSettings`). |
| `options.view` | FractalView | La vue. |
| `options.width` | number | La largeur de l'image (pixels CSS). |
| `options.height` | number | La hauteur. |
| `options.resolution` | number | Pixels de calcul par pixel CSS (images seulement). |
| `options.data` | object | Ce qui a été calculé pour la même fractale avec les mêmes réglages (segments, points d'une courbe) : repris tel quel quand seule la vue change. |

### work(all = false)

Un morceau du travail (dans le budget de temps, et la vitesse du tracé progressif).

| Paramètre | Type | Description |
| --- | --- | --- |
| `all` | boolean | Tout finir (dans le budget de temps), sans tenir compte de la vitesse. |

**Renvoie** `boolean` Quelque chose a changé.

### segmentColor(i)

La couleur d'un segment (arc-en-ciel le long du tracé, sinon la couleur du tracé), en `rgb()`.

### blobPoints(radius)

Les points du contour de la forme molle, à l'image `frame`, autour de (0, 0).
