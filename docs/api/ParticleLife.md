# ParticleLife

Classe `ParticleLife` · groupe `simu-components` · source [`components/simu-components/simu-particles.mjs`](../../components/simu-components/simu-particles.mjs)

Les particules et leurs règles. Une passe :
1. **les forces** : chaque particule reçoit de chaque voisine, à une distance comprise entre le diamètre et la portée,
   une force de la matrice (moitié de sa valeur, dans l'axe des deux particules) ; plus près que la distance
   d'inversion, la force change de sens ;
2. **le mouvement** : `v = (v + f) × accélération`, bornée à `MAX_SPEED`, puis la position avance de `v / passes`
   (plusieurs passes par image : des pas plus fins) ; les murs renvoient les particules, le tore les fait passer de
   l'autre côté ;
3. **les chevauchements** : deux particules qui se recouvrent sont écartées, et échangent leur vitesse dans l'axe
   (choc élastique).

Les voisines sont cherchées par une grille (`SpatialGrid`) : le calcul croît à peu près comme le nombre de
particules. Sur le tore, l'écart entre deux particules passe par le bord quand c'est plus court.

## Méthodes

### constructor(area)

| Paramètre | Type | Description |
| --- | --- | --- |
| `area` | Area | La zone. |

### populate(count, colors, random)

Une nouvelle population, tirée au hasard : positions dans la zone, vitesses nulles, espèces au hasard.

| Paramètre | Type | Description |
| --- | --- | --- |
| `count` | number | Le nombre de particules. |
| `colors` | number | Le nombre d'espèces. |
| `random` | Random | Le générateur. |

### step(s)

Une passe (voir la classe).

| Paramètre | Type | Description |
| --- | --- | --- |
| `s` | {acceleration: number, range: number, steps: number} | Les réglages. |

### overlaps()

Le nombre de particules qui en recouvrent une autre.
