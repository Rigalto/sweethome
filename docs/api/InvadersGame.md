# InvadersGame

Classe `InvadersGame` · groupe `game-components` · source [`components/game-components/game-invaders.mjs`](../../components/game-components/game-invaders.mjs)

Une partie de Space Invaders, sans canvas ni navigateur : l'état des objets, les règles, le temps. Le contrôleur
fait avancer la partie (`step(dt)`), lui donne la direction du vaisseau (`direction`) et ses tirs (`fire()`) ; la
vue dessine l'état ; les sons viennent des événements que renvoie `step()`.

- **La vague** : 5 rangées de 11 aliens ; elle avance par à-coups (1 s de mouvement, 1 s d'arrêt), descend de 32 px
  à chaque bord et accélère alors de 10 %. Chaque vague est 15 % plus rapide que la précédente ; les boucliers sont
  neufs à chaque vague. Un alien rapporte 40, 20 ou 10 points selon sa rangée.
- **Les bombes** : toutes les 2 s, un alien intact au hasard tire ; la rangée du haut lance des super bombes, plus
  rapides.
- **Le boss** : 4 s après le précédent (ou le départ de la vague), il traverse le haut de l'écran ; 100 points.
- **Le vaisseau** : un seul tir à l'écran à la fois ; touché, il explose, puis revient au milieu. Le tir détruit
  aussi une bombe, et abîme les boucliers, comme les bombes.
- **Vies** : 3 au départ, une de plus par vague terminée (5 au plus) ; à zéro, ou quand la vague descend trop bas,
  la partie est perdue.
- **Temps** : `time`, la somme des `dt` de la partie ; une explosion a son temps écoulé (`boom`), dont la vue tire
  la vignette.

Le hasard vient de `random` de Ricochet : une graine fixe rend une partie reproductible (tests).

## Méthodes

### reset()

Une nouvelle partie.

### alienCenter(alien)

Le centre d'un alien, à la position actuelle de la vague.

| Paramètre | Type | Description |
| --- | --- | --- |
| `alien` | {col: number, row: number} | L'alien. |

**Renvoie** `{x: number, y: number}` 

### fire()

Tire, si le vaisseau est là et qu'aucun tir n'est déjà en vol.

**Renvoie** `boolean` Si le tir est parti.

### step(dt)

Fait avancer la partie.

| Paramètre | Type | Description |
| --- | --- | --- |
| `dt` | number | Le temps écoulé, en ms. |

**Renvoie** `string[]` Ce qui s'est passé, dans l'ordre : `bomb` / `bigBomb` (un alien tire), `shield` (un bouclier
  touché), `bombHit` (une bombe détruite par le tir), `alien` (un alien abattu), `boss` (le boss abattu), `ship`
  (le vaisseau touché), `wave` (une nouvelle vague), `bonus` (une vie de plus), `over` (la partie est perdue).
