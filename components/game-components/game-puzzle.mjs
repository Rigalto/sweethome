import {Stopwatch, WComponent, WController, css, displayMode, keyboard, markdownToHtml, session} from 'ricochet/ricochet.mjs'
import {localDateTime, random, formatDuration, toInteger} from 'ricochet/ricochet-utils.mjs'
import {showConfirm} from 'ricochet/ui/all.mjs'
import '/components/view-components/view-shared.mjs'

// Le puzzle d'images, en cinq parties :
// 1. le modèle de la grille (PuzzleBoard) : donne, soudures, échanges, images complètes, talon ; sans DOM ni bus ;
// 2. les réglages (niveaux, limites par appareil) ;
// 3. le contrôleur de la partie (PuzzleController, l'instance puzzleController) : réglages, images, session, temps ;
// 4. le texte de l'aide ;
// 5. la vue (<game-puzzle>, chemin #gam/puz/table) et ses réglages (<game-puzzle-settings>, menu de l'engrenage).
//
// Les images (320 × 480 pixels, format vertical, style de bande dessinée sans bulles, générées par Gemini) sont
// coupées en quatre morceaux de 160 × 240 : haut-gauche, haut-droite, bas-gauche, bas-droite. La grille compte
// L lignes × C colonnes ; chaque case porte un morceau. On tire ⌈L × C / 4 × 1,5⌉ images au moins : les morceaux qui
// ne tiennent pas dans la grille forment un talon, face cachée.
//
// - Deux morceaux d'une même image, bien placés l'un par rapport à l'autre (côte à côte, ou l'un au-dessus de
//   l'autre), se soudent : la bordure disparaît du côté commun. Un groupe soudé se déplace en entier, par
//   glisser-déposer ; les groupes qu'il recouvre vont, entiers, dans les cases qu'il libère (échange), sinon le
//   déplacement est refusé.
// - Une image complète (quatre morceaux soudés) disparaît ; ses quatre cases reçoivent des cartes du talon. Talon
//   vide : les cases restent vides.
// - Le tirage est au hasard, mais la grille contient toujours les quatre morceaux d'au moins une image (sinon la
//   partie serait bloquée), et le tirage ne soude pas de morceaux (toujours au départ ; au remplissage, si possible).
// - La partie est gagnée quand toutes les images ont disparu. Le score est le temps de jeu.
//
// Images (65) : 10 insectes, 5 batraciens, 15 reptiles, 20 oiseaux, 5 papillons, 10 champignons.
// Images (65) : animaux : 10 forêt, 10 domestique, 10 sauvage, 20 mer, 5 rivière, 10 bizarres
// Imagess (20) : 20 divers

/** Le dossier des images (provisoire : plus tard, un dossier de Google Drive). */
export const PUZZLE_FOLDER = import.meta.resolve('/assets/puzzle/') // par la carte des imports (index.html)
/** Le nombre d'images du dossier : `puzzle-001.png` à `puzzle-066.png` (à tenir à jour quand on en ajoute). */
export const PUZZLE_COUNT = 150

/**
 * L'adresse d'une image du dossier.
 * @param {number} number - Le numéro de l'image, de 1 à `PUZZLE_COUNT`.
 * @returns {string} L'adresse : le dossier, `puzzle-`, le numéro sur trois chiffres, `.png`.
 */
export const puzzleImageUrl = number => `${PUZZLE_FOLDER}puzzle-${String(number).padStart(3, '0')}.png`

/**
 * Le nombre minimal d'images d'une grille : une fois et demie ce qu'elle contient.
 * @param {number} rows - Les lignes.
 * @param {number} columns - Les colonnes.
 * @returns {number} Le minimum.
 */
export const puzzleMinImages = (rows, columns) => Math.ceil(rows * columns / 4 * 1.5)

// ////////////////////////////////////////////
// Le modèle de la grille
// ////////////////////////////////////////////

const EMPTY = -1
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max

/**
 * Un morceau : `image * 4 + quart`, le quart valant 0 (haut-gauche), 1 (haut-droite), 2 (bas-gauche) ou
 * 3 (bas-droite). L'image est son rang dans la partie (de 0 à `images - 1`), pas le numéro de son fichier.
 * @param {number} piece - Le morceau.
 * @returns {{image: number, quarter: number}} L'image et le quart.
 */
export const puzzlePiece = piece => ({image: piece >> 2, quarter: piece & 3})

/**
 * La grille du puzzle : les morceaux posés (une case = un morceau, ou vide), le talon, les images terminées. Aucun
 * accès au DOM ni au bus : le modèle se teste seul (`tests/test-puzzle.mjs`). Les cases sont numérotées ligne par
 * ligne : `ligne * colonnes + colonne`.
 *
 * - **Soudure** : un morceau est soudé à son voisin de droite s'il est un quart de gauche (0 ou 2) et que le voisin
 *   est le quart suivant de la même image ; à son voisin du dessous s'il est un quart du haut (0 ou 1) et que le
 *   voisin est le quart du dessous. Les soudures se déduisent des positions : rien n'est mémorisé.
 * - **Groupe** (`groupOf`) : les morceaux reliés par des soudures. Une image complète est un groupe de quatre.
 * - **Déplacement** (`move`) : le groupe du morceau pris se décale du morceau pris à la case visée. Les groupes qu'il
 *   recouvre doivent y être entiers (sinon ils seraient coupés) ; ils vont, entiers, dans les cases libérées : d'abord
 *   par l'échange simple (le décalage inverse), sinon à une autre place qui y tient. Pas de place : refus.
 * - **Image complète** : elle disparaît ; ses cases reçoivent des cartes du talon (`#fill`), tirées au hasard, mais
 *   la grille garde les quatre morceaux d'au moins une image, et une carte tirée ne se soude pas, si c'est possible.
 *   Si un remplissage forme une image complète (cas rare, quand la soudure n'a pas pu être évitée), elle disparaît à
 *   son tour.
 * - **Donne** (`deal`) : la grille pleine, avec les quatre morceaux d'au moins une image, et aucune soudure ; le reste
 *   au talon.
 * - **Mélange** (`shuffle`) : les morceaux de la grille changent de case, sans soudure ; il sort d'une situation
 *   bloquée (deux L imbriqués en un bloc de 2 × 3, que plus aucun échange ne sépare).
 * - **Fin** : gagnée quand toutes les images ont disparu.
 *
 * Chaque déplacement accepté renvoie ses étapes, dans l'ordre, pour que la vue puisse les animer :
 * `{type: 'move', moves: [{from, to, piece}]}`, puis pour chaque image complète `{type: 'clear', image, cells}` et
 * `{type: 'deal', cells: [{cell, piece}]}`.
 *
 * Le tirage utilise le générateur de Ricochet (`random`) : une graine (`random.seed(1)`) le rend prévisible.
 *
 * ```js
 * const board = new PuzzleBoard()
 * board.deal(4, 4, 6)
 * board.move(5, 6) // {ok: true, steps: [{type: 'move', moves: […]}, …]}, ou {ok: false, reason}
 * ```
 */
export class PuzzleBoard {
  constructor () {
    this.rows = 0
    this.columns = 0
    this.images = 0
    this.cells = []
    this.talon = []
    this.cleared = []
    /** L'état : `empty` (pas de donne), `playing`, `won`. */
    this.state = 'empty'
  }

  /** Le nombre de cases. */
  get size () { return this.rows * this.columns }

  /** Le nombre d'images qui restent à faire. */
  get remaining () { return this.images - this.cleared.length }

  /**
   * Une nouvelle donne.
   * @param {number} rows - Les lignes (au moins 2).
   * @param {number} columns - Les colonnes (au moins 2).
   * @param {number} images - Le nombre d'images : de quoi remplir la grille, au moins.
   * @returns {boolean} `false` si une valeur ne convient pas (la grille ne change pas).
   */
  deal (rows, columns, images) {
    if (!integer(rows, 2, 100) || !integer(columns, 2, 100) || !integer(images, Math.ceil(rows * columns / 4), 10000)) { return false }
    this.rows = rows
    this.columns = columns
    this.images = images
    this.cleared = []
    const size = rows * columns
    const all = Array.from({length: images * 4}, (_, piece) => piece)
    // une image entière sur la grille, puis des morceaux au hasard
    const sure = random.int(0, images - 1)
    const others = random.shuffle(all.filter(piece => piece >> 2 !== sure))
    const onBoard = [0, 1, 2, 3].map(q => sure * 4 + q).concat(others.slice(0, size - 4))
    this.talon = others.slice(size - 4)
    // placés au hasard, sans soudure : on recommence si le hasard coince (rare)
    for (let attempt = 0; ; attempt++) {
      this.cells = new Array(size).fill(EMPTY)
      if (this.#place(random.shuffle(onBoard.slice()), random.shuffle([...this.cells.keys()]), attempt < 200)) { break }
    }
    this.state = 'playing'
    return true
  }

  // pose des morceaux dans des cases vides, sans soudure si possible ; `strict` : échoue plutôt que de souder
  #place (pieces, cells, strict) {
    const free = cells.slice()
    for (const piece of pieces) {
      const index = free.findIndex(cell => this.#joins(cell, piece) === 0)
      if (index === -1 && strict) { return false }
      const [cell] = free.splice(index === -1 ? 0 : index, 1)
      this.cells[cell] = piece
    }
    return true
  }

  /**
   * Le morceau d'une case.
   * @param {number} cell - La case.
   * @returns {number} Le morceau, ou -1 (case vide, ou hors de la grille).
   */
  pieceAt (cell) { return integer(cell, 0, this.size - 1) ? this.cells[cell] : EMPTY }

  // la case voisine dans une direction (0 : haut, 1 : droite, 2 : bas, 3 : gauche), ou -1 hors de la grille
  #neighbor (cell, side) {
    const row = Math.floor(cell / this.columns)
    const column = cell % this.columns
    const [r, c] = [[row - 1, column], [row, column + 1], [row + 1, column], [row, column - 1]][side]
    return r < 0 || r >= this.rows || c < 0 || c >= this.columns ? EMPTY : r * this.columns + c
  }

  // `true` si le morceau `piece`, posé en `cell`, est soudé à ce qu'il y a du côté `side`
  #joined (cell, piece, side) {
    const other = this.pieceAt(this.#neighbor(cell, side))
    if (piece === EMPTY || other === EMPTY || piece >> 2 !== other >> 2) { return false }
    const q = piece & 3
    const o = other & 3
    return [o === q - 2, q % 2 === 0 && o === q + 1, o === q + 2, q % 2 === 1 && o === q - 1][side]
  }

  // le nombre de soudures qu'aurait le morceau posé dans la case
  #joins (cell, piece) { return [0, 1, 2, 3].filter(side => this.#joined(cell, piece, side)).length }

  /**
   * Les côtés soudés d'une case, pour la vue : la bordure y disparaît.
   * @param {number} cell - La case.
   * @param {number[]} [cells] - Une autre disposition des morceaux, de la taille de la grille (par défaut, celle de la
   *   grille) : celle que montre la vue pendant une animation, quand le modèle est déjà plus loin.
   * @returns {{top: boolean, right: boolean, bottom: boolean, left: boolean}} Les côtés soudés.
   */
  sides (cell, cells = this.cells) {
    const own = this.cells
    this.cells = cells
    try {
      const piece = this.pieceAt(cell)
      const [top, right, bottom, left] = [0, 1, 2, 3].map(side => this.#joined(cell, piece, side))
      return {top, right, bottom, left}
    } finally {
      this.cells = own
    }
  }

  /**
   * Le groupe soudé d'une case : elle, et les cases qui lui sont reliées par des soudures.
   * @param {number} cell - La case.
   * @returns {number[]} Les cases, triées (vide pour une case vide).
   */
  groupOf (cell) {
    if (this.pieceAt(cell) === EMPTY) { return [] }
    const group = new Set([cell])
    const stack = [cell]
    while (stack.length > 0) {
      const current = stack.pop()
      for (const side of [0, 1, 2, 3]) {
        const next = this.#neighbor(current, side)
        if (!group.has(next) && this.#joined(current, this.cells[current], side)) {
          group.add(next)
          stack.push(next)
        }
      }
    }
    return [...group].sort((a, b) => a - b)
  }

  /**
   * Les images dont les quatre morceaux sont sur la grille (pas forcément assemblés).
   * @returns {number[]} Les images.
   */
  completable () {
    const count = new Map()
    for (const piece of this.cells) { if (piece !== EMPTY) { count.set(piece >> 2, (count.get(piece >> 2) ?? 0) + 1) } }
    return [...count].filter(([, n]) => n === 4).map(([image]) => image).sort((a, b) => a - b)
  }

  // une case décalée de (dr, dc), ou -1 hors de la grille
  #shift (cell, dr, dc) {
    const r = Math.floor(cell / this.columns) + dr
    const c = cell % this.columns + dc
    return r < 0 || r >= this.rows || c < 0 || c >= this.columns ? EMPTY : r * this.columns + c
  }

  /**
   * Déplace le groupe d'un morceau : le morceau pris va dans la case visée, son groupe le suit ; les groupes recouverts
   * vont dans les cases libérées. Les images complètes disparaissent ensuite, et leurs cases sont remplies.
   * @param {number} from - La case du morceau pris.
   * @param {number} to - La case où il est déposé.
   * @returns {{ok: boolean, reason: string, steps: object[]}} Accepté : `steps`, les étapes ; refusé : `reason`
   *   (`over` : partie finie ; `empty` : pas de morceau ; `same` : pas de déplacement ; `outside` : le groupe sortirait
   *   de la grille ; `cut` : un groupe recouvert serait coupé ; `blocked` : un groupe recouvert ne tient pas dans les
   *   cases libérées).
   */
  move (from, to) {
    if (this.state !== 'playing') { return {ok: false, reason: 'over'} }
    if (this.pieceAt(from) === EMPTY || !integer(to, 0, this.size - 1)) { return {ok: false, reason: 'empty'} }
    const dr = Math.floor(to / this.columns) - Math.floor(from / this.columns)
    const dc = to % this.columns - from % this.columns
    if (dr === 0 && dc === 0) { return {ok: false, reason: 'same'} }
    const group = this.groupOf(from)
    const target = group.map(cell => this.#shift(cell, dr, dc))
    if (target.includes(EMPTY)) { return {ok: false, reason: 'outside'} }
    const inGroup = new Set(group)
    const inTarget = new Set(target)
    // les groupes recouverts : entiers dans les cases visées
    const covered = []
    const seen = new Set()
    for (const cell of target) {
      if (inGroup.has(cell) || seen.has(cell) || this.cells[cell] === EMPTY) { continue }
      const other = this.groupOf(cell)
      if (!other.every(c => inTarget.has(c))) { return {ok: false, reason: 'cut'} }
      for (const c of other) { seen.add(c) }
      covered.push(other)
    }
    // leurs places, dans les cases libérées
    const freed = new Set(group.filter(cell => !inTarget.has(cell)))
    const places = this.#fit(covered, freed, -dr, -dc)
    if (places === null) { return {ok: false, reason: 'blocked'} }
    // le déplacement
    const moves = group.map((cell, i) => ({from: cell, to: target[i], piece: this.cells[cell]}))
    covered.forEach((other, i) => {
      for (const cell of other) { moves.push({from: cell, to: this.#shift(cell, places[i][0], places[i][1]), piece: this.cells[cell]}) }
    })
    for (const {from} of moves) { this.cells[from] = EMPTY }
    for (const {to, piece} of moves) { this.cells[to] = piece }
    return {ok: true, steps: [{type: 'move', moves}, ...this.#resolve()]}
  }

  // des décalages (dr, dc), un par groupe, qui posent les groupes entiers dans les cases libres, sans chevauchement ;
  // d'abord l'échange simple (dr0, dc0), puis les décalages les plus courts ; null si c'est impossible
  #fit (groups, free, dr0, dc0) {
    if (groups.length === 0) { return [] }
    const [group, ...rest] = groups
    const candidates = []
    for (const target of free) {
      const dr = Math.floor(target / this.columns) - Math.floor(group[0] / this.columns)
      const dc = target % this.columns - group[0] % this.columns
      candidates.push([dr, dc])
    }
    candidates.sort(([a, b], [c, d]) => (a !== dr0 || b !== dc0) - (c !== dr0 || d !== dc0) || (a * a + b * b) - (c * c + d * d))
    for (const [dr, dc] of candidates) {
      const cells = group.map(cell => this.#shift(cell, dr, dc))
      if (!cells.every(cell => free.has(cell))) { continue }
      const left = new Set([...free].filter(cell => !cells.includes(cell)))
      const others = this.#fit(rest, left, dr0, dc0)
      if (others !== null) { return [[dr, dc], ...others] }
    }
    return null
  }

  /**
   * Mélange les morceaux de la grille : ils changent de case (les mêmes cases restent occupées), et plus aucun n'est
   * soudé (sauf si le hasard ne le permet pas, dans une toute petite grille). Pour sortir d'une situation bloquée :
   * des groupes imbriqués qu'aucun échange ne peut plus séparer.
   * @returns {{ok: boolean, reason: string, steps: object[]}} Accepté : `steps`, les étapes (un `move` de tous les
   *   morceaux qui changent de case, puis les images complètes s'il s'en forme) ; refusé : `reason` (`over`).
   */
  shuffle () {
    if (this.state !== 'playing') { return {ok: false, reason: 'over'} }
    const before = this.cells.slice()
    const cells = [...before.keys()].filter(cell => before[cell] !== EMPTY)
    const pieces = cells.map(cell => before[cell])
    for (let attempt = 0; ; attempt++) {
      for (const cell of cells) { this.cells[cell] = EMPTY }
      if (this.#place(random.shuffle(pieces.slice()), random.shuffle(cells.slice()), attempt < 200)) { break }
    }
    const moves = cells.filter(cell => this.cells[cell] !== before[cell])
      .map(cell => ({from: before.indexOf(this.cells[cell]), to: cell, piece: this.cells[cell]}))
    return {ok: true, steps: [{type: 'move', moves}, ...this.#resolve()]}
  }

  // les images complètes disparaissent, leurs cases sont remplies ; de nouveau, tant qu'il en apparaît
  #resolve () {
    const steps = []
    for (;;) {
      const group = [...this.cells.keys()].map(cell => this.groupOf(cell)).find(g => g.length === 4)
      if (group === undefined) { break }
      const image = this.cells[group[0]] >> 2
      for (const cell of group) { this.cells[cell] = EMPTY }
      this.cleared.push(image)
      steps.push({type: 'clear', image, cells: group})
      const dealt = this.#fill(group)
      if (dealt.length > 0) { steps.push({type: 'deal', cells: dealt}) }
    }
    if (this.remaining === 0) { this.state = 'won' }
    return steps
  }

  // des cartes du talon dans des cases vides : d'abord ce qui manque à l'image la plus proche d'être sur la grille
  // (s'il n'y en a aucune entière), puis au hasard ; sans soudure si possible
  #fill (cells) {
    const free = random.shuffle(cells.slice())
    const placed = []
    const put = (cell, piece) => {
      this.talon.splice(this.talon.indexOf(piece), 1)
      this.cells[cell] = piece
      placed.push({cell, piece})
    }
    if (this.completable().length === 0 && this.talon.length > 0) {
      // l'image à laquelle il manque le moins de morceaux (ses morceaux manquants sont au talon) : ils choisissent
      // leur case les premiers
      const missing = new Map()
      for (const piece of this.talon) { missing.set(piece >> 2, [...(missing.get(piece >> 2) ?? []), piece]) }
      const [, pieces] = [...missing].sort((a, b) => a[1].length - b[1].length || a[0] - b[0])[0]
      for (const piece of pieces.slice(0, free.length)) {
        const index = free.findIndex(cell => this.#joins(cell, piece) === 0)
        put(free.splice(index === -1 ? 0 : index, 1)[0], piece)
      }
    }
    // les autres cases : une carte au hasard, parmi celles qui ne s'y soudent pas, s'il y en a
    while (free.length > 0 && this.talon.length > 0) {
      const cell = free.shift()
      const candidates = random.shuffle(this.talon.slice())
      put(cell, candidates.find(piece => this.#joins(cell, piece) === 0) ?? candidates[0])
    }
    return placed.sort((a, b) => a.cell - b.cell)
  }

  /**
   * La grille, pour la garder (la session).
   * @returns {{rows: number, columns: number, images: number, cells: number[], talon: number[], cleared: number[]}} La
   *   grille (`-1` : case vide).
   */
  serialize () {
    return {
      rows: this.rows,
      columns: this.columns,
      images: this.images,
      cells: this.cells.slice(),
      talon: this.talon.slice(),
      cleared: this.cleared.slice()
    }
  }

  /**
   * Reprend une grille gardée (`serialize()`), ou une grille de test : chaque morceau d'une image pas terminée est
   * une fois, sur la grille ou au talon ; ceux d'une image terminée n'y sont plus.
   * @param {object} data - `{rows, columns, images, cells, talon, cleared}`.
   * @returns {boolean} `false` si la grille ne convient pas (la grille ne change pas).
   */
  load ({rows, columns, images, cells, talon = [], cleared = []} = {}) {
    if (!integer(rows, 2, 100) || !integer(columns, 2, 100) || !integer(images, 1, 10000)) { return false }
    if (!Array.isArray(cells) || cells.length !== rows * columns || !Array.isArray(talon) || !Array.isArray(cleared)) { return false }
    if (!cleared.every(image => integer(image, 0, images - 1)) || new Set(cleared).size !== cleared.length) { return false }
    const pieces = [...cells.filter(piece => piece !== EMPTY), ...talon]
    if (!pieces.every(piece => integer(piece, 0, images * 4 - 1)) || new Set(pieces).size !== pieces.length) { return false }
    const done = new Set(cleared)
    if (pieces.length !== (images - cleared.length) * 4 || pieces.some(piece => done.has(piece >> 2))) { return false }
    Object.assign(this, {rows, columns, images, cells: cells.slice(), talon: talon.slice(), cleared: cleared.slice()})
    this.state = this.remaining === 0 ? 'won' : 'playing'
    return true
  }
}

// ////////////////////////////////////////////
// Les réglages
// ////////////////////////////////////////////

/** Les niveaux tout faits, par appareil : lignes, colonnes, images. `custom` : les trois réglages du joueur. */
export const PUZZLE_LEVELS = {
  pc: {beginner: {rows: 4, columns: 4, images: 6}, intermediate: {rows: 4, columns: 6, images: 9}, expert: {rows: 5, columns: 8, images: 15}},
  phone: {beginner: {rows: 4, columns: 4, images: 6}, intermediate: {rows: 5, columns: 4, images: 8}, expert: {rows: 6, columns: 5, images: 12}}
}
/** Les noms des niveaux, dans l'ordre du menu. */
export const PUZZLE_LEVEL_NAMES = ['beginner', 'intermediate', 'expert', 'custom']
/** Les limites du niveau personnalisé, par appareil : `[min, max]` des lignes et des colonnes. */
export const PUZZLE_LIMITS = {pc: {rows: [3, 6], columns: [3, 10]}, phone: {rows: [3, 7], columns: [3, 5]}}

/**
 * Les noms des items de configuration des réglages d'un appareil.
 * @param {string} device - `pc` ou `phone`.
 * @returns {{level: string, rows: string, columns: string, images: string}} Les noms des items.
 */
export const puzzleItems = device => ({
  level: `game-puzzle-${device}-level`,
  rows: `game-puzzle-${device}-rows`,
  columns: `game-puzzle-${device}-columns`,
  images: `game-puzzle-${device}-images`
})

/**
 * Les réglages d'une partie, corrigés : un niveau connu (par défaut, débutant) ; pour un niveau tout fait, sa taille
 * et ses images ; pour le niveau personnalisé, des valeurs ramenées dans les limites de l'appareil, et un nombre
 * d'images entre le minimum de la grille (`puzzleMinImages`) et le nombre d'images du dossier (une valeur illisible
 * prend celle du niveau débutant).
 * @param {string} device - `pc` ou `phone`.
 * @param {object} values - `{level, rows, columns, images}`, nombres ou textes (des items).
 * @returns {{level: string, rows: number, columns: number, images: number}} Les réglages.
 */
export const puzzleSettings = (device, {level, rows, columns, images} = {}) => {
  const levels = PUZZLE_LEVELS[device] ?? PUZZLE_LEVELS.pc
  if (!PUZZLE_LEVEL_NAMES.includes(level)) { level = 'beginner' }
  if (level !== 'custom') { return {level, ...levels[level]} }
  const limits = PUZZLE_LIMITS[device] ?? PUZZLE_LIMITS.pc
  rows = toInteger(rows, {fallback: levels.beginner.rows, min: limits.rows[0], max: limits.rows[1]})
  columns = toInteger(columns, {fallback: levels.beginner.columns, min: limits.columns[0], max: limits.columns[1]})
  const min = puzzleMinImages(rows, columns)
  images = toInteger(images, {fallback: min, min, max: Math.max(min, PUZZLE_COUNT)})
  return {level, rows, columns, images}
}

// ////////////////////////////////////////////
// Le contrôleur de la partie
// ////////////////////////////////////////////

const SESSION_NAME = 'game-puzzle' // la partie en cours, dans la session de Ricochet (sessionStorage)

/**
 * La partie de puzzle : la grille (le modèle, `PuzzleBoard`), les images tirées, les réglages, le temps de jeu et le
 * nombre de déplacements, gardés dans la session, reliés aux vues par des événements. Sans DOM : la vue envoie des
 * ordres, le contrôleur répond par des événements qui disent exactement ce qui change.
 *
 * Le contrôleur est créé à l'import du module (`puzzleController`) : la partie survit quand on quitte la vue et qu'on
 * y revient. À l'affichage, la vue lit la partie (`board` : `rows`, `columns`, `cells`, `talon`, `remaining`, `sides`,
 * `groupOf`, `state` ; `files`, `imageUrl(image)`, `settings`, `stopwatch`), puis suit les événements.
 *
 * - **Réglages** : un jeu d'items par appareil (`pc`, `phone`, selon `displayMode`) : le niveau, et les lignes, les
 *   colonnes et le nombre d'images du niveau personnalisé (`puzzleItems`, `puzzleSettings`). L'ordre `puzzleSettings`
 *   les corrige et les écrit ; quand la taille ou le nombre d'images changent, une nouvelle partie commence.
 * - **Images** : à chaque partie, des images du dossier tirées au hasard, toutes différentes (`files` : le numéro de
 *   fichier de chaque image de la partie).
 * - **Déplacement** (`puzzleMove`) : accepté, ses étapes (`puzzleMoved`) ; refusé, sa raison (`puzzleRefused`).
 * - **Mélange** (`puzzleShuffle`) : les morceaux de la grille changent de case, sans soudure ; ses étapes
 *   (`puzzleMoved`). Compté à part (`shuffles`). `inProgress` : une partie commencée et pas finie, que « Nouvelle
 *   partie » ferait abandonner (la vue demande alors confirmation).
 * - **Temps de jeu** (`stopwatch`, `duration`) : il part du premier déplacement accepté et ne compte que lorsque
 *   l'onglet est visible (`Stopwatch` de Ricochet) ; arrêté à la fin.
 * - **Partie en cours** : gardée dans la session après chaque action. Un rechargement la reprend ; un nouvel onglet
 *   commence une nouvelle partie.
 * - **Fin** : toutes les images faites, `puzzleEnded` pour la vue, `gameEnded` pour le futur module des statistiques ;
 *   une partie commencée et remplacée par une autre (nouvelle partie, autres réglages) est annoncée abandonnée.
 *
 * @item {in,out} game-puzzle-pc-level - Le niveau, sur PC : `beginner`, `intermediate`, `expert`, `custom`.
 * @item {in,out} game-puzzle-pc-rows - Les lignes du niveau personnalisé, sur PC (3 à 6).
 * @item {in,out} game-puzzle-pc-columns - Les colonnes du niveau personnalisé, sur PC (3 à 10).
 * @item {in,out} game-puzzle-pc-images - Le nombre d'images du niveau personnalisé, sur PC.
 * @item {in,out} game-puzzle-phone-level - Le niveau, sur téléphone.
 * @item {in,out} game-puzzle-phone-rows - Les lignes du niveau personnalisé, sur téléphone (3 à 7).
 * @item {in,out} game-puzzle-phone-columns - Les colonnes du niveau personnalisé, sur téléphone (3 à 5).
 * @item {in,out} game-puzzle-phone-images - Le nombre d'images du niveau personnalisé, sur téléphone.
 * @listens puzzleNew - Une nouvelle partie, avec les réglages en cours.
 * @listens puzzleMove - `{from, to}` : le groupe du morceau de la case `from` est déposé, ce morceau sur la case `to`.
 * @listens puzzleShuffle - Les morceaux de la grille sont mélangés, sans soudure.
 * @listens puzzleSettings - `{level, rows, columns, images}` : les réglages, corrigés puis écrits dans les items.
 * @fires puzzleStarted - `{rows, columns, images}` : une nouvelle partie ; la vue repart de zéro.
 * @fires puzzleMoved - `{steps, remaining, talon}` : un déplacement accepté, ses étapes (`move`, puis `clear` et
 *   `deal` pour chaque image faite ; voir `PuzzleBoard.move`), les images qui restent et les cartes du talon.
 * @fires puzzleRefused - `{from, to, reason}` : un déplacement refusé (`outside`, `cut`, `blocked`…).
 * @fires puzzleEnded - `{duration, moves}` : toutes les images sont faites ; `duration` en secondes.
 * @fires gameEnded - `{game: 'puzzle', outcome, score, duration, at, device, details: {level, rows, columns, images,
 *   cleared, moves, shuffles}}` : pour les statistiques ; `won`, ou `abandoned` (une partie commencée remplacée par une
 *   autre) ; score : le temps de jeu en secondes d'une partie gagnée, `null` sinon ; `device` : `pc` ou `phone` (le
 *   jeu de réglages) ; `cleared` : les images faites ; `shuffles` : les mélanges.
 */
export class PuzzleController extends WController {
  /**
   * @param {string} [device] - `pc` ou `phone` : le jeu de réglages (par défaut, selon `displayMode`).
   */
  constructor (device = displayMode === 'phone' ? 'phone' : 'pc') {
    super()
    this.device = device
    this.items = puzzleItems(device)
    this.settings = puzzleSettings(device)
    /** Les réglages du niveau personnalisé (ceux des items), même quand un autre niveau est choisi : le menu les montre. */
    this.custom = puzzleSettings(device, {level: 'custom'})
    this.board = new PuzzleBoard()
    this.files = [] // le numéro de fichier de chaque image de la partie
    this.moves = 0 // les déplacements acceptés
    this.shuffles = 0 // les mélanges
    // le temps de jeu, onglet visible seulement ; gardé dans la session quand l'onglet est caché
    this.stopwatch = new Stopwatch({onPause: () => this.#persist()})
    this.writing = false // pendant l'écriture des items par puzzleSettings : leurs changements sont ignorés
    if (!this.#restore()) { this.#deal() }
    this.listen(['puzzleNew', 'puzzleMove', 'puzzleShuffle', 'puzzleSettings'])
    this.observeItems(Object.values(this.items))
  }

  /** Le temps de jeu, en secondes (entières), depuis le premier déplacement ; onglet caché, il ne compte pas. */
  get duration () { return Math.round(this.stopwatch.elapsed / 1000) }

  /**
   * L'adresse du fichier d'une image de la partie.
   * @param {number} image - Le rang de l'image dans la partie.
   * @returns {string} L'adresse.
   */
  imageUrl (image) { return puzzleImageUrl(this.files[image]) }

  itemsChanged (items) {
    if (this.writing) { return }
    const {level, rows, columns, images} = this.items
    const values = {rows: items[rows], columns: items[columns], images: items[images]}
    this.custom = puzzleSettings(this.device, {level: 'custom', ...values})
    this.#apply(puzzleSettings(this.device, {level: items[level], ...values}))
  }

  // de nouveaux réglages : une nouvelle partie si la taille ou le nombre d'images changent
  #apply (settings) {
    this.settings = settings
    const board = this.board
    if (board.rows !== settings.rows || board.columns !== settings.columns || board.images !== settings.images) {
      this.puzzleNewDispatched()
    } else {
      this.#persist()
    }
  }

  // une nouvelle donne, avec des images tirées au hasard
  #deal () {
    const {rows, columns, images} = this.settings
    this.files = random.shuffle(Array.from({length: PUZZLE_COUNT}, (_, i) => i + 1)).slice(0, images)
    this.board.deal(rows, columns, images)
    this.moves = 0
    this.shuffles = 0
    this.stopwatch.reset()
  }

  puzzleNewDispatched () {
    if (this.stopwatch.running) { this.#stats('abandoned') }
    this.#deal()
    this.#persist()
    const {rows, columns, images} = this.board
    this.emit('puzzleStarted', {rows, columns, images})
  }

  puzzleSettingsDispatched (values = {}) {
    const settings = puzzleSettings(this.device, values)
    this.writing = true
    this.setItem(this.items.level, settings.level)
    // les valeurs du niveau personnalisé ne sont écrites que pour lui : un niveau tout fait les garde
    if (settings.level === 'custom') {
      this.custom = settings
      for (const name of ['rows', 'columns', 'images']) { this.setItem(this.items[name], String(settings[name])) }
    }
    this.writing = false
    this.#apply(settings)
  }

  puzzleMoveDispatched ({from, to} = {}) {
    from = Number(from)
    to = Number(to)
    const result = this.board.move(from, to)
    if (!result.ok) {
      this.emit('puzzleRefused', {from, to, reason: result.reason})
      return
    }
    this.moves += 1
    this.#played(result.steps)
  }

  /** Le joueur peut-il perdre quelque chose : une partie commencée (le temps tourne) et pas finie. */
  get inProgress () { return this.stopwatch.running && this.board.state === 'playing' }

  puzzleShuffleDispatched () {
    const result = this.board.shuffle()
    if (!result.ok) { return }
    this.shuffles += 1
    this.#played(result.steps)
  }

  // après un déplacement ou un mélange : le temps, les étapes, la fin
  #played (steps) {
    const board = this.board
    if (board.state === 'playing') { this.stopwatch.start() }
    this.emit('puzzleMoved', {steps, remaining: board.remaining, talon: board.talon.length})
    if (board.state === 'won') {
      this.stopwatch.stop()
      this.emit('puzzleEnded', {duration: this.duration, moves: this.moves})
      this.#stats('won')
    }
    this.#persist()
  }

  // la fin de partie, pour les statistiques
  #stats (outcome) {
    const duration = this.duration
    const {level} = this.settings
    const {rows, columns, images, cleared} = this.board
    this.emit('gameEnded', {
      game: 'puzzle',
      outcome,
      score: outcome === 'won' ? duration : null,
      duration,
      at: localDateTime(),
      device: this.device, // 'pc' ou 'phone' : le jeu de réglages
      details: {level, rows, columns, images, cleared: cleared.length, moves: this.moves, shuffles: this.shuffles}
    })
  }

  // la partie en cours, reprise de la session si elle y est et qu'elle est lisible
  #restore () {
    const saved = session.get(SESSION_NAME, null)
    const files = saved?.files
    if (saved === null || !Array.isArray(files) || !files.every(n => Number.isInteger(n) && n >= 1 && n <= PUZZLE_COUNT) ||
      new Set(files).size !== files.length || !this.board.load(saved.board ?? {}) || files.length !== this.board.images) { return false }
    this.files = files
    this.moves = Number.isInteger(saved.moves) && saved.moves >= 0 ? saved.moves : 0
    this.shuffles = Number.isInteger(saved.shuffles) && saved.shuffles >= 0 ? saved.shuffles : 0
    this.stopwatch.reset(saved.elapsed)
    if (saved.running === true && this.board.state === 'playing') { this.stopwatch.start() }
    return true
  }

  // la partie en cours, dans la session
  #persist () {
    session.set(SESSION_NAME, {
      board: this.board.serialize(),
      files: this.files,
      moves: this.moves,
      shuffles: this.shuffles,
      elapsed: this.stopwatch.elapsed,
      running: this.stopwatch.running
    })
  }
}

/** Le contrôleur de la partie, créé à l'import. */
export const puzzleController = new PuzzleController()

// ////////////////////////////////////////////
// Le texte de l'aide (Markdown de Ricochet)
// ////////////////////////////////////////////

const HELP_TEXT = `
### Le jeu

Des images sont coupées en quatre morceaux, mélangés sur la grille. Il faut **reconstituer chaque image** : ses
quatre morceaux, en carré, chacun à sa place (haut-gauche, haut-droite, bas-gauche, bas-droite).

Deux morceaux d'une même image, bien placés l'un par rapport à l'autre, **se soudent** : la bordure disparaît entre
eux, et ils ne se quittent plus. Quand les quatre morceaux d'une image sont soudés, l'image est faite : elle
disparaît, et ses cases reçoivent des cartes du **talon**. Talon vide, les cases restent vides.

Il y a toujours sur la grille les quatre morceaux d'au moins une image : la partie ne peut pas se bloquer. Elle est
gagnée quand toutes les images sont faites.

### Jouer

- **Glisser un morceau** (à la souris, ou au doigt) vers une autre case : il y va, et son groupe soudé le suit en
  entier.
- Les morceaux qui occupaient les cases d'arrivée prennent les cases libérées. Un groupe soudé ne se coupe jamais :
  s'il ne tient pas, entier, dans les cases libérées, le déplacement est refusé (les morceaux tremblent et reviennent).
- \`F1\` : cette aide.

### La barre

- À gauche, le **talon** (les cartes qui restent à distribuer) et les **images** qui restent à faire.
- **Mélanger** :random: : les morceaux de la grille changent de place, et plus aucun n'est soudé. Utile quand la partie
  semble bloquée (par exemple deux groupes de trois imbriqués, qu'aucun échange ne peut plus séparer).
- **Nouvelle partie** : d'autres images, avec les mêmes réglages. Pendant une partie commencée, une confirmation est
  demandée : la partie quittée compte comme un échec (abandon) dans les statistiques.
- À droite, le **temps**, qui part du premier déplacement. Il s'arrête quand l'onglet n'est plus affiché.

### Les réglages

L'engrenage :cog: de l'en-tête choisit le niveau : débutant, intermédiaire, expert, ou personnalisé (lignes,
colonnes, et nombre d'images : au moins une fois et demie ce que contient la grille). Les réglages du téléphone sont
distincts de ceux du PC.
`

// ////////////////////////////////////////////
// La vue
// ////////////////////////////////////////////

/** Les noms des niveaux, en français. */
export const PUZZLE_LEVEL_LABELS = {beginner: 'Débutant', intermediate: 'Intermédiaire', expert: 'Expert', custom: 'Personnalisé'}
const TICK_ID = 'puzzle-tick' // le chronomètre, une tâche planifiée chaque seconde
const MOVE_TIME = 220 // la durée d'un déplacement (ms)
const ZOOM_TIME = 450 // l'image faite va de la grille au milieu de l'écran (ms)
const SHOW_TIME = 1000 // l'image faite reste visible au milieu de l'écran (ms)
const FADE_TIME = 300 // puis elle s'efface (ms)
const DEAL_TIME = 380 // l'arrivée d'une carte du talon (ms)
const DEAL_GAP = 90 // l'écart entre deux cartes du talon (ms)
const STEP_ID = 'puzzle-step' // l'étape suivante d'une animation, une tâche planifiée
const DRAG_MIN = 6 // le déplacement du pointeur (px) en dessous duquel ce n'est pas un glisser
// les morceaux qui tremblent quand un déplacement est refusé
const SHAKE = ['0', '-.35rem', '.35rem', '-.25rem', '.25rem', '0'].map(x => ({transform: `translateX(${x})`}))
// les touches de la vue
const KEYS = [{key: 'F1', action: {event: 'gameHelp'}}]

css(`
game-puzzle {
  --pz-gap: light-dark(oklch(97% .01 240), oklch(24% .02 240)); /* le fond de la grille : la bordure des morceaux */
  --pz-board: light-dark(oklch(90% .03 240), oklch(30% .03 240));
  --pz-target: light-dark(oklch(62% .16 150), oklch(70% .15 150));
  --pz-refused: light-dark(oklch(60% .2 27), oklch(68% .18 27));
  --pz-back: light-dark(oklch(68% .14 55), oklch(55% .12 55)); /* le dos des cartes du talon */
  --pz-back-line: light-dark(oklch(80% .12 70), oklch(66% .1 70));
  /* la taille d'une case : format 2/3, la grille tient dans la vue */
  --pz-w: clamp(2.6rem, min((100vw - 4rem) / var(--pz-columns), (100vh - 16rem) / var(--pz-rows) * 2 / 3), 8rem);
  --pz-h: calc(var(--pz-w) * 1.5);
  --pz-border: 3px; /* la bordure d'un morceau, sur ses côtés libres */
  --pz-radius: .6rem;
}
game-puzzle .pz-body { display: grid; justify-content: center; justify-items: center; gap: .8rem; padding: 1rem; }
game-puzzle .pz-bar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; width: 100%;
  min-width: min(100%, 24rem); padding: .4rem .8rem; border-radius: .6rem; background: var(--rc-surface); }
game-puzzle .pz-group { display: flex; align-items: center; gap: 1rem; }
game-puzzle .pz-actions { gap: .5rem; }
game-puzzle .pz-counter { display: flex; align-items: center; gap: .4rem; font-size: 1.6rem; font-weight: 700;
  font-variant-numeric: tabular-nums; color: var(--rc-text-strong); }
game-puzzle .pz-counter rc-icon { color: var(--rc-text-muted); }
game-puzzle .pz-talon-card { width: 1.3rem; height: 1.95rem; border-radius: .25rem; border: 2px solid var(--pz-gap);
  background: repeating-linear-gradient(45deg, var(--pz-back) 0 4px, var(--pz-back-line) 4px 7px); box-shadow: 1px 1px 0 var(--pz-back); }
game-puzzle .pz-talon[empty] .pz-talon-card { opacity: .3; }
/* la grille : les morceaux sont placés par 'translate', et glissent d'une case à l'autre */
game-puzzle .pz-board { position: relative; padding: .4rem; border-radius: .7rem; background: var(--pz-board); }
game-puzzle .pz-grid { position: relative; width: calc(var(--pz-columns) * var(--pz-w)); height: calc(var(--pz-rows) * var(--pz-h));
  border-radius: .4rem; background: var(--pz-gap); touch-action: none; user-select: none; -webkit-user-select: none; }
game-puzzle .pz-piece {
  position: absolute; left: 0; top: 0; box-sizing: border-box; width: var(--pz-w); height: var(--pz-h);
  translate: calc(var(--c) * var(--pz-w) + var(--dx, 0px)) calc(var(--r) * var(--pz-h) + var(--dy, 0px));
  transition: translate ${MOVE_TIME}ms ease-out;
  background-size: 200% 200%; background-origin: border-box; background-color: var(--pz-gap);
  border: var(--pz-border) solid var(--pz-gap); border-radius: var(--pz-radius); cursor: grab;
}
/* les côtés soudés : pas de bordure ; un coin n'est arrondi que si ses deux côtés sont libres */
game-puzzle .pz-piece[jt] { border-top-width: 0; border-top-left-radius: 0; border-top-right-radius: 0; }
game-puzzle .pz-piece[jb] { border-bottom-width: 0; border-bottom-left-radius: 0; border-bottom-right-radius: 0; }
game-puzzle .pz-piece[jl] { border-left-width: 0; border-top-left-radius: 0; border-bottom-left-radius: 0; }
game-puzzle .pz-piece[jr] { border-right-width: 0; border-top-right-radius: 0; border-bottom-right-radius: 0; }
game-puzzle .pz-piece[dragging] { transition: none; z-index: 2; cursor: grabbing; filter: drop-shadow(0 .4rem .5rem rgb(0 0 0 / .35)); }
game-puzzle .pz-grid[busy] .pz-piece, game-puzzle .pz-grid[state="won"] .pz-piece { cursor: default; }
/* les cases visées pendant un glisser */
game-puzzle .pz-target { position: absolute; left: 0; top: 0; box-sizing: border-box; width: var(--pz-w); height: var(--pz-h);
  translate: calc(var(--c) * var(--pz-w)) calc(var(--r) * var(--pz-h)); border: 3px dashed var(--pz-target);
  border-radius: .6rem; pointer-events: none; z-index: 1; }
game-puzzle .pz-target[refused] { border-color: var(--pz-refused); }
/* l'image faite, au milieu de l'écran, à sa taille d'origine (320 × 480, sans interpolation), réduite seulement si
   l'écran est trop petit ; la bordure est en plus ; l'animation la fait partir de la grille */
game-puzzle .pz-done { position: fixed; z-index: 20; left: 50%; top: 50%; translate: -50% -50%; box-sizing: content-box;
  height: min(480px, 90vh - 8px, (100vw - 8px) * 1.5); aspect-ratio: 2 / 3; transform-origin: 0 0; cursor: pointer;
  background-size: 100% 100%; background-origin: content-box; border: 4px solid var(--pz-gap); border-radius: .8rem;
  box-shadow: 0 1rem 2.5rem rgb(0 0 0 / .45); }
game-puzzle .pz-end { display: flex; align-items: center; gap: .6rem; padding: .6rem 1rem; border-radius: .5rem; font-size: 1.1rem;
  background: color-mix(in oklch, var(--pz-target) 30%, var(--rc-surface)); }
game-puzzle .pz-end[hidden] { display: none; }
/* la fenêtre d'aide */
/* téléphone : la grille tient dans la largeur et la hauteur de l'écran ; le groupe pris grossit un peu (le doigt le
   cache moins) ; la barre est plus compacte */
/* (bordure et arrondi par des variables : une règle 'border' ici l'emporterait sur celles des côtés soudés) */
[display-mode="phone"] game-puzzle { --pz-w: min((100vw - 1.8rem) / var(--pz-columns), (100dvh - 13rem) / var(--pz-rows) * 2 / 3);
  --pz-border: 2px; --pz-radius: .45rem; }
[display-mode="phone"] game-puzzle .pz-body { padding: .5rem .3rem; gap: .5rem; }
[display-mode="phone"] game-puzzle .pz-bar { min-width: 0; gap: .4rem; padding: .3rem .5rem; }
[display-mode="phone"] game-puzzle .pz-group { gap: .6rem; }
[display-mode="phone"] game-puzzle .pz-actions { gap: .3rem; }
[display-mode="phone"] game-puzzle .pz-counter { font-size: 1.3rem; gap: .25rem; }
[display-mode="phone"] game-puzzle .pz-board { padding: .25rem; }
[display-mode="phone"] game-puzzle .pz-piece[dragging] { scale: 1.06; }
[display-mode="phone"] game-puzzle .pz-end { font-size: 1rem; padding: .5rem .8rem; }
#puzzle-help > dialog { width: min(44rem, calc(100vw - 2rem)); }
#puzzle-help .pz-help { max-height: min(32rem, 70vh); overflow-y: auto; padding: 0 .3rem; line-height: 1.45; }
#puzzle-help .pz-help h3 { margin: 1rem 0 .4rem; font-size: 1.05em; text-decoration: none; color: var(--rc-text-strong); }
#puzzle-help .pz-help :is(p, ul) { margin: .4rem 0; }
#puzzle-help .pz-help code { padding: 0 .25em; border-radius: .25em; background: var(--rc-surface); }
/* les réglages, dans le menu de l'engrenage */
game-puzzle-settings { display: grid; gap: .3rem; min-width: 16rem; }
game-puzzle-settings > span { font-size: .85em; color: var(--rc-text-muted); }
game-puzzle-settings rc-text-button > button { width: 100%; justify-content: flex-start; }
game-puzzle-settings rc-text-button[current] > button { border-color: var(--rc-accent); box-shadow: inset 0 0 0 1px var(--rc-accent); }
game-puzzle-settings .pz-custom { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: .4rem; margin-top: .4rem;
  padding-top: .5rem; border-top: 1px solid var(--rc-border); }
game-puzzle-settings .pz-custom > span { grid-column: 1 / -1; font-size: .85em; color: var(--rc-text-muted); }
game-puzzle-settings .pz-custom label { display: grid; gap: .15rem; font-size: .8em; color: var(--rc-text-muted); }
game-puzzle-settings .pz-custom rc-text-button { grid-column: 1 / -1; }
`, {name: 'game-puzzle'})

/**
 * Le puzzle d'images (chemin `#gam/puz/table`, mode `puzzle`) : la grille de la partie (le contrôleur
 * `puzzleController`), la barre, l'aide.
 *
 * - **En-tête** : `<view-title>` avec le niveau, la taille et le nombre d'images ; les actions : les réglages
 *   (l'engrenage, un menu `<game-puzzle-settings>`) et l'aide (`gameHelp`, ou `F1`).
 * - **Barre** : le talon (le dos d'une carte et le nombre de cartes), les images qui restent à faire, « Nouvelle
 *   partie », le temps (le `stopwatch` du contrôleur, récrit chaque seconde par une tâche planifiée ; à la fin, celui
 *   du message).
 * - **Grille** : un élément par morceau, gardé tant que le morceau est sur la grille ; sa case est donnée par les
 *   variables `--r` et `--c`, et il y glisse (propriété `translate`, avec une transition). Le fond est l'image entière
 *   (`background-size: 200% 200%`), décalée selon le quart du morceau. Les côtés soudés (attributs `jt`, `jr`, `jb`,
 *   `jl`, d'après `board.sides`) n'ont pas de bordure, et un coin n'est arrondi que si ses deux côtés sont libres.
 * - **Glisser-déposer** (événements du pointeur, souris ou doigt) : le groupe soudé du morceau pris suit le pointeur ;
 *   les cases visées sont entourées (en rouge hors de la grille) ; au relâchement, `puzzleMove`. Refusé, le groupe
 *   revient et tremble.
 * - **Animations** des étapes d'un déplacement accepté, l'une après l'autre : chaque étape anime, puis planifie la
 *   suivante (`schedule('puzzleStep')`) : les morceaux glissent (`MOVE_TIME`) ; l'image faite remplace ses quatre
 *   morceaux par l'image entière (son fichier, sans bordure ni joint, à sa taille d'origine de 320 × 480 pixels
 *   sauf écran trop petit), qui va au milieu de l'écran (`ZOOM_TIME`), y
 *   reste `SHOW_TIME` (une seconde) et s'efface (`FADE_TIME`) — un clic sur elle passe à la suite ; les cartes du
 *   talon arrivent dans les cases libérées. Pendant ce temps, la grille ne prend pas de nouveau glisser (attribut
 *   `busy`), et les bordures suivent les morceaux à l'écran (le modèle est déjà plus loin).
 * - **Nouvelle partie** (`puzzleNewAsked`) : pendant une partie commencée (`inProgress`), une confirmation
 *   (`showConfirm`) : l'abandon compte comme un échec ; sinon, tout de suite. **Mélanger** : `puzzleShuffle`, inactif
 *   quand la partie est gagnée.
 * - **Fin** : un message sous la grille, le temps et les déplacements.
 * - **Aide** : une fenêtre (`rc-dialog`), un seul texte, remplie à sa première ouverture.
 *
 * **Téléphone** : les réglages du téléphone (niveaux et limites, `PUZZLE_LEVELS.phone`) ; la grille tient dans la
 * largeur et la hauteur de l'écran (pas de défilement pendant un glisser au doigt : `touch-action: none`) ; le groupe
 * pris grossit un peu ; la barre est plus compacte, « Nouvelle partie » n'a que son icône ; le titre ne garde que le
 * niveau et la taille ; les réglages sont dans le menu de l'en-tête (⋮), l'aide reste visible.
 *
 * Les couleurs sont des variables de la vue (`--pz-…`), de jour et de nuit ; le reste vient de la palette `view`.
 *
 * ```html
 * <game-puzzle></game-puzzle>
 * ```
 *
 * @listens puzzleStarted - Une nouvelle partie : la vue est refaite.
 * @listens puzzleMoved - Un déplacement accepté : ses étapes sont animées.
 * @listens puzzleRefused - Un déplacement refusé : le groupe revient et tremble.
 * @listens puzzleEnded - La fin de partie : le message.
 * @listens puzzleTick - (interne) Le chronomètre.
 * @listens puzzleStep - (interne) L'étape suivante d'une animation, planifiée.
 * @listens gameHelp - Ouvre l'aide (l'action de l'en-tête, ou `F1`).
 * @listens puzzleNewAsked - Le bouton « Nouvelle partie » : confirmation, s'il y a une partie en cours.
 * @listens puzzleNewConfirmed - `{value}` : la réponse à la confirmation (`ok` : abandonner).
 * @fires puzzleMove - `{from, to}` : un groupe déposé.
 * @fires puzzleNew - Une nouvelle partie (confirmée s'il le fallait).
 * @fires puzzleShuffle - Le bouton « Mélanger ».
 */
export class GamePuzzle extends WComponent {
  constructor (element) {
    super(element)
    // les étapes d'une animation, selon leur type : chacune anime, et rend le délai (ms) avant l'étape suivante
    this.delay = {
      move: step => this.#moveStep(step),
      clear: step => this.#clearStep(step),
      deal: step => this.#dealStep(step),
      done: step => this.#doneStep(step),
      ended: () => this.#endedStep()
    }
  }

  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="puz" actions="puzzleSettings gameHelp"></view-title>
        <div class="pz-body">
          <div class="pz-bar">
            <div class="pz-group">
              <div class="pz-counter pz-talon" title="Le talon : les cartes qui restent à distribuer"><span class="pz-talon-card"></span><span></span></div>
              <div class="pz-counter pz-remaining" title="Les images qui restent à faire"><rc-icon icon="images" size="1.3rem"></rc-icon><span></span></div>
            </div>
            <div class="pz-group pz-actions">
              <rc-icon-button icon="random" name="shuffle" data-event="puzzleShuffle" title="Mélanger : les morceaux changent de place, plus aucun n'est soudé">${displayMode === 'phone' ? '' : 'Mélanger'}</rc-icon-button>
              <rc-icon-button icon="redo" data-event="puzzleNewAsked" title="Nouvelle partie : d'autres images, avec les mêmes réglages">${displayMode === 'phone' ? '' : 'Nouvelle partie'}</rc-icon-button>
            </div>
            <div class="pz-counter pz-time" title="Le temps, depuis le premier déplacement"><rc-icon icon="stopwatch" size="1.3rem"></rc-icon><span>0:00</span></div>
          </div>
          <div class="pz-board"><div class="pz-grid"></div></div>
          <div class="pz-end" aria-live="polite" hidden></div>
        </div>
      </div>`)
    const element = this.element
    this.elTitle = element.querySelector('view-title')
    this.elTalon = element.querySelector('.pz-talon')
    this.elTalonCard = element.querySelector('.pz-talon-card')
    this.elTalonText = this.elTalon.querySelector('span:last-child')
    this.elRemaining = element.querySelector('.pz-remaining > span')
    this.elTime = element.querySelector('.pz-time > span')
    this.elGrid = element.querySelector('.pz-grid')
    this.elEnd = element.querySelector('.pz-end')
    this.elHelp = null // la fenêtre d'aide, créée à sa première ouverture
    this.drag = null // le glisser en cours
    this.steps = [] // les étapes à animer, l'une après l'autre (chacune planifie la suivante : 'puzzleStep')
    this.elDone = null // l'image faite, au milieu de l'écran
    this.#build()
    this.observeDom(this.elGrid, 'pointerdown', 'pointerDown')
    this.observeDom(this.elGrid, 'pointermove', 'pointerMove')
    this.observeDom(this.elGrid, 'pointerup', 'pointerUp')
    this.observeDom(this.elGrid, 'pointercancel', 'pointerCancel')
    keyboard.setViewKeys(KEYS, this)
    this.elShuffle = element.querySelector('[name="shuffle"]')
    this.listen(['puzzleStarted', 'puzzleMoved', 'puzzleRefused', 'puzzleEnded', 'puzzleTick', 'puzzleStep', 'puzzleNewAsked', 'puzzleNewConfirmed',
      'gameHelp'])
  }

  // toute la partie : le titre, les morceaux, la barre, la fin
  #build () {
    const board = puzzleController.board
    const {level} = puzzleController.settings
    this.elTitle.setAttribute('label', displayMode === 'phone'
      ? `${PUZZLE_LEVEL_LABELS[level]}, ${board.rows} × ${board.columns}`
      : `Puzzle · ${PUZZLE_LEVEL_LABELS[level]}, ${board.rows} × ${board.columns}, ${board.images} images`)
    this.element.style.setProperty('--pz-rows', board.rows)
    this.element.style.setProperty('--pz-columns', board.columns)
    this.elGrid.replaceChildren()
    this.pieces = new Map() // morceau → élément
    board.cells.forEach((piece, cell) => { if (piece !== -1) { this.elGrid.append(this.#piece(piece, cell)) } })
    this.#sides()
    this.#counters(board.remaining, board.talon.length)
    this.#state()
    this.#end()
    this.#tick()
  }

  // l'élément d'un morceau, dans sa case
  #piece (piece, cell) {
    const {image, quarter} = puzzlePiece(piece)
    const el = document.createElement('div')
    el.className = 'pz-piece'
    el.dataset.piece = piece
    el.style.backgroundImage = `url(${puzzleController.imageUrl(image)})`
    el.style.backgroundPosition = `${quarter & 1 ? '100%' : '0'} ${quarter & 2 ? '100%' : '0'}`
    this.#place(el, cell)
    this.pieces.set(piece, el)
    return el
  }

  #place (el, cell) {
    const columns = puzzleController.board.columns
    el.dataset.cell = cell
    el.style.setProperty('--r', Math.floor(cell / columns))
    el.style.setProperty('--c', cell % columns)
  }

  // les côtés soudés de tous les morceaux
  #sides () {
    const board = puzzleController.board
    for (const [piece, el] of this.pieces) {
      const cell = board.cells.indexOf(piece)
      if (cell === -1) { continue }
      const {top, right, bottom, left} = board.sides(cell)
      el.toggleAttribute('jt', top)
      el.toggleAttribute('jr', right)
      el.toggleAttribute('jb', bottom)
      el.toggleAttribute('jl', left)
    }
  }

  #counters (remaining, talon) {
    this.elRemaining.textContent = String(remaining)
    this.elTalonText.textContent = String(talon)
    this.elTalon.toggleAttribute('empty', talon === 0)
  }

  #state () {
    const won = puzzleController.board.state === 'won'
    if (won) { this.elGrid.setAttribute('state', 'won') } else { this.elGrid.removeAttribute('state') }
    this.elShuffle?.toggleAttribute('disabled', won)
  }

  // « Nouvelle partie » : pendant une partie commencée, une confirmation (l'abandon compte comme un échec)
  puzzleNewAskedDispatched () {
    if (!puzzleController.inProgress) {
      this.emit('puzzleNew')
      return
    }
    showConfirm({
      title: 'Nouvelle partie',
      message: 'La partie en cours sera abandonnée : elle comptera comme un échec dans les statistiques.',
      ok: 'Abandonner',
      cancel: 'Continuer la partie',
      event: 'puzzleNewConfirmed'
    })
  }

  puzzleNewConfirmedDispatched ({value}) { if (value === 'ok') { this.emit('puzzleNew') } }

  #end () {
    const won = puzzleController.board.state === 'won'
    this.elEnd.hidden = !won
    if (won) {
      this.elEnd.innerHTML = `<strong>Gagné</strong> en ${formatDuration(puzzleController.duration * 1000, {style: 'clock'})} et ${puzzleController.moves} déplacements : toutes les images sont faites.`
    }
  }

  // le temps, récrit chaque seconde pendant la partie ; à la fin, celui du message et des statistiques
  #tick () {
    const stopwatch = puzzleController.stopwatch
    const elapsed = stopwatch.elapsed
    this.elTime.textContent = formatDuration(puzzleController.board.state === 'won' ? puzzleController.duration * 1000 : elapsed, {style: 'clock'})
    if (stopwatch.running) {
      this.schedule('puzzleTick', {}, 1000 - elapsed % 1000, {id: TICK_ID, mode: 'restart'})
    } else {
      this.cancel(TICK_ID)
    }
  }

  puzzleTickDispatched () { this.#tick() }

  puzzleStartedDispatched () {
    this.#stopSteps()
    this.#build()
  }

  // ---------------------------------------------------------------- les étapes d'un déplacement, animées
  // Chaque étape fait son animation, puis planifie la suivante ('puzzleStep', tâche planifiée de Ricochet) ; la
  // grille ne prend pas de nouveau glisser tant qu'il reste des étapes (attribut 'busy').

  puzzleMovedDispatched ({steps, remaining, talon}) {
    this.steps.push(...steps, {type: 'done', remaining, talon})
    if (!this.elGrid.hasAttribute('busy')) {
      this.elGrid.setAttribute('busy', '')
      this.puzzleStepDispatched()
    }
  }

  // la fin de partie s'affiche après les animations en cours
  puzzleEndedDispatched () {
    if (this.elGrid.hasAttribute('busy')) {
      this.steps.push({type: 'ended'})
    } else {
      this.#end()
      this.#tick()
    }
  }

  // l'étape suivante, et la planification de celle d'après
  puzzleStepDispatched () {
    this.#removeDone()
    const step = this.steps.shift()
    if (step === undefined) {
      this.elGrid.removeAttribute('busy')
      return
    }
    this.schedule('puzzleStep', {}, this.delay[step.type]?.(step) ?? 0, {id: STEP_ID, mode: 'restart'})
  }

  // une nouvelle partie : les étapes en attente sont oubliées
  #stopSteps () {
    this.cancel(STEP_ID)
    this.steps = []
    this.#removeDone()
    this.elGrid.removeAttribute('busy')
  }

  // les morceaux glissent vers leurs nouvelles cases
  #moveStep ({moves}) {
    for (const {to, piece} of moves) {
      const el = this.pieces.get(piece)
      if (el === undefined) { continue }
      el.removeAttribute('dragging')
      el.style.removeProperty('--dx')
      el.style.removeProperty('--dy')
      this.#place(el, to)
    }
    // les bordures selon les morceaux à l'écran (le modèle a déjà retiré l'image faite et rempli ses cases)
    this.#visibleSides()
    return MOVE_TIME
  }

  // l'image faite : ses quatre morceaux laissent place à l'image entière (le fichier, pas les quatre quarts), qui va
  // au milieu de l'écran, y reste SHOW_TIME, puis s'efface ; un clic sur elle passe à la suite
  #clearStep ({image, cells}) {
    const els = [...this.pieces].filter(([, el]) => cells.includes(Number(el.dataset.cell)))
    if (els.length === 0) { return 0 }
    // le rectangle des quatre morceaux, à l'écran
    const rects = els.map(([, el]) => el.getBoundingClientRect())
    const left = Math.min(...rects.map(r => r.left))
    const top = Math.min(...rects.map(r => r.top))
    const width = Math.max(...rects.map(r => r.right)) - left
    const height = Math.max(...rects.map(r => r.bottom)) - top
    for (const [piece, el] of els) {
      el.remove()
      this.pieces.delete(piece)
    }
    // l'image, à sa taille finale au milieu de l'écran, partie du rectangle des morceaux
    const done = document.createElement('div')
    done.className = 'pz-done'
    done.style.backgroundImage = `url(${puzzleController.imageUrl(image)})`
    done.title = 'Image faite (clic : la suite)'
    this.element.append(done)
    this.elDone = done
    this.observeDom(done, 'click', 'doneClicked')
    const final = done.getBoundingClientRect()
    const from = `translate(${left - final.left}px, ${top - final.top}px) scale(${width / final.width}, ${height / final.height})`
    done.animate([{transform: from}, {transform: 'none'}], {duration: ZOOM_TIME, easing: 'cubic-bezier(.2, .8, .3, 1)'})
    done.animate([{opacity: 1}, {opacity: 0}], {duration: FADE_TIME, delay: ZOOM_TIME + SHOW_TIME, fill: 'forwards'})
    return ZOOM_TIME + SHOW_TIME + FADE_TIME
  }

  // un clic sur l'image faite : la suite tout de suite
  doneClicked () {
    if (this.elDone === null) { return }
    this.puzzleStepDispatched()
  }

  #removeDone () {
    this.elDone?.remove()
    this.elDone = null
  }

  // les cartes du talon arrivent dans les cases libérées, l'une après l'autre
  #dealStep ({cells}) {
    const from = this.elTalonCard.getBoundingClientRect()
    cells.forEach(({cell, piece}, i) => {
      const el = this.#piece(piece, cell)
      this.elGrid.append(el)
      const target = el.getBoundingClientRect()
      el.animate([{transform: `translate(${from.left - target.left}px, ${from.top - target.top}px) scale(.25)`, opacity: 0},
        {transform: 'none', opacity: 1}], {duration: DEAL_TIME, delay: i * DEAL_GAP, easing: 'ease-out', fill: 'backwards'})
    })
    this.#counters(puzzleController.board.remaining, puzzleController.board.talon.length)
    this.#visibleSides()
    return DEAL_TIME + DEAL_GAP * Math.max(0, cells.length - 1)
  }

  // la fin des étapes d'un déplacement : la barre et les bordures d'après le modèle
  #doneStep ({remaining, talon}) {
    this.#counters(remaining, talon)
    this.#sides()
    this.#state()
    this.#tick()
    return 0
  }

  #endedStep () {
    this.#end()
    this.#tick()
    return 0
  }

  // les côtés soudés d'après les morceaux à l'écran (pendant une animation, le modèle est déjà plus loin)
  #visibleSides () {
    const board = puzzleController.board
    const cells = new Array(board.size).fill(-1)
    for (const [piece, el] of this.pieces) { cells[Number(el.dataset.cell)] = piece }
    for (const el of this.pieces.values()) {
      const {top, right, bottom, left} = board.sides(Number(el.dataset.cell), cells)
      el.toggleAttribute('jt', top)
      el.toggleAttribute('jr', right)
      el.toggleAttribute('jb', bottom)
      el.toggleAttribute('jl', left)
    }
  }

  // ---------------------------------------------------------------- glisser-déposer

  pointerDown (e) {
    if (this.elGrid.hasAttribute('busy') || puzzleController.board.state !== 'playing' || e.button > 0) { return }
    const el = e.target.closest('.pz-piece')
    if (el === null) { return }
    const from = Number(el.dataset.cell)
    const board = puzzleController.board
    const group = board.groupOf(from)
    const rect = this.elGrid.getBoundingClientRect()
    this.drag = {
      from,
      group,
      els: group.map(cell => this.pieces.get(board.cells[cell])),
      x: e.clientX,
      y: e.clientY,
      moved: false,
      w: rect.width / board.columns,
      h: rect.height / board.rows,
      to: from
    }
    // le pointeur reste à la grille même s'il en sort (un doigt, une souris qui va trop loin)
    try { this.elGrid.setPointerCapture(e.pointerId) } catch { /* pointeur déjà relâché */ }
    e.preventDefault()
  }

  pointerMove (e) {
    const drag = this.drag
    if (drag === null) { return }
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_MIN) { return }
    drag.moved = true
    for (const el of drag.els) {
      el.setAttribute('dragging', '')
      el.style.setProperty('--dx', `${dx}px`)
      el.style.setProperty('--dy', `${dy}px`)
    }
    // la case visée : celle où se trouve maintenant le centre du morceau pris
    const board = puzzleController.board
    const dr = Math.round(dy / drag.h)
    const dc = Math.round(dx / drag.w)
    const row = Math.floor(drag.from / board.columns) + dr
    const column = drag.from % board.columns + dc
    drag.to = row >= 0 && row < board.rows && column >= 0 && column < board.columns ? row * board.columns + column : -1
    this.#targets(drag.group, dr, dc)
  }

  // les cases visées par le groupe, entourées ; en rouge si l'une sort de la grille
  #targets (group, dr, dc) {
    for (const el of this.elGrid.querySelectorAll('.pz-target')) { el.remove() }
    if (dr === 0 && dc === 0) { return }
    const {rows, columns} = puzzleController.board
    const cells = group.map(cell => [Math.floor(cell / columns) + dr, cell % columns + dc])
    const outside = cells.some(([r, c]) => r < 0 || r >= rows || c < 0 || c >= columns)
    for (const [r, c] of cells) {
      const el = document.createElement('div')
      el.className = 'pz-target'
      el.toggleAttribute('refused', outside)
      el.style.setProperty('--r', r)
      el.style.setProperty('--c', c)
      this.elGrid.append(el)
    }
  }

  pointerUp () {
    const drag = this.drag
    if (drag === null) { return }
    this.drag = null
    this.#targets([], 0, 0)
    if (!drag.moved || drag.to === drag.from) {
      this.#back(drag.els)
      return
    }
    // hors de la grille : le contrôleur refuse aussi ('outside') ; le morceau pris vise une case de la grille
    this.emit('puzzleMove', {from: drag.from, to: drag.to === -1 ? drag.from : drag.to})
    if (drag.to === -1) { this.#back(drag.els, true) }
  }

  pointerCancel () {
    const drag = this.drag
    if (drag === null) { return }
    this.drag = null
    this.#targets([], 0, 0)
    this.#back(drag.els)
  }

  // le groupe revient à sa place ; refusé, il tremble
  #back (els, shake = false) {
    for (const el of els) {
      el.removeAttribute('dragging')
      el.style.removeProperty('--dx')
      el.style.removeProperty('--dy')
      if (shake) { el.animate(SHAKE, {duration: 400, delay: MOVE_TIME}) }
    }
  }

  puzzleRefusedDispatched ({from}) {
    const board = puzzleController.board
    const els = board.groupOf(from).map(cell => this.pieces.get(board.cells[cell])).filter(el => el !== undefined)
    this.#back(els, true)
  }

  // l'aide : une fenêtre modale, remplie à sa première ouverture
  gameHelpDispatched () {
    if (this.elHelp === null) {
      const help = document.createElement('div')
      this.elementInnerHTML(help, /* html */ `
        <rc-dialog id="puzzle-help" label="Puzzle : aide" closedby="any">
          <div class="pz-help">${markdownToHtml(HELP_TEXT)}</div>
          <footer><rc-text-button data-close="ok" default>Fermer</rc-text-button></footer>
        </rc-dialog>`)
      this.elHelp = help.firstElementChild
      this.element.append(this.elHelp)
    }
    this.elHelp.setAttribute('open', '')
  }
}
WComponent.define('game-puzzle', GamePuzzle)

/**
 * Les réglages du puzzle, dans le menu de l'engrenage de l'en-tête : un bouton par niveau tout fait (avec sa taille
 * et son nombre d'images ; le niveau en cours est encadré), puis le niveau personnalisé : lignes, colonnes et nombre
 * d'images, dans les limites de l'appareil, et « Jouer ». Un clic émet `puzzleSettings` et ferme le menu ; le
 * contrôleur corrige les valeurs, les écrit dans les items et commence une nouvelle partie si elles changent.
 *
 * ```html
 * <game-puzzle-settings></game-puzzle-settings>
 * ```
 *
 * @fires puzzleSettings - `{level}`, ou `{level: 'custom', rows, columns, images}`.
 */
export class GamePuzzleSettings extends WComponent {
  attach () {
    const {device, settings, custom} = puzzleController
    const levels = PUZZLE_LEVELS[device]
    const limits = PUZZLE_LIMITS[device]
    const input = (name, label, min, max, value) => `<label>${label}<rc-input name="${name}" required min="${min}" max="${max}" value="${value}"></rc-input></label>`
    this.innerHTML(`<span>Niveau${device === 'phone' ? ' (téléphone)' : ''}</span>` +
      ['beginner', 'intermediate', 'expert'].map(level => {
        const {rows, columns, images} = levels[level]
        return `<rc-text-button data-event="puzzleSettings" data-param='{"level": "${level}"}' data-close${settings.level === level ? ' current' : ''}>` +
          `${PUZZLE_LEVEL_LABELS[level]} : ${rows} × ${columns}, ${images} images</rc-text-button>`
      }).join('') + /* html */ `
      <div class="pz-custom">
        <span>${PUZZLE_LEVEL_LABELS.custom} (images : au moins une fois et demie la grille, ${PUZZLE_COUNT} au plus)</span>
        ${input('rows', 'Lignes', limits.rows[0], limits.rows[1], custom.rows)}
        ${input('columns', 'Colonnes', limits.columns[0], limits.columns[1], custom.columns)}
        ${input('images', 'Images', 3, PUZZLE_COUNT, custom.images)}
        <rc-text-button name="custom" data-close${settings.level === 'custom' ? ' current' : ''}>Jouer en personnalisé</rc-text-button>
      </div>`)
    this.observeDom(this.element.querySelector('[name="custom"]'), 'click', 'customClicked')
  }

  // le niveau personnalisé : les valeurs des champs (le contrôleur les ramène dans les limites)
  customClicked () {
    const value = name => this.element.querySelector(`rc-input[name="${name}"]`)?._component?.value ?? null
    this.emit('puzzleSettings', {level: 'custom', rows: value('rows'), columns: value('columns'), images: value('images')})
  }
}
WComponent.define('game-puzzle-settings', GamePuzzleSettings)
