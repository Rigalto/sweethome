# Game421Controller

Classe `Game421Controller` hérite de `WController` · groupe `game-components` · source [`components/game-components/game-421.mjs`](../../components/game-components/game-421.mjs)

La partie de 421 : la grille (le modèle, `DiceGrid`), le 4 choisi, le temps de jeu et les erreurs, gardés
dans la session, reliés aux vues par des événements. Sans DOM : la vue envoie des ordres, le contrôleur répond par
des événements qui disent exactement ce qui change.

Le contrôleur est créé à l'import du module (`game421Controller`) : la partie survit quand on quitte la vue et qu'on
y revient. À l'affichage, la vue lit la partie (`grid` : `values`, `lines`, `foundLines`, `remaining` ; `selected`,
`inProgress`), puis suit les événements.

- **Choisir une suite** : un clic sur un 4 le choisit (un autre 4 prend sa place, le même le libère), puis un clic
  sur un 1 propose la suite (`g421Select`) ; ou bien un glisser du 4 au 1 (`g421Propose`). Une proposition sans
  suite est une erreur ; une suite déjà trouvée ne l'est pas.
- **Partie en cours** : gardée dans la session de Ricochet (`session`, `sessionStorage`) après chaque action : les
  dés, les suites trouvées, le temps de jeu, les erreurs. Un rechargement la reprend ; une partie gagnée n'est plus
  « en cours » (`inProgress`) : la suivante est une nouvelle grille.
- **Temps de jeu** (`stopwatch`, `duration`) : il part du premier coup (un 4 choisi, ou une suite proposée) et ne
  compte que lorsque l'onglet est visible (`Stopwatch` de Ricochet) ; gardé dans la session quand l'onglet est
  caché.
- **Fin** : toutes les suites trouvées ; `g421Won` pour la vue, `gameEnded` pour le futur module des statistiques
  (score : le temps de jeu, en secondes).

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `g421New` | entrée | Une nouvelle grille. |
| événement | `g421Select` | entrée | `{index}` : un clic sur un dé. |
| événement | `g421Propose` | entrée | `{start, end}` : une suite proposée d'un coup (un glisser du 4 au 1). |
| événement | `g421Started` | sortie | Une nouvelle grille : la vue repart de zéro. |
| événement | `g421Selected` | sortie | `{index, previous}` : le 4 choisi change (`null` : aucun). |
| événement | `g421Found` | sortie | `{line, found, total}` : une suite trouvée (`line` : `{start, middle, end}`). |
| événement | `g421Missed` | sortie | `{start, end, reason}` : une proposition refusée (`no-line` : erreur ; `already` : suite déjà trouvée ; `not-four`, `not-one` : ce ne sont pas un 4 et un 1). |
| événement | `g421Won` | sortie | `{duration, lines, errors}` : toutes les suites sont trouvées. |
| événement | `gameEnded` | sortie | `{game: '421', outcome, score, duration, at, device, details: {lines, found, errors}}` : pour les statistiques ; `won`, score : la durée en secondes ; `abandoned` (une nouvelle grille demandée pendant une partie commencée, un coup joué ; l'interface ne le permet pas aujourd'hui), score `null` ; `device` : `pc` ou `phone` ; `found` : les suites trouvées sur `lines`. |

## Méthodes

### get inProgress

`true` si une partie est commencée et pas encore gagnée.

### get duration

Le temps de jeu, en secondes (entières), depuis le premier coup ; onglet caché, il ne compte pas.
