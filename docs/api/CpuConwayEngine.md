# CpuConwayEngine

Classe `CpuConwayEngine` · groupe `simu-components` · source [`components/simu-components/simu-conway.mjs`](../../components/simu-components/simu-conway.mjs)

Le moteur du processeur : le calcul par la grille de référence (`LifeGrid`), le dessin dans un canvas 2D (une
image de cellules de `k` pixels, agrandie par le CSS sans lissage).

L'interface des deux moteurs : `load(grid)`, `step(n)`, `edit(edits)`, `draw()`, `count()`, `read()`, `release()`.

## Méthodes

### constructor(canvas)

| Paramètre | Type | Description |
| --- | --- | --- |
| `canvas` | HTMLCanvasElement | Le canvas (neuf : un canvas ne change pas de type de contexte). |

### load(grid)

Travaille directement sur la grille de référence.

### edit(edits)

Des modifications `[indice, valeur]` (valeur 2 : l'inverse).
