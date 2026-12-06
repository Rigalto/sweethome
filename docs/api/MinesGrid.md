# MinesGrid

Classe `MinesGrid` · groupe `game-components` · source [`components/game-components/game-mines.mjs`](../../components/game-components/game-mines.mjs)

Une grille du démineur : sa taille, ses bombes, les cases dévoilées et les drapeaux. Aucun accès au DOM ni au bus :
le modèle se teste seul (`tests/test-mines.mjs`). Les cases sont numérotées ligne par ligne :
`ligne * largeur + colonne`.

- **Bombes** : leur nombre est exact. Elles sont tirées au premier dévoilement, jamais sous la case dévoilée ni
  autour d'elle (s'il reste assez de place ; sinon, seulement pas sous elle) : le premier coup ouvre toujours une
  zone.
- **Dévoiler** (`reveal`) : une case sans bombe montre le nombre de bombes voisines ; une case à 0 dévoile ses
  voisines, de proche en proche. Un drapeau protège sa case : elle n'est dévoilée ni par un clic, ni par la cascade.
- **Drapeau** (`toggleFlag`) : sur une case cachée, posé ou retiré.
- **Ouverture rapide** (`chord`) : sur un chiffre dévoilé qui a autant de drapeaux voisins que de bombes voisines,
  dévoile ses autres voisines (un drapeau mal posé fait alors perdre).
- **Fin** : gagnée dès que toutes les cases sans bombe sont dévoilées (les bombes restantes reçoivent un drapeau) ;
  perdue quand une bombe est dévoilée : toutes les bombes apparaissent, et les drapeaux faux sont signalés. Après la
  fin, plus rien ne change.

Chaque action renvoie les cases qui changent, `[{index, value}]`, la valeur étant celle de `value(index)` :
`'-'` cachée, `'F'` drapeau, `0` à `8` dévoilée ; après une défaite, `'X'` la bombe qui a explosé, `'B'` une autre
bombe, `'W'` un drapeau faux (les drapeaux justes restent `'F'`).

Le tirage utilise le générateur de Ricochet (`random`) : une graine (`random.seed(1)`) le rend prévisible.

```js
const grid = new MinesGrid()
grid.init(9, 9, 10)
grid.reveal(40) // [{index: 40, value: 0}, …] : les bombes sont tirées, la partie commence
```

## Méthodes

### constructor(width = 9, height = 9, bombs = 10)

| Paramètre | Type | Description |
| --- | --- | --- |
| `width` | number | La largeur, en cases. |
| `height` | number | La hauteur, en cases. |
| `bombs` | number | Le nombre de bombes. |

### init(width, height, bombs)

Une grille neuve, toutes ses cases cachées ; les bombes seront tirées au premier dévoilement.

| Paramètre | Type | Description |
| --- | --- | --- |
| `width` | number | La largeur, en cases (au moins 1). |
| `height` | number | La hauteur, en cases (au moins 1). |
| `bombs` | number | Le nombre de bombes (au moins 1, et au moins une case sans bombe). |

**Renvoie** `boolean` `false` si une valeur ne convient pas (la grille ne change pas).

### get size

Le nombre de cases.

### get remaining

Les bombes moins les drapeaux posés (négatif s'il y a trop de drapeaux).

### get over

`true` quand la partie est gagnée ou perdue.

### value(index)

Ce que montre une case : `'-'` cachée, `'F'` drapeau, `0` à `8` dévoilée ; après une défaite, `'X'` la bombe qui
a explosé, `'B'` une autre bombe, `'W'` un drapeau faux.

| Paramètre | Type | Description |
| --- | --- | --- |
| `index` | number | La case. |

**Renvoie** `string|number` Sa valeur.

### reveal(index)

Dévoile une case cachée et sans drapeau ; la première tire les bombes.

| Paramètre | Type | Description |
| --- | --- | --- |
| `index` | number | La case. |

**Renvoie** `Array<{index: number, value: (string|number)}>` Les cases qui changent (vide si rien ne se passe).

### chord(index)

L'ouverture rapide : sur un chiffre dévoilé entouré d'autant de drapeaux que de bombes, dévoile ses autres
voisines.

| Paramètre | Type | Description |
| --- | --- | --- |
| `index` | number | La case du chiffre. |

**Renvoie** `Array<{index: number, value: (string|number)}>` Les cases qui changent (vide si rien ne se passe).

### toggleFlag(index)

Pose ou retire un drapeau sur une case cachée.

| Paramètre | Type | Description |
| --- | --- | --- |
| `index` | number | La case. |

**Renvoie** `Array<{index: number, value: string}>` La case, si elle change.

### serialize()

La grille, pour la garder (la session) : les listes de cases des bombes (vide avant le premier dévoilement), des
cases dévoilées et des drapeaux, et la bombe qui a explosé.

**Renvoie** `{width: number, height: number, bombs: number, mines: number[], revealed: number[], flagged: number[],
  exploded: (number|null)}` La grille.

### load({width, height, bombs, mines = [], revealed = [], flagged = [], exploded = null} = {})

Reprend une grille gardée (`serialize()`), ou une grille de test dont les bombes sont choisies ; l'état s'en
déduit.

| Paramètre | Type | Description |
| --- | --- | --- |
| `data` | object | La grille : `{width, height, bombs, mines, revealed, flagged, exploded}` ; `bombs` vaut par défaut le nombre de `mines`. |

**Renvoie** `boolean` `false` si la grille ne convient pas (la grille ne change pas).
