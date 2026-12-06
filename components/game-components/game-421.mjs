import {Stopwatch, WComponent, WController, css, displayMode, keyboard, markdownToHtml, session} from 'ricochet/ricochet.mjs'
import {localDateTime, random, formatDuration} from 'ricochet/ricochet-utils.mjs'
import '/components/view-components/view-shared.mjs'

// Le jeu de 421, en cinq parties :
// 1. le modèle de la grille (findLines, DiceGrid) : suites, propositions ; sans DOM ni bus ;
// 2. le contrôleur de la partie (Game421Controller, l'instance game421Controller) : session, fin de partie ;
// 3. le texte de l'aide ;
// 4. l'accueil (<game-421-home>, chemin #gam/fto/table) ;
// 5. le jeu (<game-421>, chemin #gam/fto/table/play).

const HOME_PATH = '#gam/fto/table' // l'accueil
const PLAY_PATH = '#gam/fto/table/play' // le jeu

// ////////////////////////////////////////////
// Le modèle de la grille
// ////////////////////////////////////////////

/** Le côté de la grille, en dés. */
export const DICE_SIZE = 7
/** Les faces des dés. */
export const DICE_FACES = [4, 2, 1]
/** Le nombre minimal de suites 4-2-1 d'une grille tirée. */
export const MIN_LINES = 4
// les quatre directions d'une suite (ligne, colonne) : horizontale, verticale, diagonale descendante, montante
const DIRECTIONS = [[0, 1], [1, 0], [1, 1], [1, -1]]

/**
 * Les suites 4-2-1 d'une grille, dans les quatre directions et dans les deux sens : chaque suite va du 4 (`start`) au
 * 1 (`end`) en passant par le 2 (`middle`). Les cases sont numérotées ligne par ligne : `ligne * côté + colonne`.
 * @param {number[]} values - Les valeurs des dés (4, 2 ou 1), ligne par ligne.
 * @param {number} [size] - Le côté de la grille.
 * @returns {Array<{start: number, middle: number, end: number}>} Les suites, triées par leur 4 puis leur 1.
 */
export const findLines = (values, size = DICE_SIZE) => {
  const lines = []
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      for (const [dr, dc] of DIRECTIONS) {
        const row2 = row + 2 * dr
        const column2 = column + 2 * dc
        if (row2 < 0 || row2 >= size || column2 < 0 || column2 >= size) { continue }
        const a = row * size + column
        const middle = (row + dr) * size + column + dc
        const b = row2 * size + column2
        if (values[middle] !== 2) { continue }
        if (values[a] === 4 && values[b] === 1) { lines.push({start: a, middle, end: b}) }
        if (values[a] === 1 && values[b] === 4) { lines.push({start: b, middle, end: a}) }
      }
    }
  }
  return lines.sort((x, y) => x.start - y.start || x.end - y.end)
}

/**
 * Une grille du jeu de 421 : des dés de valeur 4, 2 ou 1, les suites 4-2-1 à trouver et celles déjà trouvées. Aucun
 * accès au DOM ni au bus : le modèle se teste seul (`tests/test-421.mjs`).
 *
 * - **Tirage** : chaque dé prend une face au hasard ; une grille qui a moins de `MIN_LINES` suites est retirée (en
 *   moyenne, une grille de 7 × 7 en a près de 9 ; une sur quarante environ est retirée).
 * - **Proposition** : un 4 puis un 1 ; elle est acceptée si une suite non encore trouvée va de l'un à l'autre.
 * - **Fin** : la partie est gagnée quand toutes les suites sont trouvées.
 *
 * Le tirage utilise le générateur de Ricochet (`random`) : une graine (`random.seed(1)`) le rend prévisible.
 *
 * ```js
 * const grid = new DiceGrid()
 * grid.generate()
 * grid.propose(grid.lines[0].start, grid.lines[0].end) // {ok: true, line: {start, middle, end}}
 * ```
 */
export class DiceGrid {
  /**
   * @param {number} [size] - Le côté de la grille.
   */
  constructor (size = DICE_SIZE) {
    this.size = size
    this.values = new Array(size * size).fill(1)
    this.lines = []
    this.found = new Set() // les suites trouvées, par la clé 'début-fin'
  }

  /**
   * Tire une nouvelle grille, avec au moins `minLines` suites.
   * @param {number} [minLines] - Le nombre minimal de suites.
   */
  generate (minLines = MIN_LINES) {
    do {
      this.values = Array.from({length: this.size * this.size}, () => random.pick(DICE_FACES))
      this.lines = findLines(this.values, this.size)
    } while (this.lines.length < minLines)
    this.found.clear()
  }

  /**
   * Reprend une grille (une partie gardée, un test).
   * @param {number[]} values - Les valeurs des dés, ligne par ligne.
   * @param {Array<{start: number, end: number}>} [found] - Les suites déjà trouvées.
   * @returns {boolean} `false` si les valeurs ou les suites ne conviennent pas (la grille ne change pas).
   */
  load (values, found = []) {
    if (!Array.isArray(values) || values.length !== this.size * this.size || !values.every(v => DICE_FACES.includes(v))) { return false }
    const lines = findLines(values, this.size)
    const keys = new Set(lines.map(line => `${line.start}-${line.end}`))
    if (!found.every(line => keys.has(`${line?.start}-${line?.end}`))) { return false }
    this.values = values.slice()
    this.lines = lines
    this.found = new Set(found.map(line => `${line.start}-${line.end}`))
    return true
  }

  /** La suite qui va du 4 `start` au 1 `end`, ou `null`. */
  lineOf (start, end) { return this.lines.find(line => line.start === start && line.end === end) ?? null }

  /** `true` si la suite est trouvée. */
  isFound (line) { return this.found.has(`${line.start}-${line.end}`) }

  /** Les suites trouvées. */
  get foundLines () { return this.lines.filter(line => this.isFound(line)) }

  /** Le nombre de suites qui restent à trouver. */
  get remaining () { return this.lines.length - this.found.size }

  /** `true` quand toutes les suites sont trouvées. */
  get won () { return this.lines.length > 0 && this.remaining === 0 }

  /**
   * Propose une suite, d'un 4 à un 1.
   * @param {number} start - La case du 4.
   * @param {number} end - La case du 1.
   * @returns {{ok: boolean, reason: string, line: object}} Acceptée : `line`, la suite trouvée ; refusée : `reason`
   *   (`not-four` : la première case n'est pas un 4, `not-one` : la seconde n'est pas un 1, `no-line` : pas de suite
   *   entre elles, `already` : la suite est déjà trouvée).
   */
  propose (start, end) {
    if (this.values[start] !== 4) { return {ok: false, reason: 'not-four'} }
    if (this.values[end] !== 1) { return {ok: false, reason: 'not-one'} }
    const line = this.lineOf(start, end)
    if (line === null) { return {ok: false, reason: 'no-line'} }
    if (this.isFound(line)) { return {ok: false, reason: 'already', line} }
    this.found.add(`${line.start}-${line.end}`)
    return {ok: true, line}
  }
}

// ////////////////////////////////////////////
// Le contrôleur de la partie
// ////////////////////////////////////////////

const SESSION_NAME = 'game-421' // la partie en cours, dans la session de Ricochet (sessionStorage)

/**
 * La partie de 421 : la grille (le modèle, `DiceGrid`), le 4 choisi, le temps de jeu et les erreurs, gardés
 * dans la session, reliés aux vues par des événements. Sans DOM : la vue envoie des ordres, le contrôleur répond par
 * des événements qui disent exactement ce qui change.
 *
 * Le contrôleur est créé à l'import du module (`game421Controller`) : la partie survit quand on quitte la vue et qu'on
 * y revient. À l'affichage, la vue lit la partie (`grid` : `values`, `lines`, `foundLines`, `remaining` ; `selected`,
 * `inProgress`), puis suit les événements.
 *
 * - **Choisir une suite** : un clic sur un 4 le choisit (un autre 4 prend sa place, le même le libère), puis un clic
 *   sur un 1 propose la suite (`g421Select`) ; ou bien un glisser du 4 au 1 (`g421Propose`). Une proposition sans
 *   suite est une erreur ; une suite déjà trouvée ne l'est pas.
 * - **Partie en cours** : gardée dans la session de Ricochet (`session`, `sessionStorage`) après chaque action : les
 *   dés, les suites trouvées, le temps de jeu, les erreurs. Un rechargement la reprend ; une partie gagnée n'est plus
 *   « en cours » (`inProgress`) : la suivante est une nouvelle grille.
 * - **Temps de jeu** (`stopwatch`, `duration`) : il part du premier coup (un 4 choisi, ou une suite proposée) et ne
 *   compte que lorsque l'onglet est visible (`Stopwatch` de Ricochet) ; gardé dans la session quand l'onglet est
 *   caché.
 * - **Fin** : toutes les suites trouvées ; `g421Won` pour la vue, `gameEnded` pour le futur module des statistiques
 *   (score : le temps de jeu, en secondes).
 *
 * @listens g421New - Une nouvelle grille.
 * @listens g421Select - `{index}` : un clic sur un dé.
 * @listens g421Propose - `{start, end}` : une suite proposée d'un coup (un glisser du 4 au 1).
 * @fires g421Started - Une nouvelle grille : la vue repart de zéro.
 * @fires g421Selected - `{index, previous}` : le 4 choisi change (`null` : aucun).
 * @fires g421Found - `{line, found, total}` : une suite trouvée (`line` : `{start, middle, end}`).
 * @fires g421Missed - `{start, end, reason}` : une proposition refusée (`no-line` : erreur ; `already` : suite déjà
 *   trouvée ; `not-four`, `not-one` : ce ne sont pas un 4 et un 1).
 * @fires g421Won - `{duration, lines, errors}` : toutes les suites sont trouvées.
 * @fires gameEnded - `{game: '421', outcome, score, duration, at, device, details: {lines, found, errors}}` : pour les
 *   statistiques ; `won`, score : la durée en secondes ; `abandoned` (une nouvelle grille demandée pendant une partie
 *   commencée, un coup joué ; l'interface ne le permet pas aujourd'hui), score `null` ; `device` : `pc` ou `phone` ;
 *   `found` : les suites trouvées sur `lines`.
 */
export class Game421Controller extends WController {
  constructor () {
    super()
    this.grid = new DiceGrid()
    this.selected = null // le 4 choisi
    // le temps de jeu, depuis le premier coup, onglet visible seulement ; gardé dans la session quand l'onglet est caché
    this.stopwatch = new Stopwatch({onPause: () => this.#persist()})
    this.errors = 0
    this.ended = false // la partie est gagnée
    this.started = false // une grille a été tirée
    this.#restore()
    this.listen(['g421New', 'g421Select', 'g421Propose'])
  }

  /** `true` si une partie est commencée et pas encore gagnée. */
  get inProgress () { return this.started && !this.ended }

  g421NewDispatched () {
    // une partie commencée (un coup joué) et pas gagnée : abandonnée
    if (this.inProgress && this.stopwatch.running) { this.#stats('abandoned', Date.now()) }
    this.grid.generate()
    this.selected = null
    this.stopwatch.reset()
    this.errors = 0
    this.ended = false
    this.started = true
    this.#persist()
    this.emit('g421Started')
  }

  g421SelectDispatched ({index} = {}) {
    index = Number(index)
    const value = this.grid.values[index]
    if (!this.inProgress || value === undefined) { return }
    if (value === 4) {
      this.#started()
      this.#select(this.selected === index ? null : index)
    } else if (value === 1 && this.selected !== null) {
      const start = this.selected
      this.#select(null)
      this.#propose(start, index)
    }
  }

  g421ProposeDispatched ({start, end} = {}) {
    if (!this.inProgress) { return }
    this.#select(null)
    this.#propose(Number(start), Number(end))
  }

  #select (index) {
    if (index === this.selected) { return }
    const previous = this.selected
    this.selected = index
    this.emit('g421Selected', {index, previous})
  }

  // le premier coup (un 4 choisi, une suite proposée) : le départ de la durée, gardé dans la session
  #started () {
    if (this.stopwatch.running) { return }
    this.stopwatch.start()
    this.#persist()
  }

  /** Le temps de jeu, en secondes (entières), depuis le premier coup ; onglet caché, il ne compte pas. */
  get duration () { return Math.round(this.stopwatch.elapsed / 1000) }

  #propose (start, end) {
    this.#started()
    const result = this.grid.propose(start, end)
    if (!result.ok) {
      if (result.reason === 'no-line') { this.errors += 1 }
      this.#persist()
      this.emit('g421Missed', {start, end, reason: result.reason})
      return
    }
    const total = this.grid.lines.length
    this.emit('g421Found', {line: result.line, found: total - this.grid.remaining, total})
    if (this.grid.won) { this.#end() }
    this.#persist()
  }

  // toutes les suites sont trouvées : la vue, les statistiques
  #end () {
    this.ended = true
    this.stopwatch.stop()
    this.emit('g421Won', {duration: this.duration, lines: this.grid.lines.length, errors: this.errors})
    this.#stats('won', Date.now())
  }

  // la fin de partie, pour les statistiques : gagnée (score : la durée) ou abandonnée (score : null)
  #stats (outcome, now) {
    const duration = this.duration
    const lines = this.grid.lines.length
    this.emit('gameEnded', {
      game: '421',
      outcome,
      score: outcome === 'won' ? duration : null,
      duration,
      at: localDateTime(new Date(now)),
      device: displayMode, // 'pc' ou 'phone'
      details: {lines, found: lines - this.grid.remaining, errors: this.errors}
    })
  }

  // la partie en cours, reprise de la session si elle y est et qu'elle est lisible
  #restore () {
    const saved = session.get(SESSION_NAME, null)
    if (saved === null || !this.grid.load(saved.values, Array.isArray(saved.found) ? saved.found : [])) { return }
    this.started = true
    this.ended = this.grid.won
    this.stopwatch.reset(saved.elapsed)
    if (saved.running === true && !this.ended) { this.stopwatch.start() }
    this.errors = Number.isInteger(saved.errors) && saved.errors >= 0 ? saved.errors : 0
  }

  // la partie en cours, dans la session (le 4 choisi n'y est pas : un rechargement le libère)
  #persist () {
    session.set(SESSION_NAME, {
      values: this.grid.values,
      found: this.grid.foundLines.map(({start, end}) => ({start, end})),
      elapsed: this.stopwatch.elapsed,
      running: this.stopwatch.running,
      errors: this.errors
    })
  }
}

/** La partie de 421, créée à l'import. */
export const game421Controller = new Game421Controller()

// ////////////////////////////////////////////
// Le texte de l'aide (Markdown de Ricochet)
// ////////////////////////////////////////////

const HELP_TEXT = `
### Le jeu

La grille compte 49 dés, qui montrent un 4, un 2 ou un 1. Il faut trouver toutes les **suites 4-2-1** : trois dés
voisins alignés, en ligne, en colonne ou en diagonale, dans un sens ou dans l'autre (1-2-4 se lit aussi 4-2-1). Un
même dé peut servir à plusieurs suites.

### Jouer

- Sur l'accueil, un clic (ou un toucher) lance la partie.
- Pour désigner une suite : **cliquer sur son 4, puis sur son 1** ; ou bien **glisser du 4 au 1** (à la souris, ou
  au doigt). Un clic sur un autre 4 change de 4 ; un second clic sur le même 4 le libère.
- Une suite trouvée est entourée. Une suite qui n'existe pas fait clignoter ses deux dés en rouge, et compte comme une
  erreur ; une suite déjà trouvée clignote, sans compter.
- À côté de la grille : le **temps**, qui part du premier coup (le premier 4 choisi), et le nombre de suites trouvées
  sur le total. Le temps s'arrête quand l'onglet n'est plus affiché, et reprend à son retour.
- Quand toutes les suites sont trouvées, la partie est gagnée : le temps, le nombre de suites et d'erreurs s'affichent ;
  « Retour à l'accueil » ramène à l'écran de départ.
- La partie en cours est gardée tant que l'onglet est ouvert : la quitter, ou recharger la page, ne la perd pas.
`

// la fenêtre d'aide d'une vue : créée à sa première ouverture, dans la vue
const openHelp = component => {
  if (component.elHelp === undefined || component.elHelp === null) {
    const help = document.createElement('div')
    component.elementInnerHTML(help, /* html */ `
      <rc-dialog id="g421-help" label="421 : aide" closedby="any">
        <div class="g421-help">${markdownToHtml(HELP_TEXT)}</div>
        <footer><rc-text-button data-close="ok" default>Fermer</rc-text-button></footer>
      </rc-dialog>`)
    component.elHelp = help.firstElementChild
    component.element.append(component.elHelp)
  }
  component.elHelp.setAttribute('open', '')
}

// les touches des deux vues : l'aide (l'action 'gameHelp' de l'en-tête fait de même)
const KEYS = [{key: 'F1', action: {event: 'gameHelp'}}]

css(`
#g421-help > dialog { width: min(40rem, calc(100vw - 2rem)); }
#g421-help .g421-help { max-height: min(30rem, 70vh); overflow-y: auto; padding: 0 .3rem; line-height: 1.45; }
#g421-help .g421-help h3 { margin: 1rem 0 .4rem; font-size: 1.05em; text-decoration: none; color: var(--rc-text-strong); }
#g421-help .g421-help :is(p, ul) { margin: .4rem 0; }
`, {name: 'game-421-help'})

// ////////////////////////////////////////////
// L'accueil
// ////////////////////////////////////////////

const HOME_SIZE = 476 // le côté du canvas de l'accueil, en pixels du dessin
const PARTICLE = 4 // le côté d'une particule
const REPULSION = 12000 // le carré de la distance à laquelle le pointeur repousse les particules
const DIGITS = [['4', 'cornflowerblue', -120], ['2', 'crimson', 0], ['1', 'gold', 120]] // le titre : chiffre, couleur, décalage
const SETTLE_DELAY = 10000 // sans pointeur, au bout de ce temps (ms), les particules sautent à leur place

/**
 * Les particules du titre « 421 » de l'accueil : le titre est dessiné dans un canvas à part, puis découpé en carrés
 * de `PARTICLE` pixels ; chaque carré devient une particule, qui part d'un point au hasard au-dessus du canvas et
 * rejoint sa place, en s'écartant du pointeur. Plus de 3 000 particules : leurs données sont dans des tableaux typés.
 * D'après la vidéo https://www.youtube.com/watch?v=2F2t1RJoGt8.
 */
class Game421Particles {
  constructor () {
    const canvas = document.createElement('canvas')
    canvas.width = HOME_SIZE
    canvas.height = HOME_SIZE / 2 + PARTICLE
    const context = canvas.getContext('2d')
    context.font = 'bold 180px Impact, "Arial Black", sans-serif'
    context.textAlign = 'center'
    context.strokeStyle = 'black'
    context.lineWidth = 1
    for (const [digit, color, dx] of DIGITS) {
      context.fillStyle = color
      context.fillText(digit, HOME_SIZE / 2 + dx, HOME_SIZE / 2)
      context.strokeText(digit, HOME_SIZE / 2 + dx, HOME_SIZE / 2)
    }
    const {data, width} = context.getImageData(0, 0, canvas.width, canvas.height)
    const points = []
    for (let y = 0; y + PARTICLE <= canvas.height; y += PARTICLE) {
      for (let x = 0; x + PARTICLE <= width; x += PARTICLE) {
        const i = ((y + PARTICLE / 2) * width + x + PARTICLE / 2) * 4
        if (data[i + 3] !== 0) { points.push([x, y, `rgba(${data[i]}, ${data[i + 1]}, ${data[i + 2]}, ${data[i + 3] / 255})`]) }
      }
    }
    const n = points.length
    this.count = n
    this.x0 = Float32Array.from(points, p => p[0])
    this.y0 = Float32Array.from(points, p => p[1])
    this.colors = points.map(p => p[2])
    this.x = new Float32Array(n)
    this.y = new Float32Array(n)
    this.vx = new Float32Array(n)
    this.vy = new Float32Array(n)
    this.friction = Float32Array.from(points, () => random.float(0.15, 0.75))
    this.ease = Float32Array.from(points, () => random.float(0.005, 0.105))
    this.scatter()
  }

  /** Les particules partent d'un point au hasard, au-dessus du canvas. */
  scatter () {
    for (let i = 0; i < this.count; i++) {
      this.x[i] = random.float(0, HOME_SIZE)
      this.y[i] = random.float(-HOME_SIZE / 2, 0)
      this.vx[i] = 0
      this.vy[i] = 0
    }
  }

  /**
   * Un pas de l'animation : chaque particule s'écarte du pointeur et se rapproche de sa place.
   * @param {{x: number, y: number}|null} pointer - Le pointeur, en pixels du dessin ; `null` : pas de pointeur.
   * @returns {number} Le plus grand déplacement du pas : l'animation s'arrête quand il devient négligeable.
   */
  update (pointer) {
    let moved = 0
    for (let i = 0; i < this.count; i++) {
      if (pointer !== null) {
        const dx = pointer.x - this.x[i]
        const dy = pointer.y - this.y[i]
        const distance = dx * dx + dy * dy
        if (distance < REPULSION && distance > 0) {
          const force = -20000 / distance
          const angle = Math.atan2(dy, dx)
          this.vx[i] += force * Math.cos(angle)
          this.vy[i] += force * Math.sin(angle)
        }
      }
      this.vx[i] *= this.friction[i]
      this.vy[i] *= this.friction[i]
      const stepX = this.vx[i] + (this.x0[i] - this.x[i]) * this.ease[i]
      const stepY = this.vy[i] + (this.y0[i] - this.y[i]) * this.ease[i]
      this.x[i] += stepX
      this.y[i] += stepY
      moved = Math.max(moved, Math.abs(stepX), Math.abs(stepY))
    }
    return moved
  }

  /** Toutes les particules à leur place. */
  snap () {
    this.x.set(this.x0)
    this.y.set(this.y0)
    this.vx.fill(0)
    this.vy.fill(0)
  }

  draw (context) {
    for (let i = 0; i < this.count; i++) {
      context.fillStyle = this.colors[i]
      context.fillRect(this.x[i], this.y[i], PARTICLE - 1, PARTICLE - 1)
    }
  }
}

css(`
game-421-home .g421-home { display: grid; justify-items: center; padding: 1rem; }
[display-mode="phone"] game-421-home .g421-home { padding: .5rem; }
game-421-home canvas {
  display: block; width: min(100%, ${HOME_SIZE}px); aspect-ratio: 1; border-radius: .6rem; cursor: pointer;
  touch-action: none; box-shadow: var(--rc-elevation-1);
}
`, {name: 'game-421-home'})

/**
 * L'accueil du jeu de 421 (chemin `#gam/fto/table`) : le titre « 421 » se forme en particules, qui s'écartent du
 * pointeur (la souris, ou le doigt) ; un clic, ou un toucher, lance le jeu (chemin `#gam/fto/table/play`).
 *
 * L'animation passe par celle de Ricochet (`setAnimationFrame`). Quand le pointeur n'est pas sur le canvas, elle
 * s'arrête dès que les particules sont en place, ou au plus tard au bout de dix secondes : les dernières sautent alors
 * à leur place (sans quoi des particules resteraient en chemin). Elle reprend quand le pointeur revient, et s'arrête
 * avec la vue.
 *
 * ```html
 * <game-421-home></game-421-home>
 * ```
 *
 * @listens gameHelp - Ouvre l'aide (l'action de l'en-tête, ou `F1`).
 */
export class Game421Home extends WComponent {
  attach () {
    const invite = displayMode === 'phone' ? 'Toucher pour lancer le jeu' : 'Cliquer pour lancer le jeu'
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="fto" label="421" actions="gameHelp"></view-title>
        <div class="g421-home">
          <canvas width="${HOME_SIZE}" height="${HOME_SIZE}" title="${invite}" data-path="${PLAY_PATH}"></canvas>
        </div>
      </div>`)
    this.invite = invite
    this.elCanvas = this.element.querySelector('canvas')
    this.context = this.elCanvas.getContext('2d')
    this.particles = new Game421Particles()
    this.pointer = null
    this.observeDom(this.elCanvas, 'pointermove', 'pointerMoved')
    this.observeDom(this.elCanvas, 'pointerleave', 'pointerLeft')
    keyboard.setViewKeys(KEYS, this)
    this.listen('gameHelp')
    this.#animate()
  }

  #animate () {
    this.calm = 0 // le temps passé sans pointeur (ms)
    if (!this.animated) {
      this.animated = true
      this.setAnimationFrame('frameUpdate', 'frameRender')
    }
  }

  // le pointeur, en pixels du dessin (le canvas peut être affiché plus petit, sur un téléphone)
  pointerMoved (e) {
    const scale = HOME_SIZE / this.elCanvas.clientWidth
    this.pointer = {x: e.offsetX * scale, y: e.offsetY * scale}
    this.#animate()
  }

  pointerLeft () { this.pointer = null }

  frameUpdate (time, dt) {
    const moved = this.particles.update(this.pointer)
    this.calm = this.pointer === null ? this.calm + dt : 0
    this.settled = this.pointer === null && (moved < 0.05 || this.calm >= SETTLE_DELAY)
    if (this.settled) { this.particles.snap() } // les particules encore en chemin sautent à leur place
  }

  frameRender () {
    const context = this.context
    const gradient = context.createLinearGradient(0, 0, 0, HOME_SIZE)
    gradient.addColorStop(0, 'chartreuse')
    gradient.addColorStop(0.2, 'palegreen')
    gradient.addColorStop(0.6, 'lightblue')
    context.fillStyle = gradient
    context.fillRect(0, 0, HOME_SIZE, HOME_SIZE)
    this.particles.draw(context)
    context.font = '24px system-ui, sans-serif'
    context.fillStyle = 'black'
    context.textAlign = 'center'
    context.fillText(this.invite, HOME_SIZE / 2, HOME_SIZE - 80)
    // en place, et pas de pointeur : l'animation s'arrête jusqu'au prochain mouvement du pointeur
    if (this.settled) {
      this.animated = false
      this.unsetAnimationFrame()
    }
  }

  gameHelpDispatched () { openHelp(this) }
}
WComponent.define('game-421-home', Game421Home)

// ////////////////////////////////////////////
// Le jeu
// ////////////////////////////////////////////

// les points d'une face : rangée et colonne dans une grille de 3 × 3
const PIPS = {1: [[2, 2]], 2: [[1, 1], [3, 3]], 4: [[1, 1], [1, 3], [3, 1], [3, 3]]}
const TICK_ID = 'g421-tick' // le chronomètre, une tâche planifiée chaque seconde
const RADIUS = 0.47 // le rayon d'une capsule, en cases (une case = 1 dans le SVG)

css(`
game-421 {
  /* les couleurs des dés, de jour et de nuit */
  --g421-four: light-dark(oklch(66% .12 265), oklch(56% .11 265));
  --g421-two: light-dark(oklch(55% .2 22), oklch(50% .17 22));
  --g421-one: light-dark(oklch(85% .16 92), oklch(72% .14 92));
  --g421-pip: oklch(97% .03 100);
  --g421-chosen: light-dark(oklch(76% .11 170), oklch(62% .1 170));
  --g421-line: light-dark(oklch(52% .15 145), oklch(70% .15 145));
  --g421-error: var(--rc-danger);
}
game-421 .g421-body { display: grid; grid-template-columns: max-content minmax(10rem, 1fr); align-items: start;
  gap: 1.5rem; padding: 1rem; }
game-421 .g421-board { position: relative; width: 30rem; max-width: 100%; aspect-ratio: 1; border-radius: .6rem;
  background: light-dark(oklch(88% .04 220), oklch(32% .03 220)); touch-action: none; user-select: none; }
game-421 .g421-dice { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(${DICE_SIZE}, 1fr); }
game-421 .g421-dice > button {
  all: unset; box-sizing: border-box; display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); padding: 7%;
  margin: 12%; border-radius: 18%; cursor: pointer; box-shadow: var(--rc-elevation-1);
}
game-421 .g421-dice > button[value="4"] { background: var(--g421-four); }
game-421 .g421-dice > button[value="2"] { background: var(--g421-two); }
game-421 .g421-dice > button[value="1"] { background: var(--g421-one); }
game-421 .g421-dice > button.g421-chosen { background: var(--g421-chosen); outline: .15rem solid var(--rc-text-strong); }
game-421 .g421-dice > button > i { width: 62%; aspect-ratio: 1; place-self: center; border-radius: 50%;
  background: var(--g421-pip); box-shadow: inset -.06rem -.06rem .1rem oklch(0% 0 0 / .35); }
@media (hover: hover) { game-421 .g421-dice > button:hover { outline: .15rem solid var(--rc-accent); } }
game-421 .g421-board > svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
game-421 .g421-board > svg rect { fill: none; stroke: var(--g421-line); stroke-width: .05; }
game-421 .g421-board > svg [hidden] { display: none; }
game-421 .g421-board > svg line { stroke: var(--rc-accent); stroke-width: .12; stroke-linecap: round; opacity: .7; }
game-421 .g421-side { display: grid; gap: .3rem; justify-items: start; }
game-421 .g421-time { font-size: 2.4rem; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--rc-text-strong); }
game-421 .g421-count { color: var(--rc-text-muted); }
game-421 .g421-count strong { color: var(--rc-text-strong); font-size: 1.2em; }
game-421 .g421-end { display: grid; gap: .6rem; justify-items: start; margin-top: 1rem; padding: .8rem 1rem;
  border-radius: .5rem; background: color-mix(in oklch, var(--g421-line) 20%, var(--rc-surface)); }
game-421 .g421-end[hidden] { display: none; }
/* téléphone : le temps et le compte sur une ligne, au-dessus de la grille, qui prend toute la largeur */
[display-mode="phone"] game-421 .g421-body { grid-template-columns: minmax(0, 1fr); gap: .6rem; padding: .5rem; }
[display-mode="phone"] game-421 .g421-board { width: 100%; order: 1; }
[display-mode="phone"] game-421 .g421-side { grid-template-columns: auto 1fr; align-items: baseline; column-gap: 1rem; }
[display-mode="phone"] game-421 .g421-time { font-size: 1.8rem; }
[display-mode="phone"] game-421 .g421-end { grid-column: 1 / -1; margin-top: .2rem; }
[display-mode="phone"] game-421 .g421-dice > button { margin: 9%; }
`, {name: 'game-421'})

/**
 * Le jeu de 421 (chemin `#gam/fto/table/play`) : la grille de 7 × 7 dés, les suites trouvées, le temps et le compte
 * des suites, reliés au contrôleur `game421Controller`.
 *
 * - **Grille** : des boutons dans une grille CSS, construite une fois par partie ; les suites trouvées sont des
 *   capsules dans une couche SVG au-dessus (une case vaut 1).
 * - **Choisir une suite** : un clic sur le 4 puis sur le 1 (`g421Select`), ou un glisser du 4 au 1 (`g421Propose`) ;
 *   pendant le glisser, un trait suit le pointeur. Les événements du pointeur servent à la souris et au doigt ; un
 *   doigt garde l'élément où il s'est posé, d'où la recherche du dé sous le point de relâchement.
 * - **Erreurs** : une suite qui n'existe pas fait clignoter ses deux dés en rouge ; une suite déjà trouvée, sa
 *   capsule.
 * - **Temps** : il part du premier coup (`stopwatch` du contrôleur : il ne compte pas quand l'onglet est caché) ; une
 *   tâche planifiée le récrit chaque seconde, arrêtée à la fin de la partie et avec la vue.
 * - **Fin** : le temps, les suites et les erreurs, et « Retour à l'accueil ».
 * - Sans partie en cours (la précédente gagnée, ou aucune), la vue en commence une.
 * - **Téléphone** : le temps et le compte sur une ligne, au-dessus de la grille ; la grille prend toute la largeur.
 *
 * ```html
 * <game-421></game-421>
 * ```
 *
 * @listens g421Started - Une nouvelle grille : la vue est refaite.
 * @listens g421Selected - Le 4 choisi change.
 * @listens g421Found - Une suite trouvée : sa capsule.
 * @listens g421Missed - Une proposition refusée : clignotement.
 * @listens g421Won - La fin de partie.
 * @listens g421Tick - (interne) Le chronomètre.
 * @listens gameHelp - Ouvre l'aide (l'action de l'en-tête, ou `F1`).
 * @fires g421New - Pas de partie en cours à l'affichage.
 * @fires g421Select - `{index}` : un clic sur un dé.
 * @fires g421Propose - `{start, end}` : un glisser d'un dé à un autre.
 */
export class Game421 extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="fto" label="421" actions="gameHelp"></view-title>
        <div class="g421-body">
          <div class="g421-board">
            <div class="g421-dice"></div>
            <svg viewBox="0 0 ${DICE_SIZE} ${DICE_SIZE}" aria-hidden="true"><g name="lines"></g><line name="drag" hidden></line></svg>
          </div>
          <div class="g421-side">
            <div class="g421-time" title="Le temps, depuis le premier coup">0:00</div>
            <div class="g421-count"></div>
            <div class="g421-end" hidden>
              <div name="text"></div>
              <rc-text-button data-path="${HOME_PATH}">Retour à l'accueil</rc-text-button>
            </div>
          </div>
        </div>
      </div>`)
    const element = this.element
    this.elBoard = element.querySelector('.g421-board')
    this.elDice = element.querySelector('.g421-dice')
    this.elLines = element.querySelector('[name="lines"]')
    this.elDrag = element.querySelector('[name="drag"]')
    this.elTime = element.querySelector('.g421-time')
    this.elCount = element.querySelector('.g421-count')
    this.elEnd = element.querySelector('.g421-end')
    this.elEndText = this.elEnd.querySelector('[name="text"]')
    this.drag = null // le glisser en cours : {start, id}
    this.observeDom(this.elBoard, 'pointerdown', 'pointerDown')
    this.observeDom(this.elBoard, 'pointermove', 'pointerMove')
    this.observeDom(this.elBoard, 'pointerup', 'pointerUp')
    this.observeDom(this.elBoard, 'pointercancel', 'pointerCancel')
    keyboard.setViewKeys(KEYS, this)
    this.listen(['g421Started', 'g421Selected', 'g421Found', 'g421Missed', 'g421Won', 'g421Tick', 'gameHelp'])
    if (game421Controller.inProgress) { this.#build() } else { this.emit('g421New') }
  }

  // toute la partie : la grille, les capsules, le temps, le compte
  #build () {
    const grid = game421Controller.grid
    this.elDice.innerHTML = grid.values.map((value, index) => {
      const row = Math.floor(index / DICE_SIZE) + 1
      const column = index % DICE_SIZE + 1
      const pips = PIPS[value].map(([r, c]) => `<i style="grid-area: ${r} / ${c}"></i>`).join('')
      return `<button type="button" value="${value}" data-index="${index}" aria-label="${value}, ligne ${row}, colonne ${column}">${pips}</button>`
    }).join('')
    this.dice = [...this.elDice.children]
    this.elLines.innerHTML = grid.foundLines.map(line => this.#capsule(line)).join('')
    this.#chosen(game421Controller.selected, null)
    this.#count()
    this.elEnd.hidden = true
    this.#tick()
  }

  // la capsule d'une suite : un rectangle aux bouts ronds, du centre du 4 au centre du 1
  #capsule ({start, end}) {
    const [x1, y1] = [start % DICE_SIZE + 0.5, Math.floor(start / DICE_SIZE) + 0.5]
    const [x2, y2] = [end % DICE_SIZE + 0.5, Math.floor(end / DICE_SIZE) + 0.5]
    const length = Math.hypot(x2 - x1, y2 - y1)
    const angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI
    return `<rect data-line="${start}-${end}" x="${-RADIUS}" y="${-RADIUS}" width="${length + 2 * RADIUS}" height="${2 * RADIUS}" ` +
      `rx="${RADIUS}" transform="translate(${x1} ${y1}) rotate(${angle})"></rect>`
  }

  #chosen (index, previous) {
    if (previous !== null) { this.dice[previous]?.classList.remove('g421-chosen') }
    if (index !== null) { this.dice[index]?.classList.add('g421-chosen') }
  }

  #count () {
    const grid = game421Controller.grid
    const total = grid.lines.length
    this.elCount.innerHTML = `<strong>${total - grid.remaining}</strong> / ${total} suites trouvées`
  }

  // le temps, récrit chaque seconde pendant la partie
  #tick () {
    const stopwatch = game421Controller.stopwatch
    const elapsed = stopwatch.elapsed
    this.elTime.textContent = formatDuration(elapsed, {style: 'clock'})
    if (game421Controller.inProgress && stopwatch.running) {
      this.schedule('g421Tick', {}, 1000 - elapsed % 1000, {id: TICK_ID, mode: 'restart'})
    }
  }

  g421TickDispatched () { this.#tick() }

  // ---------------------------------------------------------------- pointeur : clic ou glisser

  #dieAt (e) {
    // un doigt garde l'élément où il s'est posé : le dé est celui qui est sous le point
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('.g421-dice > button')
    return target === null || target === undefined || !this.elDice.contains(target) ? null : Number(target.dataset.index)
  }

  // un point du pointeur, en cases
  #cell (e) {
    const box = this.elBoard.getBoundingClientRect()
    return [(e.clientX - box.left) / box.width * DICE_SIZE, (e.clientY - box.top) / box.height * DICE_SIZE]
  }

  pointerDown (e) {
    if (e.button !== 0 || !game421Controller.inProgress) { return }
    const index = this.#dieAt(e)
    if (index === null) { return }
    this.drag = {start: index, id: e.pointerId, moved: false}
  }

  pointerMove (e) {
    const drag = this.drag
    if (drag === null || e.pointerId !== drag.id) { return }
    const over = this.#dieAt(e)
    if (!drag.moved && over === drag.start) { return }
    drag.moved = true
    if (game421Controller.grid.values[drag.start] !== 4) { return }
    // le trait du glisser, du centre du 4 au pointeur
    const [x, y] = this.#cell(e)
    const line = this.elDrag
    line.setAttribute('x1', drag.start % DICE_SIZE + 0.5)
    line.setAttribute('y1', Math.floor(drag.start / DICE_SIZE) + 0.5)
    line.setAttribute('x2', x)
    line.setAttribute('y2', y)
    line.toggleAttribute('hidden', false)
  }

  pointerUp (e) {
    const drag = this.drag
    if (drag === null || e.pointerId !== drag.id) { return }
    this.drag = null
    this.elDrag.toggleAttribute('hidden', true)
    const end = this.#dieAt(e)
    if (end === drag.start || (!drag.moved && end !== null)) {
      this.emit('g421Select', {index: end}) // un clic
    } else if (end !== null && game421Controller.grid.values[drag.start] === 4) {
      this.emit('g421Propose', {start: drag.start, end}) // un glisser du 4 à un autre dé
    }
  }

  pointerCancel () {
    this.drag = null
    this.elDrag.toggleAttribute('hidden', true)
  }

  // ---------------------------------------------------------------- événements de la partie

  g421StartedDispatched () { this.#build() }

  g421SelectedDispatched ({index, previous}) {
    this.#chosen(index, previous)
    this.#tick() // le premier 4 choisi lance le temps
  }

  g421FoundDispatched ({line}) {
    this.elLines.insertAdjacentHTML('beforeend', this.#capsule(line))
    this.#count()
    this.#tick()
  }

  // un refus : les deux dés (pas de suite), ou la capsule (déjà trouvée), clignotent
  g421MissedDispatched ({start, end, reason}) {
    const flash = [{opacity: 1}, {opacity: 0.25}, {opacity: 1}, {opacity: 0.25}, {opacity: 1}]
    if (reason === 'already') {
      this.elLines.querySelector(`[data-line="${start}-${end}"]`)?.animate(flash, {duration: 600})
      return
    }
    for (const index of [start, end]) {
      this.dice[index]?.animate([{boxShadow: '0 0 0 .3rem var(--g421-error)'}, {boxShadow: '0 0 0 0 transparent'}], {duration: 700, iterations: 2})
    }
    this.#tick()
  }

  g421WonDispatched ({duration, lines, errors}) {
    this.cancel(TICK_ID)
    this.elTime.textContent = formatDuration(duration * 1000, {style: 'clock'})
    this.elEndText.innerHTML = `<strong>Gagné</strong> en ${formatDuration(duration * 1000, {style: 'clock'})} : ${lines} suites, ` +
      `${errors === 0 ? 'aucune erreur' : `${errors} erreur${errors > 1 ? 's' : ''}`}.`
    this.elEnd.hidden = false
  }

  gameHelpDispatched () { openHelp(this) }
}
WComponent.define('game-421', Game421)
