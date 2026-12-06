# AliensGame

Classe `AliensGame` · groupe `game-components` · source [`components/game-components/game-aliens.mjs`](../../components/game-components/game-aliens.mjs)

Une partie d'Aliens, sans canvas ni navigateur : l'état des objets, les règles, le temps. La vue fait avancer la
partie à chaque cycle de la boucle (`step(dt)`), transmet la visée et les tirs, et dessine l'état ; les sons
viennent des événements que renvoie `step()`.

- **Canon** : fixe en bas, au milieu ; il vise le point donné par `aim(x, y)` (pas sous le sol). `fire()` tire un
  boulet par sa bouche, au plus 3 en vol.
- **Aliens** : un toutes les secondes, au plus 4 à l'écran ; ils tombent dans une des colonnes d'apparition (plus
  nombreuses à partir de 50 points), d'autant plus vite que le score est haut. Abattu : +1 et une explosion (il garde
  sa place pendant l'explosion) ; au sol : une vie de moins.
- **Avion** : 5 s après le départ, puis 5 s après la fin du précédent, il traverse l'écran à une altitude au hasard,
  à la vitesse des aliens. Abattu : −10 (le score peut devenir négatif).
- **Vies** : 3 au départ ; une de plus quand le score dépasse 12, 24, 36… ; à zéro, la partie est finie.
- **Temps** : `time`, la somme des `dt` de la partie (la durée de jeu) ; chaque objet a son âge (`age`), et une
  explosion son temps écoulé (`boom`) : la vue en tire la vignette à dessiner.

Le hasard vient de `random` de Ricochet : une graine fixe rend une partie reproductible (tests).

## Méthodes

### reset()

Une nouvelle partie.

### get mouth

La bouche du canon.

### aim(x, y)

Oriente le canon vers un point (ignoré sous le sol, ou partie finie).

| Paramètre | Type | Description |
| --- | --- | --- |
| `x` | number | Le point visé. |
| `y` | number | Le point visé. |

### fire()

Tire un boulet, s'il en reste (au plus 3 en vol).

**Renvoie** `boolean` Si un boulet est parti.

### step(dt)

Fait avancer la partie.

| Paramètre | Type | Description |
| --- | --- | --- |
| `dt` | number | Le temps écoulé, en ms. |

**Renvoie** `string[]` Ce qui s'est passé, dans l'ordre : `landed` (un alien au sol), `hit` (un alien abattu),
  `plane` (un avion abattu), `bonus` (une vie de plus), `over` (la partie est finie).
