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
- **La vue** (`game-stats`, route `#gam/gst/table`) : la période (tout, 12 mois, 30 jours ; menu de l'engrenage de
  la barre de la vue, `game-stats-settings`), puis des onglets :
  **Général** (une ligne par jeu : parties, gagnées, perdues, abandonnées, temps, dernière partie ; un clic ouvre
  l'onglet du jeu ; le temps de jeu par jour, en minutes) et un onglet par jeu, avec l'icône de sa brique (sur
  téléphone, l'icône seule) : sa catégorie (`groups` : le niveau et l'appareil au démineur…), le résumé, les dix
  meilleurs scores, les scores des dernières parties, les vingt dernières parties. Un jeu sans partie garde son
  onglet, statistiques grisées. Une partie plus longue que `maxDuration` (2 h par défaut) compte dans le nombre de
  parties, pas dans les temps ni les scores (« écartées »). Lue par `gameStats.rows(game)`, refaite à chaque
  `gameStatsChanged`.
- **« Mettre à jour toutes les informations »** (en-tête) : les parties qui attendent partent d'abord dans Drive
  (`sync`) ; une fois les copies locales oubliées, chaque onglet est relu dans Drive, et la vue avec (`forget`).

## Exports

| Nom | Type | Description |
| --- | --- | --- |
| `GAME_STATS` | const | Les jeux, par leur nom dans `gameEnded` (`game`) : `label` (nom affiché), `brick` (sa brique, pour l'icône), `better` (`low` : le plus petit score est le meilleur ; `high` : le plus grand), `unit` (du score), `columns` (les colonnes propres au jeu : `[clé de details, en-tête, valeurs en français]`), `groups` (les en-têtes qui font les catégories : on ne compare que des parties de la même catégorie), `maxDuration` (secondes ; au-delà, la partie est écartée des temps et des scores ; `MAX_DURATION` par défaut). Un jeu ajouté : une entrée. |
| `MAX_DURATION` | const | La durée au-delà de laquelle une partie est écartée des temps et des scores (secondes) : restée affichée. |
| `COMMON_COLUMNS` | const | Les colonnes communes à tous les jeux ; `Fin` est la clé. |
| `OUTCOMES` | const | Le résultat d'une partie, en français. |
| `DEVICES` | const | L'appareil, en français. |
| `statsColumns` | function | Les en-têtes de l'onglet d'un jeu : communs, du jeu, puis `Autres`. |
| `statsRow` | function | La ligne du tableur d'une fin de partie ; `null` si l'événement n'est pas valable (jeu inconnu, résultat inconnu, date ou durée absente). |
| `freeKey` | function | Une clé libre : la date de fin, ou suivie de `-2`, `-3`… si elle est déjà prise. |
| `GameStatsController` | class | Le contrôleur des statistiques : écrit chaque fin de partie dans l'onglet de son jeu. |
| `gameStats` | const | Le contrôleur des statistiques, créé à l'import (au démarrage de l'application). |
| `PERIODS` | const | Les périodes de la vue : leur nombre de jours (`all` : tout). |
| `periodRows` | function | Les lignes d'une période : celles finies depuis `days` jours (aujourd'hui compris). |
| `isLong` | function | Une partie restée affichée trop longtemps : écartée des temps et des scores. |
| `categoryOf` | function | La catégorie d'une partie : les valeurs de ses colonnes `groups`, jointes par ` · ` ; `''` pour un jeu sans catégorie. |
| `gameCategories` | function | Les catégories d'un jeu présentes dans ses lignes, dans l'ordre des valeurs du jeu (débutant, intermédiaire, expert…), puis des nombres (tailles), puis des textes. |
| `gameSummary` | function | Le résumé des parties d'un jeu : leur nombre par résultat, le temps de jeu (sans les parties écartées), le temps moyen d'une partie gagnée, le nombre de parties écartées, la dernière fin. |
| `scoredRows` | function | Les parties qui ont un score à comparer, de la plus ancienne à la plus récente : un score, pas écartées ; gagnées pour un jeu où le plus petit score est le meilleur (un temps, des essais), toutes sinon (les points d'une partie perdue). |
| `gameRecords` | function | Les meilleurs scores d'un jeu, dans le sens du jeu ; à score égal, la partie la plus courte, puis la plus ancienne. |
| `formatEnd` | function | Une fin de partie lisible : `07/12/2026 15:02`. |
| `formatTime` | function | Un temps de jeu lisible : `1:05`, `1:02:03`. |
| `formatScore` | function | Un score lisible, selon son unité : un temps (`1:05`), des essais (`4 essais`), des points (`12 340`). |
| `scoreBars` | function | Les barres des scores des dernières parties (les plus récentes à droite), un mois marqué à son changement. |
| `playBars` | function | Les barres du temps de jeu par jour, en minutes, tous jeux confondus (sans les parties écartées) : de la première partie à aujourd'hui (au plus `limit` jours), le premier de chaque mois marqué. |
| `GameStats` | class | Les statistiques des jeux (route `#gam/gst/table`) : la période, l'onglet Général, un onglet par jeu. |
| `GameStatsSettings` | class | Les réglages des statistiques, dans le menu de l'engrenage de la barre de la vue : la période. |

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

### periodRows()

Les lignes d'une période : celles finies depuis `days` jours (aujourd'hui compris).

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les lignes. |
| `period` | string | `all`, `year` ou `month`. |
| `today` | string | Aujourd'hui (`AAAA-MM-JJ`). |

**Renvoie** `object[]` 

### isLong()

Une partie restée affichée trop longtemps : écartée des temps et des scores.

| Paramètre | Type | Description |
| --- | --- | --- |
| `row` | object | La ligne. |
| `game` | string | Le jeu. |

**Renvoie** `boolean` 

### categoryOf()

La catégorie d'une partie : les valeurs de ses colonnes `groups`, jointes par ` · ` ; `''` pour un jeu sans
catégorie.

| Paramètre | Type | Description |
| --- | --- | --- |
| `row` | object | La ligne. |
| `game` | string | Le jeu. |

**Renvoie** `string` 

### gameCategories()

Les catégories d'un jeu présentes dans ses lignes, dans l'ordre des valeurs du jeu (débutant, intermédiaire,
expert…), puis des nombres (tailles), puis des textes.

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les lignes. |
| `game` | string | Le jeu. |

**Renvoie** `string[]` 

### gameSummary()

Le résumé des parties d'un jeu : leur nombre par résultat, le temps de jeu (sans les parties écartées), le temps
moyen d'une partie gagnée, le nombre de parties écartées, la dernière fin.

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les lignes. |
| `game` | string | Le jeu. |

**Renvoie** `{count: number, won: number, lost: number, abandoned: number, time: number, average: number, excluded: number, last: string}` 

### scoredRows()

Les parties qui ont un score à comparer, de la plus ancienne à la plus récente : un score, pas écartées ; gagnées
pour un jeu où le plus petit score est le meilleur (un temps, des essais), toutes sinon (les points d'une partie
perdue).

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les lignes. |
| `game` | string | Le jeu. |

**Renvoie** `object[]` 

### gameRecords()

Les meilleurs scores d'un jeu, dans le sens du jeu ; à score égal, la partie la plus courte, puis la plus ancienne.

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les lignes. |
| `game` | string | Le jeu. |
| `count` | number | Le nombre de scores. |

**Renvoie** `object[]` 

### formatEnd()

Une fin de partie lisible : `07/12/2026 15:02`.

| Paramètre | Type | Description |
| --- | --- | --- |
| `end` | string | La fin (`AAAA-MM-JJTHH:MM:SS`, peut-être suivie de `-2`). |

**Renvoie** `string` 

### formatTime()

Un temps de jeu lisible : `1:05`, `1:02:03`.

| Paramètre | Type | Description |
| --- | --- | --- |
| `seconds` | number | Les secondes. |

**Renvoie** `string` 

### formatScore()

Un score lisible, selon son unité : un temps (`1:05`), des essais (`4 essais`), des points (`12 340`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `score` | * | Le score. |
| `game` | string | Le jeu. |

**Renvoie** `string` 

### scoreBars()

Les barres des scores des dernières parties (les plus récentes à droite), un mois marqué à son changement.

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les lignes. |
| `game` | string | Le jeu. |
| `count` | number | Le nombre de parties. |

**Renvoie** `{value: number, label: string, title: string, mark?: string}[]` 

### playBars()

Les barres du temps de jeu par jour, en minutes, tous jeux confondus (sans les parties écartées) : de la première
partie à aujourd'hui (au plus `limit` jours), le premier de chaque mois marqué.

| Paramètre | Type | Description |
| --- | --- | --- |
| `rowsByGame` | Object<string, object[]> | Les lignes de chaque jeu. |
| `today` | string | Aujourd'hui. |
| `limit` | number | Le nombre de jours au plus. |

**Renvoie** `{value: number, label: string, title: string, mark?: string}[]` 

### GameStats

Les statistiques des jeux (route `#gam/gst/table`) : la période, l'onglet Général, un onglet par jeu.

### GameStatsSettings

Les réglages des statistiques, dans le menu de l'engrenage de la barre de la vue : la période.
