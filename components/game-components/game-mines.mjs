import {Stopwatch, WComponent, WController, css, displayMode, keyboard, markdownToHtml, session} from 'ricochet/ricochet.mjs'
import {localDateTime, random, formatDuration, toInteger} from 'ricochet/ricochet-utils.mjs'
import {showConfirm} from 'ricochet/ui/all.mjs'
import '/components/view-components/view-shared.mjs'

// Le démineur, en cinq parties :
// 1. le modèle de la grille (MinesGrid) : bombes, cascade, drapeaux, fin ; sans DOM ni bus ;
// 2. les réglages (niveaux, limites par appareil) ;
// 3. le contrôleur de la partie (MinesController, l'instance minesController) : réglages, session, temps, fin ;
// 4. le texte de l'aide ;
// 5. la vue (<game-mines>, chemin #gam/min/table) et ses réglages (<game-mines-settings>, menu de l'engrenage).

// ////////////////////////////////////////////
// Le modèle de la grille
// ////////////////////////////////////////////

// les huit directions d'un voisin (ligne, colonne)
const AROUND = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max

/**
 * Une grille du démineur : sa taille, ses bombes, les cases dévoilées et les drapeaux. Aucun accès au DOM ni au bus :
 * le modèle se teste seul (`tests/test-mines.mjs`). Les cases sont numérotées ligne par ligne :
 * `ligne * largeur + colonne`.
 *
 * - **Bombes** : leur nombre est exact. Elles sont tirées au premier dévoilement, jamais sous la case dévoilée ni
 *   autour d'elle (s'il reste assez de place ; sinon, seulement pas sous elle) : le premier coup ouvre toujours une
 *   zone.
 * - **Dévoiler** (`reveal`) : une case sans bombe montre le nombre de bombes voisines ; une case à 0 dévoile ses
 *   voisines, de proche en proche. Un drapeau protège sa case : elle n'est dévoilée ni par un clic, ni par la cascade.
 * - **Drapeau** (`toggleFlag`) : sur une case cachée, posé ou retiré.
 * - **Ouverture rapide** (`chord`) : sur un chiffre dévoilé qui a autant de drapeaux voisins que de bombes voisines,
 *   dévoile ses autres voisines (un drapeau mal posé fait alors perdre).
 * - **Fin** : gagnée dès que toutes les cases sans bombe sont dévoilées (les bombes restantes reçoivent un drapeau) ;
 *   perdue quand une bombe est dévoilée : toutes les bombes apparaissent, et les drapeaux faux sont signalés. Après la
 *   fin, plus rien ne change.
 *
 * Chaque action renvoie les cases qui changent, `[{index, value}]`, la valeur étant celle de `value(index)` :
 * `'-'` cachée, `'F'` drapeau, `0` à `8` dévoilée ; après une défaite, `'X'` la bombe qui a explosé, `'B'` une autre
 * bombe, `'W'` un drapeau faux (les drapeaux justes restent `'F'`).
 *
 * Le tirage utilise le générateur de Ricochet (`random`) : une graine (`random.seed(1)`) le rend prévisible.
 *
 * ```js
 * const grid = new MinesGrid()
 * grid.init(9, 9, 10)
 * grid.reveal(40) // [{index: 40, value: 0}, …] : les bombes sont tirées, la partie commence
 * ```
 */
export class MinesGrid {
  /**
   * @param {number} [width] - La largeur, en cases.
   * @param {number} [height] - La hauteur, en cases.
   * @param {number} [bombs] - Le nombre de bombes.
   */
  constructor (width = 9, height = 9, bombs = 10) {
    if (!this.init(width, height, bombs)) { this.init(9, 9, 10) }
  }

  /**
   * Une grille neuve, toutes ses cases cachées ; les bombes seront tirées au premier dévoilement.
   * @param {number} width - La largeur, en cases (au moins 1).
   * @param {number} height - La hauteur, en cases (au moins 1).
   * @param {number} bombs - Le nombre de bombes (au moins 1, et au moins une case sans bombe).
   * @returns {boolean} `false` si une valeur ne convient pas (la grille ne change pas).
   */
  init (width, height, bombs) {
    if (!integer(width, 1, 1000) || !integer(height, 1, 1000) || !integer(bombs, 1, width * height - 1)) { return false }
    this.width = width
    this.height = height
    this.bombs = bombs
    const size = width * height
    this.mines = new Uint8Array(size) // 1 : une bombe
    this.revealed = new Uint8Array(size) // 1 : dévoilée
    this.flagged = new Uint8Array(size) // 1 : un drapeau
    this.counts = new Uint8Array(size) // le nombre de bombes voisines
    this.around = Array.from({length: size}, (_, index) => this.#around(index))
    this.flags = 0
    this.revealedCount = 0
    this.exploded = null // la bombe dévoilée, qui fait perdre
    /** L'état : `ready` (bombes pas encore tirées), `playing`, `won`, `lost`. */
    this.state = 'ready'
    return true
  }

  // les voisines d'une case, dans la grille
  #around (index) {
    const row = Math.floor(index / this.width)
    const column = index % this.width
    const list = []
    for (const [dr, dc] of AROUND) {
      const r = row + dr
      const c = column + dc
      if (r >= 0 && r < this.height && c >= 0 && c < this.width) { list.push(r * this.width + c) }
    }
    return list
  }

  /** Le nombre de cases. */
  get size () { return this.width * this.height }

  /** Les bombes moins les drapeaux posés (négatif s'il y a trop de drapeaux). */
  get remaining () { return this.bombs - this.flags }

  /** `true` quand la partie est gagnée ou perdue. */
  get over () { return this.state === 'won' || this.state === 'lost' }

  /**
   * Ce que montre une case : `'-'` cachée, `'F'` drapeau, `0` à `8` dévoilée ; après une défaite, `'X'` la bombe qui
   * a explosé, `'B'` une autre bombe, `'W'` un drapeau faux.
   * @param {number} index - La case.
   * @returns {string|number} Sa valeur.
   */
  value (index) {
    if (index === this.exploded) { return 'X' }
    if (this.revealed[index] === 1) { return this.counts[index] }
    if (this.state === 'lost') {
      if (this.mines[index] === 1 && this.flagged[index] === 0) { return 'B' }
      if (this.mines[index] === 0 && this.flagged[index] === 1) { return 'W' }
    }
    return this.flagged[index] === 1 ? 'F' : '-'
  }

  /**
   * Dévoile une case cachée et sans drapeau ; la première tire les bombes.
   * @param {number} index - La case.
   * @returns {Array<{index: number, value: (string|number)}>} Les cases qui changent (vide si rien ne se passe).
   */
  reveal (index) {
    if (this.over || !this.#hidden(index)) { return [] }
    if (this.state === 'ready') { this.#place(index) }
    return this.#open([index])
  }

  /**
   * L'ouverture rapide : sur un chiffre dévoilé entouré d'autant de drapeaux que de bombes, dévoile ses autres
   * voisines.
   * @param {number} index - La case du chiffre.
   * @returns {Array<{index: number, value: (string|number)}>} Les cases qui changent (vide si rien ne se passe).
   */
  chord (index) {
    if (this.state !== 'playing' || this.revealed[index] !== 1 || this.counts[index] === 0) { return [] }
    const around = this.around[index]
    if (around.filter(i => this.flagged[i] === 1).length !== this.counts[index]) { return [] }
    return this.#open(around.filter(i => this.#hidden(i)))
  }

  /**
   * Pose ou retire un drapeau sur une case cachée.
   * @param {number} index - La case.
   * @returns {Array<{index: number, value: string}>} La case, si elle change.
   */
  toggleFlag (index) {
    if (this.over || !integer(index, 0, this.size - 1) || this.revealed[index] === 1) { return [] }
    const flag = this.flagged[index] === 1 ? 0 : 1
    this.flagged[index] = flag
    this.flags += flag === 1 ? 1 : -1
    return [{index, value: this.value(index)}]
  }

  // une case cachée et sans drapeau
  #hidden (index) {
    return integer(index, 0, this.size - 1) && this.revealed[index] === 0 && this.flagged[index] === 0
  }

  // le tirage des bombes, loin de la première case dévoilée
  #place (first) {
    const zone = new Set([first, ...this.around[first]])
    const safe = this.size - zone.size >= this.bombs ? zone : new Set([first])
    const free = []
    for (let index = 0; index < this.size; index++) { if (!safe.has(index)) { free.push(index) } }
    this.#setMines(random.shuffle(free).slice(0, this.bombs))
    this.state = 'playing'
  }

  #setMines (indices) {
    this.mines.fill(0)
    this.counts.fill(0)
    for (const index of indices) {
      this.mines[index] = 1
      for (const i of this.around[index]) { this.counts[i] += 1 }
    }
  }

  // dévoile des cases, et les zones à 0 de proche en proche ; une bombe fait perdre
  #open (starts) {
    const changed = []
    const stack = [...starts]
    while (stack.length > 0) {
      const index = stack.pop()
      if (!this.#hidden(index)) { continue }
      if (this.mines[index] === 1) { return [...changed, ...this.#lose(index)] }
      this.revealed[index] = 1
      this.revealedCount += 1
      changed.push({index, value: this.counts[index]})
      if (this.counts[index] === 0) { stack.push(...this.around[index]) }
    }
    if (this.revealedCount === this.size - this.bombs) { changed.push(...this.#win()) }
    return changed
  }

  // perdue : la bombe qui explose, les autres bombes, les drapeaux faux
  #lose (index) {
    this.state = 'lost'
    this.exploded = index
    const changed = []
    for (let i = 0; i < this.size; i++) {
      const value = this.value(i)
      if (value === 'X' || value === 'B' || value === 'W') { changed.push({index: i, value}) }
    }
    return changed
  }

  // gagnée : les bombes sans drapeau en reçoivent un
  #win () {
    this.state = 'won'
    const changed = []
    for (let i = 0; i < this.size; i++) {
      if (this.mines[i] === 1 && this.flagged[i] === 0) {
        this.flagged[i] = 1
        this.flags += 1
        changed.push({index: i, value: 'F'})
      }
    }
    return changed
  }

  /**
   * La grille, pour la garder (la session) : les listes de cases des bombes (vide avant le premier dévoilement), des
   * cases dévoilées et des drapeaux, et la bombe qui a explosé.
   * @returns {{width: number, height: number, bombs: number, mines: number[], revealed: number[], flagged: number[],
   *   exploded: (number|null)}} La grille.
   */
  serialize () {
    const list = array => array.reduce((indices, value, index) => value === 1 ? [...indices, index] : indices, [])
    return {
      width: this.width,
      height: this.height,
      bombs: this.bombs,
      mines: list(this.mines),
      revealed: list(this.revealed),
      flagged: list(this.flagged),
      exploded: this.exploded
    }
  }

  /**
   * Reprend une grille gardée (`serialize()`), ou une grille de test dont les bombes sont choisies ; l'état s'en
   * déduit.
   * @param {object} data - La grille : `{width, height, bombs, mines, revealed, flagged, exploded}` ; `bombs` vaut par
   *   défaut le nombre de `mines`.
   * @returns {boolean} `false` si la grille ne convient pas (la grille ne change pas).
   */
  load ({width, height, bombs, mines = [], revealed = [], flagged = [], exploded = null} = {}) {
    bombs ??= Array.isArray(mines) ? mines.length : undefined
    const grid = new MinesGrid()
    if (!grid.init(width, height, bombs)) { return false }
    const valid = list => Array.isArray(list) && list.every(i => integer(i, 0, grid.size - 1)) && new Set(list).size === list.length
    if (!valid(mines) || !valid(revealed) || !valid(flagged)) { return false }
    if (mines.length !== 0 && mines.length !== bombs) { return false }
    if (mines.length === 0 && (revealed.length !== 0 || exploded !== null)) { return false }
    const mine = new Set(mines)
    if (revealed.some(i => mine.has(i)) || revealed.some(i => flagged.includes(i))) { return false }
    if (exploded !== null && (!mine.has(exploded) || flagged.includes(exploded))) { return false }
    grid.#setMines(mines)
    for (const i of revealed) { grid.revealed[i] = 1 }
    for (const i of flagged) { grid.flagged[i] = 1 }
    grid.revealedCount = revealed.length
    grid.flags = flagged.length
    grid.exploded = exploded
    grid.state = mines.length === 0 ? 'ready' : exploded !== null ? 'lost' : grid.revealedCount === grid.size - bombs ? 'won' : 'playing'
    Object.assign(this, grid)
    return true
  }
}

// ////////////////////////////////////////////
// Les réglages
// ////////////////////////////////////////////

/** Les niveaux tout faits, par appareil : largeur, hauteur, bombes. `custom` : les trois réglages du joueur. */
export const MINES_LEVELS = {
  pc: {beginner: {width: 9, height: 9, bombs: 10}, intermediate: {width: 16, height: 16, bombs: 40}, expert: {width: 30, height: 16, bombs: 99}},
  phone: {beginner: {width: 9, height: 9, bombs: 10}, intermediate: {width: 10, height: 14, bombs: 22}, expert: {width: 12, height: 20, bombs: 50}}
}
/** Les noms des niveaux, dans l'ordre du menu. */
export const MINES_LEVEL_NAMES = ['beginner', 'intermediate', 'expert', 'custom']
/** Les limites du niveau personnalisé, par appareil : `[min, max]` de la largeur et de la hauteur. */
export const MINES_LIMITS = {pc: {width: [5, 30], height: [5, 20]}, phone: {width: [5, 12], height: [5, 20]}}

/**
 * Le nombre maximal de bombes d'une grille : un tiers des cases.
 * @param {number} width - La largeur.
 * @param {number} height - La hauteur.
 * @returns {number} Le maximum.
 */
export const minesMaxBombs = (width, height) => Math.floor(width * height / 3)

/**
 * Les noms des items de configuration des réglages d'un appareil.
 * @param {string} device - `pc` ou `phone`.
 * @returns {{level: string, width: string, height: string, bombs: string}} Les noms des items.
 */
export const minesItems = device => ({
  level: `game-mines-${device}-level`,
  width: `game-mines-${device}-width`,
  height: `game-mines-${device}-height`,
  bombs: `game-mines-${device}-bombs`
})

/**
 * Les réglages d'une partie, corrigés : un niveau connu (par défaut, débutant) ; pour un niveau tout fait, sa taille
 * et ses bombes ; pour le niveau personnalisé, des valeurs ramenées dans les limites de l'appareil (une valeur
 * illisible prend celle du niveau débutant).
 * @param {string} device - `pc` ou `phone`.
 * @param {object} values - `{level, width, height, bombs}`, nombres ou textes (des items).
 * @returns {{level: string, width: number, height: number, bombs: number}} Les réglages.
 */
export const minesSettings = (device, {level, width, height, bombs} = {}) => {
  const levels = MINES_LEVELS[device] ?? MINES_LEVELS.pc
  if (!MINES_LEVEL_NAMES.includes(level)) { level = 'beginner' }
  if (level !== 'custom') { return {level, ...levels[level]} }
  const limits = MINES_LIMITS[device] ?? MINES_LIMITS.pc
  width = toInteger(width, {fallback: levels.beginner.width, min: limits.width[0], max: limits.width[1]})
  height = toInteger(height, {fallback: levels.beginner.height, min: limits.height[0], max: limits.height[1]})
  bombs = toInteger(bombs, {fallback: Math.min(levels.beginner.bombs, minesMaxBombs(width, height)), min: 1, max: minesMaxBombs(width, height)})
  return {level, width, height, bombs}
}

// ////////////////////////////////////////////
// Le contrôleur de la partie
// ////////////////////////////////////////////

const SESSION_NAME = 'game-mines' // la partie en cours, dans la session de Ricochet (sessionStorage)

/**
 * La partie de démineur : la grille (le modèle, `MinesGrid`), les réglages, le mode du clic, le temps de jeu, gardés
 * dans la session, reliés aux vues par des événements. Sans DOM : la vue envoie des ordres, le contrôleur répond par
 * des événements qui disent exactement ce qui change.
 *
 * Le contrôleur est créé à l'import du module (`minesController`) : la partie survit quand on quitte la vue et qu'on
 * y revient. À l'affichage, la vue lit la partie (`grid` : `width`, `height`, `value(index)`, `remaining`, `state` ;
 * `mode`, `settings`, `stopwatch`), puis suit les événements.
 *
 * - **Réglages** : un jeu d'items par appareil (`pc`, `phone`, selon `displayMode`) : le niveau, et la largeur, la
 *   hauteur et le nombre de bombes du niveau personnalisé (`minesItems`, `minesSettings`). L'ordre `minesSettings`
 *   les corrige et les écrit ; quand la taille ou le nombre de bombes changent, une nouvelle partie commence.
 * - **Clic** (`minesClick`) : sur une case cachée, la dévoiler (mode `dig`) ou y poser un drapeau (mode `flag`) ; sur
 *   un chiffre, l'ouverture rapide. **Drapeau** (`minesFlag`, le clic droit ou l'appui long) : posé ou retiré, quel
 *   que soit le mode.
 * - **Temps de jeu** (`stopwatch`, `duration`) : il part du premier dévoilement et ne compte que lorsque l'onglet est
 *   visible (`Stopwatch` de Ricochet) ; arrêté à la fin.
 * - **Partie en cours** : gardée dans la session après chaque action (la grille, le temps, le mode). Un rechargement
 *   la reprend ; un nouvel onglet commence une nouvelle partie.
 * - **Fin** : gagnée ou perdue, `minesEnded` pour la vue, `gameEnded` pour le futur module des statistiques ; une
 *   partie commencée et remplacée par une autre (nouvelle partie, autres réglages) est annoncée abandonnée.
 *
 * @item {in,out} game-mines-pc-level - Le niveau, sur PC : `beginner`, `intermediate`, `expert`, `custom`.
 * @item {in,out} game-mines-pc-width - La largeur du niveau personnalisé, sur PC (5 à 30).
 * @item {in,out} game-mines-pc-height - La hauteur du niveau personnalisé, sur PC (5 à 20).
 * @item {in,out} game-mines-pc-bombs - Le nombre de bombes du niveau personnalisé, sur PC (au plus un tiers des cases).
 * @item {in,out} game-mines-phone-level - Le niveau, sur téléphone.
 * @item {in,out} game-mines-phone-width - La largeur du niveau personnalisé, sur téléphone (5 à 12).
 * @item {in,out} game-mines-phone-height - La hauteur du niveau personnalisé, sur téléphone (5 à 20).
 * @item {in,out} game-mines-phone-bombs - Le nombre de bombes du niveau personnalisé, sur téléphone.
 * @listens minesNew - Une nouvelle partie, avec les réglages en cours.
 * @listens minesClick - `{index}` : le clic d'une case, selon le mode.
 * @listens minesFlag - `{index}` : un drapeau posé ou retiré.
 * @listens minesMode - `{mode}` : `dig` ou `flag` ; sans `mode`, l'autre.
 * @listens minesSettings - `{level, width, height, bombs}` : les réglages, corrigés puis écrits dans les items.
 * @fires minesStarted - `{width, height, bombs}` : une nouvelle grille ; la vue repart de zéro.
 * @fires minesCells - `{cells, remaining}` : les cases qui changent, `[{index, value}]` (voir `MinesGrid.value`), et
 *   les bombes restantes (bombes moins drapeaux).
 * @fires minesEnded - `{state, duration}` : la fin, `won` ou `lost` ; `duration` en secondes.
 * @fires minesModeChanged - `{mode}` : le mode du clic change.
 * @fires gameEnded - `{game: 'mines', outcome, score, duration, at, device, details: {level, width, height, bombs,
 *   revealed, safe}}` : pour les statistiques ; `won`, `lost`, ou `abandoned` (une partie commencée remplacée par une
 *   autre) ; score : le temps de jeu en secondes d'une partie gagnée, `null` sinon ; `device` : `pc` ou `phone` (le
 *   jeu de réglages) ; `revealed` : les cases dévoilées sur `safe`, les cases sans bombe.
 */
export class MinesController extends WController {
  /**
   * @param {string} [device] - `pc` ou `phone` : le jeu de réglages (par défaut, selon `displayMode`).
   */
  constructor (device = displayMode === 'phone' ? 'phone' : 'pc') {
    super()
    this.device = device
    this.items = minesItems(device)
    this.settings = minesSettings(device)
    /** Les réglages du niveau personnalisé (ceux des items), même quand un autre niveau est choisi : le menu les montre. */
    this.custom = minesSettings(device, {level: 'custom'})
    this.grid = new MinesGrid(this.settings.width, this.settings.height, this.settings.bombs)
    /** Le mode du clic : `dig` (dévoiler) ou `flag` (drapeau). */
    this.mode = 'dig'
    // le temps de jeu, onglet visible seulement ; gardé dans la session quand l'onglet est caché
    this.stopwatch = new Stopwatch({onPause: () => this.#persist()})
    this.writing = false // pendant l'écriture des items par minesSettings : leurs changements sont ignorés
    this.#restore()
    this.listen(['minesNew', 'minesClick', 'minesFlag', 'minesMode', 'minesSettings'])
    this.observeItems(Object.values(this.items))
  }

  /** Le temps de jeu, en secondes (entières), depuis le premier dévoilement ; onglet caché, il ne compte pas. */
  get duration () { return Math.round(this.stopwatch.elapsed / 1000) }

  /** Une partie commencée (le temps tourne) et pas finie : « Nouvelle partie » la ferait abandonner. */
  get inProgress () { return this.stopwatch.running && this.grid.state === 'playing' }

  itemsChanged (items) {
    if (this.writing) { return }
    const {level, width, height, bombs} = this.items
    this.custom = minesSettings(this.device, {level: 'custom', width: items[width], height: items[height], bombs: items[bombs]})
    this.#apply(minesSettings(this.device, {level: items[level], width: items[width], height: items[height], bombs: items[bombs]}))
  }

  // de nouveaux réglages : une nouvelle partie si la taille ou les bombes changent
  #apply (settings) {
    this.settings = settings
    const grid = this.grid
    if (grid.width !== settings.width || grid.height !== settings.height || grid.bombs !== settings.bombs) {
      this.minesNewDispatched()
    } else {
      this.#persist()
    }
  }

  minesNewDispatched () {
    if (this.stopwatch.running) { this.#stats('abandoned') }
    const {width, height, bombs} = this.settings
    this.grid.init(width, height, bombs)
    this.stopwatch.reset()
    this.#persist()
    this.emit('minesStarted', {width, height, bombs})
  }

  minesSettingsDispatched (values = {}) {
    const settings = minesSettings(this.device, values)
    this.writing = true
    this.setItem(this.items.level, settings.level)
    // les valeurs du niveau personnalisé ne sont écrites que pour lui : un niveau tout fait les garde
    if (settings.level === 'custom') {
      this.custom = settings
      for (const name of ['width', 'height', 'bombs']) { this.setItem(this.items[name], String(settings[name])) }
    }
    this.writing = false
    this.#apply(settings)
  }

  minesModeDispatched ({mode} = {}) {
    mode = mode === 'dig' || mode === 'flag' ? mode : this.mode === 'dig' ? 'flag' : 'dig'
    if (mode === this.mode) { return }
    this.mode = mode
    this.#persist()
    this.emit('minesModeChanged', {mode})
  }

  minesClickDispatched ({index} = {}) {
    index = Number(index)
    const grid = this.grid
    const cells = grid.revealed[index] === 1 ? grid.chord(index) : this.mode === 'flag' ? grid.toggleFlag(index) : grid.reveal(index)
    this.#played(cells)
  }

  minesFlagDispatched ({index} = {}) { this.#played(this.grid.toggleFlag(Number(index))) }

  // après une action : le temps, les cases, la fin
  #played (cells) {
    if (cells.length === 0) { return }
    const grid = this.grid
    if (grid.state === 'playing') { this.stopwatch.start() }
    this.emit('minesCells', {cells, remaining: grid.remaining})
    if (grid.over) {
      this.stopwatch.stop()
      this.emit('minesEnded', {state: grid.state, duration: this.duration})
      this.#stats(grid.state)
    }
    this.#persist()
  }

  // la fin de partie, pour les statistiques
  #stats (outcome) {
    const duration = this.duration
    const {level} = this.settings
    const {width, height, bombs} = this.grid
    this.emit('gameEnded', {
      game: 'mines',
      outcome,
      score: outcome === 'won' ? duration : null,
      duration,
      at: localDateTime(),
      device: this.device, // 'pc' ou 'phone' : le jeu de réglages
      details: {level, width, height, bombs, revealed: this.grid.revealedCount, safe: this.grid.size - bombs}
    })
  }

  // la partie en cours, reprise de la session si elle y est et qu'elle est lisible
  #restore () {
    const saved = session.get(SESSION_NAME, null)
    if (saved === null || !this.grid.load(saved.grid ?? {})) { return }
    this.mode = saved.mode === 'flag' ? 'flag' : 'dig'
    this.stopwatch.reset(saved.elapsed)
    if (saved.running === true && this.grid.state === 'playing') { this.stopwatch.start() }
  }

  // la partie en cours, dans la session
  #persist () {
    session.set(SESSION_NAME, {
      grid: this.grid.serialize(),
      mode: this.mode,
      elapsed: this.stopwatch.elapsed,
      running: this.stopwatch.running
    })
  }
}

/** Le contrôleur de la partie, créé à l'import. */
export const minesController = new MinesController()

// ////////////////////////////////////////////
// Le texte de l'aide (Markdown de Ricochet)
// ////////////////////////////////////////////

const HELP_TEXT = `
### Le jeu

Des bombes sont cachées dans la grille. Il faut dévoiler **toutes les cases sans bombe**, sans jamais en faire
exploser une. Une case dévoilée montre le nombre de bombes parmi ses huit voisines ; une case sans bombe voisine
dévoile toute seule ses voisines, de proche en proche. Le premier coup ne tombe jamais sur une bombe, ni à côté.

La partie est gagnée dès que toutes les cases sans bombe sont dévoilées : il n'est pas nécessaire de poser les
drapeaux. Elle est perdue quand une bombe explose : la grille montre alors les bombes, les drapeaux justes (sur fond
vert) et les drapeaux faux (bombe barrée).

### Jouer

| Geste | Effet |
| --- | --- |
| Clic | dévoile la case (en mode :shovel: pioche) ou y pose un drapeau (en mode :flag: drapeau) |
| Clic droit, ou appui long (téléphone) | pose ou retire un drapeau, quel que soit le mode |
| Clic sur un chiffre | quand ses drapeaux voisins sont tous posés, dévoile ses autres voisines (ouverture rapide) |
| \`F1\` | cette aide |

Sur téléphone, un toucher vaut un clic ; l'appui long (près d'une demi-seconde) pose le drapeau, avec une petite
vibration quand le téléphone le permet. Un drapeau protège sa case : elle ne peut pas être dévoilée par erreur. Attention à l'ouverture rapide : si un
drapeau voisin est mal posé, une bombe explose.

### La barre

- À gauche, les **bombes restantes** : le nombre de bombes moins le nombre de drapeaux posés.
- Le **mode** du clic : :shovel: pioche ou :flag: drapeau.
- **Nouvelle partie** : une autre grille, avec les mêmes réglages. Pendant une partie commencée, une confirmation est
  demandée : la partie quittée compte comme un échec (abandon) dans les statistiques.
- À droite, le **temps**, qui part du premier coup. Il s'arrête quand l'onglet n'est plus affiché, et reprend à son
  retour.

### Les réglages

L'engrenage :cog: de l'en-tête choisit le niveau : débutant, intermédiaire, expert, ou personnalisé (largeur,
hauteur et nombre de bombes, au plus un tiers des cases). Les réglages du téléphone sont distincts de ceux du PC.
`

// ////////////////////////////////////////////
// La vue
// ////////////////////////////////////////////

/** Les noms des niveaux, en français. */
export const MINES_LEVEL_LABELS = {beginner: 'Débutant', intermediate: 'Intermédiaire', expert: 'Expert', custom: 'Personnalisé'}
const TICK_ID = 'mines-tick' // le chronomètre, une tâche planifiée chaque seconde
const PRESS_ID = 'mines-press' // l'appui long d'un doigt, une tâche planifiée
const PRESS_DELAY = 450 // la durée d'un appui long (ms)
const PRESS_MOVE = 10 // le déplacement (px) au-delà duquel l'appui devient un défilement
// la grille qui tremble quand une bombe explose
const SHAKE = ['0', '-.5rem', '.5rem', '-.4rem', '.4rem', '-.2rem', '0'].map(x => ({transform: `translateX(${x})`}))
// le contenu d'une case, selon sa valeur (les chiffres sont écrits, le 0 est vide)
const ICONS = {F: 'flag', B: 'bomb', X: 'bomb', W: 'bomb'}
// les touches de la vue
const KEYS = [{key: 'F1', action: {event: 'gameHelp'}}]

css(`
game-mines {
  /* les couleurs du jeu, de jour et de nuit */
  --mn-hidden: light-dark(oklch(74% .08 235), oklch(46% .07 235));
  --mn-hidden-hover: light-dark(oklch(80% .09 235), oklch(52% .08 235));
  --mn-light: light-dark(oklch(88% .05 235), oklch(58% .06 235));
  --mn-dark: light-dark(oklch(58% .08 235), oklch(34% .05 235));
  --mn-open: light-dark(oklch(97% .01 235), oklch(26% .02 235));
  --mn-line: light-dark(oklch(86% .02 235), oklch(36% .02 235));
  --mn-flag: light-dark(oklch(55% .21 27), oklch(68% .19 27));
  --mn-exploded: light-dark(oklch(64% .22 27), oklch(52% .2 27));
  --mn-good: light-dark(oklch(82% .13 150), oklch(46% .11 150));
  --mn-wrong: light-dark(oklch(85% .1 70), oklch(50% .1 70));
  --mn-1: light-dark(oklch(50% .2 260), oklch(72% .15 260));
  --mn-2: light-dark(oklch(52% .16 145), oklch(74% .16 145));
  --mn-3: light-dark(oklch(55% .21 27), oklch(70% .18 27));
  --mn-4: light-dark(oklch(38% .17 285), oklch(72% .13 300));
  --mn-5: light-dark(oklch(42% .12 45), oklch(70% .12 55));
  --mn-6: light-dark(oklch(52% .1 195), oklch(76% .11 195));
  --mn-7: light-dark(oklch(25% 0 0), oklch(90% 0 0));
  --mn-8: light-dark(oklch(55% 0 0), oklch(72% 0 0));
  /* la taille d'une case : la grille tient dans la vue, entre 1.3rem et 2.3rem */
  --mn-cell: clamp(1.3rem, min((100vw - 4rem) / var(--mn-width), (100vh - 17rem) / var(--mn-height)), 2.3rem);
}
game-mines .mn-body { display: grid; justify-content: center; justify-items: center; gap: .8rem; padding: 1rem; }
/* la barre : bombes restantes, mode, nouvelle partie, temps */
game-mines .mn-bar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; width: 100%;
  min-width: min(100%, 24rem); padding: .4rem .8rem; border-radius: .6rem; background: var(--rc-surface); }
game-mines .mn-counter { display: flex; align-items: center; gap: .4rem; min-width: 5.5rem; font-size: 1.6rem;
  font-weight: 700; font-variant-numeric: tabular-nums; color: var(--rc-text-strong); }
game-mines .mn-counter rc-icon { color: var(--rc-text-muted); }
game-mines .mn-remaining.mn-over { color: var(--rc-danger); }
game-mines .mn-time { justify-content: flex-end; }
game-mines .mn-actions { display: flex; align-items: center; gap: .6rem; }
game-mines .mn-mode { display: flex; border-radius: .5rem; overflow: hidden; border: 1px solid var(--rc-border); }
game-mines .mn-mode > rc-icon-button { border-radius: 0; }
game-mines .mn-mode > rc-icon-button[active] { background: var(--rc-accent); color: var(--rc-on-accent, white); }
/* la grille : une case = un bouton ; les cases cachées en relief, les cases dévoilées à plat */
game-mines .mn-board { padding: .5rem; border-radius: .6rem; background: var(--mn-dark); }
game-mines .mn-grid { display: grid; grid-template-columns: repeat(var(--mn-width), var(--mn-cell));
  grid-auto-rows: var(--mn-cell); user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
game-mines .mn-grid > button {
  all: unset; box-sizing: border-box; display: grid; place-items: center; position: relative;
  font-size: calc(var(--mn-cell) * .62); font-weight: 800; line-height: 1; cursor: pointer;
  background: var(--mn-hidden);
  box-shadow: inset 2px 2px 0 var(--mn-light), inset -2px -2px 0 var(--mn-dark);
}
@media (hover: hover) { game-mines .mn-grid:not([state="won"], [state="lost"]) > button[v="-"]:hover { background: var(--mn-hidden-hover); } }
game-mines .mn-grid > button:not([v="-"], [v="F"]) { background: var(--mn-open); box-shadow: inset 0 0 0 .5px var(--mn-line); cursor: default; }
game-mines .mn-grid > button[v="F"] rc-icon { color: var(--mn-flag); }
game-mines .mn-grid > button[v="1"] { color: var(--mn-1); }
game-mines .mn-grid > button[v="2"] { color: var(--mn-2); }
game-mines .mn-grid > button[v="3"] { color: var(--mn-3); }
game-mines .mn-grid > button[v="4"] { color: var(--mn-4); }
game-mines .mn-grid > button[v="5"] { color: var(--mn-5); }
game-mines .mn-grid > button[v="6"] { color: var(--mn-6); }
game-mines .mn-grid > button[v="7"] { color: var(--mn-7); }
game-mines .mn-grid > button[v="8"] { color: var(--mn-8); }
/* la fin : la bombe qui a explosé sur fond rouge, les drapeaux justes sur fond vert, les faux barrés */
game-mines .mn-grid > button[v="B"] { color: var(--rc-text-strong); }
game-mines .mn-grid > button[v="X"] { background: var(--mn-exploded); color: white; }
game-mines .mn-grid:is([state="won"], [state="lost"]) > button[v="F"] { background: var(--mn-good); box-shadow: inset 0 0 0 .5px var(--mn-line); }
game-mines .mn-grid > button[v="W"] { background: var(--mn-wrong); color: var(--rc-text-strong); }
game-mines .mn-grid > button[v="W"]::after { content: ''; position: absolute; inset: 18%;
  background: linear-gradient(to top right, transparent calc(50% - 1.5px), var(--mn-flag) calc(50% - 1.5px),
    var(--mn-flag) calc(50% + 1.5px), transparent calc(50% + 1.5px)); }
game-mines .mn-end { display: flex; align-items: center; gap: .6rem; padding: .6rem 1rem; border-radius: .5rem;
  font-size: 1.1rem; }
game-mines .mn-end[hidden] { display: none; }
game-mines .mn-end[state="won"] { background: color-mix(in oklch, var(--mn-good) 45%, var(--rc-surface)); }
game-mines .mn-end[state="lost"] { background: color-mix(in oklch, var(--mn-exploded) 30%, var(--rc-surface)); }
/* téléphone : la grille prend la largeur de l'écran (elle peut défiler en hauteur), la barre est plus compacte */
[display-mode="phone"] game-mines { --mn-cell: min(2.6rem, (100vw - 2.2rem) / var(--mn-width)); }
[display-mode="phone"] game-mines .mn-body { padding: .5rem .3rem; gap: .5rem; }
[display-mode="phone"] game-mines .mn-bar { min-width: 0; gap: .4rem; padding: .3rem .5rem; }
[display-mode="phone"] game-mines .mn-counter { min-width: 0; font-size: 1.3rem; gap: .25rem; }
[display-mode="phone"] game-mines .mn-actions { gap: .4rem; }
[display-mode="phone"] game-mines .mn-board { padding: .3rem; }
[display-mode="phone"] game-mines .mn-grid { touch-action: manipulation; }
[display-mode="phone"] game-mines .mn-end { font-size: 1rem; padding: .5rem .8rem; }
[display-mode="phone"] #mines-help .mn-help td:first-child { white-space: normal; }
/* la fenêtre d'aide */
#mines-help > dialog { width: min(44rem, calc(100vw - 2rem)); }
#mines-help .mn-help { max-height: min(32rem, 70vh); overflow-y: auto; padding: 0 .3rem; line-height: 1.45; }
#mines-help .mn-help h3 { margin: 1rem 0 .4rem; font-size: 1.05em; text-decoration: none; color: var(--rc-text-strong); }
#mines-help .mn-help :is(p, ul) { margin: .4rem 0; }
#mines-help .mn-help table { border-collapse: collapse; margin: .4rem 0; }
#mines-help .mn-help :is(th, td) { padding: .25rem .6rem; border-bottom: 1px solid var(--rc-border); text-align: left;
  vertical-align: top; }
#mines-help .mn-help td:first-child { white-space: nowrap; }
#mines-help .mn-help code { padding: 0 .25em; border-radius: .25em; background: var(--rc-surface); }
/* les réglages, dans le menu de l'engrenage */
game-mines-settings { display: grid; gap: .3rem; min-width: 16rem; }
game-mines-settings > span { font-size: .85em; color: var(--rc-text-muted); }
game-mines-settings rc-text-button > button { width: 100%; justify-content: flex-start; }
game-mines-settings rc-text-button[current] > button { border-color: var(--rc-accent); box-shadow: inset 0 0 0 1px var(--rc-accent); }
game-mines-settings .mn-custom { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: .4rem; margin-top: .4rem;
  padding-top: .5rem; border-top: 1px solid var(--rc-border); }
game-mines-settings .mn-custom > span { grid-column: 1 / -1; font-size: .85em; color: var(--rc-text-muted); }
game-mines-settings .mn-custom label { display: grid; gap: .15rem; font-size: .8em; color: var(--rc-text-muted); }
game-mines-settings .mn-custom rc-text-button { grid-column: 1 / -1; }
`, {name: 'game-mines'})

/**
 * Le démineur (chemin `#gam/min/table`, mode `mines`) : la grille de la partie (le contrôleur `minesController`), la
 * barre, l'aide.
 *
 * - **En-tête** : `<view-title>` avec le niveau et la taille ; les actions : les réglages (l'engrenage, un menu
 *   `<game-mines-settings>`) et l'aide (`gameHelp`, ou `F1`).
 * - **Barre** : les bombes restantes (en rouge s'il y a trop de drapeaux), le mode du clic (pioche ou drapeau, deux
 *   boutons dont l'un est actif), « Nouvelle partie » (pendant une partie commencée, `inProgress` du contrôleur, une
 *   confirmation : `showConfirm`), le temps (le `stopwatch` du contrôleur, récrit chaque seconde
 *   par une tâche planifiée).
 * - **Grille** : un bouton par case, construits à chaque nouvelle grille ; ensuite, seules les cases qui changent sont
 *   récrites (attribut `v` : la valeur de la case, d'où la couleur). Les cases cachées sont en relief, les cases
 *   dévoilées à plat, les chiffres de couleurs classiques. Clic : `minesClick` ; clic droit : `minesFlag` (le menu du
 *   navigateur est retenu). Les boutons ne prennent pas le focus.
 * - **Taille des cases** : la grille tient dans la vue (largeur et hauteur de la fenêtre), entre 1,3 et 2,3 rem par
 *   case (variable `--mn-cell`, calculée par le CSS d'après `--mn-width` et `--mn-height`, posées sur la vue).
 * - **Doigt** : un toucher vaut un clic ; un appui long (450 ms, sans bouger de plus de 10 px) pose ou retire un
 *   drapeau (`minesFlag`), avec une vibration si le téléphone le permet ; le clic qui suit, quand le doigt se relève,
 *   est ignoré, et le menu que certains téléphones ouvrent sur un appui long est retenu.
 * - **Fin** : perdue, la grille tremble ; la bombe qui a explosé est sur fond rouge, les drapeaux justes sur fond
 *   vert, les drapeaux faux barrés ; un message sous la grille donne le résultat et le temps.
 * - **Aide** : une fenêtre (`rc-dialog`), un seul texte, remplie à sa première ouverture.
 *
 * **Téléphone** : les réglages du téléphone (niveaux et limites, `MINES_LEVELS.phone`) ; la grille prend la largeur
 * de l'écran (cases jusqu'à 2,6 rem) et peut défiler en hauteur ; le titre ne garde que le niveau et la taille ; la
 * barre est plus compacte, « Nouvelle partie » n'a que son icône ; les actions de l'en-tête sont dans son menu (⋮), sauf l'aide.
 *
 * Les couleurs sont des variables de la vue (`--mn-…`), de jour et de nuit ; le reste vient de la palette `view`.
 *
 * ```html
 * <game-mines></game-mines>
 * ```
 *
 * @listens minesStarted - Une nouvelle grille : la vue est refaite.
 * @listens minesCells - Des cases changent, et les bombes restantes.
 * @listens minesEnded - La fin de partie : tremblement, message.
 * @listens minesModeChanged - Le mode du clic.
 * @listens minesTick - (interne) Le chronomètre.
 * @listens minesPress - (interne) `{index}` : l'appui long d'un doigt, planifié.
 * @listens gameHelp - Ouvre l'aide (l'action de l'en-tête, ou `F1`).
 * @fires minesClick - `{index}` : un clic sur une case.
 * @listens minesNewAsked - Le bouton « Nouvelle partie » : confirmation, s'il y a une partie en cours.
 * @listens minesNewConfirmed - `{value}` : la réponse à la confirmation (`ok` : abandonner).
 * @fires minesFlag - `{index}` : un clic droit, ou un appui long, sur une case.
 * @fires minesNew - Une nouvelle partie (confirmée s'il le fallait).
 */
export class GameMines extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="min" actions="minesSettings gameHelp"></view-title>
        <div class="mn-body">
          <div class="mn-bar">
            <div class="mn-counter mn-remaining" title="Les bombes restantes : bombes moins drapeaux"><rc-icon icon="bomb" size="1.3rem"></rc-icon><span></span></div>
            <div class="mn-actions">
              <div class="mn-mode" role="group" aria-label="Mode du clic">
                <rc-icon-button flat icon="shovel" name="dig" title="Mode pioche : un clic dévoile la case" data-event="minesMode" data-param='{"mode": "dig"}'></rc-icon-button>
                <rc-icon-button flat icon="flag" name="flag" title="Mode drapeau : un clic pose ou retire un drapeau" data-event="minesMode" data-param='{"mode": "flag"}'></rc-icon-button>
              </div>
              <rc-icon-button icon="redo" data-event="minesNewAsked" title="Nouvelle partie, avec les mêmes réglages">${displayMode === 'phone' ? '' : 'Nouvelle partie'}</rc-icon-button>
            </div>
            <div class="mn-counter mn-time" title="Le temps, depuis le premier coup"><rc-icon icon="stopwatch" size="1.3rem"></rc-icon><span>0:00</span></div>
          </div>
          <div class="mn-board"><div class="mn-grid"></div></div>
          <div class="mn-end" aria-live="polite" hidden></div>
        </div>
      </div>`)
    const element = this.element
    this.elTitle = element.querySelector('view-title')
    this.elRemaining = element.querySelector('.mn-remaining')
    this.elRemainingText = this.elRemaining.querySelector('span')
    this.elTime = element.querySelector('.mn-time > span')
    this.elDig = element.querySelector('[name="dig"]')
    this.elFlag = element.querySelector('[name="flag"]')
    this.elBoard = element.querySelector('.mn-board')
    this.elGrid = element.querySelector('.mn-grid')
    this.elEnd = element.querySelector('.mn-end')
    this.elHelp = null // la fenêtre d'aide, créée à sa première ouverture
    this.#build()
    this.#mode(minesController.mode)
    this.observeDom(this.elGrid, 'click', 'gridClicked')
    this.observeDom(this.elGrid, 'contextmenu', 'gridContextMenu')
    this.observeDom(this.elGrid, 'mousedown', 'gridPressed')
    this.observeDom(this.elGrid, 'pointerdown', 'pointerDown')
    this.observeDom(this.elGrid, 'pointermove', 'pointerMove')
    this.observeDom(this.elGrid, 'pointerup', 'pointerEnd')
    this.observeDom(this.elGrid, 'pointercancel', 'pointerEnd')
    this.press = null // l'appui d'un doigt en cours : {index, x, y}
    this.pressed = false // un appui long vient de poser un drapeau : le clic qui suit est ignoré
    keyboard.setViewKeys(KEYS, this)
    this.listen(['minesStarted', 'minesCells', 'minesEnded', 'minesModeChanged', 'minesTick', 'minesPress',
      'minesNewAsked', 'minesNewConfirmed', 'gameHelp'])
  }

  // toute la partie : le titre, la grille, les bombes restantes, le temps, la fin
  #build () {
    const grid = minesController.grid
    const {level} = minesController.settings
    // le titre : le niveau, la taille et les bombes (sur téléphone, sans le nom du jeu ni les bombes : la place manque)
    this.elTitle.setAttribute('label', displayMode === 'phone'
      ? `${MINES_LEVEL_LABELS[level]}, ${grid.width} × ${grid.height}`
      : `Démineur · ${MINES_LEVEL_LABELS[level]}, ${grid.width} × ${grid.height}, ${grid.bombs} bombes`)
    this.element.style.setProperty('--mn-width', grid.width)
    this.element.style.setProperty('--mn-height', grid.height)
    this.elGrid.innerHTML = Array.from({length: grid.size}, (_, index) =>
      `<button type="button" data-index="${index}" aria-label="ligne ${Math.floor(index / grid.width) + 1}, colonne ${index % grid.width + 1}"></button>`).join('')
    this.cells = [...this.elGrid.children]
    this.cells.forEach((cell, index) => this.#cell(cell, grid.value(index)))
    this.#state()
    this.#remaining(grid.remaining)
    this.#end()
    this.#tick()
  }

  // une case : sa valeur (attribut 'v') et son contenu
  #cell (cell, value) {
    value = String(value)
    if (cell.getAttribute('v') === value) { return }
    cell.setAttribute('v', value)
    const icon = ICONS[value]
    cell.innerHTML = icon !== undefined ? `<rc-icon icon="${icon}" size="1.1em"></rc-icon>` : value === '0' || value === '-' ? '' : value
  }

  #state () {
    const state = minesController.grid.state
    if (state === 'won' || state === 'lost') { this.elGrid.setAttribute('state', state) } else { this.elGrid.removeAttribute('state') }
  }

  #remaining (remaining) {
    this.elRemainingText.textContent = String(remaining)
    this.elRemaining.classList.toggle('mn-over', remaining < 0)
  }

  #mode (mode) {
    this.elDig.toggleAttribute('active', mode === 'dig')
    this.elFlag.toggleAttribute('active', mode === 'flag')
  }

  // le message de fin, s'il y a lieu
  #end () {
    const {state} = minesController.grid
    const over = state === 'won' || state === 'lost'
    this.elEnd.hidden = !over
    if (!over) { return }
    this.elEnd.setAttribute('state', state)
    const time = formatDuration(minesController.duration * 1000, {style: 'clock'})
    this.elEnd.innerHTML = state === 'won'
      ? `<strong>Gagné</strong> en ${time} : toutes les cases sans bombe sont dévoilées.`
      : `<strong>Perdu</strong> au bout de ${time} : une bombe a explosé.`
  }

  // le temps, récrit chaque seconde pendant la partie ; à la fin, celui du message et des statistiques (arrondi à la
  // seconde la plus proche, la barre montrant sinon la seconde commencée)
  #tick () {
    const stopwatch = minesController.stopwatch
    const elapsed = stopwatch.elapsed
    this.elTime.textContent = formatDuration(minesController.grid.over ? minesController.duration * 1000 : elapsed, {style: 'clock'})
    if (stopwatch.running) {
      this.schedule('minesTick', {}, 1000 - elapsed % 1000, {id: TICK_ID, mode: 'restart'})
    } else {
      this.cancel(TICK_ID)
    }
  }

  minesTickDispatched () { this.#tick() }

  minesStartedDispatched () { this.#build() }

  minesCellsDispatched ({cells, remaining}) {
    for (const {index, value} of cells) { this.#cell(this.cells[index], value) }
    this.#remaining(remaining)
    this.#state()
    if (minesController.stopwatch.running && !this.ticking) { this.#tick() }
    this.ticking = minesController.stopwatch.running
  }

  minesEndedDispatched ({state}) {
    this.ticking = false
    this.#tick()
    this.#end()
    if (state === 'lost') { this.elBoard.animate(SHAKE, {duration: 500, easing: 'ease-out'}) }
  }

  minesModeChangedDispatched ({mode}) { this.#mode(mode) }

  // « Nouvelle partie » : pendant une partie commencée, une confirmation (l'abandon compte comme un échec ; le bouton
  // est à côté de ceux du mode)
  minesNewAskedDispatched () {
    if (!minesController.inProgress) {
      this.emit('minesNew')
      return
    }
    showConfirm({
      title: 'Nouvelle partie',
      message: 'La partie en cours sera abandonnée : elle comptera comme un échec dans les statistiques.',
      ok: 'Abandonner',
      cancel: 'Continuer la partie',
      event: 'minesNewConfirmed'
    })
  }

  minesNewConfirmedDispatched ({value}) { if (value === 'ok') { this.emit('minesNew') } }

  // ---------------------------------------------------------------- souris et doigt

  #indexOf (e) {
    const cell = e.target.closest('.mn-grid > button')
    return cell === null ? null : Number(cell.dataset.index)
  }

  gridClicked (e) {
    // le clic qui suit un appui long (le doigt se relève) ne dévoile pas la case du drapeau
    if (this.pressed) {
      this.pressed = false
      return
    }
    const index = this.#indexOf(e)
    if (index !== null) { this.emit('minesClick', {index}) }
  }

  // le clic droit de la souris ; l'appui long d'un doigt ouvre aussi ce menu sur certains téléphones : il est retenu,
  // le drapeau vient de la tâche planifiée
  gridContextMenu (e) {
    e.preventDefault()
    if (this.touch) { return }
    const index = this.#indexOf(e)
    if (index !== null) { this.emit('minesFlag', {index}) }
  }

  // un doigt se pose : l'appui long est planifié
  pointerDown (e) {
    this.touch = e.pointerType === 'touch' || e.pointerType === 'pen'
    this.pressed = false
    if (!this.touch) { return }
    const index = this.#indexOf(e)
    if (index === null) { return }
    this.press = {index, x: e.clientX, y: e.clientY}
    this.schedule('minesPress', {index}, PRESS_DELAY, {id: PRESS_ID, mode: 'restart'})
  }

  // le doigt bouge : au-delà de quelques pixels, c'est un défilement, pas un appui
  pointerMove (e) {
    if (this.press === null) { return }
    if (Math.hypot(e.clientX - this.press.x, e.clientY - this.press.y) > PRESS_MOVE) { this.#release() }
  }

  pointerEnd () { this.#release() }

  #release () {
    this.press = null
    this.cancel(PRESS_ID)
  }

  // l'appui long : un drapeau, une petite vibration
  minesPressDispatched ({index}) {
    if (this.press?.index !== index) { return }
    this.press = null
    this.pressed = true
    this.emit('minesFlag', {index})
    navigator.vibrate?.(30)
  }

  // les cases ne prennent pas le focus
  gridPressed (e) { e.preventDefault() }

  // l'aide : une fenêtre modale, remplie à sa première ouverture
  gameHelpDispatched () {
    if (this.elHelp === null) {
      const help = document.createElement('div')
      this.elementInnerHTML(help, /* html */ `
        <rc-dialog id="mines-help" label="Démineur : aide" closedby="any">
          <div class="mn-help">${markdownToHtml(HELP_TEXT)}</div>
          <footer><rc-text-button data-close="ok" default>Fermer</rc-text-button></footer>
        </rc-dialog>`)
      this.elHelp = help.firstElementChild
      this.element.append(this.elHelp)
    }
    this.elHelp.setAttribute('open', '')
  }
}
WComponent.define('game-mines', GameMines)

/**
 * Les réglages du démineur, dans le menu de l'engrenage de l'en-tête : un bouton par niveau tout fait (avec sa taille
 * et ses bombes ; le niveau en cours est encadré), puis le niveau personnalisé : largeur, hauteur et nombre de bombes,
 * dans les limites de l'appareil, et « Jouer ». Un clic émet `minesSettings` et ferme le menu ; le contrôleur corrige
 * les valeurs, les écrit dans les items et commence une nouvelle partie si la taille ou les bombes changent.
 *
 * ```html
 * <game-mines-settings></game-mines-settings>
 * ```
 *
 * @fires minesSettings - `{level}`, ou `{level: 'custom', width, height, bombs}`.
 */
export class GameMinesSettings extends WComponent {
  attach () {
    const {device, settings, custom} = minesController
    const levels = MINES_LEVELS[device]
    const limits = MINES_LIMITS[device]
    const input = (name, label, min, max, value) => `<label>${label}<rc-input name="${name}" required min="${min}" max="${max}" value="${value}"></rc-input></label>`
    this.innerHTML(`<span>Niveau${device === 'phone' ? ' (téléphone)' : ''}</span>` +
      ['beginner', 'intermediate', 'expert'].map(level => {
        const {width, height, bombs} = levels[level]
        return `<rc-text-button data-event="minesSettings" data-param='{"level": "${level}"}' data-close${settings.level === level ? ' current' : ''}>` +
          `${MINES_LEVEL_LABELS[level]} : ${width} × ${height}, ${bombs} bombes</rc-text-button>`
      }).join('') + /* html */ `
      <div class="mn-custom">
        <span>${MINES_LEVEL_LABELS.custom} (au plus un tiers de bombes)</span>
        ${input('width', 'Largeur', limits.width[0], limits.width[1], custom.width)}
        ${input('height', 'Hauteur', limits.height[0], limits.height[1], custom.height)}
        ${input('bombs', 'Bombes', 1, minesMaxBombs(limits.width[1], limits.height[1]), custom.bombs)}
        <rc-text-button name="custom" data-close${settings.level === 'custom' ? ' current' : ''}>Jouer en personnalisé</rc-text-button>
      </div>`)
    this.observeDom(this.element.querySelector('[name="custom"]'), 'click', 'customClicked')
  }

  // le niveau personnalisé : les valeurs des champs (le contrôleur les ramène dans les limites)
  customClicked () {
    const value = name => this.element.querySelector(`rc-input[name="${name}"]`)?._component?.value ?? null
    this.emit('minesSettings', {level: 'custom', width: value('width'), height: value('height'), bombs: value('bombs')})
  }
}
WComponent.define('game-mines-settings', GameMinesSettings)
