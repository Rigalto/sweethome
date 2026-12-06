# SudokuBoard

Classe `SudokuBoard` · groupe `game-components` · source [`components/game-components/game-sudoku.mjs`](../../components/game-components/game-sudoku.mjs)

Une grille de sudoku : l'énoncé (verrouillé), les chiffres du joueur, ses notes et ses couleurs. Aucun accès au DOM
ni au bus. Les cases sont numérotées ligne par ligne, de 0 à 80.

- **Énoncé** (`load`, `statement`) : 81 caractères, `1` à `9` ou `0` (`.` accepté) pour une case vide. Ses chiffres
  ne se modifient pas.
- **Chiffres du joueur** (`place`, `erase`) : sur les cases vides de l'énoncé.
- **Notes** (`toggleNote`) : les chiffres possibles d'une case vide (un bit par chiffre). Elles restent sous un
  chiffre posé et réapparaissent quand on l'efface.
- **Nettoyage automatique des notes** : poser un chiffre le retire des notes de ses 20 voisines, et la grille
  mémorise lesquelles ; effacer (ou changer) ce chiffre les remet, sauf dans une voisine qui voit encore ce chiffre
  posé ailleurs.
- **Couleurs** (`setColor`) : une couche à part, une couleur par case (0 : aucune), que le joueur pose pour
  s'aider ; ni le résolveur ni le générateur ne la voient.
- **Conflits** (`conflicts`) : les cases dont le chiffre se répète dans une ligne, une colonne ou un carré. C'est la
  seule erreur signalée : comparer à la solution serait tricher.
- **Fin** : `solved` quand la grille est pleine et sans conflit.

Chaque action renvoie les cases qui changent (à redessiner).

```js
const board = new SudokuBoard()
board.load('530070000600195000098000060800060003400803001700020006060000280000419005000080079')
board.place(2, 4) // [2, 3, 1, …] : la case 2 et les voisines dont une note a changé
```

## Méthodes

### clear()

Une grille vide : ni énoncé, ni chiffre, ni note, ni couleur.

### load(statement)

Un nouvel énoncé : les chiffres, notes et couleurs du joueur sont effacés.

| Paramètre | Type | Description |
| --- | --- | --- |
| `statement` | string | 81 caractères : `1` à `9`, `0` ou `.` pour une case vide (les blancs sont ignorés). |

**Renvoie** `boolean` `false` si l'énoncé est illisible (la grille ne change pas).

### get statement

L'énoncé, en 81 caractères (`0` : case vide).

### get values

Les chiffres de la grille (énoncé et joueur), en 81 caractères.

### value(cell)

Le chiffre d'une case, de l'énoncé ou du joueur.

| Paramètre | Type | Description |
| --- | --- | --- |
| `cell` | number | La case. |

**Renvoie** `number` Le chiffre, 0 si la case est vide.

### isGiven(cell)

`true` si le chiffre de la case vient de l'énoncé.

| Paramètre | Type | Description |
| --- | --- | --- |
| `cell` | number | La case. |

**Renvoie** `boolean` Une case de l'énoncé.

### setGiven(cell, digit)

Pose ou efface un chiffre de l'énoncé (la saisie d'un énoncé, case par case) ; le joueur n'a alors rien posé.

| Paramètre | Type | Description |
| --- | --- | --- |
| `cell` | number | La case. |
| `digit` | number | Le chiffre, de 1 à 9, ou 0 pour vider la case. |

**Renvoie** `number[]` La case, si elle change.

### notesOf(cell)

Les notes d'une case.

| Paramètre | Type | Description |
| --- | --- | --- |
| `cell` | number | La case. |

**Renvoie** `number[]` Les chiffres notés.

### place(cell, digit)

Pose un chiffre dans une case qui n'est pas de l'énoncé (remplace le précédent) ; il est retiré des notes des
voisines.

| Paramètre | Type | Description |
| --- | --- | --- |
| `cell` | number | La case. |
| `digit` | number | Le chiffre, de 1 à 9. |

**Renvoie** `number[]` Les cases qui changent (vide si rien ne change).

### erase(cell)

Efface le chiffre du joueur d'une case ; les notes qu'il avait retirées reviennent, sauf dans une voisine qui voit
encore ce chiffre posé ailleurs.

| Paramètre | Type | Description |
| --- | --- | --- |
| `cell` | number | La case. |

**Renvoie** `number[]` Les cases qui changent (vide si rien ne change).

### toggleNote(cell, digit)

Ajoute ou retire une note d'une case vide.

| Paramètre | Type | Description |
| --- | --- | --- |
| `cell` | number | La case. |
| `digit` | number | Le chiffre, de 1 à 9. |

**Renvoie** `number[]` La case, si elle change.

### setNotes(cell, digits)

Remplace toutes les notes d'une case vide.

| Paramètre | Type | Description |
| --- | --- | --- |
| `cell` | number | La case. |
| `digits` | number[] | Les chiffres notés. |

**Renvoie** `number[]` La case, si elle change.

### clearCell(cell)

Vide une case : son chiffre du joueur et ses notes.

| Paramètre | Type | Description |
| --- | --- | --- |
| `cell` | number | La case. |

**Renvoie** `number[]` Les cases qui changent.

### setColor(cell, color)

Colore une case (la couche du joueur).

| Paramètre | Type | Description |
| --- | --- | --- |
| `cell` | number | La case. |
| `color` | number | La couleur : 0 (aucune) à 9. |

**Renvoie** `number[]` La case, si elle change.

### conflicts()

Les cases en conflit : leur chiffre se répète dans leur ligne, leur colonne ou leur carré.

**Renvoie** `Set<number>` Les cases.

### counts()

Le nombre de fois que chaque chiffre est posé (énoncé et joueur).

**Renvoie** `number[]` Dix nombres : l'indice est le chiffre (l'indice 0 compte les cases vides).

### get complete

`true` quand toutes les cases ont un chiffre.

### get solved

`true` quand la grille est pleine et sans conflit : la partie est gagnée.

### serialize()

Toute la grille, pour la garder (la session, l'historique d'annulation).

**Renvoie** `{givens: string, digits: string, notes: number[], colors: string, cleared: number[][]}` La grille.

### restore({givens, digits, notes, colors, cleared} = {})

Reprend une grille gardée (`serialize()`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `data` | object | `{givens, digits, notes, colors, cleared}`. |

**Renvoie** `boolean` `false` si elle est illisible (la grille ne change pas).
