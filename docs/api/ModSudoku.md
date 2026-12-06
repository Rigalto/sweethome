# ModSudoku

Classe `ModSudoku` hérite de `WComponent` · élément `<mod-sudoku>` · groupe `mod-components` · source [`components/mod-components/mod-sudoku.mjs`](../../components/mod-components/mod-sudoku.mjs)

Le module « Sudoku » : les combinaisons de chiffres (1 à 9) qui atteignent une somme donnée avec un nombre de chiffres
donné, pour les cages des sudokus « killer ».

- **Somme** (1 à 45) et **longueur** (1 à 9) : items `modsudoku-sum` et `modsudoku-length`.
- **Exclus**, **inclus** : une rangée de 9 boutons chacune (items `modsudoku-exclude`, `modsudoku-include`, au format
  `yes|no|…`), et une icône qui les décoche tous ; un chiffre exclu ne figure dans aucune combinaison, un chiffre
  inclus figure dans toutes.
- **Doublons** : une case à cocher (item `modsudoku-duplicate`) ; cochée, un chiffre peut se répéter.
- **Combinaisons** : leur nombre, et la liste ; un clic sur une combinaison la marque ou la démarque (pour suivre
  celles qu'on a éliminées) ; les marques disparaissent quand la liste change.

Les combinaisons sont calculées par le composant (`sudokuCombinations`) : ce sont des résultats, pas des réglages
(l'ancien item `modsudoku-result` ne sert plus).

```html
<mod-container header="Sudoku" module="sudoku" content="mod-sudoku"></mod-container>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `modSudokuDigit` | entrée | `{list, digit}` : un chiffre cliqué dans une rangée. |
| item | `modsudoku-sum` | entrée | La somme. |
| item | `modsudoku-length` | entrée | Le nombre de chiffres. |
| item | `modsudoku-exclude` | entrée | Les chiffres exclus. |
| item | `modsudoku-include` | entrée | Les chiffres inclus. |
| item | `modsudoku-duplicate` | entrée | `yes` : doublons autorisés. |
