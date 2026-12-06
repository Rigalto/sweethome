# Game421Particles

Classe `Game421Particles` · groupe `game-components` · source [`components/game-components/game-421.mjs`](../../components/game-components/game-421.mjs)

Les particules du titre « 421 » de l'accueil : le titre est dessiné dans un canvas à part, puis découpé en carrés
de `PARTICLE` pixels ; chaque carré devient une particule, qui part d'un point au hasard au-dessus du canvas et
rejoint sa place, en s'écartant du pointeur. Plus de 3 000 particules : leurs données sont dans des tableaux typés.
D'après la vidéo https://www.youtube.com/watch?v=2F2t1RJoGt8.

## Méthodes

### scatter()

Les particules partent d'un point au hasard, au-dessus du canvas.

### update(pointer)

Un pas de l'animation : chaque particule s'écarte du pointeur et se rapproche de sa place.

| Paramètre | Type | Description |
| --- | --- | --- |
| `pointer` | {x: number, y: number}\|null | Le pointeur, en pixels du dessin ; `null` : pas de pointeur. |

**Renvoie** `number` Le plus grand déplacement du pas : l'animation s'arrête quand il devient négligeable.

### snap()

Toutes les particules à leur place.
