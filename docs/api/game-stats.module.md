# game-stats

Module `game-stats` · groupe `game-components` · source [`components/game-components/game-stats.mjs`](../../components/game-components/game-stats.mjs)

Les statistiques des jeux (brique `gam-gst`) : chaque fin de partie, annoncée par un jeu (`gameEnded`), est écrite
dans un tableur de Google Drive ; la vue des statistiques (à venir) lit ce tableur.

- **Le tableur** : `SweetHome/data/gam/gst/statistiques`, un onglet par jeu (`wordle`, `421`, `sudoku`…), nommé par
  la clé du jeu dans `GAME_STATS`. Chaque onglet a les colonnes communes `Fin` (la clé : date et heure locales de la
  fin, à la seconde ; `-2`, `-3`… ajouté si deux parties finissent dans la même seconde), `Résultat` (gagnée, perdue,
  abandonnée), `Score` (vide sans score), `Durée` (secondes de jeu), `Appareil` (PC, téléphone) ; puis les colonnes
  du jeu (ses `details`, valeurs en français : niveaux, origines, oui/non) ; puis `Autres` (JSON des détails que
  `GAME_STATS` ne connaît pas encore : rien n'est perdu quand un jeu évolue avant cette brique). Les valeurs sont
  en français, pour travailler le tableur dans Google Drive.
- **Tout est gardé** : les parties trop longues (restées affichées des heures) seront écartées par la vue, pas ici.
- **Le contrôleur** (`gameStats`, créé à l'import ; importé au démarrage de l'application, il ne fait rien tant
  qu'aucune partie ne finit) : à la première partie d'un jeu, ouvre son onglet (copie locale du navigateur, puis
  Drive ; le tableur créé s'il n'existe pas, l'onglet ajouté s'il manque), puis y ajoute une ligne. Les écritures
  passent une à la fois (pas deux créations du tableur). Sans compte Google, les lignes attendent dans la copie
  locale (`DriveSheet`) ; à la connexion, les onglets qui ont des lignes en attente sont ouverts (et le tableur
  créé au besoin).
- **Pour la vue** : `GAME_STATS` (nom, brique pour l'icône, sens et unité du score, colonnes), `gameStats.rows(game)`
  (les lignes d'un jeu), et l'événement `gameStatsChanged {game}` après chaque partie écrite.

## Exports

| Nom | Type | Description |
| --- | --- | --- |
| `GAME_STATS` | const | Les jeux, par leur nom dans `gameEnded` (`game`) : `label` (nom affiché), `brick` (sa brique, pour l'icône), `better` (`low` : le plus petit score est le meilleur ; `high` : le plus grand), `unit` (du score), `columns` (les colonnes propres au jeu : `[clé de details, en-tête, valeurs en français]`). Un jeu ajouté : une entrée. |
| `COMMON_COLUMNS` | const | Les colonnes communes à tous les jeux ; `Fin` est la clé. |
| `OUTCOMES` | const | Le résultat d'une partie, en français. |
| `DEVICES` | const | L'appareil, en français. |
| `statsColumns` | function | Les en-têtes de l'onglet d'un jeu : communs, du jeu, puis `Autres`. |
| `statsRow` | function | La ligne du tableur d'une fin de partie ; `null` si l'événement n'est pas valable (jeu inconnu, résultat inconnu, date ou durée absente). |
| `freeKey` | function | Une clé libre : la date de fin, ou suivie de `-2`, `-3`… si elle est déjà prise. |
| `GameStatsController` | class | Le contrôleur des statistiques : écrit chaque fin de partie dans l'onglet de son jeu. |
| `gameStats` | const | Le contrôleur des statistiques, créé à l'import (au démarrage de l'application). |

## Détails

### statsColumns()

Les en-têtes de l'onglet d'un jeu : communs, du jeu, puis `Autres`.

| Paramètre | Type | Description |
| --- | --- | --- |
| `game` | string | Le nom du jeu. |

**Renvoie** `string[]` 

### statsRow()

La ligne du tableur d'une fin de partie ; `null` si l'événement n'est pas valable (jeu inconnu, résultat inconnu,
date ou durée absente).

| Paramètre | Type | Description |
| --- | --- | --- |
| `event` | object | `gameEnded` : `{game, outcome, score, duration, at, device, details}`. |

**Renvoie** `object|null` La ligne, ses clés sont les en-têtes.

### freeKey()

Une clé libre : la date de fin, ou suivie de `-2`, `-3`… si elle est déjà prise.

| Paramètre | Type | Description |
| --- | --- | --- |
| `at` | string | La date de fin. |
| `taken` | Set<string> | Les clés de l'onglet. |

**Renvoie** `string` 

### GameStatsController

Le contrôleur des statistiques : écrit chaque fin de partie dans l'onglet de son jeu.
