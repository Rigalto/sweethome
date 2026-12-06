# PuzzleBoard

Classe `PuzzleBoard` · groupe `game-components` · source [`components/game-components/game-puzzle.mjs`](../../components/game-components/game-puzzle.mjs)

La grille du puzzle : les morceaux posés (une case = un morceau, ou vide), le talon, les images terminées. Aucun
accès au DOM ni au bus : le modèle se teste seul (`tests/test-puzzle.mjs`). Les cases sont numérotées ligne par
ligne : `ligne * colonnes + colonne`.

- **Soudure** : un morceau est soudé à son voisin de droite s'il est un quart de gauche (0 ou 2) et que le voisin
  est le quart suivant de la même image ; à son voisin du dessous s'il est un quart du haut (0 ou 1) et que le
  voisin est le quart du dessous. Les soudures se déduisent des positions : rien n'est mémorisé.
- **Groupe** (`groupOf`) : les morceaux reliés par des soudures. Une image complète est un groupe de quatre.
- **Déplacement** (`move`) : le groupe du morceau pris se décale du morceau pris à la case visée. Les groupes qu'il
  recouvre doivent y être entiers (sinon ils seraient coupés) ; ils vont, entiers, dans les cases libérées : d'abord
  par l'échange simple (le décalage inverse), sinon à une autre place qui y tient. Pas de place : refus.
- **Image complète** : elle disparaît ; ses cases reçoivent des cartes du talon (`#fill`), tirées au hasard, mais
  la grille garde les quatre morceaux d'au moins une image, et une carte tirée ne se soude pas, si c'est possible.
  Si un remplissage forme une image complète (cas rare, quand la soudure n'a pas pu être évitée), elle disparaît à
  son tour.
- **Donne** (`deal`) : la grille pleine, avec les quatre morceaux d'au moins une image, et aucune soudure ; le reste
  au talon.
- **Mélange** (`shuffle`) : les morceaux de la grille changent de case, sans soudure ; il sort d'une situation
  bloquée (deux L imbriqués en un bloc de 2 × 3, que plus aucun échange ne sépare).
- **Fin** : gagnée quand toutes les images ont disparu.

Chaque déplacement accepté renvoie ses étapes, dans l'ordre, pour que la vue puisse les animer :
`{type: 'move', moves: [{from, to, piece}]}`, puis pour chaque image complète `{type: 'clear', image, cells}` et
`{type: 'deal', cells: [{cell, piece}]}`.

Le tirage utilise le générateur de Ricochet (`random`) : une graine (`random.seed(1)`) le rend prévisible.

```js
const board = new PuzzleBoard()
board.deal(4, 4, 6)
board.move(5, 6) // {ok: true, steps: [{type: 'move', moves: […]}, …]}, ou {ok: false, reason}
```

## Méthodes

### get size

Le nombre de cases.

### get remaining

Le nombre d'images qui restent à faire.

### deal(rows, columns, images)

Une nouvelle donne.

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | number | Les lignes (au moins 2). |
| `columns` | number | Les colonnes (au moins 2). |
| `images` | number | Le nombre d'images : de quoi remplir la grille, au moins. |

**Renvoie** `boolean` `false` si une valeur ne convient pas (la grille ne change pas).

### pieceAt(cell)

Le morceau d'une case.

| Paramètre | Type | Description |
| --- | --- | --- |
| `cell` | number | La case. |

**Renvoie** `number` Le morceau, ou -1 (case vide, ou hors de la grille).

### sides(cell, cells = this.cells)

Les côtés soudés d'une case, pour la vue : la bordure y disparaît.

| Paramètre | Type | Description |
| --- | --- | --- |
| `cell` | number | La case. |
| `cells` | number[] | Une autre disposition des morceaux, de la taille de la grille (par défaut, celle de la grille) : celle que montre la vue pendant une animation, quand le modèle est déjà plus loin. |

**Renvoie** `{top: boolean, right: boolean, bottom: boolean, left: boolean}` Les côtés soudés.

### groupOf(cell)

Le groupe soudé d'une case : elle, et les cases qui lui sont reliées par des soudures.

| Paramètre | Type | Description |
| --- | --- | --- |
| `cell` | number | La case. |

**Renvoie** `number[]` Les cases, triées (vide pour une case vide).

### completable()

Les images dont les quatre morceaux sont sur la grille (pas forcément assemblés).

**Renvoie** `number[]` Les images.

### move(from, to)

Déplace le groupe d'un morceau : le morceau pris va dans la case visée, son groupe le suit ; les groupes recouverts
vont dans les cases libérées. Les images complètes disparaissent ensuite, et leurs cases sont remplies.

| Paramètre | Type | Description |
| --- | --- | --- |
| `from` | number | La case du morceau pris. |
| `to` | number | La case où il est déposé. |

**Renvoie** `{ok: boolean, reason: string, steps: object[]}` Accepté : `steps`, les étapes ; refusé : `reason`
  (`over` : partie finie ; `empty` : pas de morceau ; `same` : pas de déplacement ; `outside` : le groupe sortirait
  de la grille ; `cut` : un groupe recouvert serait coupé ; `blocked` : un groupe recouvert ne tient pas dans les
  cases libérées).

### shuffle()

Mélange les morceaux de la grille : ils changent de case (les mêmes cases restent occupées), et plus aucun n'est
soudé (sauf si le hasard ne le permet pas, dans une toute petite grille). Pour sortir d'une situation bloquée :
des groupes imbriqués qu'aucun échange ne peut plus séparer.

**Renvoie** `{ok: boolean, reason: string, steps: object[]}` Accepté : `steps`, les étapes (un `move` de tous les
  morceaux qui changent de case, puis les images complètes s'il s'en forme) ; refusé : `reason` (`over`).

### serialize()

La grille, pour la garder (la session).

**Renvoie** `{rows: number, columns: number, images: number, cells: number[], talon: number[], cleared: number[]}` La
  grille (`-1` : case vide).

### load({rows, columns, images, cells, talon = [], cleared = []} = {})

Reprend une grille gardée (`serialize()`), ou une grille de test : chaque morceau d'une image pas terminée est
une fois, sur la grille ou au talon ; ceux d'une image terminée n'y sont plus.

| Paramètre | Type | Description |
| --- | --- | --- |
| `data` | object | `{rows, columns, images, cells, talon, cleared}`. |

**Renvoie** `boolean` `false` si la grille ne convient pas (la grille ne change pas).
