# GpuConwayEngine

Classe `GpuConwayEngine` · groupe `simu-components` · source [`components/simu-components/simu-conway.mjs`](../../components/simu-components/simu-conway.mjs)

Le moteur de la carte graphique (WebGPU) : deux tampons de cellules, l'un lu, l'autre écrit, échangés à chaque
génération ; le dessin, les modifications et le comptage de la population par des shaders. La grille de référence
n'est mise à jour qu'à la demande (`read()`).

## Méthodes

### constructor(canvas, {device})

| Paramètre | Type | Description |
| --- | --- | --- |
| `canvas` | HTMLCanvasElement | Le canvas (neuf). |
| `gpu` | {device: object} | La réponse de `requestGpu()`. |

### load(grid)

Copie la grille dans la carte graphique.

### async count()

La population (`null` : un comptage est déjà en cours, ou le moteur est libéré).

### async read()

Les cellules de la génération en cours (pour la grille de référence).

### release()

Libère les tampons (le device est partagé : il n'est pas détruit).
