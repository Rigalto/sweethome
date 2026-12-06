# GameSudokuLevel

Classe `GameSudokuLevel` hérite de `WComponent` · élément `<game-sudoku-level>` · groupe `game-components` · source [`components/game-components/game-sudoku.mjs`](../../components/game-components/game-sudoku.mjs)

Le choix du niveau d'une grille générée, dans le menu d'une action de l'en-tête du jeu « Sudoku » : un bouton par
niveau ; un clic émet `sudokuNewAsked {level}` (la vue demande confirmation si une partie est commencée), et ferme
le menu.

```html
<game-sudoku-level></game-sudoku-level>
```
