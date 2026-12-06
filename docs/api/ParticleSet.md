# ParticleSet

Classe `ParticleSet` · groupe `simu-components` · source [`components/simu-components/simu-kit.mjs`](../../components/simu-components/simu-kit.mjs)

Des particules : `data` porte x, y, vx, vy de chacune, à la suite (`STRIDE` nombres), `kinds` son espèce (couleur,
famille…). Le même format que les tampons de la carte graphique (`vec4f`), sans conversion.

```javascript
const set = new ParticleSet(300)
set.randomize(area, 2, 4, random)
const i = 7
set.data[i * STRIDE] // x de la particule 7
```

## Méthodes

### constructor(count)

| Paramètre | Type | Description |
| --- | --- | --- |
| `count` | number | Le nombre de particules. |

### randomize(area, minSpeed, maxSpeed, random, kinds = 1)

Des positions tirées au hasard dans la zone, des vitesses de direction quelconque.

| Paramètre | Type | Description |
| --- | --- | --- |
| `area` | Area | La zone. |
| `minSpeed` | number | La vitesse minimale. |
| `maxSpeed` | number | La vitesse maximale. |
| `random` | Random | Le générateur. |
| `kinds` | number | Le nombre d'espèces, tirées au hasard (1 par défaut : toutes de l'espèce 0). |

### scale(sx, sy)

Ramène les positions à une nouvelle taille de zone, en proportion.

| Paramètre | Type | Description |
| --- | --- | --- |
| `sx` | number | Le rapport des largeurs. |
| `sy` | number | Le rapport des hauteurs. |

### closest(area, x, y, radius)

La particule la plus proche d'un point, dans un rayon.

| Paramètre | Type | Description |
| --- | --- | --- |
| `area` | Area | La zone (pour le tore). |
| `x` | number | L'abscisse du point. |
| `y` | number | Son ordonnée. |
| `radius` | number | Le rayon. |

**Renvoie** `number` Son indice, -1 s'il n'y en a pas.
