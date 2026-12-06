# WordleController

Classe `WordleController` hérite de `WController` · groupe `game-components` · source [`components/game-components/game-wordle.mjs`](../../components/game-components/game-wordle.mjs)

La partie de Wordle : le modèle (`WordleGame`), gardé dans la session, relié à la vue par des événements. Sans DOM :
la vue envoie des ordres, le contrôleur répond par des événements qui disent exactement ce qui change.

Le contrôleur est créé à l'import du module (`wordleController`) : la partie survit quand on quitte la vue et qu'on
y revient. À l'affichage, la vue lit la partie (`game` : `guesses`, `input`, `keyStatus()`, `state`, `revealed`),
puis suit les événements.

- **Partie en cours** : gardée dans la session de Ricochet (`session`, `sessionStorage`) après chaque action : le
  mot cherché, les propositions, la saisie et le temps de jeu. Un rechargement la reprend ; un nouvel onglet
  commence une nouvelle partie.
- **Temps de jeu** (`stopwatch`) : il part de la première lettre et ne compte que lorsque l'onglet est visible
  (`Stopwatch` de Ricochet) ; gardé dans la session quand l'onglet est caché.
- **Fin de partie** : gagnée (le mot est **trouvé**) ou perdue après six essais (le mot est **révélé**). Alors
  seulement, le mot va au module « Encyclopédie » (item `modencyclopedia-term-$`) : il ne peut pas servir à tricher.
  L'événement `gameEnded` annonce la fin de partie au futur module des statistiques.
- **Valider après la fin** : commence une nouvelle partie (la touche `Entrée` enchaîne les parties).

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `wordleLetter` | entrée | `{letter}` (ou `{key}`, une touche du clavier : `a`, `Shift-A`) : une lettre de plus. |
| événement | `wordleErase` | entrée | Efface la dernière lettre de la saisie. |
| événement | `wordleClear` | entrée | Vide la saisie. |
| événement | `wordleSubmit` | entrée | Propose la saisie ; après la fin, une nouvelle partie. |
| événement | `wordleNew` | entrée | Une nouvelle partie. |
| événement | `wordleStarted` | sortie | Une nouvelle partie : la vue repart de zéro. |
| événement | `wordleInput` | sortie | `{cells}` : les cases de la saisie qui changent, `[{index, letter}]` (`''` : vide). |
| événement | `wordleGuess` | sortie | `{row, word, statuses}` : une proposition acceptée, à la ligne `row` (de 0 à 5). |
| événement | `wordleKeys` | sortie | `{keys}` : les touches du clavier dont la couleur change, `{lettre: couleur}`. |
| événement | `wordleRejected` | sortie | `{reason, word}` : la saisie est refusée (`incomplete`, `unknown`). |
| événement | `wordleEnded` | sortie | `{state, word}` : fin de partie, `won` (mot trouvé) ou `lost` (mot révélé). |
| événement | `gameEnded` | sortie | `{game: 'wordle', outcome, score, duration, at, device, details: {word}}` : pour les statistiques ; `outcome` : `won`, `lost`, ou `abandoned` (une nouvelle partie demandée pendant une partie commencée, une lettre tapée ; l'interface ne le permet pas aujourd'hui) ; le score est le nombre d'essais d'une partie gagnée, `null` sinon ; `device` : `pc` ou `phone`. |
| item | `modencyclopedia-term-$` | sortie | Le mot cherché, en fin de partie. |

## Méthodes

### constructor(words = viewWordleData)

| Paramètre | Type | Description |
| --- | --- | --- |
| `words` | string[] | Les mots possibles (par défaut, la liste du jeu). |
