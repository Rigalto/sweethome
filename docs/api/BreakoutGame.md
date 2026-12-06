# BreakoutGame

Classe `BreakoutGame` · groupe `game-components` · source [`components/game-components/game-breakout.mjs`](../../components/game-components/game-breakout.mjs)

Une partie de casse-brique, sans canvas ni navigateur : l'état des objets, les règles, le temps. Le contrôleur fait
avancer la partie (`step(dt)`), lui donne les commandes de la raquette (`direction`, ou `moveTo(x)` pour la souris
et le doigt : la raquette rejoint le point à la vitesse du clavier), le lancement (`launch()`) et la triche (`cheatLife()`, `cheatLevel()`) ; la vue dessine l'état ; les
sons viennent des événements que renvoie `step()`.

- **Les niveaux** : les 32 tableaux de `game-breakout-levels.mjs` (9 colonnes), puis de nouveau le premier ;
  `level` compte les niveaux sans fin (le 33ᵉ est le tableau 1). Une brique vaut 10 points ; l'or est incassable,
  le saumon demande 2 coups, l'argent 3. Le niveau est fini quand il ne reste que de l'or.
- **Les balles** : collées à la raquette au départ de chaque balle ou de chaque niveau, jusqu'au lancement. Elles
  rebondissent sur les murs, les briques et la raquette (l'angle dépend de l'endroit touché). Une balle qui sort par
  le bas est perdue ; la dernière perdue, c'est une vie de moins.
- **Les pilules** : une brique cassée en lâche une avec la chance `pillRate` (son type au hasard, d'après les poids de
  `gamePills`) ; attrapée par la raquette,
  elle rapporte 1 point et son effet : `pasted` (les balles se collent à la raquette), `life`, `fast`, `slow`,
  `expand`, `shrink`, `through` (les balles traversent les briques pendant 20 s ; une brique traversée compte un
  coup), `ball` (une balle de plus), `wall` (le mur du bas renvoie la balle 3 fois de plus).
- **Vies** : 5 au départ ; à zéro, la partie est perdue.
- **Triche** : une vie de plus, le niveau suivant ; la partie est alors marquée (`cheated`).
- **Temps** : chaque pas est découpé en petits pas (une balle n'avance jamais de plus de la moitié de son rayon) :
  même rapide, elle ne traverse ni brique ni raquette.

Le hasard vient de `random` de Ricochet : une graine fixe rend une partie reproductible (tests).

## Méthodes

### reset()

Une nouvelle partie.

### get stuck

Si les balles sont collées à la raquette (avant le lancement, ou pilule « colle »).

### get paddleRect

La raquette, en rectangle.

### launch()

Lance les balles collées à la raquette.

**Renvoie** `boolean` Si des balles sont parties.

### moveTo(x)

Envoie la raquette sous un point (souris, doigt) : elle le rejoint à sa vitesse, comme au clavier.

| Paramètre | Type | Description |
| --- | --- | --- |
| `x` | number | L'abscisse visée par le milieu de la raquette. |

### cheatLife()

Triche : une vie de plus.

### cheatLevel()

Triche : le niveau suivant.

### step(dt)

Fait avancer la partie.

| Paramètre | Type | Description |
| --- | --- | --- |
| `dt` | number | Le temps écoulé, en ms. |

**Renvoie** `string[]` Ce qui s'est passé : `wall` (un mur), `paddle` (la raquette), `brick` (une brique touchée, pas
  cassée), `gold` (une brique d'or), `break` (une brique cassée), `pill` (une pilule attrapée), `life` (la
  pilule « vie »), `lost` (la dernière balle perdue : une vie de moins), `level` (un nouveau niveau), `over` (la
  partie est perdue).
