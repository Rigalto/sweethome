# GameSudoku

Classe `GameSudoku` hérite de `WComponent` · élément `<game-sudoku>` · groupe `game-components` · source [`components/game-components/game-sudoku.mjs`](../../components/game-components/game-sudoku.mjs)

Le jeu « Sudoku » : la grille de la partie (le contrôleur `sudokuController`), le pavé, les couleurs, l'assistant,
les boutons des aides, le clavier et l'aide.

Deux modes, selon la route (la vue est remontée quand il change) :

- **La partie** (`#gam/sdk/table`, mode `sudoku`) : l'énoncé est verrouillé, le joueur remplit les autres cases.
- **La saisie de l'énoncé** (`#gam/sdk/table/edit`, mode `sudoku-edit`) : un brouillon, encadré de pointillés ; le
  valider commence une partie (retour au chemin de la partie), l'abandonner rend la partie d'avant.

- **En-tête** : `<view-title>` avec le niveau, et les actions (`viewActions`) : grille générée (le niveau dans un menu,
  `<game-sudoku-level>` ; confirmation si une partie est commencée), grille vide, sauvegarder, reprendre, copier,
  coller, modifier l'énoncé (sauf pour une grille générée), et l'aide (`F1`). Pendant la saisie : copier, coller,
  l'aide.
- **Grille** : construite une fois ; ensuite, seules les cases qui changent sont redessinées. Deux couches : la couleur
  du joueur (le fond, attribut `color`), et les états du jeu par-dessus, par le CSS (attributs `selected`, `peer`,
  `same`, `forbidden`, `given`, `conflict`, `hint`, `target`, `wrong`).
- **Choix des cases** : un clic choisit une case, `Maj` + clic en ajoute ou en retire une, glisser en choisit
  plusieurs ; les flèches déplacent la case choisie (avec `Maj`, étendent le choix).
- **Mise en évidence** : le chiffre de la case choisie, ou le dernier touché sur le pavé (ou au clavier), partout dans
  la grille, notes comprises ; les cases où il ne peut pas aller sont assombries (les cases remplies, et la ligne, la
  colonne et le carré de chaque case qui l'a) ; la ligne, la colonne et le carré de la case choisie sont teintés.
- **À droite** : le niveau et le temps (récrit chaque seconde), le pavé (le nombre de chaque chiffre encore à poser ;
  un chiffre complet est estompé), le mode chiffres ou notes, effacer, la palette (le blanc, six couleurs, et tout retirer), l'assistant (une
  technique précise), l'explication du dernier indice ; pendant la saisie, le texte de la saisie.
- **Boutons flottants**, à droite. La partie : annuler (`Ctrl-z`), indice (`I`), vérifier (`V`), notes automatiques
  (`A`). La saisie : abandonner (`Échap`), annuler (`Ctrl-z`), vider l'énoncé (`Ctrl-Suppr`), valider (`Ctrl-Entrée`).
- **Aide** : l'action `gameHelp` de l'en-tête, ou `F1`, ouvre une fenêtre modale (`rc-dialog`) à deux onglets.
- **Messages** : le résultat d'une vérification et les échecs, par `showAlert()`.
- **Téléphone** : une colonne ; la grille prend la largeur de l'écran ; le niveau et le temps au-dessus ; dessous,
  l'explication de l'indice, le pavé sur une ligne, les outils, les couleurs et l'assistant. Plusieurs cases se
  choisissent en glissant le doigt (la grille ne fait pas défiler la page : `touch-action: none`).

```html
<game-sudoku></game-sudoku>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `sudokuStarted` | entrée | La grille change entièrement : tout est redessiné. |
| événement | `sudokuCells` | entrée | Des cases changent ; les marques d'un indice ou d'une vérification s'effacent. |
| événement | `sudokuState` | entrée | Le mode, un coup à annuler, la génération. |
| événement | `sudokuGenerating` | entrée | L'avancement d'une génération. |
| événement | `sudokuHinted` | entrée | Un indice : l'explication, les cases du raisonnement et celles qui changent. |
| événement | `sudokuChecked` | entrée | Une vérification : le message, les chiffres faux soulignés. |
| événement | `sudokuMessage` | entrée | Un message. |
| événement | `sudokuEnded` | entrée | La fin : le temps, le message. |
| événement | `sudokuValidated` | entrée | L'énoncé est validé : retour au chemin de la partie. |
| événement | `sudokuEditRequested` | entrée | Un énoncé collé est refusé : chemin de la saisie. |
| événement | `sudokuKey` | entrée | (interne) Une touche du jeu : `{move, extend}`, `{digit, code}`, `{erase}`. |
| événement | `sudokuTick` | entrée | (interne) Le temps affiché. |
| événement | `sudokuNewAsked` | entrée | `{level}` : une grille générée, depuis le menu de l'en-tête ; confirmation si une partie est commencée. |
| événement | `sudokuNewConfirmed` | entrée | `{value}` : la réponse à la confirmation (`ok` : abandonner). |
| événement | `gameHelp` | entrée | Ouvre l'aide. |
| événement | `sudokuDigit` | sortie | `{cells, digit}` : le pavé ou une touche, dans les cases choisies. |
| événement | `sudokuErase` | sortie | `{cells}` : effacer. |
| événement | `sudokuColor` | sortie | `{cells, color}` : la palette. |
| événement | `sudokuNew` | sortie | `{level}` : après confirmation. |
