# PhysicsArea

Classe `PhysicsArea` hérite de [`Area`](Area.md) · groupe `simu-components` · source [`components/simu-components/simu-physics.mjs`](../../components/simu-components/simu-physics.mjs)

La zone et ses cinq géométries :
- `walls` : quatre murs ;
- `torus` : le tore (sortie d'un côté, entrée de l'autre, dans les deux sens) ;
- `wrapX` : un cylindre, la gauche touche la droite ; des murs en haut et en bas ;
- `wrapY` : un cylindre, le haut touche le bas ; des murs à gauche et à droite ;
- `ground` : un sol, en bas ; la gauche touche la droite ; rien en haut (la pesanteur ramène les particules).

Elle garde l'interface du socle (`gapX`, `gapY`, `neighbours`) : la grille des voisins est enroulée dès qu'un
bord l'est, et les écarts sont recalculés selon la géométrie.

## Méthodes

### constructor(width, height, geometry = 'walls')

| Paramètre | Type | Description |
| --- | --- | --- |
| `width` | number | La largeur. |
| `height` | number | La hauteur. |
| `geometry` | string | La géométrie (`walls` par défaut). |

### get wrapX

Le bord gauche touche le droit.

### get wrapY

Le bord du haut touche celui du bas.

### confine(d, i, margin = 0, elasticity = 1)

Garde la particule `i` dans la zone : de l'autre côté sur un bord enroulé, renvoyée par un mur (sa vitesse
inversée, réduite par l'élasticité).

| Paramètre | Type | Description |
| --- | --- | --- |
| `d` | Float32Array | Les nombres des particules. |
| `i` | number | L'indice. |
| `margin` | number | Son rayon : la distance aux murs où elle rebondit. |
| `elasticity` | number | La part de la vitesse gardée (1 par défaut). |
