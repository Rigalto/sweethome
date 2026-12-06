# DiceGrid

Classe `DiceGrid` · groupe `game-components` · source [`components/game-components/game-421.mjs`](../../components/game-components/game-421.mjs)

Une grille du jeu de 421 : des dés de valeur 4, 2 ou 1, les suites 4-2-1 à trouver et celles déjà trouvées. Aucun
accès au DOM ni au bus : le modèle se teste seul (`tests/test-421.mjs`).

- **Tirage** : chaque dé prend une face au hasard ; une grille qui a moins de `MIN_LINES` suites est retirée (en
  moyenne, une grille de 7 × 7 en a près de 9 ; une sur quarante environ est retirée).
- **Proposition** : un 4 puis un 1 ; elle est acceptée si une suite non encore trouvée va de l'un à l'autre.
- **Fin** : la partie est gagnée quand toutes les suites sont trouvées.

Le tirage utilise le générateur de Ricochet (`random`) : une graine (`random.seed(1)`) le rend prévisible.

```js
const grid = new DiceGrid()
grid.generate()
grid.propose(grid.lines[0].start, grid.lines[0].end) // {ok: true, line: {start, middle, end}}
```

## Méthodes

### constructor(size = DICE_SIZE)

| Paramètre | Type | Description |
| --- | --- | --- |
| `size` | number | Le côté de la grille. |

### generate(minLines = MIN_LINES)

Tire une nouvelle grille, avec au moins `minLines` suites.

| Paramètre | Type | Description |
| --- | --- | --- |
| `minLines` | number | Le nombre minimal de suites. |

### load(values, found = [])

Reprend une grille (une partie gardée, un test).

| Paramètre | Type | Description |
| --- | --- | --- |
| `values` | number[] | Les valeurs des dés, ligne par ligne. |
| `found` | Array<{start: number, end: number}> | Les suites déjà trouvées. |

**Renvoie** `boolean` `false` si les valeurs ou les suites ne conviennent pas (la grille ne change pas).

### lineOf(start, end)

La suite qui va du 4 `start` au 1 `end`, ou `null`.

### isFound(line)

`true` si la suite est trouvée.

### get foundLines

Les suites trouvées.

### get remaining

Le nombre de suites qui restent à trouver.

### get won

`true` quand toutes les suites sont trouvées.

### propose(start, end)

Propose une suite, d'un 4 à un 1.

| Paramètre | Type | Description |
| --- | --- | --- |
| `start` | number | La case du 4. |
| `end` | number | La case du 1. |

**Renvoie** `{ok: boolean, reason: string, line: object}` Acceptée : `line`, la suite trouvée ; refusée : `reason`
  (`not-four` : la première case n'est pas un 4, `not-one` : la seconde n'est pas un 1, `no-line` : pas de suite
  entre elles, `already` : la suite est déjà trouvée).
