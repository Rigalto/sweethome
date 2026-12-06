# WordleGame

Classe `WordleGame` · groupe `game-components` · source [`components/game-components/game-wordle.mjs`](../../components/game-components/game-wordle.mjs)

Une partie de Wordle : le mot cherché, tiré au hasard dans la liste des mots, les propositions, la saisie en cours et
la couleur de chaque touche du clavier. Aucun accès au DOM ni au bus : le modèle se teste seul
(`tests/test-wordle.mjs`).

- **Saisie** : des lettres de A à Z, au plus `WORDLE_LENGTH` ; effacer la dernière, ou tout.
- **Proposition** : la saisie complète, et un mot de la liste ; elle prend ses couleurs (`scoreGuess`).
- **Fin** : gagnée quand une proposition est le mot cherché, perdue après `WORDLE_ATTEMPTS` propositions sans le
  trouver ; alors le mot est **révélé** (`revealed`), alors qu'une partie gagnée a un mot **trouvé**.
- **Clavier** : la couleur d'une touche ne fait que progresser : non essayée, absente, mal placée, bien placée.

Le tirage utilise le générateur de Ricochet (`random`) : une graine (`random.seed(1)`) le rend prévisible.

```js
const game = new WordleGame(['CASER', 'CACAO', 'TERRE'])
game.start('CASER')
for (const letter of 'CACAO') { game.type(letter) }
game.submit() // {ok: true, statuses: ['ok', 'ok', 'not', 'not', 'not'], keys: {C: 'ok', A: 'ok', O: 'not'}}
```

## Méthodes

### constructor(words)

| Paramètre | Type | Description |
| --- | --- | --- |
| `words` | string[] | Les mots possibles, en majuscules : le tirage et la vérification des propositions. |

### get state

`playing`, `won` ou `lost`.

### get revealed

Le mot cherché, une fois la partie perdue ; `null` sinon.

### get attemptsLeft

Le nombre d'essais qui restent.

### keyStatus(letter)

La couleur d'une touche : `none`, `not`, `wrong` ou `ok`.

### isWord(word)

`true` si le mot est dans la liste.

### type(letter)

Ajoute une lettre à la saisie (en majuscule), si la partie continue et que la saisie n'est pas complète.

**Renvoie** `boolean` `true` si la saisie a changé.

### erase()

Efface la dernière lettre de la saisie ; `true` si elle a changé.

### clear()

Vide la saisie ; `true` si elle a changé.

### submit()

Propose la saisie.

**Renvoie** `{ok: boolean, reason: string, statuses: string[], keys: object}` Refusée : `ok` faux et `reason`
  (`over` : partie finie, `incomplete` : saisie incomplète, `unknown` : mot absent de la liste) ; acceptée : les
  couleurs de la proposition, et les touches dont la couleur change (`{lettre: couleur}`). La saisie est alors vidée.
