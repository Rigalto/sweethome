# AsteroidsController

Classe `AsteroidsController` hérite de `WController` · groupe `game-components` · source [`components/game-components/game-asteroids.mjs`](../../components/game-components/game-asteroids.mjs)

La partie d'Asteroids : le modèle (`AsteroidsGame`), son état, la fin et les statistiques. Créé à l'import du module
(`asteroidsController`) : la partie survit quand on quitte la vue, en pause ; elle est perdue au rechargement de la
page.

- **États** : `ready` (l'accueil : des astéroïdes flottent derrière le titre), `playing`, `paused`, `over` (perdue).
- **Avancer** : la vue appelle `update(dt)` à chaque cycle de la boucle (pas d'événement par image) ; à l'accueil,
  les astéroïdes dérivent ; en partie, elle reçoit ce qui s'est passé (`shot`, puis les événements de
  `AsteroidsGame.step()`) pour les bruitages.
- **Piloter** : `steer(rotation, thrust)`, appelé par la vue d'après les flèches tenues.
- **Ordres** : `asteroidsFire` (tirer pendant la partie ; sinon comme `asteroidsStart` : c'est la touche `Espace`),
  `asteroidsStart` (commencer, reprendre, rejouer), `asteroidsPause`, `asteroidsNew` (une nouvelle partie : celle en
  cours est abandonnée). En fin de partie, rejouer n'est possible qu'après `ASTEROIDS_REPLAY_DELAY`.
- **Fin** : `gameEnded` pour les statistiques ; `lost` (une partie se termine toujours par une défaite), avec le
  score et la durée de jeu (le temps du jeu : il ne compte ni les pauses ni l'onglet masqué) ; `abandoned` pour une
  partie commencée remplacée par une autre.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `asteroidsFire` | entrée | Tirer (partie en cours), ou commencer, reprendre, rejouer. |
| événement | `asteroidsStart` | entrée | Commencer (accueil, fin) ou reprendre (pause). |
| événement | `asteroidsPause` | entrée | Mettre en pause une partie en cours. |
| événement | `asteroidsNew` | entrée | Une nouvelle partie, la partie en cours abandonnée. |
| événement | `asteroidsStateChanged` | sortie | `{state}` : `ready`, `playing`, `paused`, `over`. |
| événement | `gameEnded` | sortie | `{game: 'asteroids', outcome, score, duration, at, device, details: {levels, asteroids, aliens}}`. |

## Méthodes

### get started

Une partie commencée et pas finie.

### get canReplay

En fin de partie : s'il est déjà possible de rejouer.

### steer(rotation, thrust)

Les commandes du vaisseau (partie en cours).

| Paramètre | Type | Description |
| --- | --- | --- |
| `rotation` | number | -1 (gauche), 0, 1 (droite). |
| `thrust` | boolean | La poussée. |

### update(dt)

Fait avancer l'accueil ou la partie en cours.

| Paramètre | Type | Description |
| --- | --- | --- |
| `dt` | number | Le temps écoulé, en ms. |

**Renvoie** `string[]` En partie, ce qui s'est passé : `shot` (un missile parti), puis les événements de
  `AsteroidsGame.step()`.
