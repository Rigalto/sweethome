# AsteroidsGame

Classe `AsteroidsGame` · groupe `game-components` · source [`components/game-components/game-asteroids.mjs`](../../components/game-components/game-asteroids.mjs)

Une partie d'Asteroids, sans canvas ni navigateur : l'état des objets, les règles, le temps. Le contrôleur fait
avancer la partie (`step(dt)`), lui donne les commandes du vaisseau (`rotation`, `thrust`) et ses tirs (`fire()`) ;
la vue dessine l'état ; les sons viennent des événements que renvoie `step()`.

- **Le vaisseau** : il tourne, avance (avec une flamme), glisse et ralentit ; 4 missiles en vol au plus, qui vivent
  0,65 s. Touché, il explose en débris ; il revient au centre quand les débris ont disparu, qu'aucun alien n'est là
  et que la place est libre (la marge exigée diminue avec l'attente).
- **Les astéroïdes** : le niveau N commence avec N + 3 gros astéroïdes, loin du vaisseau. Un missile coupe un gros
  en deux moyens (20 points), un moyen en deux petits (50 points) ; un petit disparaît (100 points). Le niveau est
  fini quand il n'en reste plus.
- **Les aliens** : un à la fois, de temps en temps ; le « mineur » (150 points) tire au hasard, le « militaire »
  (1 000 points, de plus en plus fréquent) vise le vaisseau. Ils changent de cap en traversant, meurent en heurtant
  un astéroïde ; leurs tirs cassent aussi les astéroïdes (sans points).
- **Vies** : 3 au départ, une de plus tous les 10 000 points ; à zéro, la partie est perdue.
- **Accueil** : `demo()` remplit le terrain d'astéroïdes de toutes tailles, que `drift(dt)` fait flotter.
- **Temps** : tout est compté en ms (la friction et les effets, comptés par image dans l'ancien jeu, aussi) : le jeu
  est le même quelle que soit la fréquence de l'écran.

Le hasard vient de `random` de Ricochet : une graine fixe rend une partie reproductible (tests).

## Méthodes

### reset()

Une nouvelle partie.

### demo()

L'accueil : des astéroïdes de toutes tailles, partout, sans vaisseau.

### drift(dt)

L'accueil : seuls les astéroïdes bougent.

| Paramètre | Type | Description |
| --- | --- | --- |
| `dt` | number | Le temps écoulé, en ms. |

### get nose

Le nez du vaisseau, d'où partent les missiles.

### fire()

Tire un missile, si le vaisseau est là et qu'il en reste (4 en vol au plus).

**Renvoie** `boolean` Si le missile est parti.

### step(dt)

Fait avancer la partie.

| Paramètre | Type | Description |
| --- | --- | --- |
| `dt` | number | Le temps écoulé, en ms. |

**Renvoie** `string[]` Ce qui s'est passé, dans l'ordre : `asteroid` (un astéroïde cassé), `level` (un nouveau niveau),
  `ship` (le vaisseau détruit), `alien` (un alien abattu), `alienCrash` (un alien contre un astéroïde),
  `alienShot` (un alien tire), `bonus` (une vie de plus), `over` (la partie est perdue).
