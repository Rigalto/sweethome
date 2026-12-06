# LifeGrid

Classe `LifeGrid` · groupe `simu-components` · source [`components/simu-components/simu-conway.mjs`](../../components/simu-components/simu-conway.mjs)

La grille du jeu de la vie : `width` × `height` cellules (1 vivante, 0 morte), torique (le bord droit touche le
bord gauche, le haut touche le bas). Règle B3/S23 : une cellule morte à exactement 3 voisines vivantes naît ; une
cellule vivante à 2 ou 3 voisines vivantes survit ; les autres meurent ou restent mortes.

```javascript
const grid = new LifeGrid(64, 64)
grid.place(PATTERNS.glider, 10, 10)
grid.step(4)
grid.population // 5
```

## Méthodes

### constructor(width, height)

| Paramètre | Type | Description |
| --- | --- | --- |
| `width` | number | Le nombre de colonnes. |
| `height` | number | Le nombre de lignes. |

### index(x, y)

L'indice d'une cellule ; les coordonnées hors de la grille sont ramenées dedans (tore).

### get(x, y)

L'état d'une cellule (0 ou 1).

### set(x, y, alive)

Fixe l'état d'une cellule.

### setIndex(index, value)

Fixe l'état de la cellule d'indice `index` (2 : l'inverse).

### toggle(x, y)

Inverse une cellule.

### clear()

Toutes les cellules mortes.

### randomize(rate, random)

Une population tirée au hasard.

| Paramètre | Type | Description |
| --- | --- | --- |
| `rate` | number | La part des cellules vivantes, de 0 à 1. |
| `random` | Random | Le générateur. |

### count()

Recompte les cellules vivantes (après un chargement).

### place(pattern, x, y)

Pose un motif (voir `patternIndexes`).

### step(count = 1)

Avance de `count` générations.

| Paramètre | Type | Description |
| --- | --- | --- |
| `count` | number | Le nombre de générations. |
