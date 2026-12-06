# AliensController

Classe `AliensController` hérite de `WController` · groupe `game-components` · source [`components/game-components/game-aliens.mjs`](../../components/game-components/game-aliens.mjs)

La partie d'Aliens : le modèle (`AliensGame`), son état, la fin et les statistiques. Créé à l'import du module
(`aliensController`) : la partie survit quand on quitte la vue, en pause ; elle est perdue au rechargement de la page.

- **États** : `ready` (l'accueil, avant la première partie), `playing`, `paused`, `over` (perdue).
- **Avancer** : la vue appelle `update(dt)` à chaque cycle de la boucle (pas d'événement par image) ; elle reçoit
  ce qui s'est passé (`landed`, `hit`, `plane`, `bonus`, `over`) pour les sons.
- **Viser, tirer** : `aim(x, y)`, `fire()`, appelés par la vue (souris, doigt).
- **Ordres** : `aliensStart` (commencer, recommencer après la fin, ou reprendre), `aliensPause`, `aliensNew` (une
  nouvelle partie : celle en cours est abandonnée).
- **Fin** : `gameEnded` pour les statistiques ; `lost` (une partie se termine toujours par la perte des vies), avec le
  score et la durée de jeu (le temps du jeu : il ne compte ni les pauses ni l'onglet masqué) ; `abandoned` pour une
  partie commencée remplacée par une autre.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `aliensStart` | entrée | Commencer (accueil, fin) ou reprendre (pause). |
| événement | `aliensPause` | entrée | Mettre en pause une partie en cours. |
| événement | `aliensNew` | entrée | Une nouvelle partie, la partie en cours abandonnée. |
| événement | `aliensStateChanged` | sortie | `{state}` : `ready`, `playing`, `paused`, `over`. |
| événement | `gameEnded` | sortie | `{game: 'aliens', outcome, score, duration, at, device, details: {kills, planesHit}}`. |

## Méthodes

### get started

Une partie commencée et pas finie.

### update(dt)

Fait avancer la partie en cours.

| Paramètre | Type | Description |
| --- | --- | --- |
| `dt` | number | Le temps écoulé, en ms. |

**Renvoie** `string[]` Ce qui s'est passé (voir `AliensGame.step()`).

### aim(x, y)

Oriente le canon (partie en cours).

### fire()

Tire (partie en cours) ; `true` si un boulet est parti.
