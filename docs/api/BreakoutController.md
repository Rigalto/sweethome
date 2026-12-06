# BreakoutController

Classe `BreakoutController` hérite de `WController` · groupe `game-components` · source [`components/game-components/game-breakout.mjs`](../../components/game-components/game-breakout.mjs)

La partie de casse-brique : le modèle (`BreakoutGame`), son état, la triche, la fin et les statistiques. Créé à
l'import du module (`breakoutController`) : la partie survit quand on quitte la vue, en pause ; elle est perdue au
rechargement de la page.

- **États** : `ready` (l'accueil), `playing`, `paused`, `over` (perdue).
- **Avancer** : la vue appelle `update(dt)` à chaque cycle de la boucle (pas d'événement par image) ; elle reçoit ce
  qui s'est passé (`launch`, puis les événements de `BreakoutGame.step()`) pour les bruitages.
- **Diriger** : `steer(direction)` (flèches, Q/D), `moveTo(x)` (souris, doigt), en partie seulement.
- **Ordres** : `breakoutFire` (lancer la balle pendant la partie ; sinon comme `breakoutStart` : c'est la touche
  `Espace` et le clic), `breakoutStart` (commencer, reprendre, rejouer), `breakoutPause`, `breakoutNew` (une
  nouvelle partie : celle en cours est abandonnée), `breakoutCheatLife` et `breakoutCheatLevel` (la triche, partie
  en cours ou en pause). En fin de partie, rejouer n'est possible qu'après `BREAKOUT_REPLAY_DELAY`.
- **Fin** : `gameEnded` pour les statistiques ; `lost` (une partie se termine toujours par une défaite), avec le
  score, la durée de jeu (le temps du jeu : il ne compte ni les pauses ni l'onglet masqué) et la triche ;
  `abandoned` pour une partie commencée remplacée par une autre.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `breakoutFire` | entrée | Lancer la balle (partie en cours), ou commencer, reprendre, rejouer. |
| événement | `breakoutStart` | entrée | Commencer (accueil, fin) ou reprendre (pause). |
| événement | `breakoutPause` | entrée | Mettre en pause une partie en cours. |
| événement | `breakoutNew` | entrée | Une nouvelle partie, la partie en cours abandonnée. |
| événement | `breakoutCheatLife` | entrée | Triche : une vie de plus. |
| événement | `breakoutCheatLevel` | entrée | Triche : le niveau suivant. |
| événement | `breakoutStateChanged` | sortie | `{state}` : `ready`, `playing`, `paused`, `over`. |
| événement | `breakoutCheated` | sortie | `{cheat}` : `life` ou `level` (pour l'image, en pause). |
| événement | `gameEnded` | sortie | `{game: 'breakout', outcome, score, duration, at, device, details: {level, bricks, cheated}}`. |

## Méthodes

### get started

Une partie commencée et pas finie.

### get canReplay

En fin de partie : s'il est déjà possible de rejouer.

### steer(direction)

La direction de la raquette (partie en cours).

| Paramètre | Type | Description |
| --- | --- | --- |
| `direction` | number | -1 (gauche), 0, 1 (droite). |

### moveTo(x)

Place la raquette sous un point (partie en cours).

| Paramètre | Type | Description |
| --- | --- | --- |
| `x` | number | L'abscisse du milieu de la raquette, en pixels logiques. |

### update(dt)

Fait avancer la partie en cours.

| Paramètre | Type | Description |
| --- | --- | --- |
| `dt` | number | Le temps écoulé, en ms. |

**Renvoie** `string[]` Ce qui s'est passé : `launch` (la balle lancée), puis les événements de `BreakoutGame.step()`.
