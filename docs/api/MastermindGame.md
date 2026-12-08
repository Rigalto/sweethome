# MastermindGame

Classe `MastermindGame` · groupe `game-components` · source [`components/game-components/game-mastermind.mjs`](../../components/game-components/game-mastermind.mjs)

Une partie de Mastermind : le secret, tiré au hasard selon les réglages, les essais (sans limite), la saisie de la
ligne en cours et son curseur. Aucun accès au DOM ni au bus : le modèle se teste seul (`tests/test-mastermind.mjs`).

- **Réglages** : ceux de la partie (`settings`), fixés à son début ; ils ne portent que sur le secret (un essai
  peut toujours répéter une couleur, même sans doubles).
- **Saisie** : une couleur par colonne (0 : vide). `place` pose une couleur sous le curseur, qui va à la case vide
  suivante ; `select` déplace le curseur ; `erase` vide la case du curseur, ou la précédente si elle est vide.
- **Essai** : la saisie complète (`submit`) ; il prend son résultat (`scoreCode`). La partie est gagnée quand tous
  les pions sont bien placés ; elle n'est jamais perdue : les essais s'ajoutent.

Le tirage utilise le générateur de Ricochet (`random`) : une graine (`random.seed(1)`) le rend prévisible.

```js
const game = new MastermindGame({columns: 4, colors: 6})
game.start(undefined, [1, 2, 3, 4])
for (const color of [1, 3, 5, 6]) { game.place(color) }
game.submit() // {ok: true, exact: 1, misplaced: 1}
```

## Méthodes

### constructor(settings)

| Paramètre | Type | Description |
| --- | --- | --- |
| `settings` | object | `{columns, colors, doubles}` (corrigés par `mastermindSettings`). |

### start(settings = this.settings, secret)

Commence une partie.

| Paramètre | Type | Description |
| --- | --- | --- |
| `settings` | object | Les réglages (par défaut, ceux de la partie précédente). |
| `secret` | number[] | Le secret (par défaut, tiré au hasard). |

### place(color)

Pose une couleur sous le curseur ; le curseur va à la case vide suivante (en revenant au début), ou reste sur la
dernière case si la ligne est pleine.

| Paramètre | Type | Description |
| --- | --- | --- |
| `color` | number | La couleur, de 1 au nombre de couleurs. |

**Renvoie** `boolean` Vrai si la saisie a changé.

### select(index)

Met le curseur sur une case de la ligne en cours.

| Paramètre | Type | Description |
| --- | --- | --- |
| `index` | number | La case. |

**Renvoie** `boolean` Vrai si le curseur a bougé.

### erase()

Vide la case du curseur ; si elle est vide, recule le curseur et vide la case.

**Renvoie** `boolean` Vrai si la saisie ou le curseur a changé.

### submit()

Propose la saisie.

**Renvoie** `{ok: boolean, reason?: string, exact?: number, misplaced?: number}` Refusée si incomplète
  (`incomplete`) ou après la fin (`ended`).
