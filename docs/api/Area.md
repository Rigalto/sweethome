# Area

Classe `Area` · groupe `simu-components` · source [`components/simu-components/simu-kit.mjs`](../../components/simu-components/simu-kit.mjs)

La zone des particules : `width` × `height`, de bords `torus` (le bord droit touche le bord gauche, le haut touche
le bas) ou `walls` (les particules rebondissent).

## Méthodes

### constructor(width, height, edges = 'torus')

| Paramètre | Type | Description |
| --- | --- | --- |
| `width` | number | La largeur. |
| `height` | number | La hauteur. |
| `edges` | string | `torus` (défaut) ou `walls`. |

### gapX(dx)

L'écart horizontal le plus court (à travers le bord, sur le tore).

### gapY(dy)

L'écart vertical le plus court.

### confine(d, i, margin = 0)

Garde la particule `i` dans la zone : de l'autre côté sur le tore, renvoyée (et sa vitesse inversée) par un mur.

| Paramètre | Type | Description |
| --- | --- | --- |
| `d` | Float32Array | Les nombres des particules. |
| `i` | number | L'indice. |
| `margin` | number | La distance aux murs où la particule rebondit (son rayon ; 0 par défaut). |

### neighbours(set, cellSize, data = set.data)

La grille de recherche des voisins, rangée pour les particules (refaite si la zone ou la taille des cases a
changé).

| Paramètre | Type | Description |
| --- | --- | --- |
| `set` | ParticleSet | Les particules. |
| `cellSize` | number | La taille minimale des cases : la plus grande distance de recherche. |
| `data` | Float32Array | Les nombres à ranger, s'ils ne sont pas ceux de `set` (un second tampon). |

**Renvoie** `SpatialGrid` La grille.
