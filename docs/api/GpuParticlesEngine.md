# GpuParticlesEngine

Classe `GpuParticlesEngine` · groupe `simu-components` · source [`components/simu-components/simu-particles.mjs`](../../components/simu-components/simu-particles.mjs)

Le moteur de la carte graphique (WebGPU) : les trois passes par des shaders (chaque particule regarde toutes les
autres : simple, et rapide sur une carte graphique), le dessin des disques sans relire les positions. Les positions
ne sont relues qu'à la demande (`read()` : changement de moteur, de taille, sortie de la vue).

## Méthodes

### constructor(canvas, {device})

| Paramètre | Type | Description |
| --- | --- | --- |
| `canvas` | HTMLCanvasElement | Le canvas (neuf). |
| `gpu` | {device: object} | La réponse de `requestGpu()`. |

### load(life)

Copie les particules et la matrice dans la carte graphique.

### configure(s)

Les réglages en direct, la taille de la zone.

### async read()

Relit les positions et les vitesses dans les particules du cœur.

### async overlaps()

Le nombre de chevauchements (`null` : une mesure est déjà en cours, ou le moteur est libéré).

### release()

Libère les tampons (le device est partagé : il n'est pas détruit).
