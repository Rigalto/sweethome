# SudokuSolver

Classe `SudokuSolver` · groupe `game-components` · source [`components/game-components/game-sudoku.mjs`](../../components/game-components/game-sudoku.mjs)

Un résolveur de sudoku qui raisonne comme un joueur : pas d'essai au hasard, seulement des techniques, par ordre de
difficulté (`SUDOKU_TECHNIQUES`). Il travaille sur sa propre copie des chiffres et des candidats (les chiffres encore
possibles de chaque case vide, un bit par chiffre).

- `next()` : l'étape suivante, celle de la technique la plus simple qui avance (pour l'indice) ;
- `apply(step)` : l'applique ;
- `solve()` : enchaîne les étapes jusqu'à la solution, ou jusqu'à ce qu'aucune technique n'avance ; une grille ainsi
  résolue a une solution unique.

Une étape : `{technique, unit, digits, cells, place, eliminate}` : la technique (`hs`, `ns`…), l'unité concernée
(0 à 26 ; -1 pour un X-Wing ou une case seule), les chiffres en jeu, les cases qui fondent le raisonnement, le
chiffre trouvé (`{cell, digit}`) ou `null`, et les candidats retirés (`[{cell, digit}]`).

```js
const result = new SudokuSolver(statement).solve() // {solved, valid, steps, hardest, level, values}
```

## Méthodes

### constructor(values, notes = null)

| Paramètre | Type | Description |
| --- | --- | --- |
| `values` | string\|ArrayLike<number> | Les chiffres de la grille (81 caractères, ou 81 nombres ; 0 : vide). |
| `notes` | ArrayLike<number> | Des candidats de départ (les notes du joueur, un bit par chiffre) ; par défaut, tous les chiffres qui ne sont pas déjà dans les voisines. |

### get complete

`true` si toutes les cases ont un chiffre.

### get valid

`false` si la grille est contradictoire : un chiffre répété dans une unité, une case vide sans candidat, ou un
chiffre qui n'a plus de place dans une unité.

### next()

L'étape suivante : celle de la technique la plus simple qui avance.

**Renvoie** `object|null` L'étape, ou `null` si aucune technique n'avance.

### find(id)

L'étape d'une technique donnée, si elle avance (l'assistant de résolution : une technique à la fois).

| Paramètre | Type | Description |
| --- | --- | --- |
| `id` | string | La technique (`hs`, `ns`, `pp`, `br`, `np`, `hp`, `nt`, `xw`). |

**Renvoie** `object|null` L'étape, ou `null`.

### apply(step)

Applique une étape : pose le chiffre trouvé (et le retire des candidats des voisines), retire les candidats.

| Paramètre | Type | Description |
| --- | --- | --- |
| `step` | object | L'étape. |

### solve(limit = 1000)

Résout autant que possible.

| Paramètre | Type | Description |
| --- | --- | --- |
| `limit` | number | Le nombre maximal d'étapes. |

**Renvoie** `{solved: boolean, valid: boolean, steps: object[], hardest: number, level: (string|null),
  values: string}` `solved` : la grille est entièrement résolue ; `hardest` : l'indice de la technique la plus
  difficile employée (-1 : aucune) ; `level` : le niveau correspondant.
