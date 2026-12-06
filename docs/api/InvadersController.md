# InvadersController

Classe `InvadersController` hérite de `WController` · groupe `game-components` · source [`components/game-components/game-invaders.mjs`](../../components/game-components/game-invaders.mjs)

La partie de Space Invaders : le modèle (`InvadersGame`), son état, la fin et les statistiques. Créé à l'import du
module (`invadersController`) : la partie survit quand on quitte la vue, en pause ; elle est perdue au rechargement de
la page.

- **États** : `ready` (l'accueil, avant la première partie), `playing`, `paused`, `over` (perdue).
- **Avancer** : la vue appelle `update(dt)` à chaque cycle de la boucle (pas d'événement par image) ; elle reçoit
  ce qui s'est passé (`shot`, puis les événements de `InvadersGame.step()`) pour les bruitages.
- **Diriger** : `steer(direction)` (-1, 0 ou 1), appelé par la vue d'après les flèches tenues.
- **Ordres** : `invadersFire` (tirer pendant la partie ; sinon comme `invadersStart` : c'est la touche `Espace`),
  `invadersStart` (commencer, reprendre, rejouer), `invadersPause`, `invadersNew` (une nouvelle partie : celle en
  cours est abandonnée). En fin de partie, rejouer n'est possible qu'après `INVADERS_REPLAY_DELAY`.
- **Fin** : `gameEnded` pour les statistiques ; `lost` (une partie se termine toujours par une défaite), avec le
  score et la durée de jeu (le temps du jeu : il ne compte ni les pauses ni l'onglet masqué) ; `abandoned` pour une
  partie commencée remplacée par une autre.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `invadersFire` | entrée | Tirer (partie en cours), ou commencer, reprendre, rejouer. |
| événement | `invadersStart` | entrée | Commencer (accueil, fin) ou reprendre (pause). |
| événement | `invadersPause` | entrée | Mettre en pause une partie en cours. |
| événement | `invadersNew` | entrée | Une nouvelle partie, la partie en cours abandonnée. |
| événement | `invadersStateChanged` | sortie | `{state}` : `ready`, `playing`, `paused`, `over`. |
| événement | `gameEnded` | sortie | `{game: 'invaders', outcome, score, duration, at, device, details: {waves, kills, bosses}}`. |

## Méthodes

### get started

Une partie commencée et pas finie.

### get canReplay

En fin de partie : s'il est déjà possible de rejouer.

### steer(direction)

La direction du vaisseau (partie en cours).

| Paramètre | Type | Description |
| --- | --- | --- |
| `direction` | number | -1 (gauche), 0, 1 (droite). |

### update(dt)

Fait avancer la partie en cours.

| Paramètre | Type | Description |
| --- | --- | --- |
| `dt` | number | Le temps écoulé, en ms. |

**Renvoie** `string[]` Ce qui s'est passé : `shot` (un tir parti), puis les événements de `InvadersGame.step()`.
