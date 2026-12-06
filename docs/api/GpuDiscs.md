# GpuDiscs

Classe `GpuDiscs` · groupe `simu-components` · source [`components/simu-components/simu-kit.mjs`](../../components/simu-components/simu-kit.mjs)

Le dessin des particules en disques par la carte graphique, sans relire leurs positions : un carré par particule
(instance), arrondi par le shader, de la couleur de son espèce (8 au plus).

## Méthodes

### constructor(device, format)

| Paramètre | Type | Description |
| --- | --- | --- |
| `device` | object | Le device (`GPUDevice`). |
| `format` | string | Le format du canvas. |

### configure(width, height, radius, colors)

Fixe la taille de la zone, le rayon et les couleurs.

| Paramètre | Type | Description |
| --- | --- | --- |
| `width` | number | La largeur de la zone. |
| `height` | number | Sa hauteur. |
| `radius` | number | Le rayon des disques. |
| `colors` | string[] | Les couleurs des espèces, en `#rrggbb`. |

### draw(pass, particles, kinds, count)

Dessine les disques dans une passe de rendu.

| Paramètre | Type | Description |
| --- | --- | --- |
| `pass` | object | La passe (`GPURenderPassEncoder`). |
| `particles` | object | Le tampon des positions (`vec4f` : x, y, vx, vy). |
| `kinds` | object | Le tampon des espèces (`u32`). |
| `count` | number | Le nombre de particules. |

### release()

Libère les tampons (le device est partagé).
