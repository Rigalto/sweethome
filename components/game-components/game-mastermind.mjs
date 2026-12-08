// Le jeu de Mastermind, en quatre parties :
// 1. le modèle de la partie (scoreCode, MastermindGame) : secret, saisie, essais ; sans DOM ni bus ;
// 2. le contrôleur de la partie (MastermindController, l'instance mastermindController) : réglages, session, fin ;
// 3. les textes de l'aide ;
// 4. la vue (<game-mastermind>, chemin #gam/mmd/table) et ses réglages (<game-mastermind-settings>, menu de
//    l'engrenage).

import {Stopwatch, WComponent, WController, css, displayMode, keyboard, markdownToHtml, session} from 'ricochet/ricochet.mjs'
import {localDateTime, random} from 'ricochet/ricochet-utils.mjs'
import '/components/view-components/view-shared.mjs'

// ////////////////////////////////////////////
// Le modèle de la partie
// ////////////////////////////////////////////

/**
 * Les couleurs des pions, de 1 à 8, fixes de jour comme de nuit : `name` (pour les infobulles), `color` (le pion),
 * `text` (son chiffre). Le chiffre distingue aussi les couleurs.
 */
export const MASTERMIND_COLORS = [
  {name: 'vert', color: 'oklch(80% .22 145)', text: '#fff'},
  {name: 'magenta', color: 'oklch(65% .27 325)', text: '#fff'},
  {name: 'bleu', color: 'oklch(58% .21 262)', text: '#fff'},
  {name: 'jaune', color: 'oklch(85% .17 88)', text: '#fff'},
  {name: 'rouge', color: 'oklch(55% .23 28)', text: '#fff'},
  {name: 'blanc', color: 'oklch(99% 0 0)', text: '#000'},
  {name: 'noir', color: 'oklch(12% 0 0)', text: '#fff'},
  {name: 'marron', color: 'oklch(64% .11 65)', text: '#fff'}
]

/** Les limites des réglages : le nombre de colonnes (pions du secret) et de couleurs. */
export const MASTERMIND_LIMITS = {columns: [4, 6], colors: [5, 8]}

/** Les réglages par défaut : quatre colonnes, six couleurs, sans doubles. */
export const MASTERMIND_DEFAULTS = {columns: 4, colors: 6, doubles: false}

const clamp = (value, [min, max], fallback) => {
  const number = Number.parseInt(value, 10)
  return Number.isNaN(number) ? fallback : Math.min(max, Math.max(min, number))
}

/**
 * Des réglages corrigés : colonnes et couleurs dans leurs limites (les valeurs par défaut si illisibles), doubles en
 * booléen (`true`, `'yes'`). Sans doubles, il faut au moins autant de couleurs que de colonnes : sinon les doubles
 * sont permis.
 * @param {object} [values] - `{columns, colors, doubles}`.
 * @returns {{columns: number, colors: number, doubles: boolean}}
 */
export const mastermindSettings = ({columns, colors, doubles} = {}) => {
  const settings = {
    columns: clamp(columns, MASTERMIND_LIMITS.columns, MASTERMIND_DEFAULTS.columns),
    colors: clamp(colors, MASTERMIND_LIMITS.colors, MASTERMIND_DEFAULTS.colors),
    doubles: doubles === true || doubles === 'yes'
  }
  if (settings.colors < settings.columns) { settings.doubles = true }
  return settings
}

/**
 * Le résultat d'un essai : les pions bien placés (`exact`), puis les pions de la bonne couleur mal placés
 * (`misplaced`). Chaque pion du secret ne compte qu'une fois : d'abord pour un pion bien placé, puis pour un mal
 * placé.
 * @param {number[]} guess - L'essai : une couleur (1 à 8) par colonne.
 * @param {number[]} secret - Le secret, de même longueur.
 * @returns {{exact: number, misplaced: number}}
 *
 * ```js
 * scoreCode([1, 1, 2, 3], [1, 2, 1, 1]) // {exact: 1, misplaced: 2}
 * ```
 */
export const scoreCode = (guess, secret) => {
  let exact = 0
  const left = {} // les couleurs du secret qui ne sont pas bien placées, et leur nombre
  const tried = {} // les couleurs de l'essai qui ne sont pas bien placées, et leur nombre
  for (let i = 0; i < secret.length; i++) {
    if (guess[i] === secret[i]) {
      exact++
    } else {
      left[secret[i]] = (left[secret[i]] ?? 0) + 1
      tried[guess[i]] = (tried[guess[i]] ?? 0) + 1
    }
  }
  let misplaced = 0
  for (const [color, count] of Object.entries(tried)) { misplaced += Math.min(count, left[color] ?? 0) }
  return {exact, misplaced}
}

/**
 * Une partie de Mastermind : le secret, tiré au hasard selon les réglages, les essais (sans limite), la saisie de la
 * ligne en cours et son curseur. Aucun accès au DOM ni au bus : le modèle se teste seul (`tests/test-mastermind.mjs`).
 *
 * - **Réglages** : ceux de la partie (`settings`), fixés à son début ; ils ne portent que sur le secret (un essai
 *   peut toujours répéter une couleur, même sans doubles).
 * - **Saisie** : une couleur par colonne (0 : vide). `place` pose une couleur sous le curseur, qui va à la case vide
 *   suivante ; `select` déplace le curseur ; `erase` vide la case du curseur, ou la précédente si elle est vide.
 * - **Essai** : la saisie complète (`submit`) ; il prend son résultat (`scoreCode`). La partie est gagnée quand tous
 *   les pions sont bien placés ; elle n'est jamais perdue : les essais s'ajoutent.
 *
 * Le tirage utilise le générateur de Ricochet (`random`) : une graine (`random.seed(1)`) le rend prévisible.
 *
 * ```js
 * const game = new MastermindGame({columns: 4, colors: 6})
 * game.start(undefined, [1, 2, 3, 4])
 * for (const color of [1, 3, 5, 6]) { game.place(color) }
 * game.submit() // {ok: true, exact: 1, misplaced: 1}
 * ```
 */
export class MastermindGame {
  /**
   * @param {object} [settings] - `{columns, colors, doubles}` (corrigés par `mastermindSettings`).
   */
  constructor (settings) { this.start(settings) }

  /**
   * Commence une partie.
   * @param {object} [settings] - Les réglages (par défaut, ceux de la partie précédente).
   * @param {number[]} [secret] - Le secret (par défaut, tiré au hasard).
   */
  start (settings = this.settings, secret) {
    this.settings = mastermindSettings(settings)
    const {columns, colors, doubles} = this.settings
    if (secret === undefined) {
      const pool = Array.from({length: colors}, (_, i) => i + 1)
      secret = doubles ? Array.from({length: columns}, () => random.pick(pool)) : random.shuffle(pool).slice(0, columns)
    }
    /** Le secret : une couleur (1 à `colors`) par colonne. */
    this.secret = [...secret]
    /** Les essais : `{code, exact, misplaced}`. */
    this.guesses = []
    /** La saisie de la ligne en cours : une couleur par colonne, 0 pour une case vide. */
    this.input = new Array(columns).fill(0)
    /** La case du curseur, dans la ligne en cours. */
    this.cursor = 0
    /** L'état : `playing` ou `won`. */
    this.state = 'playing'
  }

  /**
   * Pose une couleur sous le curseur ; le curseur va à la case vide suivante (en revenant au début), ou reste sur la
   * dernière case si la ligne est pleine.
   * @param {number} color - La couleur, de 1 au nombre de couleurs.
   * @returns {boolean} Vrai si la saisie a changé.
   */
  place (color) {
    color = Number(color)
    if (this.state !== 'playing' || !Number.isInteger(color) || color < 1 || color > this.settings.colors) { return false }
    this.input[this.cursor] = color
    const columns = this.input.length
    for (let step = 1; step <= columns; step++) {
      const index = (this.cursor + step) % columns
      if (this.input[index] === 0) {
        this.cursor = index
        return true
      }
    }
    this.cursor = Math.min(this.cursor + 1, columns - 1)
    return true
  }

  /**
   * Met le curseur sur une case de la ligne en cours.
   * @param {number} index - La case.
   * @returns {boolean} Vrai si le curseur a bougé.
   */
  select (index) {
    index = Number(index)
    if (this.state !== 'playing' || !Number.isInteger(index) || index < 0 || index >= this.input.length || index === this.cursor) { return false }
    this.cursor = index
    return true
  }

  /**
   * Vide la case du curseur ; si elle est vide, recule le curseur et vide la case.
   * @returns {boolean} Vrai si la saisie ou le curseur a changé.
   */
  erase () {
    if (this.state !== 'playing') { return false }
    if (this.input[this.cursor] === 0) {
      if (this.cursor === 0) { return false }
      this.cursor--
    }
    this.input[this.cursor] = 0
    return true
  }

  /**
   * Propose la saisie.
   * @returns {{ok: boolean, reason?: string, exact?: number, misplaced?: number}} Refusée si incomplète
   *   (`incomplete`) ou après la fin (`ended`).
   */
  submit () {
    if (this.state !== 'playing') { return {ok: false, reason: 'ended'} }
    if (this.input.includes(0)) { return {ok: false, reason: 'incomplete'} }
    const code = [...this.input]
    const {exact, misplaced} = scoreCode(code, this.secret)
    this.guesses.push({code, exact, misplaced})
    this.input.fill(0)
    this.cursor = 0
    if (exact === code.length) { this.state = 'won' }
    return {ok: true, exact, misplaced}
  }
}

// ////////////////////////////////////////////
// Le contrôleur de la partie
// ////////////////////////////////////////////

const SESSION_NAME = 'game-mastermind' // la partie en cours, dans la session de Ricochet (sessionStorage)

/** Les items des réglages : le nombre de colonnes, de couleurs, les doubles (`yes` ou `no`). */
export const MASTERMIND_ITEMS = {columns: 'game-mastermind-columns', colors: 'game-mastermind-colors', doubles: 'game-mastermind-doubles'}

/**
 * La partie de Mastermind : le modèle (`MastermindGame`), gardé dans la session, relié à la vue par des événements.
 * Sans DOM : la vue envoie des ordres, le contrôleur répond par des événements qui disent ce qui change.
 *
 * Le contrôleur est créé à l'import du module (`mastermindController`) : la partie survit quand on quitte la vue et
 * qu'on y revient. À l'affichage, la vue lit la partie (`game`), puis suit les événements.
 *
 * - **Réglages** (items `game-mastermind-columns`, `-colors`, `-doubles`, écrits par le menu de l'engrenage) : gardés
 *   (`settings`) et pris par la **prochaine** partie ; la partie en cours continue avec les siens.
 * - **Partie en cours** : gardée dans la session de Ricochet après chaque action : réglages, secret, essais, saisie,
 *   curseur et temps de jeu. Un rechargement la reprend ; un nouvel onglet commence une nouvelle partie.
 * - **Temps de jeu** (`stopwatch`) : il part de la première couleur posée et ne compte que lorsque l'onglet est visible.
 * - **Fin de partie** : gagnée quand tous les pions sont bien placés ; jamais perdue. Une nouvelle partie demandée
 *   pendant une partie commencée l'abandonne. `Entrée` après la fin commence une nouvelle partie.
 *
 * @item {in} game-mastermind-columns - Le nombre de colonnes (4 à 6) des prochaines parties.
 * @item {in} game-mastermind-colors - Le nombre de couleurs (5 à 8) des prochaines parties.
 * @item {in} game-mastermind-doubles - `yes` : le secret des prochaines parties peut répéter une couleur.
 * @listens mastermindColor - `{color}` (ou `{key}`, une touche du clavier : `1` à `8`) : une couleur posée sous le curseur.
 * @listens mastermindSelect - `{index}` : le curseur sur une case de la ligne en cours.
 * @listens mastermindMove - `{step}` : le curseur d'une case à gauche (-1) ou à droite (1).
 * @listens mastermindErase - Vide la case du curseur (ou la précédente).
 * @listens mastermindSubmit - Propose la saisie ; après la fin, une nouvelle partie.
 * @listens mastermindNew - Une nouvelle partie, avec les réglages en cours.
 * @fires mastermindStarted - Une nouvelle partie : la vue repart de zéro.
 * @fires mastermindInput - `{input, cursor}` : la saisie de la ligne en cours, et son curseur.
 * @fires mastermindGuess - `{row, code, exact, misplaced}` : un essai accepté, à la ligne `row` (de 0).
 * @fires mastermindRejected - `{reason}` : la saisie est refusée (`incomplete`).
 * @fires mastermindEnded - `{state, secret}` : la fin de partie (`won`).
 * @fires gameEnded - `{game: 'mastermind', outcome, score, duration, at, device, details: {columns, colors, doubles,
 *   attempts}}` : pour les statistiques ; `won` ou `abandoned` ; le score est le nombre d'essais d'une partie gagnée,
 *   `null` sinon ; `device` : `pc` ou `phone`.
 */
export class MastermindController extends WController {
  constructor () {
    super()
    /** Les réglages des prochaines parties (ceux des items). */
    this.settings = mastermindSettings()
    this.observeItems(Object.values(MASTERMIND_ITEMS))
    this.game = new MastermindGame(this.settings)
    // le temps de jeu, depuis la première couleur, onglet visible seulement ; gardé dans la session quand l'onglet
    // est caché
    this.stopwatch = new Stopwatch({onPause: () => this.#persist()})
    this.#restore()
    this.#persist()
    this.listen(['mastermindColor', 'mastermindSelect', 'mastermindMove', 'mastermindErase', 'mastermindSubmit', 'mastermindNew'])
  }

  itemsChanged (items) {
    this.settings = mastermindSettings({
      columns: items[MASTERMIND_ITEMS.columns],
      colors: items[MASTERMIND_ITEMS.colors],
      doubles: items[MASTERMIND_ITEMS.doubles]
    })
  }

  mastermindColorDispatched ({color, key} = {}) {
    if (!this.game.place(color ?? key)) { return }
    this.stopwatch.start()
    this.#input()
  }

  mastermindSelectDispatched ({index} = {}) { if (this.game.select(index)) { this.#input() } }

  mastermindMoveDispatched ({step} = {}) { if (this.game.select(this.game.cursor + Math.sign(Number(step) || 0))) { this.#input() } }

  mastermindEraseDispatched () { if (this.game.erase()) { this.#input() } }

  mastermindNewDispatched () {
    // une partie commencée et pas finie : abandonnée
    if (this.game.state === 'playing' && this.stopwatch.running) { this.#stats('abandoned') }
    this.game.start(this.settings)
    this.stopwatch.reset()
    this.#persist()
    this.emit('mastermindStarted')
  }

  mastermindSubmitDispatched () {
    if (this.game.state !== 'playing') {
      this.mastermindNewDispatched()
      return
    }
    const result = this.game.submit()
    if (!result.ok) {
      this.emit('mastermindRejected', {reason: result.reason})
      return
    }
    const guess = this.game.guesses.at(-1)
    this.emit('mastermindGuess', {row: this.game.guesses.length - 1, ...guess})
    this.#input()
    if (this.game.state === 'won') {
      this.stopwatch.stop()
      this.emit('mastermindEnded', {state: 'won', secret: this.game.secret})
      this.#stats('won')
    }
    this.#persist()
  }

  // la fin de partie, pour les statistiques : gagnée ou abandonnée
  #stats (outcome) {
    const {columns, colors, doubles} = this.game.settings
    this.emit('gameEnded', {
      game: 'mastermind',
      outcome,
      score: outcome === 'won' ? this.game.guesses.length : null,
      duration: Math.round(this.stopwatch.elapsed / 1000),
      at: localDateTime(new Date()),
      device: displayMode, // 'pc' ou 'phone'
      details: {columns, colors, doubles, attempts: this.game.guesses.length}
    })
  }

  #input () {
    this.emit('mastermindInput', {input: [...this.game.input], cursor: this.game.cursor})
    this.#persist()
  }

  // la partie en cours, reprise de la session si elle y est et qu'elle est lisible : les essais sont rejoués
  #restore () {
    const {settings, secret, guesses, input, cursor, elapsed, running} = session.get(SESSION_NAME, null) ?? {}
    if (typeof settings !== 'object' || settings === null || !Array.isArray(secret) || !Array.isArray(guesses)) { return }
    const game = new MastermindGame(settings)
    const {columns, colors} = game.settings
    const valid = code => Array.isArray(code) && code.length === columns && code.every(c => Number.isInteger(c) && c >= 1 && c <= colors)
    if (!valid(secret) || !guesses.every(valid)) { return }
    game.start(settings, secret)
    for (const code of guesses) {
      if (game.state !== 'playing') { return }
      code.forEach((color, index) => { game.select(index); game.place(color) })
      game.submit()
    }
    if (Array.isArray(input) && input.length === columns && game.state === 'playing') {
      input.forEach((color, index) => { if (Number.isInteger(color) && color >= 1 && color <= colors) { game.input[index] = color } })
      game.cursor = Number.isInteger(cursor) && cursor >= 0 && cursor < columns ? cursor : 0
    }
    this.game = game
    this.stopwatch.reset(elapsed)
    if (running === true && game.state === 'playing') { this.stopwatch.start() }
  }

  // la partie en cours, dans la session
  #persist () {
    session.set(SESSION_NAME, {
      settings: this.game.settings,
      secret: this.game.secret,
      guesses: this.game.guesses.map(guess => guess.code),
      input: this.game.input,
      cursor: this.game.cursor,
      elapsed: this.stopwatch.elapsed,
      running: this.stopwatch.running
    })
  }
}

/** La partie de Mastermind, créée à l'import. */
export const mastermindController = new MastermindController()

// ////////////////////////////////////////////
// Les textes de l'aide (Markdown de Ricochet)
// ////////////////////////////////////////////

/** Premier onglet de l'aide : la règle du jeu et les conseils. */
const MASTERMIND_RULES = `
### La règle

Trouver le **secret** : une suite de 4 à 6 pions de couleur, choisis parmi 5 à 8 couleurs (les réglages). Chaque
essai est une suite de pions ; son résultat, à droite de la ligne, donne :

| Petit cercle | Sens |
| --- | --- |
| vert | un pion de la bonne couleur, à la bonne place |
| orange | un pion de la bonne couleur, à une autre place |
| gris | un pion qui ne sert pas |

Le résultat ne dit pas **quels** pions sont bien ou mal placés : seulement combien. Chaque pion du secret ne compte
qu'une fois. La partie est gagnée quand tous les pions sont verts ; le nombre d'essais n'est pas limité.

Avec **doubles**, le secret peut avoir plusieurs pions de la même couleur ; sans, toutes ses couleurs sont
différentes. Un essai, lui, peut toujours répéter une couleur.

### Les conseils

- **Premiers essais** : avec quatre colonnes, 1 1 2 2 puis 3 3 4 4 renseignent vite sur les couleurs présentes.
- **Garder les informations** : chaque essai doit rester compatible avec tous les résultats précédents.
- **Un pion orange** n'est pas à sa place : l'essayer ailleurs.
- **Sans doubles**, autant de vert et d'orange que de colonnes : toutes les couleurs sont trouvées, il reste à les
  ranger.
`

/** Second onglet de l'aide : le mode d'emploi. */
const MASTERMIND_GUIDE = `
### Jouer

- Cliquer une couleur, en bas de l'écran (ou taper son chiffre) : elle va dans la case encerclée, et le cercle passe à
  la case vide suivante. Cliquer une case de la ligne en cours y amène le cercle.
- La coche (ou **Entrée**) propose la ligne, une fois pleine. Une nouvelle ligne s'ajoute.
- La partie est gagnée quand tous les pions sont bien placés ; le secret est alors montré. La coche, **Entrée** ou
  « Nouvelle partie » en commencent une autre.
- **Réglages** (l'engrenage) : le nombre de colonnes, de couleurs, et les doubles. Ils servent à la **prochaine**
  partie : la partie en cours continue.
- La partie en cours est gardée tant que l'onglet est ouvert : un rechargement de la page la reprend.

### Le clavier

| Touche | Action |
| --- | --- |
| \`1\` à \`8\` | poser une couleur |
| \`←\` \`→\` | déplacer le cercle |
| \`⌫\` | vider la case (ou la précédente) |
| \`Entrée\` | proposer la ligne ; en fin de partie, une nouvelle partie |
| \`F1\` | cette aide |
`

// ////////////////////////////////////////////
// La vue
// ////////////////////////////////////////////

const REJECTED = {incomplete: 'La ligne n\'est pas pleine.'}
const MESSAGE_ID = 'mastermind-message' // l'effacement du message d'un refus
// la ligne qui tremble quand un essai est refusé
const SHAKE = ['0', '-.4rem', '.4rem', '-.4rem', '.4rem', '0'].map(x => ({transform: `translateX(${x})`}))

// les touches de la vue
const KEYS = [
  {key: /^[1-8]$/, action: {event: 'mastermindColor'}},
  {key: 'Enter', action: {event: 'mastermindSubmit'}},
  {key: 'ArrowLeft', action: {event: 'mastermindMove', param: {step: -1}}},
  {key: 'ArrowRight', action: {event: 'mastermindMove', param: {step: 1}}},
  {key: 'Backspace', action: {event: 'mastermindErase'}},
  {key: 'Delete', action: {event: 'mastermindErase'}},
  {key: 'F1', action: {event: 'gameHelp'}}
]

css(`
game-mastermind {
  /* les couleurs du résultat, de jour et de nuit (celles du Wordle) */
  --mmd-ok: light-dark(oklch(62% .15 145), oklch(52% .13 145));
  --mmd-wrong: light-dark(oklch(74% .15 70), oklch(62% .14 70));
  --mmd-empty: light-dark(oklch(88% .03 280), oklch(40% .02 280));
  --mmd-peg: 2.2rem;
  --mmd-key: .7rem;
}
game-mastermind .mmd-body { display: grid; justify-items: center; gap: 1rem; padding: 1rem 1rem 0; }
game-mastermind .mmd-end { display: grid; gap: .6rem; justify-items: center; padding: .8rem 1rem; border-radius: .5rem;
  background: color-mix(in oklch, var(--mmd-ok) 22%, var(--rc-surface)); }
game-mastermind .mmd-end[hidden] { display: none; }
game-mastermind .mmd-message { min-height: 1.5em; color: var(--rc-danger); }
game-mastermind .mmd-board { display: grid; user-select: none; border-radius: .8rem; overflow: hidden;
  background: var(--rc-surface-raised); box-shadow: 0 .5rem 1.5rem color-mix(in oklch, var(--rc-text) 12%, transparent); }
game-mastermind .mmd-row { display: flex; align-items: center; gap: .8rem; padding: .55rem 1.2rem; }
game-mastermind .mmd-row.mmd-current { background: color-mix(in oklch, var(--mmd-empty) 35%, transparent); }
game-mastermind .mmd-code { display: flex; gap: .6rem; }
game-mastermind .mmd-peg { display: flex; align-items: center; justify-content: center; width: var(--mmd-peg);
  height: var(--mmd-peg); box-sizing: border-box; border-radius: 50%; background: var(--mmd-empty); font-weight: 700;
  font-size: calc(var(--mmd-peg) * .42); }
game-mastermind .mmd-peg[color] { background: var(--mmd-color); color: var(--mmd-text); }
game-mastermind .mmd-peg[color="6"] { box-shadow: inset 0 0 0 1px var(--mmd-empty); }
game-mastermind .mmd-current .mmd-peg { cursor: pointer; }
game-mastermind .mmd-current .mmd-peg.mmd-cursor { outline: .15rem solid var(--rc-text-strong); outline-offset: .12rem; }
game-mastermind .mmd-keys { display: grid; grid-template-rows: repeat(2, var(--mmd-key)); grid-auto-flow: column;
  gap: .3rem .35rem; margin-left: .4rem; }
game-mastermind .mmd-keys > span { width: var(--mmd-key); height: var(--mmd-key); border-radius: 50%; background: var(--mmd-empty); }
game-mastermind .mmd-keys > [result="ok"] { background: var(--mmd-ok); }
game-mastermind .mmd-keys > [result="wrong"] { background: var(--mmd-wrong); }
/* la palette, en bas de l'écran : un bouton rond par couleur, avec son chiffre */
game-mastermind rc-floating-group[name="colors"] rc-floating-button[color] { --rc-floating: var(--mmd-color); --rc-floating-text: var(--mmd-text); }
game-mastermind rc-floating-group[name="colors"] rc-floating-button[color="6"] { --rc-floating-text: #000; }
game-mastermind rc-floating-group[name="colors"] rc-floating-button button { font-weight: 700; font-size: 1.1rem; }
game-mastermind rc-floating-group[name="colors"] rc-floating-button[color] rc-icon { display: none; }
/* la fenêtre d'aide */
#mastermind-help > dialog { width: min(46rem, calc(100vw - 2rem)); }
#mastermind-help .mmd-help { max-height: min(32rem, 70vh); overflow-y: auto; padding: 0 .3rem; line-height: 1.45; }
#mastermind-help .mmd-help h3 { margin: 1rem 0 .4rem; font-size: 1.05em; text-decoration: none; color: var(--rc-text-strong); }
#mastermind-help .mmd-help :is(p, ul, ol) { margin: .4rem 0; }
#mastermind-help .mmd-help table { border-collapse: collapse; margin: .4rem 0; }
#mastermind-help .mmd-help :is(th, td) { padding: .25rem .6rem; border-bottom: 1px solid var(--rc-border); text-align: left;
  vertical-align: top; }
#mastermind-help .mmd-help code { padding: 0 .25em; border-radius: .25em; background: var(--rc-surface); }
/* les réglages, dans le menu de l'engrenage */
game-mastermind-settings { display: grid; gap: .5rem; padding: .4rem .6rem; width: min(17rem, 80vw); }
game-mastermind-settings > p { margin: 0; font-size: .85em; color: var(--rc-text-muted); }
/* téléphone : des pions plus petits, une palette plus petite */
[display-mode="phone"] game-mastermind { --mmd-peg: 1.9rem; --mmd-key: .6rem; }
[display-mode="phone"] game-mastermind .mmd-body { padding: .6rem .4rem 0; }
[display-mode="phone"] game-mastermind .mmd-row { gap: .5rem; padding: .45rem .7rem; }
[display-mode="phone"] game-mastermind .mmd-code { gap: .4rem; }
`, {name: 'game-mastermind'})

// le style d'un pion ou d'un bouton de couleur : sa couleur et celle de son chiffre
const colorStyle = color => `--mmd-color: ${MASTERMIND_COLORS[color - 1].color}; --mmd-text: ${MASTERMIND_COLORS[color - 1].text}`

/**
 * Le jeu « Mastermind » : les lignes des essais, la palette en bas de l'écran et la fin de partie, reliés au
 * contrôleur `mastermindController`.
 *
 * - **Plateau** : une ligne par essai, plus la ligne en cours (surlignée) ; les lignes s'ajoutent sans limite, la vue
 *   défile. Une ligne : ses pions (un cercle gris pour une case vide, la couleur et son chiffre sinon ; le curseur
 *   encerclé), puis le résultat, de petits cercles sur deux rangées : verts (bien placés), orange (mal placés), gris.
 * - **Palette** (`rc-floating-bar`, toujours visible en bas de l'écran) : un bouton par couleur, avec son chiffre
 *   (sa touche), puis la coche (`Entrée`).
 * - **Clavier** (touches de la vue) : `1` à `8` posent une couleur, `Entrée` propose la ligne, `←` `→` déplacent le
 *   curseur, `⌫` et `Suppr` vident une case, `F1` l'aide.
 * - **Fin de partie** : le secret, au-dessus du plateau, avec le nombre d'essais et « Nouvelle partie ».
 * - **En-tête** : les réglages de la partie en cours ; les actions : nouvelle partie, réglages (l'engrenage), aide.
 *
 * Les couleurs des pions sont fixes (`MASTERMIND_COLORS`) ; celles du résultat sont des variables de la vue
 * (`--mmd-ok`, `--mmd-wrong`, `--mmd-empty`), de jour et de nuit.
 *
 * ```html
 * <game-mastermind></game-mastermind>
 * ```
 *
 * @listens mastermindStarted - Une nouvelle partie : tout est refait.
 * @listens mastermindInput - La saisie ou le curseur de la ligne en cours changent.
 * @listens mastermindGuess - Un essai accepté : une ligne de plus.
 * @listens mastermindRejected - Un essai refusé.
 * @listens mastermindEnded - La fin de partie.
 * @listens mastermindMessageClear - (interne) L'effacement du message d'un refus, planifié.
 * @listens gameHelp - Ouvre l'aide (l'action de l'en-tête, ou `F1`).
 * @fires mastermindColor - `{color}` : un bouton de la palette.
 * @fires mastermindSelect - `{index}` : un clic sur une case de la ligne en cours.
 * @fires mastermindSubmit - La coche, ou le bouton « Nouvelle partie ».
 */
export class GameMastermind extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="mmd" actions="mastermindNew mastermindSettings gameHelp"></view-title>
        <div class="mmd-body">
          <div class="mmd-end" hidden aria-live="polite"></div>
          <div class="mmd-board"></div>
          <div class="mmd-message" aria-live="polite"></div>
        </div>
      </div>
      <rc-floating-bar${displayMode === 'phone' ? ' size="22"' : ''}></rc-floating-bar>`)
    const element = this.element
    this.elTitle = element.querySelector('view-title')
    this.elEnd = element.querySelector('.mmd-end')
    this.elBoard = element.querySelector('.mmd-board')
    this.elMessage = element.querySelector('.mmd-message')
    this.elBar = element.querySelector('rc-floating-bar')
    this.elHelp = null
    this.#all()
    this.observeDom(this.elBoard, 'click', 'boardClicked')
    // les boutons de la palette ne prennent pas le focus : Entrée doit proposer la ligne, pas recliquer une couleur
    this.observeDom(this.elBar, 'mousedown', 'barPressed')
    keyboard.setViewKeys(KEYS, this)
    this.listen(['mastermindStarted', 'mastermindInput', 'mastermindGuess', 'mastermindRejected', 'mastermindEnded',
      'mastermindMessageClear', 'gameHelp'])
  }

  barPressed (e) { e.preventDefault() }

  // un clic sur une case de la ligne en cours : le curseur y va
  boardClicked (event) {
    const peg = event.target.closest('.mmd-current .mmd-peg')
    if (peg !== null) { this.emit('mastermindSelect', {index: Number(peg.dataset.index)}) }
  }

  // toute la partie : à l'affichage et à chaque nouvelle partie
  #all () {
    const game = mastermindController.game
    const {columns, colors, doubles} = game.settings
    this.elTitle.setAttribute('label', `Mastermind : ${columns} colonnes, ${colors} couleurs, ${doubles ? 'doubles' : 'sans doubles'}`)
    this.elBoard.innerHTML = game.guesses.map(guess => this.#row(guess.code, guess)).join('') + this.#current()
    // la palette : les couleurs de la partie, puis la coche
    this.elBar.innerHTML = `<rc-floating-group name="colors">${Array.from({length: colors}, (_, i) => i + 1).map(color =>
      `<rc-floating-button color="${color}" style="${colorStyle(color)}" label="${color}" title="${MASTERMIND_COLORS[color - 1].name} (${color})" data-event="mastermindColor" data-param='{"color": ${color}}'></rc-floating-button>`).join('')}
      <rc-floating-button icon="check" title="Proposer la ligne (Entrée)" data-event="mastermindSubmit"></rc-floating-button></rc-floating-group>`
    this.#message('')
    this.#end()
  }

  // une ligne : ses pions, puis son résultat (vide pour la ligne en cours)
  #row (code, result = null, cursor = -1) {
    const pegs = code.map((color, index) => `<span class="mmd-peg${index === cursor ? ' mmd-cursor' : ''}" data-index="${index}"${
      color === 0 ? '' : ` color="${color}" style="${colorStyle(color)}" title="${MASTERMIND_COLORS[color - 1].name}"`}>${color === 0 ? '' : color}</span>`).join('')
    const marks = code.map((_, index) => {
      if (result === null) { return '<span></span>' }
      return index < result.exact ? '<span result="ok"></span>' : index < result.exact + result.misplaced ? '<span result="wrong"></span>' : '<span></span>'
    })
    const title = result === null ? '' : ` title="${result.exact} bien placé${result.exact > 1 ? 's' : ''}, ${result.misplaced} mal placé${result.misplaced > 1 ? 's' : ''}"`
    return `<div class="mmd-row${result === null ? ' mmd-current' : ''}"><div class="mmd-code">${pegs}</div><div class="mmd-keys"${title}>${marks.join('')}</div></div>`
  }

  // la ligne en cours, pendant la partie
  #current () {
    const game = mastermindController.game
    return game.state === 'playing' ? this.#row(game.input, null, game.cursor) : ''
  }

  #message (text) { this.elMessage.textContent = text }

  #end () {
    const game = mastermindController.game
    this.elEnd.hidden = game.state === 'playing'
    if (game.state === 'playing') { return }
    const count = game.guesses.length
    this.elementInnerHTML(this.elEnd, /* html */ `
      <div>Bravo, secret trouvé en ${count} essai${count > 1 ? 's' : ''} :</div>
      <div class="mmd-code">${game.secret.map(color => `<span class="mmd-peg" color="${color}" style="${colorStyle(color)}">${color}</span>`).join('')}</div>
      <rc-text-button data-event="mastermindSubmit">Nouvelle partie</rc-text-button>`)
  }

  mastermindStartedDispatched () { this.#all() }

  mastermindInputDispatched () {
    const row = this.elBoard.querySelector('.mmd-current')
    if (row !== null) { row.outerHTML = this.#current() }
  }

  mastermindGuessDispatched ({code, exact, misplaced}) {
    this.elBoard.querySelector('.mmd-current')?.remove()
    this.elBoard.insertAdjacentHTML('beforeend', this.#row(code, {exact, misplaced}) + this.#current())
    this.#message('')
    // la ligne en cours reste visible
    this.elBoard.lastElementChild?.scrollIntoView({block: 'nearest'})
  }

  // un refus : la ligne tremble, le message s'efface au bout de trois secondes
  mastermindRejectedDispatched ({reason}) {
    this.elBoard.querySelector('.mmd-current')?.animate(SHAKE, {duration: 400})
    this.#message(REJECTED[reason] ?? 'Ligne refusée.')
    this.schedule('mastermindMessageClear', {}, 3000, {id: MESSAGE_ID, mode: 'restart'})
  }

  mastermindMessageClearDispatched () { this.#message('') }

  mastermindEndedDispatched () { this.#end() }

  // l'aide : une fenêtre modale à deux onglets, remplie à sa première ouverture
  gameHelpDispatched () {
    if (this.elHelp === null) {
      const tab = (value, label, icon, text) => `<rc-tab value="${value}" label="${label}" icon="${icon}"><div class="mmd-help">${markdownToHtml(text)}</div></rc-tab>`
      const help = document.createElement('div')
      this.elementInnerHTML(help, /* html */ `
        <rc-dialog id="mastermind-help" label="Mastermind : aide" closedby="any">
          <rc-tabs>
            ${tab('rules', 'Règle et conseils', 'graduationcap', MASTERMIND_RULES)}
            ${tab('guide', "Mode d'emploi", 'bookopen', MASTERMIND_GUIDE)}
          </rc-tabs>
          <footer><rc-text-button data-close="ok" default>Fermer</rc-text-button></footer>
        </rc-dialog>`)
      this.elHelp = help.firstElementChild
      this.element.append(this.elHelp)
    }
    this.elHelp.setAttribute('open', '')
  }
}
WComponent.define('game-mastermind', GameMastermind)

/**
 * Les réglages du Mastermind, dans le menu de l'engrenage de l'en-tête : le nombre de colonnes, de couleurs, et les
 * doubles, écrits dans les items. Ils servent à la prochaine partie.
 *
 * ```html
 * <game-mastermind-settings></game-mastermind-settings>
 * ```
 */
export class GameMastermindSettings extends WComponent {
  attach () {
    const options = ([min, max], unit) => Array.from({length: max - min + 1}, (_, i) => `${min + i} ${unit}#${min + i}`).join('|')
    const {columns, colors, doubles} = mastermindController.settings
    this.innerHTML(/* html */ `
      <rc-select label="Colonnes" data-item="${MASTERMIND_ITEMS.columns}" value="${columns}" options="${options(MASTERMIND_LIMITS.columns, 'colonnes')}"></rc-select>
      <rc-select label="Couleurs" data-item="${MASTERMIND_ITEMS.colors}" value="${colors}" options="${options(MASTERMIND_LIMITS.colors, 'couleurs')}"></rc-select>
      <rc-checkbox data-item="${MASTERMIND_ITEMS.doubles}"${doubles ? ' checked' : ''}>Doubles dans le secret</rc-checkbox>
      <p>Pour la prochaine partie (la partie en cours continue). Sans doubles, il faut au moins autant de couleurs que de colonnes.</p>`)
  }
}
WComponent.define('game-mastermind-settings', GameMastermindSettings)
