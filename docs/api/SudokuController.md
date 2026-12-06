# SudokuController

Classe `SudokuController` hérite de `WController` · groupe `game-components` · source [`components/game-components/game-sudoku.mjs`](../../components/game-components/game-sudoku.mjs)

La partie de sudoku : la grille (le modèle, `SudokuBoard`), sa solution, le mode de saisie, l'historique, la saisie
d'un énoncé, la génération, les aides et le temps, gardés dans la session, reliés aux vues par des événements. Sans
DOM : la vue garde la sélection et envoie des ordres qui nomment les cases (`cells`), le contrôleur répond par des
événements qui disent ce qui change.

Le contrôleur est créé à l'import du module (`sudokuController`) : la partie survit quand on quitte la vue.

- **Mode** (`sudokuMode`) : `digit` (les chiffres) ou `note` (les notes).
- **Chiffre** (`sudokuDigit {cells, digit}`) : en mode chiffre, le chiffre est posé dans les cases (retiré si toutes
  l'ont déjà) ; en mode note, la note est ajoutée (retirée si toutes l'ont déjà). Les cases de l'énoncé sont
  ignorées. Les notes des voisines se nettoient toutes seules (voir `SudokuBoard`).
- **Effacer** (`sudokuErase {cells}`), **couleur** (`sudokuColor {cells, color}`), **annuler** (`sudokuUndo`).
- **Nouvelle grille** (`sudokuNew {level}`) : le générateur avance par microtâches (`defer`), un paquet de pas à la
  fois (`GENERATE_BUDGET`) ; `sudokuGenerating` donne l'avancement, `sudokuStarted` la nouvelle partie.
- **Saisie de l'énoncé** : pendant que la route est en mode `sudoku-edit` (chemin `#gam/sdk/table/edit`), les
  chiffres vont dans un brouillon d'énoncé ; `sudokuValidate` en fait une partie s'il n'a pas de conflit et une
  seule solution ; quitter le chemin la referme sans valider.
- **Aides**, comptées pour les statistiques : l'**indice** (`sudokuHint` : les techniques s'enchaînent jusqu'au
  prochain chiffre trouvé, qui est posé ; la règle est expliquée et ses cases désignées ; si un chiffre posé est faux
  et que le raisonnement mène à une contradiction ou à un autre chiffre faux, l'indice le dit), la **vérification**
  (`sudokuCheck` : les chiffres du joueur qui diffèrent de la solution ; les conflits, eux, se voient toujours), les
  **notes automatiques** (`sudokuAutoNotes` : les notes de toutes les cases vides, d'après les chiffres posés), et
  l'**assistant** (`sudokuTechnique {id}` : une technique précise, appliquée sur les notes).
- **Sauvegarde** (`sudokuSave`, `sudokuLoad` : l'item `game-sudoku-saved`), **presse-papiers** (`sudokuCopy` :
  l'énoncé ; `sudokuPaste` : un énoncé, validé comme une saisie).
- **Temps de jeu** : il part du premier coup du joueur, onglet visible seulement (`Stopwatch`).
- **Fin** : la grille pleine et sans conflit ; `sudokuEnded`, et `gameEnded` pour les statistiques ; une partie
  commencée et remplacée par une autre est annoncée abandonnée.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `routeChanged` | entrée | Le mode `sudoku-edit` ouvre la saisie de l'énoncé ; un autre mode la referme sans valider. |
| événement | `sudokuDigit` | entrée | `{cells, digit}` : un chiffre (ou une note, selon le mode) dans les cases. |
| événement | `sudokuErase` | entrée | `{cells}` : les cases sont vidées (chiffre du joueur et notes). |
| événement | `sudokuMode` | entrée | `{mode}` : `digit` ou `note` ; sans `mode`, l'autre. |
| événement | `sudokuColor` | entrée | `{cells, color}` : la couleur des cases (0 : aucune). |
| événement | `sudokuColorsClear` | entrée | Toutes les couleurs sont retirées. |
| événement | `sudokuUndo` | entrée | Annule le dernier coup (de la partie, ou de la saisie). |
| événement | `sudokuNew` | entrée | `{level}` : une grille générée, `easy`, `medium` ou `hard`. |
| événement | `sudokuGenerateStep` | entrée | (interne) Un paquet de pas du générateur, en microtâche. |
| événement | `sudokuGenerateCancel` | entrée | La génération en cours est abandonnée. |
| événement | `sudokuBlank` | entrée | Une grille vide : la saisie s'ouvre (ou se vide) ; la vue va au chemin de la saisie. |
| événement | `sudokuValidate` | entrée | La saisie : le brouillon devient l'énoncé d'une nouvelle partie. |
| événement | `sudokuClear` | entrée | La saisie : le brouillon est vidé. |
| événement | `sudokuHint` | entrée | Un indice. |
| événement | `sudokuCheck` | entrée | Une vérification. |
| événement | `sudokuAutoNotes` | entrée | Les notes automatiques. |
| événement | `sudokuTechnique` | entrée | `{id}` : l'assistant, une technique précise. |
| événement | `sudokuSave` | entrée | La partie devient la grille sauvegardée. |
| événement | `sudokuLoad` | entrée | La grille sauvegardée devient la partie. |
| événement | `sudokuCopy` | entrée | L'énoncé (le brouillon pendant la saisie) dans le presse-papiers : neuf lignes de neuf chiffres (`0` : case vide). |
| événement | `sudokuPaste` | entrée | L'énoncé du presse-papiers. |
| événement | `sudokuStarted` | sortie | `{editing}` : la grille affichée change entièrement (nouvelle partie, entrée ou sortie de la saisie) ; la vue la relit. |
| événement | `sudokuCells` | sortie | `{cells}` : des cases changent (chiffre, notes, couleur) ; la vue les relit. |
| événement | `sudokuState` | sortie | `{mode, undoable, saved, generating}` : l'état des commandes. |
| événement | `sudokuGenerating` | sortie | `{level, attempt}` : la génération avance (tentative en cours). |
| événement | `sudokuHinted` | sortie | `{text, technique, cells, targets}` : un indice ou une étape de l'assistant : l'explication, les cases du raisonnement et les cases qui changent. |
| événement | `sudokuChecked` | sortie | `{ok, wrong, message}` : le résultat d'une vérification ; `wrong` : les cases fausses. |
| événement | `sudokuMessage` | sortie | `{message}` : un échec, un avertissement, une information. |
| événement | `sudokuValidated` | sortie | L'énoncé est validé : la partie commence (la vue revient au chemin du jeu). |
| événement | `sudokuEditRequested` | sortie | Un énoncé collé est refusé : il attend dans la saisie (la vue va au chemin de la saisie). |
| événement | `sudokuEnded` | sortie | `{duration}` : la grille est résolue. |
| événement | `gameEnded` | sortie | `{game: 'sudoku', outcome, score, duration, at, device, details: {level, origin, givens, hints, checks, autoNotes, assists}}` : pour les statistiques ; `won`, ou `abandoned` (une partie commencée remplacée par une autre) ; score : le temps de jeu en secondes d'une partie gagnée, `null` sinon ; `origin` : `generated` ou `statement` (saisi ou collé). |
| item | `game-sudoku-saved` | entrée | La grille sauvegardée (JSON : la grille, sa solution, son niveau, son origine). |
| item | `game-sudoku-generated` | sortie | `yes` si la partie vient d'une grille générée, `no` sinon. |

## Méthodes

### get editing

`true` pendant la saisie de l'énoncé.

### get shown

La grille affichée : le brouillon pendant la saisie, la partie sinon.

### get duration

Le temps de jeu, en secondes.

### get inProgress

Une partie commencée (le temps tourne) et pas finie : la remplacer l'abandonne.

### get generating

`true` pendant une génération.
