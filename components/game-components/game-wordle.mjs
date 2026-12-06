import {Stopwatch, WComponent, WController, css, displayMode, keyboard, markdownToHtml, session} from 'ricochet/ricochet.mjs'
import {localDateTime, random} from 'ricochet/ricochet-utils.mjs'
import {viewWordleData} from '/components/game-components/game-wordle-data.mjs'
import '/components/view-components/view-shared.mjs'

// Le jeu de Wordle, en quatre parties (les mots sont dans game-wordle-data.mjs) :
// 1. le modèle de la partie (scoreGuess, WordleGame) : couleurs, saisie, propositions ; sans DOM ni bus ;
// 2. le contrôleur de la partie (WordleController, l'instance wordleController) : session, fin de partie ;
// 3. les textes de l'aide ;
// 4. la vue (<game-wordle>).

// ////////////////////////////////////////////
// Le modèle de la partie
// ////////////////////////////////////////////

/** La longueur des mots. */
export const WORDLE_LENGTH = 5
/** Le nombre d'essais d'une partie. */
export const WORDLE_ATTEMPTS = 6
// le rang des couleurs d'une touche du clavier : une touche ne descend jamais (vert > orange > gris > non essayée)
const RANK = {none: 0, not: 1, wrong: 2, ok: 3}

/**
 * Les couleurs d'une proposition : `ok` (bien placée), `wrong` (présente ailleurs), `not` (absente). Chaque lettre du
 * mot cherché ne sert qu'une fois : d'abord aux lettres bien placées, puis, de gauche à droite, aux lettres mal
 * placées ; une lettre en trop est absente.
 * @param {string} guess - La proposition, en majuscules.
 * @param {string} target - Le mot cherché, en majuscules, de même longueur.
 * @returns {string[]} Une couleur par lettre.
 *
 * ```js
 * scoreGuess('ERRER', 'TERRE') // ['wrong', 'wrong', 'ok', 'wrong', 'not'] : un seul R reste à placer
 * ```
 */
export const scoreGuess = (guess, target) => {
  const statuses = new Array(guess.length).fill('not')
  const left = {} // les lettres du mot cherché qui restent à placer, et leur nombre
  for (let i = 0; i < guess.length; i++) {
    if (guess[i] === target[i]) {
      statuses[i] = 'ok'
    } else {
      left[target[i]] = (left[target[i]] ?? 0) + 1
    }
  }
  for (let i = 0; i < guess.length; i++) {
    if (statuses[i] !== 'ok' && left[guess[i]] > 0) {
      statuses[i] = 'wrong'
      left[guess[i]] -= 1
    }
  }
  return statuses
}

/**
 * Une partie de Wordle : le mot cherché, tiré au hasard dans la liste des mots, les propositions, la saisie en cours et
 * la couleur de chaque touche du clavier. Aucun accès au DOM ni au bus : le modèle se teste seul
 * (`tests/test-wordle.mjs`).
 *
 * - **Saisie** : des lettres de A à Z, au plus `WORDLE_LENGTH` ; effacer la dernière, ou tout.
 * - **Proposition** : la saisie complète, et un mot de la liste ; elle prend ses couleurs (`scoreGuess`).
 * - **Fin** : gagnée quand une proposition est le mot cherché, perdue après `WORDLE_ATTEMPTS` propositions sans le
 *   trouver ; alors le mot est **révélé** (`revealed`), alors qu'une partie gagnée a un mot **trouvé**.
 * - **Clavier** : la couleur d'une touche ne fait que progresser : non essayée, absente, mal placée, bien placée.
 *
 * Le tirage utilise le générateur de Ricochet (`random`) : une graine (`random.seed(1)`) le rend prévisible.
 *
 * ```js
 * const game = new WordleGame(['CASER', 'CACAO', 'TERRE'])
 * game.start('CASER')
 * for (const letter of 'CACAO') { game.type(letter) }
 * game.submit() // {ok: true, statuses: ['ok', 'ok', 'not', 'not', 'not'], keys: {C: 'ok', A: 'ok', O: 'not'}}
 * ```
 */
export class WordleGame {
  /**
   * @param {string[]} words - Les mots possibles, en majuscules : le tirage et la vérification des propositions.
   */
  constructor (words) {
    this.words = words
    this.start()
  }

  /**
   * Une nouvelle partie.
   * @param {string} [target] - Le mot cherché ; par défaut, un mot de la liste tiré au hasard.
   */
  start (target = random.pick(this.words)) {
    this.target = target
    this.guesses = [] // {word, statuses}
    this.input = ''
    this.keys = {} // lettre → 'not', 'wrong' ou 'ok' (absente : non essayée)
  }

  /** `playing`, `won` ou `lost`. */
  get state () {
    if (this.guesses.at(-1)?.word === this.target) { return 'won' }
    return this.guesses.length >= WORDLE_ATTEMPTS ? 'lost' : 'playing'
  }

  /** Le mot cherché, une fois la partie perdue ; `null` sinon. */
  get revealed () { return this.state === 'lost' ? this.target : null }

  /** Le nombre d'essais qui restent. */
  get attemptsLeft () { return WORDLE_ATTEMPTS - this.guesses.length }

  /** La couleur d'une touche : `none`, `not`, `wrong` ou `ok`. */
  keyStatus (letter) { return this.keys[letter] ?? 'none' }

  /** `true` si le mot est dans la liste. */
  isWord (word) { return this.words.includes(word) }

  /**
   * Ajoute une lettre à la saisie (en majuscule), si la partie continue et que la saisie n'est pas complète.
   * @returns {boolean} `true` si la saisie a changé.
   */
  type (letter) {
    const upper = String(letter).toUpperCase()
    if (this.state !== 'playing' || this.input.length >= WORDLE_LENGTH || !/^[A-Z]$/.test(upper)) { return false }
    this.input += upper
    return true
  }

  /** Efface la dernière lettre de la saisie ; `true` si elle a changé. */
  erase () {
    if (this.input === '') { return false }
    this.input = this.input.slice(0, -1)
    return true
  }

  /** Vide la saisie ; `true` si elle a changé. */
  clear () {
    if (this.input === '') { return false }
    this.input = ''
    return true
  }

  /**
   * Propose la saisie.
   * @returns {{ok: boolean, reason: string, statuses: string[], keys: object}} Refusée : `ok` faux et `reason`
   *   (`over` : partie finie, `incomplete` : saisie incomplète, `unknown` : mot absent de la liste) ; acceptée : les
   *   couleurs de la proposition, et les touches dont la couleur change (`{lettre: couleur}`). La saisie est alors vidée.
   */
  submit () {
    if (this.state !== 'playing') { return {ok: false, reason: 'over'} }
    if (this.input.length < WORDLE_LENGTH) { return {ok: false, reason: 'incomplete'} }
    if (!this.isWord(this.input)) { return {ok: false, reason: 'unknown'} }
    const word = this.input
    const statuses = scoreGuess(word, this.target)
    this.guesses.push({word, statuses})
    this.input = ''
    const keys = {}
    for (let i = 0; i < word.length; i++) {
      const letter = word[i]
      if (RANK[statuses[i]] > RANK[this.keyStatus(letter)]) {
        this.keys[letter] = statuses[i]
        keys[letter] = statuses[i]
      }
    }
    return {ok: true, statuses, keys}
  }
}

// ////////////////////////////////////////////
// Le contrôleur de la partie
// ////////////////////////////////////////////

const SESSION_NAME = 'game-wordle' // la partie en cours, dans la session de Ricochet (sessionStorage)
const ENCYCLOPEDIA_ITEM = 'modencyclopedia-term-$' // le terme du module « Encyclopédie », propre à la brique

/**
 * La partie de Wordle : le modèle (`WordleGame`), gardé dans la session, relié à la vue par des événements. Sans DOM :
 * la vue envoie des ordres, le contrôleur répond par des événements qui disent exactement ce qui change.
 *
 * Le contrôleur est créé à l'import du module (`wordleController`) : la partie survit quand on quitte la vue et qu'on
 * y revient. À l'affichage, la vue lit la partie (`game` : `guesses`, `input`, `keyStatus()`, `state`, `revealed`),
 * puis suit les événements.
 *
 * - **Partie en cours** : gardée dans la session de Ricochet (`session`, `sessionStorage`) après chaque action : le
 *   mot cherché, les propositions, la saisie et le temps de jeu. Un rechargement la reprend ; un nouvel onglet
 *   commence une nouvelle partie.
 * - **Temps de jeu** (`stopwatch`) : il part de la première lettre et ne compte que lorsque l'onglet est visible
 *   (`Stopwatch` de Ricochet) ; gardé dans la session quand l'onglet est caché.
 * - **Fin de partie** : gagnée (le mot est **trouvé**) ou perdue après six essais (le mot est **révélé**). Alors
 *   seulement, le mot va au module « Encyclopédie » (item `modencyclopedia-term-$`) : il ne peut pas servir à tricher.
 *   L'événement `gameEnded` annonce la fin de partie au futur module des statistiques.
 * - **Valider après la fin** : commence une nouvelle partie (la touche `Entrée` enchaîne les parties).
 *
 * @item {out} modencyclopedia-term-$ - Le mot cherché, en fin de partie.
 * @listens wordleLetter - `{letter}` (ou `{key}`, une touche du clavier : `a`, `Shift-A`) : une lettre de plus.
 * @listens wordleErase - Efface la dernière lettre de la saisie.
 * @listens wordleClear - Vide la saisie.
 * @listens wordleSubmit - Propose la saisie ; après la fin, une nouvelle partie.
 * @listens wordleNew - Une nouvelle partie.
 * @fires wordleStarted - Une nouvelle partie : la vue repart de zéro.
 * @fires wordleInput - `{cells}` : les cases de la saisie qui changent, `[{index, letter}]` (`''` : vide).
 * @fires wordleGuess - `{row, word, statuses}` : une proposition acceptée, à la ligne `row` (de 0 à 5).
 * @fires wordleKeys - `{keys}` : les touches du clavier dont la couleur change, `{lettre: couleur}`.
 * @fires wordleRejected - `{reason, word}` : la saisie est refusée (`incomplete`, `unknown`).
 * @fires wordleEnded - `{state, word}` : fin de partie, `won` (mot trouvé) ou `lost` (mot révélé).
 * @fires gameEnded - `{game: 'wordle', outcome, score, duration, at, device, details: {word}}` : pour les
 *   statistiques ; `outcome` : `won`, `lost`, ou `abandoned` (une nouvelle partie demandée pendant une partie
 *   commencée, une lettre tapée ; l'interface ne le permet pas aujourd'hui) ; le score est le nombre d'essais d'une
 *   partie gagnée, `null` sinon ; `device` : `pc` ou `phone`.
 */
export class WordleController extends WController {
  /**
   * @param {string[]} [words] - Les mots possibles (par défaut, la liste du jeu).
   */
  constructor (words = viewWordleData) {
    super()
    this.game = new WordleGame(words)
    // le temps de jeu, depuis la première lettre, onglet visible seulement ; gardé dans la session quand l'onglet est
    // caché
    this.stopwatch = new Stopwatch({onPause: () => this.#persist()})
    this.#restore()
    this.#persist()
    this.listen(['wordleLetter', 'wordleErase', 'wordleClear', 'wordleSubmit', 'wordleNew'])
  }

  wordleLetterDispatched ({letter, key} = {}) {
    const before = this.game.input
    if (!this.game.type(String(letter ?? key ?? '').slice(-1))) { return }
    this.stopwatch.start()
    this.#input(before)
  }

  wordleEraseDispatched () {
    const before = this.game.input
    if (this.game.erase()) { this.#input(before) }
  }

  wordleClearDispatched () {
    const before = this.game.input
    if (this.game.clear()) { this.#input(before) }
  }

  wordleNewDispatched () {
    // une partie commencée et pas finie : abandonnée (le mot ne va pas à l'Encyclopédie)
    if (this.game.state === 'playing' && this.stopwatch.running) { this.#stats('abandoned') }
    this.game.start()
    this.stopwatch.reset()
    this.#persist()
    this.emit('wordleStarted')
  }

  wordleSubmitDispatched () {
    if (this.game.state !== 'playing') {
      this.wordleNewDispatched()
      return
    }
    const before = this.game.input
    const result = this.game.submit()
    if (!result.ok) {
      this.emit('wordleRejected', {reason: result.reason, word: before})
      return
    }
    this.emit('wordleGuess', {row: this.game.guesses.length - 1, word: before, statuses: result.statuses})
    if (Object.keys(result.keys).length !== 0) { this.emit('wordleKeys', {keys: result.keys}) }
    this.#input(before)
    const state = this.game.state
    if (state !== 'playing') { this.#end(state) }
    this.#persist()
  }

  // la fin de partie : le mot à l'Encyclopédie, la vue, les statistiques
  #end (state) {
    const word = this.game.target
    this.setItem(ENCYCLOPEDIA_ITEM, word.toLowerCase())
    this.stopwatch.stop()
    this.emit('wordleEnded', {state, word})
    this.#stats(state)
  }

  // la fin de partie, pour les statistiques : gagnée, perdue ou abandonnée
  #stats (outcome) {
    const now = Date.now()
    this.emit('gameEnded', {
      game: 'wordle',
      outcome,
      score: outcome === 'won' ? this.game.guesses.length : null,
      duration: Math.round(this.stopwatch.elapsed / 1000),
      at: localDateTime(new Date(now)),
      device: displayMode, // 'pc' ou 'phone'
      details: {word: this.game.target}
    })
  }

  // les cases de la saisie qui changent
  #input (before) {
    const after = this.game.input
    const cells = []
    for (let index = 0; index < WORDLE_LENGTH; index++) {
      const letter = after[index] ?? ''
      if (letter !== (before[index] ?? '')) { cells.push({index, letter}) }
    }
    if (cells.length !== 0) { this.emit('wordleInput', {cells}) }
    this.#persist()
  }

  // la partie en cours, reprise de la session si elle y est et qu'elle est lisible : les propositions sont rejouées
  #restore () {
    const saved = session.get(SESSION_NAME, null)
    const {target, guesses, input, elapsed, running} = saved ?? {}
    if (typeof target !== 'string' || !this.game.isWord(target) || !Array.isArray(guesses)) { return }
    const game = new WordleGame(this.game.words)
    game.start(target)
    for (const word of guesses.slice(0, WORDLE_ATTEMPTS)) {
      game.clear()
      for (const letter of String(word)) { game.type(letter) }
      if (!game.submit().ok) { return }
    }
    game.clear()
    for (const letter of String(input ?? '')) { game.type(letter) }
    this.game = game
    this.stopwatch.reset(elapsed)
    if (running === true && game.state === 'playing') { this.stopwatch.start() }
  }

  // la partie en cours, dans la session
  #persist () {
    session.set(SESSION_NAME, {
      target: this.game.target,
      guesses: this.game.guesses.map(guess => guess.word),
      input: this.game.input,
      elapsed: this.stopwatch.elapsed,
      running: this.stopwatch.running
    })
  }
}

/** La partie de Wordle, créée à l'import. */
export const wordleController = new WordleController()

// ////////////////////////////////////////////
// Les textes de l'aide (Markdown de Ricochet)
// ////////////////////////////////////////////

/** Premier onglet de l'aide : la règle du jeu et les conseils. */
const WORDLE_RULES = `
### La règle

Trouver un mot de **cinq lettres** en **six essais** au plus. Chaque essai est un mot de cinq lettres autorisé au
Scrabble ; ses lettres prennent une couleur :

| Couleur | Sens |
| --- | --- |
| vert | la lettre est dans le mot, à cette place |
| orange | la lettre est dans le mot, mais à une autre place |
| gris | la lettre n'est pas dans le mot (ou pas une fois de plus) |

Une lettre n'est colorée qu'autant de fois qu'elle figure dans le mot : si le mot cherché n'a qu'un R et que l'essai
en a deux, l'un des deux est gris. Le clavier garde la meilleure couleur de chaque lettre.

### Les conseils

- **Commencer par des lettres fréquentes** : E, A, S, I, R, O, T, U sont les plus fréquentes de la liste. AIRES,
  TARES ou ROUTE sont de bons premiers essais.
- **Varier les lettres** au deuxième essai, plutôt que de rejouer les lettres grises : NUITS, LOUPE ou CORPS
  apportent des lettres nouvelles.
- **Placer les orange** : une lettre orange n'est pas à cette place ; l'essayer ailleurs.
- **Penser aux lettres doubles** : un mot peut avoir deux fois la même lettre (TERRE, ABBES).
- **Les mots rares** sont permis : la liste est celle du Scrabble. C'est un bon entraînement : l'Encyclopédie donne
  leur sens en fin de partie.
`

/** Second onglet de l'aide : le mode d'emploi du Wordle de SweetHome. */
const WORDLE_GUIDE = `
### Jouer

- Taper les lettres au clavier, ou cliquer sur le clavier de l'écran.
- **Entrée** propose le mot. Un mot incomplet ou absent de la liste est refusé (la ligne tremble, un message le dit) :
  l'essai ne compte pas.
- La partie est gagnée quand le mot est **trouvé** ; elle est perdue après six essais, et le mot est alors
  **révélé**.
- En fin de partie, le bouton « Nouveau mot » ou la touche **Entrée** commence une autre partie.
- La partie en cours est gardée tant que l'onglet est ouvert : un rechargement de la page la reprend.

### Le clavier

| Touche | Action |
| --- | --- |
| \`A\` à \`Z\` | ajouter une lettre |
| \`⌫\` | effacer la dernière lettre |
| \`Échap\` | effacer toutes les lettres |
| \`Entrée\` | proposer le mot ; en fin de partie, un nouveau mot |
| \`F1\` | cette aide |

### L'Encyclopédie et le Scrabble

En fin de partie, gagnée ou perdue, le mot est recopié dans le module **Encyclopédie** : un clic sur un site (le
dictionnaire du Scrabble, par exemple) donne son sens. Pas avant : l'Encyclopédie ne peut pas servir à trouver le mot.
Ce Wordle sert ainsi d'entraînement au Scrabble : les mots tirés sont tous ceux de cinq lettres de la liste du Scrabble,
rares compris.
`

// ////////////////////////////////////////////
// La vue
// ////////////////////////////////////////////

const KEYBOARD = ['AZERTYUIOP', 'QSDFGHJKLM', '<WXCVBN>'] // '<' : effacer, '>' : proposer
const STATUS_TITLE = {none: 'Lettre pas encore essayée', not: 'Lettre absente', wrong: 'Lettre mal placée', ok: 'Lettre bien placée'}
const REJECTED = {incomplete: 'Il manque des lettres.', unknown: 'Ce mot n\'est pas dans la liste.'}
const MESSAGE_ID = 'wordle-message' // l'effacement du message d'un refus
// la ligne qui tremble quand un essai est refusé
const SHAKE = ['0', '-.4rem', '.4rem', '-.4rem', '.4rem', '0'].map(x => ({transform: `translateX(${x})`}))

// les touches du jeu : les lettres, effacer, vider, proposer
const KEYS = [
  {key: /^(Shift-)?[a-zA-Z]$/, action: {event: 'wordleLetter'}},
  {key: 'Backspace', action: {event: 'wordleErase'}},
  {key: 'Escape', action: {event: 'wordleClear'}},
  {key: 'Enter', action: {event: 'wordleSubmit'}},
  {key: 'F1', action: {event: 'gameHelp'}}
]

css(`
game-wordle {
  /* les couleurs des lettres, de jour et de nuit */
  --wrd-ok: light-dark(oklch(62% .15 145), oklch(52% .13 145));
  --wrd-wrong: light-dark(oklch(74% .15 70), oklch(62% .14 70));
  --wrd-not: light-dark(oklch(62% .01 250), oklch(40% .01 250));
  --wrd-letter: oklch(99% .005 250);
  --wrd-tile: 3.4rem;
}
game-wordle .wrd-body { display: grid; grid-template-columns: max-content minmax(18rem, 1fr); align-items: start;
  gap: 2rem; padding: 1rem; }
game-wordle .wrd-board { display: grid; gap: .35rem; user-select: none; }
game-wordle .wrd-row { display: grid; grid-template-columns: repeat(5, var(--wrd-tile)); gap: .35rem; }
game-wordle .wrd-row > div {
  display: flex; align-items: center; justify-content: center; height: var(--wrd-tile); box-sizing: border-box;
  border: .15rem solid var(--rc-border); border-radius: .4rem; background: var(--rc-surface-raised);
  font-size: calc(var(--wrd-tile) * .5); font-weight: 700; color: var(--rc-text-strong);
}
game-wordle .wrd-row > div:not(:empty) { border-color: var(--rc-text-muted); }
game-wordle .wrd-row > div:is([status="ok"], [status="wrong"], [status="not"]) { border-color: transparent; color: var(--wrd-letter); }
game-wordle [status="ok"] { background: var(--wrd-ok) !important; }
game-wordle [status="wrong"] { background: var(--wrd-wrong) !important; }
game-wordle [status="not"] { background: var(--wrd-not) !important; }
/* la ligne de la saisie */
game-wordle .wrd-row.wrd-current > div { border-color: var(--rc-accent); }
game-wordle .wrd-side { display: grid; gap: 1rem; justify-items: start; }
game-wordle .wrd-keyboard { display: grid; gap: .35rem; user-select: none; }
game-wordle .wrd-keyboard > div { display: flex; gap: .3rem; }
game-wordle .wrd-keyboard button {
  min-width: 2.5rem; height: 3.2rem; padding: 0 .4rem; border: 1px solid var(--rc-border); border-radius: .4rem;
  background: var(--rc-surface-raised); color: var(--rc-text-strong); font: inherit; font-weight: 600; cursor: pointer;
}
game-wordle .wrd-keyboard button:is([status="ok"], [status="wrong"], [status="not"]) { border-color: transparent; color: var(--wrd-letter); }
@media (hover: hover) { game-wordle .wrd-keyboard button:hover { border-color: var(--rc-accent); } }
game-wordle .wrd-keyboard button.wrd-wide { min-width: 4.4rem; font-size: .85em; }
game-wordle .wrd-message { min-height: 1.5em; color: var(--rc-text-muted); }
game-wordle .wrd-message:empty { display: none; }
game-wordle .wrd-message.wrd-refused { color: var(--rc-danger); }
game-wordle .wrd-end { display: grid; gap: .6rem; justify-items: start; padding: .8rem 1rem; border-radius: .5rem; }
game-wordle .wrd-end[hidden] { display: none; }
game-wordle .wrd-end[state="won"] { background: color-mix(in oklch, var(--wrd-ok) 22%, var(--rc-surface)); }
game-wordle .wrd-end[state="lost"] { background: color-mix(in oklch, var(--wrd-not) 22%, var(--rc-surface)); }
game-wordle .wrd-end strong { letter-spacing: .12em; font-size: 1.2em; }
/* la fenêtre d'aide */
#wordle-help > dialog { width: min(46rem, calc(100vw - 2rem)); }
#wordle-help .wrd-help { max-height: min(32rem, 70vh); overflow-y: auto; padding: 0 .3rem; line-height: 1.45; }
#wordle-help .wrd-help h3 { margin: 1rem 0 .4rem; font-size: 1.05em; text-decoration: none; color: var(--rc-text-strong); }
#wordle-help .wrd-help :is(p, ul, ol) { margin: .4rem 0; }
#wordle-help .wrd-help table { border-collapse: collapse; margin: .4rem 0; }
#wordle-help .wrd-help :is(th, td) { padding: .25rem .6rem; border-bottom: 1px solid var(--rc-border); text-align: left;
  vertical-align: top; }
#wordle-help .wrd-help code { padding: 0 .25em; border-radius: .25em; background: var(--rc-surface); }
/* téléphone : la grille, puis le clavier, sur toute la largeur ; les cases à la taille de l'écran, les touches se
   partagent la ligne */
[display-mode="phone"] game-wordle .wrd-body { grid-template-columns: minmax(0, 1fr); gap: .8rem; padding: .6rem; }
[display-mode="phone"] game-wordle .wrd-board { width: min(100%, 18rem); justify-self: center; container-type: inline-size; }
[display-mode="phone"] game-wordle .wrd-row { grid-template-columns: repeat(5, minmax(0, 1fr)); }
[display-mode="phone"] game-wordle .wrd-row > div { height: auto; aspect-ratio: 1; font-size: 9cqw; }
[display-mode="phone"] game-wordle .wrd-side { justify-items: stretch; }
[display-mode="phone"] game-wordle .wrd-keyboard > div { gap: .25rem; }
[display-mode="phone"] game-wordle .wrd-keyboard button { flex: 1 1 0; min-width: 0; height: 3rem; padding: 0;
  -webkit-tap-highlight-color: transparent; }
[display-mode="phone"] game-wordle .wrd-keyboard button.wrd-wide { flex-grow: 1.6; min-width: 0; }
[display-mode="phone"] game-wordle .wrd-message { text-align: center; }
[display-mode="phone"] game-wordle .wrd-end { justify-items: center; text-align: center; }
[display-mode="phone"] #wordle-help .wrd-help td:first-child { white-space: normal; }
`, {name: 'game-wordle'})

/**
 * Le jeu « Wordle » : la grille des essais, le clavier de l'écran et la fin de partie, reliés au contrôleur
 * `wordleController`.
 *
 * - **Grille** : six lignes de cinq cases, construites une fois ; les essais prennent leurs couleurs, la ligne de la
 *   saisie est encadrée. Un refus fait trembler la ligne et s'écrit dessous quelques secondes (pas de fenêtre).
 * - **Clavier de l'écran** (AZERTY) : les touches gardent la meilleure couleur de leur lettre ; un clic agit comme la
 *   touche du clavier, sans prendre le focus (sinon `Entrée` cliquerait la dernière touche cliquée).
 * - **Clavier** (touches de la vue) : lettres, `Retour arrière` (effacer), `Échap` (vider), `Entrée` (proposer ; après
 *   la fin, un nouveau mot).
 * - **Fin de partie** : gagnée, le mot **trouvé** et le nombre d'essais ; perdue, le mot **révélé** ; un bouton
 *   « Nouveau mot ».
 * - **Aide** : l'action `gameHelp` de l'en-tête, ou `F1` (touche de la vue), ouvre une fenêtre à deux onglets (la règle
 *   et les conseils, le mode d'emploi), remplie à sa première ouverture.
 *
 * **Téléphone** : la grille, puis le clavier de l'écran, sur toute la largeur ; les cases suivent la largeur de l'écran,
 * les touches se partagent chaque ligne ; l'aide reste visible dans l'en-tête.
 *
 * Les couleurs des lettres sont des variables de la vue (`--wrd-ok`, `--wrd-wrong`, `--wrd-not`), de jour et de nuit ;
 * le reste vient de la palette `view`.
 *
 * ```html
 * <game-wordle></game-wordle>
 * ```
 *
 * @listens wordleStarted - Une nouvelle partie : tout est refait.
 * @listens wordleInput - Des cases de la saisie changent.
 * @listens wordleGuess - Un essai accepté.
 * @listens wordleKeys - Des touches changent de couleur.
 * @listens wordleRejected - Un essai refusé.
 * @listens wordleEnded - La fin de partie.
 * @listens wordleMessageClear - (interne) L'effacement du message d'un refus, planifié.
 * @listens gameHelp - Ouvre l'aide (l'action de l'en-tête, ou `F1`).
 * @fires wordleLetter - `{letter}` : une touche du clavier de l'écran.
 * @fires wordleErase - La touche « effacer » de l'écran.
 * @fires wordleSubmit - La touche « Entrée » de l'écran, ou le bouton « Nouveau mot ».
 */
export class GameWordle extends WComponent {
  attach () {
    const rows = Array.from({length: WORDLE_ATTEMPTS}, () => `<div class="wrd-row">${'<div></div>'.repeat(WORDLE_LENGTH)}</div>`).join('')
    const key = letter => {
      if (letter === '<') { return '<button type="button" class="wrd-wide" data-event="wordleErase" title="Effacer la dernière lettre (⌫)">⌫</button>' }
      if (letter === '>') { return '<button type="button" class="wrd-wide" data-event="wordleSubmit" title="Proposer le mot (Entrée)">Entrée</button>' }
      return `<button type="button" data-key="${letter}" data-event="wordleLetter" data-param='{"letter": "${letter}"}'>${letter}</button>`
    }
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="wrd" label="Wordle" actions="gameHelp"></view-title>
        <div class="wrd-body">
          <div class="wrd-board">${rows}</div>
          <div class="wrd-side">
            <div class="wrd-keyboard">${KEYBOARD.map(line => `<div>${[...line].map(key).join('')}</div>`).join('')}</div>
            <div class="wrd-message" aria-live="polite"></div>
            <div class="wrd-end" hidden>
              <div name="text"></div>
              <rc-text-button data-event="wordleSubmit">Nouveau mot</rc-text-button>
            </div>
          </div>
        </div>
      </div>`)
    const element = this.element
    this.rows = [...element.querySelectorAll('.wrd-row')].map(row => [...row.children])
    this.elRows = [...element.querySelectorAll('.wrd-row')]
    this.elKeyboard = element.querySelector('.wrd-keyboard')
    this.keys = Object.fromEntries([...element.querySelectorAll('[data-key]')].map(button => [button.dataset.key, button]))
    this.elMessage = element.querySelector('.wrd-message')
    this.elEnd = element.querySelector('.wrd-end')
    this.elEndText = this.elEnd.querySelector('[name="text"]')
    this.elHelp = null
    this.#all()
    // le clavier de l'écran ne prend pas le focus : Entrée doit proposer le mot, pas recliquer la dernière touche
    this.observeDom(this.elKeyboard, 'mousedown', 'keyboardPressed')
    keyboard.setViewKeys(KEYS, this)
    this.listen(['wordleStarted', 'wordleInput', 'wordleGuess', 'wordleKeys', 'wordleRejected', 'wordleEnded',
      'wordleMessageClear', 'gameHelp'])
  }

  keyboardPressed (e) { e.preventDefault() }

  // toute la partie : à l'affichage et à chaque nouvelle partie
  #all () {
    const game = wordleController.game
    for (let row = 0; row < WORDLE_ATTEMPTS; row++) {
      const guess = game.guesses[row]
      this.rows[row].forEach((cell, i) => {
        cell.textContent = guess?.word[i] ?? ''
        this.#status(cell, guess?.statuses[i] ?? 'none')
      })
    }
    this.#current()
    for (const [letter, button] of Object.entries(this.keys)) { this.#status(button, game.keyStatus(letter)) }
    this.#message('')
    this.#end(game.state, game.target)
  }

  #status (element, status) {
    if ((element.getAttribute('status') ?? 'none') === status) { return }
    if (status === 'none') { element.removeAttribute('status') } else { element.setAttribute('status', status) }
    element.title = element.tagName === 'BUTTON' ? STATUS_TITLE[status] : (status === 'none' ? '' : STATUS_TITLE[status])
  }

  // la ligne de la saisie : la première ligne libre, pendant la partie
  #current () {
    const game = wordleController.game
    const row = game.state === 'playing' ? game.guesses.length : -1
    this.elRows.forEach((element, index) => element.classList.toggle('wrd-current', index === row))
    if (row !== -1) { this.rows[row].forEach((cell, i) => { cell.textContent = game.input[i] ?? '' }) }
  }

  #message (text, refused = false) {
    this.elMessage.textContent = text
    this.elMessage.classList.toggle('wrd-refused', refused)
  }

  #end (state, word) {
    this.elEnd.hidden = state === 'playing'
    if (state === 'playing') { return }
    this.elEnd.setAttribute('state', state)
    const count = wordleController.game.guesses.length
    this.elEndText.innerHTML = state === 'won'
      ? `Bravo, mot trouvé en ${count} essai${count > 1 ? 's' : ''} : <strong>${word}</strong>`
      : `Perdu. Le mot était : <strong>${word}</strong>`
  }

  wordleStartedDispatched () { this.#all() }

  wordleInputDispatched ({cells}) {
    const row = this.rows[wordleController.game.guesses.length]
    if (row === undefined) { return }
    for (const {index, letter} of cells) { row[index].textContent = letter }
  }

  wordleGuessDispatched ({row, word, statuses}) {
    this.rows[row].forEach((cell, i) => {
      cell.textContent = word[i]
      this.#status(cell, statuses[i])
    })
    this.#current()
    this.#message('')
  }

  wordleKeysDispatched ({keys}) { for (const [letter, status] of Object.entries(keys)) { this.#status(this.keys[letter], status) } }

  // un refus : la ligne tremble, le message s'efface au bout de trois secondes
  wordleRejectedDispatched ({reason}) {
    // l'animation de l'élément (Web Animations) : elle repart à chaque refus, même si la ligne tremblait encore
    this.elRows[wordleController.game.guesses.length]?.animate(SHAKE, {duration: 400})
    this.#message(REJECTED[reason] ?? 'Mot refusé.', true)
    this.schedule('wordleMessageClear', {}, 3000, {id: MESSAGE_ID, mode: 'restart'})
  }

  wordleMessageClearDispatched () { if (this.elMessage.classList.contains('wrd-refused')) { this.#message('') } }

  wordleEndedDispatched ({state, word}) {
    this.#current()
    this.#end(state, word)
  }

  // l'aide : une fenêtre modale à deux onglets, remplie à sa première ouverture
  gameHelpDispatched () {
    if (this.elHelp === null) {
      const tab = (value, label, icon, text) => `<rc-tab value="${value}" label="${label}" icon="${icon}"><div class="wrd-help">${markdownToHtml(text)}</div></rc-tab>`
      const help = document.createElement('div')
      this.elementInnerHTML(help, /* html */ `
        <rc-dialog id="wordle-help" label="Wordle : aide" closedby="any">
          <rc-tabs>
            ${tab('rules', 'Règle et conseils', 'graduationcap', WORDLE_RULES)}
            ${tab('guide', "Mode d'emploi", 'bookopen', WORDLE_GUIDE)}
          </rc-tabs>
          <footer><rc-text-button data-close="ok" default>Fermer</rc-text-button></footer>
        </rc-dialog>`)
      this.elHelp = help.firstElementChild
      this.element.append(this.elHelp)
    }
    this.elHelp.setAttribute('open', '')
  }
}
WComponent.define('game-wordle', GameWordle)
