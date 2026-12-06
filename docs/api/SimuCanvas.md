# SimuCanvas

Classe `SimuCanvas` · groupe `simu-components` · source [`components/simu-components/simu-kit.mjs`](../../components/simu-components/simu-kit.mjs)

Un canvas net qui prend la taille de son conteneur : une unité de la zone vaut un pixel CSS, l'image a autant de
points que l'écran (densité jusqu'à 3), refaite quand le conteneur change de taille.

## Méthodes

### constructor(canvas)

| Paramètre | Type | Description |
| --- | --- | --- |
| `canvas` | HTMLCanvasElement | Le canvas. |

### resize(width, height)

Adapte l'image à une taille (en pixels CSS).

| Paramètre | Type | Description |
| --- | --- | --- |
| `width` | number | La largeur. |
| `height` | number | La hauteur. |

### clear(fill)

Efface, de la couleur `fill`.

### triangles(set, {color, size = 8})

Dessine les particules en triangles orientés selon leur vitesse.

| Paramètre | Type | Description |
| --- | --- | --- |
| `set` | ParticleSet | Les particules. |
| `options` | object |  |
| `options.color` | string | La couleur. |
| `options.size` | number | La longueur d'un triangle (8 par défaut). |

### discs(set, {colors, radius = 3, data = set.data})

Dessine les particules en disques, d'une couleur par espèce.

| Paramètre | Type | Description |
| --- | --- | --- |
| `set` | ParticleSet | Les particules. |
| `options` | object |  |
| `options.colors` | string[] | Les couleurs des espèces. |
| `options.radius` | number | Le rayon (3 par défaut). |
| `options.data` | Float32Array | Les nombres à dessiner, s'ils ne sont pas ceux de `set`. |
