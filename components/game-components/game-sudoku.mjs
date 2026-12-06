import {Stopwatch, WComponent, WController, css, declareTasks, displayMode, keyboard, markdownToHtml, router, session, writeClipboard} from 'ricochet/ricochet.mjs'
import {localDateTime, random, formatDuration} from 'ricochet/ricochet-utils.mjs'
import {showAlert, showConfirm} from 'ricochet/ui/all.mjs'
import '/components/view-components/view-shared.mjs'

// Le sudoku, en parties :
// 1. le modèle de la grille (SudokuBoard) : énoncé, chiffres du joueur, notes (nettoyées automatiquement), couleurs ;
// 2. le résolveur (SudokuSolver) : les techniques « humaines », par ordre de difficulté, chaque étape expliquée ;
// 3. le générateur (sudokuGenerator) : une grille d'un niveau donné, par petits pas ;
// tous trois sans DOM ni bus (tests/test-sudoku.mjs) ;
// 4. le contrôleur de la partie (SudokuController, l'instance sudokuController) : saisie, aides, énoncé, sauvegarde,
//    session, génération par microtâches ;
// 5. les textes de l'aide ;
// 6. la vue (<game-sudoku>, <game-sudoku-level>).

// ////////////////////////////////////////////
// La géométrie de la grille
// ////////////////////////////////////////////

// les cases sont numérotées ligne par ligne, de 0 à 80 : case = ligne * 9 + colonne
const rowOf = cell => Math.floor(cell / 9)
const columnOf = cell => cell % 9
const boxOf = cell => Math.floor(rowOf(cell) / 3) * 3 + Math.floor(columnOf(cell) / 3)

/**
 * Les 27 unités de la grille : les 9 lignes (unités 0 à 8), les 9 colonnes (9 à 17), les 9 carrés (18 à 26), chacune
 * la liste de ses 9 cases.
 */
export const SUDOKU_UNITS = [
  ...Array.from({length: 9}, (_, r) => Array.from({length: 9}, (x, c) => r * 9 + c)),
  ...Array.from({length: 9}, (_, c) => Array.from({length: 9}, (x, r) => r * 9 + c)),
  ...Array.from({length: 9}, (_, b) => Array.from({length: 9}, (x, i) =>
    (Math.floor(b / 3) * 3 + Math.floor(i / 3)) * 9 + (b % 3) * 3 + i % 3))
]

/** Les 20 voisines de chaque case : les autres cases de sa ligne, de sa colonne et de son carré. */
export const SUDOKU_PEERS = Array.from({length: 81}, (_, cell) => [...new Set([
  ...SUDOKU_UNITS[rowOf(cell)], ...SUDOKU_UNITS[9 + columnOf(cell)], ...SUDOKU_UNITS[18 + boxOf(cell)]
])].filter(other => other !== cell))

/**
 * La ligne, la colonne et le carré d'une case.
 * @param {number} cell - La case (0 à 80).
 * @returns {{row: number, column: number, box: number}} Les indices, de 0 à 8.
 */
export const sudokuPosition = cell => ({row: rowOf(cell), column: columnOf(cell), box: boxOf(cell)})

const ALL = 0x1ff // les neuf chiffres, un bit par chiffre (bit 0 : le 1)
const bit = digit => 1 << (digit - 1)
const bitCount = mask => {
  let n = 0
  for (let m = mask; m !== 0; m &= m - 1) { n++ }
  return n
}
const digitsOf = mask => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => mask & bit(d))
const isDigit = (value, min = 1) => Number.isInteger(value) && value >= min && value <= 9

// une grille écrite en 81 caractères : '1' à '9', et '0' ou '.' pour une case vide
const readGrid = text => {
  if (typeof text !== 'string') { return null }
  const clean = text.replace(/\s/g, '')
  if (!/^[0-9.]{81}$/.test(clean)) { return null }
  return Uint8Array.from(clean, c => c === '.' ? 0 : Number(c))
}
const writeGrid = values => Array.from(values, v => String(v)).join('')

// ////////////////////////////////////////////
// Le modèle de la grille
// ////////////////////////////////////////////

/**
 * Une grille de sudoku : l'énoncé (verrouillé), les chiffres du joueur, ses notes et ses couleurs. Aucun accès au DOM
 * ni au bus. Les cases sont numérotées ligne par ligne, de 0 à 80.
 *
 * - **Énoncé** (`load`, `statement`) : 81 caractères, `1` à `9` ou `0` (`.` accepté) pour une case vide. Ses chiffres
 *   ne se modifient pas.
 * - **Chiffres du joueur** (`place`, `erase`) : sur les cases vides de l'énoncé.
 * - **Notes** (`toggleNote`) : les chiffres possibles d'une case vide (un bit par chiffre). Elles restent sous un
 *   chiffre posé et réapparaissent quand on l'efface.
 * - **Nettoyage automatique des notes** : poser un chiffre le retire des notes de ses 20 voisines, et la grille
 *   mémorise lesquelles ; effacer (ou changer) ce chiffre les remet, sauf dans une voisine qui voit encore ce chiffre
 *   posé ailleurs.
 * - **Couleurs** (`setColor`) : une couche à part, une couleur par case (0 : aucune), que le joueur pose pour
 *   s'aider ; ni le résolveur ni le générateur ne la voient.
 * - **Conflits** (`conflicts`) : les cases dont le chiffre se répète dans une ligne, une colonne ou un carré. C'est la
 *   seule erreur signalée : comparer à la solution serait tricher.
 * - **Fin** : `solved` quand la grille est pleine et sans conflit.
 *
 * Chaque action renvoie les cases qui changent (à redessiner).
 *
 * ```js
 * const board = new SudokuBoard()
 * board.load('530070000600195000098000060800060003400803001700020006060000280000419005000080079')
 * board.place(2, 4) // [2, 3, 1, …] : la case 2 et les voisines dont une note a changé
 * ```
 */
export class SudokuBoard {
  constructor () { this.clear() }

  /** Une grille vide : ni énoncé, ni chiffre, ni note, ni couleur. */
  clear () {
    this.givens = new Uint8Array(81)
    this.digits = new Uint8Array(81)
    this.notes = new Uint16Array(81)
    this.colors = new Uint8Array(81)
    this.cleared = Array.from({length: 81}, () => []) // pour chaque chiffre posé : les voisines dont il a retiré la note
  }

  /**
   * Un nouvel énoncé : les chiffres, notes et couleurs du joueur sont effacés.
   * @param {string} statement - 81 caractères : `1` à `9`, `0` ou `.` pour une case vide (les blancs sont ignorés).
   * @returns {boolean} `false` si l'énoncé est illisible (la grille ne change pas).
   */
  load (statement) {
    const givens = readGrid(statement)
    if (givens === null) { return false }
    this.clear()
    this.givens = givens
    return true
  }

  /** L'énoncé, en 81 caractères (`0` : case vide). */
  get statement () { return writeGrid(this.givens) }

  /** Les chiffres de la grille (énoncé et joueur), en 81 caractères. */
  get values () { return writeGrid(this.givens.map((g, cell) => g || this.digits[cell])) }

  /**
   * Le chiffre d'une case, de l'énoncé ou du joueur.
   * @param {number} cell - La case.
   * @returns {number} Le chiffre, 0 si la case est vide.
   */
  value (cell) { return this.givens[cell] || this.digits[cell] }

  /**
   * `true` si le chiffre de la case vient de l'énoncé.
   * @param {number} cell - La case.
   * @returns {boolean} Une case de l'énoncé.
   */
  isGiven (cell) { return this.givens[cell] !== 0 }

  /**
   * Pose ou efface un chiffre de l'énoncé (la saisie d'un énoncé, case par case) ; le joueur n'a alors rien posé.
   * @param {number} cell - La case.
   * @param {number} digit - Le chiffre, de 1 à 9, ou 0 pour vider la case.
   * @returns {number[]} La case, si elle change.
   */
  setGiven (cell, digit) {
    if (!Number.isInteger(cell) || cell < 0 || cell > 80 || !isDigit(digit, 0) || this.givens[cell] === digit) { return [] }
    this.givens[cell] = digit
    this.digits[cell] = 0
    this.notes[cell] = 0
    return [cell]
  }

  /**
   * Les notes d'une case.
   * @param {number} cell - La case.
   * @returns {number[]} Les chiffres notés.
   */
  notesOf (cell) { return digitsOf(this.notes[cell]) }

  /**
   * Pose un chiffre dans une case qui n'est pas de l'énoncé (remplace le précédent) ; il est retiré des notes des
   * voisines.
   * @param {number} cell - La case.
   * @param {number} digit - Le chiffre, de 1 à 9.
   * @returns {number[]} Les cases qui changent (vide si rien ne change).
   */
  place (cell, digit) {
    if (!Number.isInteger(cell) || cell < 0 || cell > 80 || !isDigit(digit) || this.isGiven(cell) || this.digits[cell] === digit) { return [] }
    const changed = new Set(this.erase(cell))
    this.digits[cell] = digit
    changed.add(cell)
    for (const peer of SUDOKU_PEERS[cell]) {
      if (this.value(peer) === 0 && (this.notes[peer] & bit(digit))) {
        this.notes[peer] &= ~bit(digit)
        this.cleared[cell].push(peer)
        changed.add(peer)
      }
    }
    return [...changed].sort((a, b) => a - b)
  }

  /**
   * Efface le chiffre du joueur d'une case ; les notes qu'il avait retirées reviennent, sauf dans une voisine qui voit
   * encore ce chiffre posé ailleurs.
   * @param {number} cell - La case.
   * @returns {number[]} Les cases qui changent (vide si rien ne change).
   */
  erase (cell) {
    if (!Number.isInteger(cell) || cell < 0 || cell > 80 || this.isGiven(cell) || this.digits[cell] === 0) { return [] }
    const digit = this.digits[cell]
    this.digits[cell] = 0
    const changed = [cell]
    for (const peer of this.cleared[cell]) {
      if (this.value(peer) === 0 && !SUDOKU_PEERS[peer].some(other => this.value(other) === digit)) {
        this.notes[peer] |= bit(digit)
        changed.push(peer)
      }
    }
    this.cleared[cell] = []
    return changed.sort((a, b) => a - b)
  }

  /**
   * Ajoute ou retire une note d'une case vide.
   * @param {number} cell - La case.
   * @param {number} digit - Le chiffre, de 1 à 9.
   * @returns {number[]} La case, si elle change.
   */
  toggleNote (cell, digit) {
    if (!Number.isInteger(cell) || cell < 0 || cell > 80 || !isDigit(digit) || this.value(cell) !== 0) { return [] }
    this.notes[cell] ^= bit(digit)
    return [cell]
  }

  /**
   * Remplace toutes les notes d'une case vide.
   * @param {number} cell - La case.
   * @param {number[]} digits - Les chiffres notés.
   * @returns {number[]} La case, si elle change.
   */
  setNotes (cell, digits) {
    if (!Number.isInteger(cell) || cell < 0 || cell > 80 || this.value(cell) !== 0) { return [] }
    const mask = digits.reduce((m, d) => isDigit(d) ? m | bit(d) : m, 0)
    if (mask === this.notes[cell]) { return [] }
    this.notes[cell] = mask
    return [cell]
  }

  /**
   * Vide une case : son chiffre du joueur et ses notes.
   * @param {number} cell - La case.
   * @returns {number[]} Les cases qui changent.
   */
  clearCell (cell) {
    const changed = new Set(this.erase(cell))
    if (Number.isInteger(cell) && cell >= 0 && cell <= 80 && !this.isGiven(cell) && this.notes[cell] !== 0) {
      this.notes[cell] = 0
      changed.add(cell)
    }
    return [...changed].sort((a, b) => a - b)
  }

  /**
   * Colore une case (la couche du joueur).
   * @param {number} cell - La case.
   * @param {number} color - La couleur : 0 (aucune) à 9.
   * @returns {number[]} La case, si elle change.
   */
  setColor (cell, color) {
    if (!Number.isInteger(cell) || cell < 0 || cell > 80 || !isDigit(color, 0) || this.colors[cell] === color) { return [] }
    this.colors[cell] = color
    return [cell]
  }

  /**
   * Les cases en conflit : leur chiffre se répète dans leur ligne, leur colonne ou leur carré.
   * @returns {Set<number>} Les cases.
   */
  conflicts () {
    const found = new Set()
    for (const unit of SUDOKU_UNITS) {
      const seen = new Map()
      for (const cell of unit) {
        const v = this.value(cell)
        if (v === 0) { continue }
        if (seen.has(v)) {
          found.add(cell)
          found.add(seen.get(v))
        } else {
          seen.set(v, cell)
        }
      }
    }
    return found
  }

  /**
   * Le nombre de fois que chaque chiffre est posé (énoncé et joueur).
   * @returns {number[]} Dix nombres : l'indice est le chiffre (l'indice 0 compte les cases vides).
   */
  counts () {
    const counts = new Array(10).fill(0)
    for (let cell = 0; cell < 81; cell++) { counts[this.value(cell)]++ }
    return counts
  }

  /** `true` quand toutes les cases ont un chiffre. */
  get complete () { return this.givens.every((g, cell) => g !== 0 || this.digits[cell] !== 0) }

  /** `true` quand la grille est pleine et sans conflit : la partie est gagnée. */
  get solved () { return this.complete && this.conflicts().size === 0 }

  /**
   * Toute la grille, pour la garder (la session, l'historique d'annulation).
   * @returns {{givens: string, digits: string, notes: number[], colors: string, cleared: number[][]}} La grille.
   */
  serialize () {
    return {
      givens: writeGrid(this.givens),
      digits: writeGrid(this.digits),
      notes: Array.from(this.notes),
      colors: writeGrid(this.colors),
      cleared: this.cleared.map(list => list.slice())
    }
  }

  /**
   * Reprend une grille gardée (`serialize()`).
   * @param {object} data - `{givens, digits, notes, colors, cleared}`.
   * @returns {boolean} `false` si elle est illisible (la grille ne change pas).
   */
  restore ({givens, digits, notes, colors, cleared} = {}) {
    const g = readGrid(givens)
    const d = readGrid(digits)
    const c = readGrid(colors ?? '0'.repeat(81))
    if (g === null || d === null || c === null || g.some((v, cell) => v !== 0 && d[cell] !== 0)) { return false }
    if (!Array.isArray(notes) || notes.length !== 81 || !notes.every(n => Number.isInteger(n) && n >= 0 && n <= ALL)) { return false }
    const lists = Array.isArray(cleared) && cleared.length === 81 ? cleared : Array.from({length: 81}, () => [])
    if (!lists.every(list => Array.isArray(list) && list.every(p => Number.isInteger(p) && p >= 0 && p <= 80))) { return false }
    this.givens = g
    this.digits = d
    this.notes = Uint16Array.from(notes)
    this.colors = c
    this.cleared = lists.map(list => list.slice())
    return true
  }
}

// ////////////////////////////////////////////
// Le résolveur
// ////////////////////////////////////////////

/**
 * Les techniques du résolveur, par ordre de difficulté, avec le niveau de grille qu'elles définissent : une grille est
 * du niveau de la technique la plus difficile qu'il faut employer pour la résoudre.
 */
export const SUDOKU_TECHNIQUES = [
  {id: 'hs', name: 'Hidden single', label: 'Chiffre caché', level: 'easy'},
  {id: 'ns', name: 'Naked single', label: 'Dernière possibilité', level: 'easy'},
  {id: 'pp', name: 'Pointing pair', label: 'Paire pointante', level: 'medium'},
  {id: 'br', name: 'Box reduction', label: 'Réduction par le carré', level: 'medium'},
  {id: 'np', name: 'Naked pair', label: 'Paire nue', level: 'medium'},
  {id: 'hp', name: 'Hidden pair', label: 'Paire cachée', level: 'medium'},
  {id: 'nt', name: 'Naked triple', label: 'Triplet nu', level: 'hard'},
  {id: 'xw', name: 'X-Wing', label: 'X-Wing', level: 'hard'}
]
/** Les niveaux de grille, du plus facile au plus difficile. */
export const SUDOKU_LEVELS = ['easy', 'medium', 'hard']
/** Les noms des niveaux, en français. */
export const SUDOKU_LEVEL_LABELS = {easy: 'Facile', medium: 'Moyen', hard: 'Difficile'}

const UNIT_NAMES = ['la ligne', 'la colonne', 'le carré']
const unitName = unit => `${UNIT_NAMES[Math.floor(unit / 9)]} ${unit % 9 + 1}`
const cellName = cell => `L${rowOf(cell) + 1}C${columnOf(cell) + 1}`

/**
 * L'explication d'une étape du résolveur, en français, pour l'indice.
 * @param {object} step - Une étape (`SudokuSolver.next()`).
 * @returns {string} Le texte.
 */
export const sudokuExplain = step => {
  const {technique, unit, digits, place} = step
  const d = digits.join(' et ')
  switch (technique) {
    case 'hs': return `Dans ${unitName(unit)}, le ${d} ne peut aller que dans une seule case : ${cellName(place.cell)}.`
    case 'ns': return `La case ${cellName(place.cell)} ne peut recevoir qu'un seul chiffre : le ${d}.`
    case 'pp': return `Dans ${unitName(unit)}, le ${d} ne peut être que sur une même ligne ou colonne : il n'est pas ailleurs sur cette ligne ou colonne.`
    case 'br': return `Dans ${unitName(unit)}, le ${d} ne peut être que dans un même carré : il n'est pas ailleurs dans ce carré.`
    case 'np': return `Dans ${unitName(unit)}, deux cases ne peuvent recevoir que le ${d} : ces chiffres ne vont pas dans les autres cases.`
    case 'hp': return `Dans ${unitName(unit)}, le ${d} ne peuvent aller que dans les deux mêmes cases : elles ne reçoivent pas d'autre chiffre.`
    case 'nt': return `Dans ${unitName(unit)}, trois cases ne peuvent recevoir que ${digits.join(', ')} : ces chiffres ne vont pas dans les autres cases.`
    case 'xw': return `Le ${d} forme un X-Wing (deux lignes ou deux colonnes où il n'a que deux places, alignées) : il n'est pas ailleurs dans les deux autres directions.`
    default: return ''
  }
}

/**
 * Un résolveur de sudoku qui raisonne comme un joueur : pas d'essai au hasard, seulement des techniques, par ordre de
 * difficulté (`SUDOKU_TECHNIQUES`). Il travaille sur sa propre copie des chiffres et des candidats (les chiffres encore
 * possibles de chaque case vide, un bit par chiffre).
 *
 * - `next()` : l'étape suivante, celle de la technique la plus simple qui avance (pour l'indice) ;
 * - `apply(step)` : l'applique ;
 * - `solve()` : enchaîne les étapes jusqu'à la solution, ou jusqu'à ce qu'aucune technique n'avance ; une grille ainsi
 *   résolue a une solution unique.
 *
 * Une étape : `{technique, unit, digits, cells, place, eliminate}` : la technique (`hs`, `ns`…), l'unité concernée
 * (0 à 26 ; -1 pour un X-Wing ou une case seule), les chiffres en jeu, les cases qui fondent le raisonnement, le
 * chiffre trouvé (`{cell, digit}`) ou `null`, et les candidats retirés (`[{cell, digit}]`).
 *
 * ```js
 * const result = new SudokuSolver(statement).solve() // {solved, valid, steps, hardest, level, values}
 * ```
 */
export class SudokuSolver {
  /**
   * @param {string|ArrayLike<number>} values - Les chiffres de la grille (81 caractères, ou 81 nombres ; 0 : vide).
   * @param {ArrayLike<number>} [notes] - Des candidats de départ (les notes du joueur, un bit par chiffre) ; par défaut,
   *   tous les chiffres qui ne sont pas déjà dans les voisines.
   */
  constructor (values, notes = null) {
    this.values = typeof values === 'string' ? (readGrid(values) ?? new Uint8Array(81)) : Uint8Array.from(values)
    this.cand = new Uint16Array(81)
    for (let cell = 0; cell < 81; cell++) {
      if (this.values[cell] !== 0) { continue }
      let mask = notes === null ? ALL : notes[cell] & ALL
      for (const peer of SUDOKU_PEERS[cell]) { if (this.values[peer] !== 0) { mask &= ~bit(this.values[peer]) } }
      this.cand[cell] = mask
    }
  }

  /** `true` si toutes les cases ont un chiffre. */
  get complete () { return this.values.every(v => v !== 0) }

  /**
   * `false` si la grille est contradictoire : un chiffre répété dans une unité, une case vide sans candidat, ou un
   * chiffre qui n'a plus de place dans une unité.
   */
  get valid () {
    for (const unit of SUDOKU_UNITS) {
      let placed = 0
      let possible = 0
      for (const cell of unit) {
        const v = this.values[cell]
        if (v !== 0) {
          if (placed & bit(v)) { return false }
          placed |= bit(v)
        } else {
          if (this.cand[cell] === 0) { return false }
          possible |= this.cand[cell]
        }
      }
      if ((placed | possible) !== ALL) { return false }
    }
    return true
  }

  /**
   * L'étape suivante : celle de la technique la plus simple qui avance.
   * @returns {object|null} L'étape, ou `null` si aucune technique n'avance.
   */
  next () {
    for (const {id} of SUDOKU_TECHNIQUES) {
      const step = this.#find(id)
      if (step !== null) { return step }
    }
    return null
  }

  /**
   * L'étape d'une technique donnée, si elle avance (l'assistant de résolution : une technique à la fois).
   * @param {string} id - La technique (`hs`, `ns`, `pp`, `br`, `np`, `hp`, `nt`, `xw`).
   * @returns {object|null} L'étape, ou `null`.
   */
  find (id) { return this.#find(id) }

  /**
   * Applique une étape : pose le chiffre trouvé (et le retire des candidats des voisines), retire les candidats.
   * @param {object} step - L'étape.
   */
  apply (step) {
    if (step.place !== null) {
      const {cell, digit} = step.place
      this.values[cell] = digit
      this.cand[cell] = 0
      for (const peer of SUDOKU_PEERS[cell]) { this.cand[peer] &= ~bit(digit) }
    }
    for (const {cell, digit} of step.eliminate) { this.cand[cell] &= ~bit(digit) }
  }

  /**
   * Résout autant que possible.
   * @param {number} [limit] - Le nombre maximal d'étapes.
   * @returns {{solved: boolean, valid: boolean, steps: object[], hardest: number, level: (string|null),
   *   values: string}} `solved` : la grille est entièrement résolue ; `hardest` : l'indice de la technique la plus
   *   difficile employée (-1 : aucune) ; `level` : le niveau correspondant.
   */
  solve (limit = 1000) {
    const steps = []
    let hardest = -1
    while (!this.complete && steps.length < limit && this.valid) {
      const step = this.next()
      if (step === null) { break }
      this.apply(step)
      steps.push(step)
      hardest = Math.max(hardest, SUDOKU_TECHNIQUES.findIndex(t => t.id === step.technique))
    }
    const valid = this.valid
    const solved = valid && this.complete
    return {solved, valid, steps, hardest, level: hardest === -1 ? null : SUDOKU_TECHNIQUES[hardest].level, values: writeGrid(this.values)}
  }

  // -------------------------------------------------------------- les techniques

  #find (id) {
    switch (id) {
      case 'hs': return this.#hiddenSingle()
      case 'ns': return this.#nakedSingle()
      case 'pp': return this.#pointing()
      case 'br': return this.#boxReduction()
      case 'np': return this.#nakedSubset(2, 'np')
      case 'hp': return this.#hiddenPair()
      case 'nt': return this.#nakedSubset(3, 'nt')
      case 'xw': return this.#xWing()
      default: return null
    }
  }

  // les cases vides d'une unité qui ont le chiffre en candidat
  #places (unit, digit) { return SUDOKU_UNITS[unit].filter(cell => this.values[cell] === 0 && (this.cand[cell] & bit(digit))) }

  // les candidats retirés, s'ils sont encore là
  #eliminations (cells, digits) {
    const list = []
    for (const cell of cells) {
      for (const digit of digits) { if (this.values[cell] === 0 && (this.cand[cell] & bit(digit))) { list.push({cell, digit}) } }
    }
    return list
  }

  // un chiffre qui n'a qu'une place dans une unité
  #hiddenSingle () {
    for (let unit = 0; unit < 27; unit++) {
      for (let digit = 1; digit <= 9; digit++) {
        const places = this.#places(unit, digit)
        if (places.length === 1) {
          return {technique: 'hs', unit, digits: [digit], cells: SUDOKU_UNITS[unit], place: {cell: places[0], digit}, eliminate: []}
        }
      }
    }
    return null
  }

  // une case qui n'a qu'un candidat
  #nakedSingle () {
    for (let cell = 0; cell < 81; cell++) {
      if (this.values[cell] === 0 && bitCount(this.cand[cell]) === 1) {
        const [digit] = digitsOf(this.cand[cell])
        return {technique: 'ns', unit: -1, digits: [digit], cells: [cell], place: {cell, digit}, eliminate: []}
      }
    }
    return null
  }

  // dans un carré, un chiffre limité à une ligne (ou une colonne) : il est retiré du reste de cette ligne
  #pointing () {
    for (let box = 18; box < 27; box++) {
      for (let digit = 1; digit <= 9; digit++) {
        const places = this.#places(box, digit)
        if (places.length < 2) { continue }
        for (const [of, base] of [[rowOf, 0], [columnOf, 9]]) {
          const line = of(places[0])
          if (!places.every(cell => of(cell) === line)) { continue }
          const others = SUDOKU_UNITS[base + line].filter(cell => boxOf(cell) !== box - 18)
          const eliminate = this.#eliminations(others, [digit])
          if (eliminate.length > 0) { return {technique: 'pp', unit: box, digits: [digit], cells: places, place: null, eliminate} }
        }
      }
    }
    return null
  }

  // dans une ligne (ou une colonne), un chiffre limité à un carré : il est retiré du reste du carré
  #boxReduction () {
    for (let unit = 0; unit < 18; unit++) {
      for (let digit = 1; digit <= 9; digit++) {
        const places = this.#places(unit, digit)
        if (places.length < 2) { continue }
        const box = boxOf(places[0])
        if (!places.every(cell => boxOf(cell) === box)) { continue }
        const others = SUDOKU_UNITS[18 + box].filter(cell => !SUDOKU_UNITS[unit].includes(cell))
        const eliminate = this.#eliminations(others, [digit])
        if (eliminate.length > 0) { return {technique: 'br', unit, digits: [digit], cells: places, place: null, eliminate} }
      }
    }
    return null
  }

  // n cases d'une unité dont les candidats réunis sont n chiffres : ces chiffres sont retirés des autres cases
  #nakedSubset (size, technique) {
    for (let unit = 0; unit < 27; unit++) {
      const open = SUDOKU_UNITS[unit].filter(cell => this.values[cell] === 0 && bitCount(this.cand[cell]) >= 2 && bitCount(this.cand[cell]) <= size)
      for (const group of combinations(open, size)) {
        const mask = group.reduce((m, cell) => m | this.cand[cell], 0)
        if (bitCount(mask) !== size) { continue }
        const others = SUDOKU_UNITS[unit].filter(cell => !group.includes(cell))
        const eliminate = this.#eliminations(others, digitsOf(mask))
        if (eliminate.length > 0) { return {technique, unit, digits: digitsOf(mask), cells: group, place: null, eliminate} }
      }
    }
    return null
  }

  // deux chiffres qui n'ont, dans une unité, que les deux mêmes places : ces cases perdent leurs autres candidats
  #hiddenPair () {
    for (let unit = 0; unit < 27; unit++) {
      const pairs = []
      for (let digit = 1; digit <= 9; digit++) {
        const places = this.#places(unit, digit)
        if (places.length === 2) { pairs.push({digit, places}) }
      }
      for (const [a, b] of combinations(pairs, 2)) {
        if (a.places[0] !== b.places[0] || a.places[1] !== b.places[1]) { continue }
        const keep = bit(a.digit) | bit(b.digit)
        const eliminate = []
        for (const cell of a.places) { for (const digit of digitsOf(this.cand[cell] & ~keep)) { eliminate.push({cell, digit}) } }
        if (eliminate.length > 0) {
          return {technique: 'hp', unit, digits: [a.digit, b.digit], cells: a.places, place: null, eliminate}
        }
      }
    }
    return null
  }

  // un chiffre qui, dans deux lignes, n'a que deux places, dans les deux mêmes colonnes : il est retiré du reste de
  // ces colonnes (et de même en échangeant lignes et colonnes)
  #xWing () {
    for (let digit = 1; digit <= 9; digit++) {
      for (const [base, cross, of] of [[0, 9, columnOf], [9, 0, rowOf]]) {
        const lines = []
        for (let i = 0; i < 9; i++) {
          const places = this.#places(base + i, digit)
          if (places.length === 2) { lines.push({line: i, places, at: places.map(of)}) }
        }
        for (const [a, b] of combinations(lines, 2)) {
          if (a.at[0] !== b.at[0] || a.at[1] !== b.at[1]) { continue }
          const corners = [...a.places, ...b.places]
          const others = a.at.flatMap(i => SUDOKU_UNITS[cross + i]).filter(cell => !corners.includes(cell))
          const eliminate = this.#eliminations(others, [digit])
          if (eliminate.length > 0) { return {technique: 'xw', unit: -1, digits: [digit], cells: corners, place: null, eliminate} }
        }
      }
    }
    return null
  }
}

// les combinaisons de `size` éléments d'une liste, dans l'ordre
function * combinations (list, size, start = 0, prefix = []) {
  if (prefix.length === size) {
    yield prefix
    return
  }
  for (let i = start; i < list.length; i++) { yield * combinations(list, size, i + 1, [...prefix, list[i]]) }
}

/**
 * Les solutions d'une grille, par retour arrière (toutes les possibilités, pas les techniques) : pour vérifier qu'un
 * énoncé saisi ou collé a une solution, et une seule.
 * @param {string|ArrayLike<number>} values - Les chiffres (81 caractères ou 81 nombres ; 0 : vide).
 * @param {number} [limit] - On s'arrête après ce nombre de solutions (par défaut 2 : assez pour savoir si elle est
 *   unique).
 * @returns {string[]} Les solutions trouvées (81 caractères chacune), au plus `limit`.
 */
export const sudokuSolutions = (values, limit = 2) => {
  const grid = typeof values === 'string' ? readGrid(values) : Uint8Array.from(values)
  const solutions = []
  if (grid === null) { return solutions }
  for (const unit of SUDOKU_UNITS) {
    let seen = 0
    for (const cell of unit) {
      const v = grid[cell]
      if (v !== 0 && (seen & bit(v))) { return solutions }
      if (v !== 0) { seen |= bit(v) }
    }
  }
  const walk = () => {
    // la case vide qui a le moins de possibilités
    let best = -1
    let bestMask = 0
    let bestCount = 10
    for (let cell = 0; cell < 81; cell++) {
      if (grid[cell] !== 0) { continue }
      let used = 0
      for (const peer of SUDOKU_PEERS[cell]) { if (grid[peer] !== 0) { used |= bit(grid[peer]) } }
      const mask = ALL & ~used
      const count = bitCount(mask)
      if (count < bestCount) {
        best = cell
        bestMask = mask
        bestCount = count
        if (count === 0) { return }
      }
    }
    if (best === -1) {
      solutions.push(writeGrid(grid))
      return
    }
    for (const digit of digitsOf(bestMask)) {
      grid[best] = digit
      walk()
      if (solutions.length >= limit) { break }
    }
    grid[best] = 0
  }
  walk()
  return solutions
}

// ////////////////////////////////////////////
// Le générateur
// ////////////////////////////////////////////

// une grille pleine et valide, au hasard (retour arrière, chiffres essayés dans un ordre aléatoire)
const fullGrid = () => {
  const values = new Uint8Array(81)
  const fill = cell => {
    if (cell === 81) { return true }
    let used = 0
    for (const peer of SUDOKU_PEERS[cell]) { if (values[peer] !== 0) { used |= bit(values[peer]) } }
    for (const digit of random.shuffle(digitsOf(ALL & ~used))) {
      values[cell] = digit
      if (fill(cell + 1)) { return true }
    }
    values[cell] = 0
    return false
  }
  fill(0)
  return values
}

const levelIndex = level => SUDOKU_LEVELS.indexOf(level)

/**
 * Le générateur de grilles, par petits pas (une fonction génératrice) : chaque `next()` fait un essai de retrait d'un
 * chiffre, ce qui laisse le contrôleur rendre la main entre deux pas (les microtâches de Ricochet).
 *
 * Pour chaque tentative : une grille pleine au hasard ; puis ses chiffres, dans un ordre au hasard, sont retirés un
 * par un, si la grille reste résoluble par le résolveur (donc à solution unique) sans dépasser le niveau visé. La
 * grille obtenue a le niveau visé, ou un niveau plus facile : on recommence alors. Après `attempts` tentatives, la
 * grille la plus proche du niveau visé est rendue (`exact: false`).
 *
 * ```js
 * const generator = sudokuGenerator('medium')
 * let state = generator.next()
 * while (!state.done) { state = generator.next() } // en pratique : un paquet de pas par microtâche
 * state.value // {statement, solution, level, hardest, givens, exact, attempts}
 * ```
 *
 * @param {string} level - Le niveau visé : `easy`, `medium`, `hard`.
 * @param {{attempts: number}} [options] - Le nombre maximal de tentatives (par défaut 300 : une grille difficile en
 *   demande parfois plus de 200, quelques secondes en tout).
 * @yields {{attempt: number, removed: number}} L'avancement.
 * @returns {{statement: string, solution: string, level: string, hardest: number, givens: number, exact: boolean,
 *   attempts: number}} La grille.
 */
export function * sudokuGenerator (level, {attempts = 300} = {}) {
  const target = Math.max(0, levelIndex(level))
  let best = null
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const solution = fullGrid()
    const puzzle = Uint8Array.from(solution)
    let removed = 0
    for (const cell of random.shuffle([...puzzle.keys()])) {
      const digit = puzzle[cell]
      puzzle[cell] = 0
      const result = new SudokuSolver(puzzle).solve()
      if (result.solved && (result.level === null || levelIndex(result.level) <= target)) {
        removed++
      } else {
        puzzle[cell] = digit
      }
      yield {attempt, removed}
    }
    const result = new SudokuSolver(puzzle).solve()
    const found = {
      statement: writeGrid(puzzle),
      solution: writeGrid(solution),
      level: result.level ?? 'easy',
      hardest: result.hardest,
      givens: puzzle.filter(v => v !== 0).length,
      attempts: attempt
    }
    if (levelIndex(found.level) === target) { return {...found, exact: true} }
    if (best === null || levelIndex(found.level) > levelIndex(best.level) || (found.level === best.level && found.hardest > best.hardest)) { best = found }
  }
  return {...best, exact: false}
}

/**
 * Génère une grille d'un coup (tous les pas du générateur à la suite). Pour les tests et l'ancien écran : le jeu, lui,
 * fait avancer le générateur par microtâches.
 * @param {string} level - Le niveau visé.
 * @param {{attempts: number}} [options] - Voir `sudokuGenerator`.
 * @returns {object} La grille (voir `sudokuGenerator`).
 */
export const sudokuGenerate = (level, options) => {
  const generator = sudokuGenerator(level, options)
  for (;;) {
    const state = generator.next()
    if (state.done) { return state.value }
  }
}

// ////////////////////////////////////////////
// Le contrôleur de la partie
// ////////////////////////////////////////////

const SESSION_NAME = 'game-sudoku' // la partie en cours, dans la session de Ricochet (sessionStorage)
const SAVED_ITEM = 'game-sudoku-saved' // la grille sauvegardée
const GENERATED_ITEM = 'game-sudoku-generated' // 'yes' si la partie vient d'une grille générée (l'en-tête cache alors « Modifier l'énoncé »)
const EDIT_MODE = 'sudoku-edit' // le mode de la route de la saisie de l'énoncé
const MAX_HISTORY = 200 // les coups gardés pour l'annulation
const GENERATE_STEP = 'sudokuGenerateStep' // la microtâche de la génération
const GENERATE_BUDGET = 6 // la durée (ms) d'un paquet de pas du générateur, dans une microtâche
declareTasks({[GENERATE_STEP]: {priority: 1, cost: GENERATE_BUDGET}})

const levelLabel = level => level === null ? 'au-delà des techniques connues' : SUDOKU_LEVEL_LABELS[level].toLowerCase()
const techniqueOf = id => SUDOKU_TECHNIQUES.find(t => t.id === id)

/**
 * La partie de sudoku : la grille (le modèle, `SudokuBoard`), sa solution, le mode de saisie, l'historique, la saisie
 * d'un énoncé, la génération, les aides et le temps, gardés dans la session, reliés aux vues par des événements. Sans
 * DOM : la vue garde la sélection et envoie des ordres qui nomment les cases (`cells`), le contrôleur répond par des
 * événements qui disent ce qui change.
 *
 * Le contrôleur est créé à l'import du module (`sudokuController`) : la partie survit quand on quitte la vue.
 *
 * - **Mode** (`sudokuMode`) : `digit` (les chiffres) ou `note` (les notes).
 * - **Chiffre** (`sudokuDigit {cells, digit}`) : en mode chiffre, le chiffre est posé dans les cases (retiré si toutes
 *   l'ont déjà) ; en mode note, la note est ajoutée (retirée si toutes l'ont déjà). Les cases de l'énoncé sont
 *   ignorées. Les notes des voisines se nettoient toutes seules (voir `SudokuBoard`).
 * - **Effacer** (`sudokuErase {cells}`), **couleur** (`sudokuColor {cells, color}`), **annuler** (`sudokuUndo`).
 * - **Nouvelle grille** (`sudokuNew {level}`) : le générateur avance par microtâches (`defer`), un paquet de pas à la
 *   fois (`GENERATE_BUDGET`) ; `sudokuGenerating` donne l'avancement, `sudokuStarted` la nouvelle partie.
 * - **Saisie de l'énoncé** : pendant que la route est en mode `sudoku-edit` (chemin `#gam/sdk/table/edit`), les
 *   chiffres vont dans un brouillon d'énoncé ; `sudokuValidate` en fait une partie s'il n'a pas de conflit et une
 *   seule solution ; quitter le chemin la referme sans valider.
 * - **Aides**, comptées pour les statistiques : l'**indice** (`sudokuHint` : les techniques s'enchaînent jusqu'au
 *   prochain chiffre trouvé, qui est posé ; la règle est expliquée et ses cases désignées ; si un chiffre posé est faux
 *   et que le raisonnement mène à une contradiction ou à un autre chiffre faux, l'indice le dit), la **vérification**
 *   (`sudokuCheck` : les chiffres du joueur qui diffèrent de la solution ; les conflits, eux, se voient toujours), les
 *   **notes automatiques** (`sudokuAutoNotes` : les notes de toutes les cases vides, d'après les chiffres posés), et
 *   l'**assistant** (`sudokuTechnique {id}` : une technique précise, appliquée sur les notes).
 * - **Sauvegarde** (`sudokuSave`, `sudokuLoad` : l'item `game-sudoku-saved`), **presse-papiers** (`sudokuCopy` :
 *   l'énoncé ; `sudokuPaste` : un énoncé, validé comme une saisie).
 * - **Temps de jeu** : il part du premier coup du joueur, onglet visible seulement (`Stopwatch`).
 * - **Fin** : la grille pleine et sans conflit ; `sudokuEnded`, et `gameEnded` pour les statistiques ; une partie
 *   commencée et remplacée par une autre est annoncée abandonnée.
 *
 * @item {in,out} game-sudoku-saved - La grille sauvegardée (JSON : la grille, sa solution, son niveau, son origine).
 * @item {out} game-sudoku-generated - `yes` si la partie vient d'une grille générée, `no` sinon.
 * @listens routeChanged - Le mode `sudoku-edit` ouvre la saisie de l'énoncé ; un autre mode la referme sans valider.
 * @listens sudokuDigit - `{cells, digit}` : un chiffre (ou une note, selon le mode) dans les cases.
 * @listens sudokuErase - `{cells}` : les cases sont vidées (chiffre du joueur et notes).
 * @listens sudokuMode - `{mode}` : `digit` ou `note` ; sans `mode`, l'autre.
 * @listens sudokuColor - `{cells, color}` : la couleur des cases (0 : aucune).
 * @listens sudokuColorsClear - Toutes les couleurs sont retirées.
 * @listens sudokuUndo - Annule le dernier coup (de la partie, ou de la saisie).
 * @listens sudokuNew - `{level}` : une grille générée, `easy`, `medium` ou `hard`.
 * @listens sudokuGenerateStep - (interne) Un paquet de pas du générateur, en microtâche.
 * @listens sudokuGenerateCancel - La génération en cours est abandonnée.
 * @listens sudokuBlank - Une grille vide : la saisie s'ouvre (ou se vide) ; la vue va au chemin de la saisie.
 * @listens sudokuValidate - La saisie : le brouillon devient l'énoncé d'une nouvelle partie.
 * @listens sudokuClear - La saisie : le brouillon est vidé.
 * @listens sudokuHint - Un indice.
 * @listens sudokuCheck - Une vérification.
 * @listens sudokuAutoNotes - Les notes automatiques.
 * @listens sudokuTechnique - `{id}` : l'assistant, une technique précise.
 * @listens sudokuSave - La partie devient la grille sauvegardée.
 * @listens sudokuLoad - La grille sauvegardée devient la partie.
 * @listens sudokuCopy - L'énoncé (le brouillon pendant la saisie) dans le presse-papiers : neuf lignes de neuf chiffres
 *   (`0` : case vide).
 * @listens sudokuPaste - L'énoncé du presse-papiers.
 * @fires sudokuStarted - `{editing}` : la grille affichée change entièrement (nouvelle partie, entrée ou sortie de la
 *   saisie) ; la vue la relit.
 * @fires sudokuCells - `{cells}` : des cases changent (chiffre, notes, couleur) ; la vue les relit.
 * @fires sudokuState - `{mode, undoable, saved, generating}` : l'état des commandes.
 * @fires sudokuGenerating - `{level, attempt}` : la génération avance (tentative en cours).
 * @fires sudokuHinted - `{text, technique, cells, targets}` : un indice ou une étape de l'assistant : l'explication,
 *   les cases du raisonnement et les cases qui changent.
 * @fires sudokuChecked - `{ok, wrong, message}` : le résultat d'une vérification ; `wrong` : les cases fausses.
 * @fires sudokuMessage - `{message}` : un échec, un avertissement, une information.
 * @fires sudokuValidated - L'énoncé est validé : la partie commence (la vue revient au chemin du jeu).
 * @fires sudokuEditRequested - Un énoncé collé est refusé : il attend dans la saisie (la vue va au chemin de la saisie).
 * @fires sudokuEnded - `{duration}` : la grille est résolue.
 * @fires gameEnded - `{game: 'sudoku', outcome, score, duration, at, device, details: {level, origin, givens, hints,
 *   checks, autoNotes, assists}}` : pour les statistiques ; `won`, ou `abandoned` (une partie commencée remplacée par
 *   une autre) ; score : le temps de jeu en secondes d'une partie gagnée, `null` sinon ; `origin` : `generated` ou
 *   `statement` (saisi ou collé).
 */
export class SudokuController extends WController {
  constructor () {
    super()
    this.board = new SudokuBoard() // la partie
    this.solution = '' // sa solution (81 caractères)
    this.level = null // le niveau de la grille (null : au-delà des techniques connues)
    this.origin = 'generated' // 'generated' ou 'statement'
    this.mode = 'digit'
    this.history = [] // les états de la grille, du départ à l'état courant (JSON)
    this.draft = null // le brouillon de l'énoncé, pendant la saisie
    this.draftHistory = []
    this.generation = null // la génération en cours : {generator, level, attempt}
    this.stats = {hints: 0, checks: 0, autoNotes: 0, assists: 0, ended: false}
    this.stopwatch = new Stopwatch({onPause: () => this.#persist()})
    this.saved = ''
    this.generatedWritten = null
    this.#restore()
    this.listen(['routeChanged', 'sudokuDigit', 'sudokuErase', 'sudokuMode', 'sudokuColor', 'sudokuColorsClear', 'sudokuUndo',
      'sudokuNew', GENERATE_STEP, 'sudokuGenerateCancel', 'sudokuBlank', 'sudokuValidate', 'sudokuClear', 'sudokuHint', 'sudokuCheck',
      'sudokuAutoNotes', 'sudokuTechnique', 'sudokuSave', 'sudokuLoad', 'sudokuCopy', 'sudokuPaste'])
    this.observeItems([SAVED_ITEM])
  }

  /** `true` pendant la saisie de l'énoncé. */
  get editing () { return this.draft !== null }

  /** La grille affichée : le brouillon pendant la saisie, la partie sinon. */
  get shown () { return this.draft ?? this.board }

  /** Le temps de jeu, en secondes. */
  get duration () { return Math.round(this.stopwatch.elapsed / 1000) }

  /** Une partie commencée (le temps tourne) et pas finie : la remplacer l'abandonne. */
  get inProgress () { return this.stopwatch.running && !this.stats.ended }

  /** `true` pendant une génération. */
  get generating () { return this.generation !== null }

  itemsChanged (items) {
    this.saved = items[SAVED_ITEM] ?? ''
    this.#state()
  }

  // ------------------------------------------------------------------ le jeu

  sudokuDigitDispatched ({cells = [], digit} = {}) {
    digit = Number(digit)
    if (!Number.isInteger(digit) || digit < 1 || digit > 9) { return }
    cells = this.#cells(cells)
    if (this.editing) {
      const all = cells.every(cell => this.draft.givens[cell] === digit)
      this.#change(() => cells.flatMap(cell => this.draft.setGiven(cell, all ? 0 : digit)))
      return
    }
    const board = this.board
    const open = cells.filter(cell => !board.isGiven(cell))
    if (open.length === 0 || this.stats.ended) { return }
    if (this.mode === 'digit') {
      const all = open.every(cell => board.digits[cell] === digit)
      this.#play(() => open.flatMap(cell => all ? board.erase(cell) : board.place(cell, digit)))
    } else {
      const empty = open.filter(cell => board.value(cell) === 0)
      const all = empty.every(cell => board.notesOf(cell).includes(digit))
      this.#play(() => empty.flatMap(cell => all === board.notesOf(cell).includes(digit) ? board.toggleNote(cell, digit) : []))
    }
  }

  sudokuEraseDispatched ({cells = []} = {}) {
    cells = this.#cells(cells)
    if (this.editing) {
      this.#change(() => cells.flatMap(cell => this.draft.setGiven(cell, 0)))
      return
    }
    if (this.stats.ended) { return }
    this.#play(() => cells.flatMap(cell => this.board.clearCell(cell)))
  }

  sudokuModeDispatched ({mode} = {}) {
    this.mode = mode === 'digit' || mode === 'note' ? mode : this.mode === 'digit' ? 'note' : 'digit'
    this.#persist()
    this.#state()
  }

  sudokuColorDispatched ({cells = [], color = 0} = {}) {
    if (this.editing) { return }
    color = Number(color)
    this.#change(() => this.#cells(cells).flatMap(cell => this.board.setColor(cell, color)))
  }

  sudokuColorsClearDispatched () {
    if (this.editing) { return }
    this.#change(() => [...this.board.colors.keys()].flatMap(cell => this.board.setColor(cell, 0)))
  }

  sudokuUndoDispatched () {
    const history = this.editing ? this.draftHistory : this.history
    if (history.length < 2) { return }
    history.pop()
    this.shown.restore(JSON.parse(history.at(-1)))
    this.#persist()
    this.emit('sudokuStarted', {editing: this.editing})
    this.#state()
  }

  // un coup du joueur : le temps part, la fin est vérifiée
  #play (action) {
    const changed = this.#change(action)
    if (changed.length === 0) { return }
    this.stopwatch.start()
    if (this.board.solved) { this.#end('won') }
    this.#persist()
  }

  // une modification de la grille affichée : les cases changées, l'historique, la session
  #change (action) {
    const changed = [...new Set(action())].sort((a, b) => a - b)
    if (changed.length === 0) { return changed }
    this.#record()
    this.#persist()
    this.emit('sudokuCells', {cells: changed})
    this.#state()
    return changed
  }

  #record () {
    const history = this.editing ? this.draftHistory : this.history
    const text = JSON.stringify(this.shown.serialize())
    if (text === history.at(-1)) { return }
    history.push(text)
    if (history.length > MAX_HISTORY) { history.splice(1, history.length - MAX_HISTORY) }
  }

  // des cases valides, sans doublon
  #cells (cells) {
    return [...new Set((Array.isArray(cells) ? cells : [cells]).map(Number))].filter(cell => Number.isInteger(cell) && cell >= 0 && cell <= 80)
  }

  // ------------------------------------------------------------------ la fin

  #end (outcome) {
    if (outcome === 'won') {
      this.stats.ended = true
      this.stopwatch.stop()
      this.emit('sudokuEnded', {duration: this.duration})
    }
    this.emit('gameEnded', {
      game: 'sudoku',
      outcome,
      score: outcome === 'won' ? this.duration : null,
      duration: this.duration,
      at: localDateTime(),
      device: displayMode, // 'pc' ou 'phone'
      details: {
        level: this.level,
        origin: this.origin,
        givens: this.board.givens.filter(g => g !== 0).length,
        hints: this.stats.hints,
        checks: this.stats.checks,
        autoNotes: this.stats.autoNotes,
        assists: this.stats.assists
      }
    })
  }

  // une partie commencée et pas finie, qu'une autre remplace : abandonnée
  #abandon () { if (this.inProgress) { this.#end('abandoned') } }

  // une nouvelle partie
  #start (statement, solution, level, origin) {
    this.#abandon()
    this.board.load(statement)
    this.solution = solution
    this.level = level
    this.origin = origin
    this.history = [JSON.stringify(this.board.serialize())]
    this.stats = {hints: 0, checks: 0, autoNotes: 0, assists: 0, ended: false}
    this.stopwatch.reset()
    this.#generated()
    this.#persist()
    this.emit('sudokuStarted', {editing: this.editing})
    this.#state()
  }

  // ------------------------------------------------------------------ la génération (microtâches)

  sudokuNewDispatched ({level = 'medium'} = {}) {
    if (!SUDOKU_LEVELS.includes(level)) { return }
    this.generation = {generator: sudokuGenerator(level), level, attempt: 0}
    this.emit('sudokuGenerating', {level, attempt: 0})
    this.#state()
    this.defer(GENERATE_STEP, {}, {once: true})
  }

  // un paquet de pas du générateur, puis la suite dans une autre microtâche
  sudokuGenerateStepDispatched () {
    const generation = this.generation
    if (generation === null) { return }
    const start = performance.now()
    let state
    do {
      state = generation.generator.next()
    } while (!state.done && performance.now() - start < GENERATE_BUDGET)
    if (!state.done) {
      if (state.value.attempt !== generation.attempt) {
        generation.attempt = state.value.attempt
        this.emit('sudokuGenerating', {level: generation.level, attempt: generation.attempt})
      }
      this.defer(GENERATE_STEP, {}, {once: true})
      return
    }
    this.generation = null
    const {statement, solution, level, exact} = state.value
    if (this.editing) { this.#endEdit() }
    this.#start(statement, solution, level, 'generated')
    if (!exact) { this.emit('sudokuMessage', {message: `Pas de grille du niveau demandé : voici une grille de niveau ${levelLabel(level)}.`}) }
  }

  sudokuGenerateCancelDispatched () {
    if (this.generation === null) { return }
    this.generation = null
    this.#state()
  }

  // ------------------------------------------------------------------ la saisie de l'énoncé

  routeChangedDispatched ({mode} = {}) {
    if (mode === EDIT_MODE) {
      if (!this.editing) { this.#startEdit(this.board.statement) }
    } else if (this.editing) {
      this.#endEdit()
    }
  }

  #startEdit (statement) {
    this.draft = new SudokuBoard()
    this.draft.load(statement)
    this.draftHistory = [JSON.stringify(this.draft.serialize())]
    this.#persist()
    this.emit('sudokuStarted', {editing: true})
    this.#state()
  }

  #endEdit () {
    this.draft = null
    this.draftHistory = []
    this.#persist()
    this.emit('sudokuStarted', {editing: false})
    this.#state()
  }

  // une grille vide : la saisie s'ouvre sur un énoncé vide (l'ordre peut arriver avant ou après le changement de route)
  sudokuBlankDispatched () {
    if (this.editing) {
      this.draft.clear()
      this.draftHistory = [JSON.stringify(this.draft.serialize())]
      this.#persist()
      this.emit('sudokuStarted', {editing: true})
      this.#state()
    } else {
      this.#startEdit('0'.repeat(81))
    }
  }

  sudokuClearDispatched () {
    if (!this.editing) { return }
    this.#change(() => [...this.draft.givens.keys()].flatMap(cell => this.draft.setGiven(cell, 0)))
  }

  sudokuValidateDispatched () { if (this.editing) { this.#validate() } }

  // le brouillon devient l'énoncé d'une nouvelle partie, s'il a une solution et une seule
  #validate () {
    const statement = this.draft.statement
    const message = text => {
      this.emit('sudokuMessage', {message: text})
      return false
    }
    if (!/[1-9]/.test(statement)) { return message('L\'énoncé est vide.') }
    if (this.draft.conflicts().size > 0) { return message('L\'énoncé a des chiffres en conflit (répétés dans une ligne, une colonne ou un carré).') }
    const solutions = sudokuSolutions(statement)
    if (solutions.length === 0) { return message('Cet énoncé n\'a pas de solution.') }
    if (solutions.length > 1) { return message('Cet énoncé a plusieurs solutions : il manque des chiffres.') }
    const {solved: solvable, level} = new SudokuSolver(statement).solve()
    this.draft = null
    this.draftHistory = []
    this.#start(statement, solutions[0], solvable ? level : null, 'statement')
    this.emit('sudokuValidated')
    this.emit('sudokuMessage', {
      message: `Grille de niveau ${levelLabel(solvable ? level : null)}.` +
      (solvable ? '' : ' L\'indice ne pourra pas toujours aider.')
    })
    return true
  }

  // ------------------------------------------------------------------ les aides

  sudokuHintDispatched () {
    if (this.editing || this.stats.ended) { return }
    const board = this.board
    if (board.conflicts().size > 0) {
      this.emit('sudokuMessage', {message: 'Il y a des chiffres en conflit : à corriger d\'abord.'})
      return
    }
    // les techniques s'enchaînent sur les candidats jusqu'au prochain chiffre trouvé
    const solver = new SudokuSolver(board.values)
    const used = []
    let step = null
    while (solver.valid) {
      const next = solver.next()
      if (next === null) { break }
      used.push(next)
      if (next.place !== null) {
        step = next
        break
      }
      solver.apply(next)
    }
    // un raisonnement parti d'un chiffre faux peut mener à un autre chiffre faux : il est dit, pas posé (compté)
    if (!solver.valid || (step !== null && this.solution[step.place.cell] !== String(step.place.digit))) {
      this.stats.hints++
      this.#persist()
      this.emit('sudokuMessage', {message: 'La grille ne peut plus être résolue : un chiffre posé est faux.'})
      return
    }
    if (step === null) {
      this.emit('sudokuMessage', {message: 'Aucune technique connue ne permet d\'avancer.'})
      return
    }
    this.stats.hints++
    const before = used.slice(0, -1).map(s => techniqueOf(s.technique).label)
    const text = (before.length > 0 ? `Après ${[...new Set(before)].join(', ')} : ` : '') + sudokuExplain(step)
    this.#play(() => board.place(step.place.cell, step.place.digit))
    this.#persist()
    this.emit('sudokuHinted', {text, technique: step.technique, cells: step.cells, targets: [step.place.cell]})
  }

  sudokuTechniqueDispatched ({id} = {}) {
    if (this.editing || this.stats.ended || techniqueOf(id) === undefined) { return }
    const board = this.board
    // l'assistant travaille sur les notes du joueur (les candidats qu'il a écrits), là où il en a
    const notes = Array.from(board.notes, mask => mask === 0 ? 0x1ff : mask)
    const step = new SudokuSolver(board.values, notes).find(id)
    if (step === null) {
      this.emit('sudokuMessage', {message: `${techniqueOf(id).label} (${techniqueOf(id).name}) : rien à trouver.`})
      return
    }
    this.stats.assists++
    // des notes ou des chiffres faux peuvent mener à une étape fausse : elle est dite, pas appliquée
    const right = ({cell, digit}) => this.solution[cell] === String(digit)
    if ((step.place !== null && !right(step.place)) || step.eliminate.some(right)) {
      this.#persist()
      this.emit('sudokuMessage', {message: 'Cette étape partirait d\'une erreur : un chiffre posé ou une note est faux (ou une note manque).'})
      return
    }
    this.#play(() => step.place !== null
      ? board.place(step.place.cell, step.place.digit)
      : step.eliminate.flatMap(({cell, digit}) => board.notesOf(cell).includes(digit) ? board.toggleNote(cell, digit) : []))
    this.#persist()
    const targets = step.place !== null ? [step.place.cell] : [...new Set(step.eliminate.map(e => e.cell))]
    this.emit('sudokuHinted', {text: sudokuExplain(step), technique: step.technique, cells: step.cells, targets})
  }

  sudokuCheckDispatched () {
    if (this.editing || this.solution.length !== 81) { return }
    this.stats.checks++
    const board = this.board
    const wrong = [...board.digits.keys()].filter(cell => board.digits[cell] !== 0 && String(board.digits[cell]) !== this.solution[cell])
    const ok = wrong.length === 0
    this.#persist()
    this.emit('sudokuChecked', {
      ok,
      wrong,
      message: ok
        ? 'Aucune erreur dans les chiffres posés.'
        : `${wrong.length} chiffre${wrong.length > 1 ? 's' : ''} faux.`
    })
  }

  sudokuAutoNotesDispatched () {
    if (this.editing || this.stats.ended) { return }
    const board = this.board
    const solver = new SudokuSolver(board.values)
    this.stats.autoNotes++
    this.#play(() => [...board.notes.keys()].flatMap(cell => board.value(cell) === 0 ? board.setNotes(cell, digitsOf(solver.cand[cell])) : []))
    this.#persist()
  }

  // ------------------------------------------------------------------ sauvegarde, presse-papiers

  sudokuSaveDispatched () {
    if (this.editing) { return }
    this.setItem(SAVED_ITEM, JSON.stringify({board: this.board.serialize(), solution: this.solution, level: this.level, origin: this.origin}))
  }

  sudokuLoadDispatched () {
    if (this.editing || this.saved === '') { return }
    let saved
    try { saved = JSON.parse(this.saved) } catch { return }
    const board = new SudokuBoard()
    if (!board.restore(saved?.board) || typeof saved.solution !== 'string' || saved.solution.length !== 81) { return }
    this.#start(board.statement, saved.solution, SUDOKU_LEVELS.includes(saved.level) ? saved.level : null,
      saved.origin === 'statement' ? 'statement' : 'generated')
    this.board.restore(saved.board)
    this.history = [JSON.stringify(this.board.serialize())]
    this.#persist()
    this.emit('sudokuStarted', {editing: false})
  }

  sudokuCopyDispatched () {
    return writeClipboard(this.shown.statement.match(/.{9}/g).join('\n')) // une ligne de texte par ligne de la grille
      .catch(() => this.emit('sudokuMessage', {message: 'Le presse-papiers n\'est pas accessible.'}))
  }

  sudokuPasteDispatched () {
    const message = text => this.emit('sudokuMessage', {message: text})
    if (navigator.clipboard?.readText === undefined) {
      message('Le navigateur ne permet pas de lire le presse-papiers sur cette page (il faut une page en https, ou en local).')
      return Promise.resolve()
    }
    return navigator.clipboard.readText().then(
      text => {
        const statement = text.replace(/\s/g, '')
        if (!/^[0-9.]{81}$/.test(statement)) {
          message(text.trim() === ''
            ? 'Le presse-papiers ne contient pas de texte.'
            : 'Le presse-papiers ne contient pas un énoncé de sudoku : il faut 81 cases, ligne par ligne (1 à 9, et 0 ou . ' +
              'pour une case vide), les blancs et retours à la ligne étant ignorés.')
        } else if (this.editing) {
          this.#change(() => {
            const before = this.draft.statement
            this.draft.load(statement)
            return [...before].map((c, cell) => c !== this.draft.statement[cell] ? cell : -1).filter(cell => cell !== -1)
          })
        } else {
          // collé pendant la partie : validé comme une saisie ; refusé, il attend dans la saisie
          this.#startEdit(statement)
          if (!this.#validate()) { this.emit('sudokuEditRequested') }
        }
      },
      error => message(error?.name === 'NotAllowedError'
        ? 'Le navigateur a refusé la lecture du presse-papiers (autorisation refusée ou page sans le focus).'
        : `Le presse-papiers n'a pas pu être lu (${error?.message ?? error}).`)
    )
  }

  // ------------------------------------------------------------------ état, session

  #state () {
    this.emit('sudokuState', {
      mode: this.mode,
      undoable: (this.editing ? this.draftHistory : this.history).length > 1,
      saved: this.saved !== '',
      generating: this.generating
    })
  }

  // l'item lu par l'en-tête : il cache « Modifier l'énoncé » pour une grille générée
  #generated () {
    const value = this.origin === 'generated' ? 'yes' : 'no'
    if (value === this.generatedWritten) { return }
    this.generatedWritten = value
    this.setItem(GENERATED_ITEM, value)
  }

  #restore () {
    const saved = session.get(SESSION_NAME, null)
    const board = new SudokuBoard()
    if (saved !== null && board.restore(saved.board) && typeof saved.solution === 'string') {
      this.board = board
      this.solution = saved.solution
      this.level = SUDOKU_LEVELS.includes(saved.level) ? saved.level : null
      this.origin = saved.origin === 'statement' ? 'statement' : 'generated'
      this.mode = saved.mode === 'note' ? 'note' : 'digit'
      this.history = Array.isArray(saved.history) && saved.history.length > 0 ? saved.history : [JSON.stringify(board.serialize())]
      const count = n => Number.isInteger(n) && n >= 0 ? n : 0
      const stats = saved.stats ?? {}
      this.stats = {
        hints: count(stats.hints),
        checks: count(stats.checks),
        autoNotes: count(stats.autoNotes),
        assists: count(stats.assists),
        ended: stats.ended === true
      }
      this.stopwatch.reset(saved.elapsed)
      if (saved.running === true && !this.stats.ended) { this.stopwatch.start() }
      const draft = new SudokuBoard()
      if (saved.draft && draft.restore(saved.draft)) {
        this.draft = draft
        this.draftHistory = [JSON.stringify(draft.serialize())]
      }
      this.#generated()
      return
    }
    // pas de partie : une grille facile, d'un coup (quelques dizaines de millisecondes)
    const {statement, solution, level} = sudokuGenerate('easy')
    this.board.load(statement)
    this.solution = solution
    this.level = level
    this.history = [JSON.stringify(this.board.serialize())]
    this.#generated()
  }

  #persist () {
    session.set(SESSION_NAME, {
      board: this.board.serialize(),
      solution: this.solution,
      level: this.level,
      origin: this.origin,
      mode: this.mode,
      history: this.history.slice(-50),
      draft: this.draft?.serialize() ?? null,
      stats: this.stats,
      elapsed: this.stopwatch.elapsed,
      running: this.stopwatch.running
    })
  }
}

/** Le contrôleur de la partie, créé à l'import. */
export const sudokuController = new SudokuController()

// ////////////////////////////////////////////
// Les textes de l'aide (Markdown de Ricochet)
// ////////////////////////////////////////////

/** Premier onglet de l'aide : la règle du jeu et les techniques de résolution. */
const SUDOKU_RULES = `
### La règle

La grille a 81 cases, en 9 lignes, 9 colonnes et 9 carrés de 3 × 3. Il faut la remplir avec les chiffres de **1 à 9**,
de sorte que chaque chiffre apparaisse **une seule fois** dans chaque ligne, chaque colonne et chaque carré. Les
chiffres de départ (l'énoncé) ne changent pas. Une grille bien construite n'a qu'une solution, et elle se trouve par
déduction, sans jamais deviner.

### Les techniques, de la plus simple à la plus difficile

Le **niveau** d'une grille est celui de la technique la plus difficile qu'il faut employer pour la résoudre. Les
**candidats** d'une case vide sont les chiffres qu'elle peut encore recevoir ; les **notes** servent à les écrire.

| Technique | Niveau | Le raisonnement |
| --- | --- | --- |
| Chiffre caché | facile | dans une ligne, une colonne ou un carré, un chiffre ne peut aller que dans une seule case |
| Dernière possibilité | facile | une case ne peut plus recevoir qu'un seul chiffre : les huit autres sont dans sa ligne, sa colonne ou son carré |
| Paire pointante | moyen | dans un carré, un chiffre ne peut être que sur une même ligne (ou colonne) : il n'est pas ailleurs sur cette ligne |
| Réduction par le carré | moyen | dans une ligne (ou colonne), un chiffre ne peut être que dans un même carré : il n'est pas ailleurs dans ce carré |
| Paire nue | moyen | deux cases d'une même unité n'ont que les deux mêmes candidats : ces deux chiffres ne vont pas ailleurs dans l'unité |
| Paire cachée | moyen | deux chiffres ne peuvent aller que dans les deux mêmes cases d'une unité : ces cases ne reçoivent pas d'autre chiffre |
| Triplet nu | difficile | trois cases d'une unité n'ont, ensemble, que trois candidats : ces chiffres ne vont pas ailleurs dans l'unité |
| X-Wing | difficile | dans deux lignes, un chiffre n'a que deux places, dans les deux mêmes colonnes : il n'est pas ailleurs dans ces colonnes (et inversement) |

### Les conseils

- Commencer par les chiffres les plus présents : leurs places restantes sont peu nombreuses.
- Balayer chaque carré, chiffre par chiffre, avec les lignes et colonnes voisines.
- Quand les chiffres cachés ne suffisent plus, écrire les **notes** (ou les demander : :stickynote:), puis chercher les
  paires et les triplets.
`

/** Second onglet de l'aide : le mode d'emploi du sudoku de SweetHome. */
const SUDOKU_GUIDE = `
### Trois façons de commencer

- **Une grille générée** (:magic:) : une grille tirée au hasard, du niveau choisi, à solution unique. On joue tout de
  suite.
- **Une grille recopiée** d'un journal (:borderall: grille vide) : la grille s'ouvre dans la **saisie de l'énoncé**
  (la grille est encadrée de pointillés). On y pose les chiffres de départ, puis on **valide** (:lock:) pour jouer.
- **Une grille d'un autre site** (:paste: coller) : l'énoncé copié devient celui de la partie. S'il est refusé, il
  s'ouvre dans la saisie, pour le corriger.

À la validation, un énoncé est refusé s'il a des chiffres en conflit, s'il n'a pas de solution, ou s'il en a
plusieurs (il manque des chiffres). Son niveau est alors calculé ; s'il faut des techniques que SweetHome ne connaît
pas, l'indice ne pourra pas toujours aider.

### Jouer

- **Choisir des cases** : un clic sur une case ; \`Maj\` + clic en ajoute ou en retire une ; en **glissant**, on en
  choisit plusieurs d'un coup (sur téléphone : toucher une case, ou glisser le doigt sur plusieurs).
- **Poser un chiffre** : une touche de 1 à 9 (rangée du haut ou pavé numérique, avec ou sans \`Maj\`), ou le pavé à
  droite de la grille (sous la grille, sur téléphone). Le chiffre va dans toutes les cases choisies ; si elles l'ont toutes déjà, il est retiré.
- **Les notes** : en **mode notes** (:pencil:, touche \`N\`), les chiffres s'écrivent en petit, comme candidats. Poser
  un chiffre le **retire des notes** de sa ligne, de sa colonne et de son carré ; l'effacer ou le changer les y remet.
- **Les conflits** : un chiffre répété dans une ligne, une colonne ou un carré est écrit en rouge. Rien d'autre ne
  signale une erreur : un chiffre faux sans conflit ne se voit qu'en vérifiant.
- **La mise en évidence** : le chiffre de la case choisie (ou celui touché sur le pavé) est mis en valeur partout dans
  la grille, notes comprises ; la ligne, la colonne et le carré de la case choisie sont teintés.
- **Les cases interdites** : quand un chiffre est mis en évidence, les cases où il ne peut pas aller sont assombries
  (les cases déjà remplies, et la ligne, la colonne et le carré de chaque case qui a ce chiffre) : les cases claires
  restantes sont ses places possibles.
- **Les couleurs** : la palette colore les cases choisies, pour suivre une idée ; le blanc retire la couleur des cases
  choisies, :tintslash: toutes les couleurs de la grille.
- Le **temps** part au premier coup et ne compte que quand l'onglet est visible. La partie en cours est gardée tant que
  l'onglet est ouvert.

### Les aides

Les aides sont comptées dans les statistiques de la partie.

| Aide | Ce qu'elle fait |
| --- | --- |
| :lightbulb: Indice (\`I\`) | pose le prochain chiffre que les techniques permettent de trouver, explique le raisonnement à droite de la grille et entoure ses cases |
| :check: Vérifier (\`V\`) | souligne les chiffres posés qui ne sont pas ceux de la solution |
| :stickynote: Notes automatiques (\`A\`) | écrit dans chaque case vide tous ses candidats |
| L'assistant | applique une technique précise, à partir de vos notes (là où une case n'en a pas, tous les candidats) |

### Le clavier

| Touche | Action |
| --- | --- |
| \`←\` \`→\` \`↑\` \`↓\` | déplacer la case choisie ; avec \`Maj\`, étendre le choix |
| \`1\` à \`9\` | poser le chiffre (ou la note) dans les cases choisies |
| \`Suppr\` ou \`⌫\` | vider les cases choisies (chiffre et notes) |
| \`N\` | passer du mode chiffres au mode notes, et inversement |
| \`Ctrl\` + \`Z\` | annuler le dernier coup |
| \`I\` \`V\` \`A\` | indice, vérifier, notes automatiques |
| \`Échap\`, \`Ctrl\` + \`Suppr\`, \`Ctrl\` + \`Entrée\` | pendant la saisie : abandonner, vider l'énoncé, valider |
| \`F1\` | cette aide |

### Les boutons de l'en-tête

| Bouton | Action |
| --- | --- |
| :magic: Grille générée | une grille tirée au hasard, du niveau choisi (une partie commencée est abandonnée, après confirmation) |
| :borderall: Grille vide | ouvrir la saisie d'un énoncé |
| :save: Sauvegarder | garder la partie de côté, pour la reprendre un autre jour ou sur un autre appareil |
| :database: Reprendre | reprendre la partie sauvegardée (le bouton n'apparaît que s'il y en a une) |
| :copy: Copier | copier l'énoncé dans le presse-papiers |
| :paste: Coller | prendre l'énoncé du presse-papiers |
| :pen: Modifier l'énoncé | ouvrir la saisie sur l'énoncé de la partie (pas pour une grille générée) |

Le **texte d'un énoncé** (copier, coller) a une ligne par ligne de la grille ; une case vide est \`0\` ou \`.\`. Les
blancs et les retours à la ligne sont ignorés : une grille écrite sur une seule ligne de 81 caractères convient aussi.
`

// ////////////////////////////////////////////
// La vue
// ////////////////////////////////////////////

const COLORS = [1, 2, 3, 4, 5, 6] // les couleurs du joueur (0 : pas de couleur, le blanc de la palette)
const COLOR_NAMES = ['blanc (pas de couleur)', 'indigo', 'ambre', 'émeraude', 'cyan', 'fuchsia', 'gris-bleu']

css(`
game-sudoku {
  --sdk-cell: 3.4rem;
  --sdk-line: var(--rc-border);
  --sdk-box: var(--rc-text-strong);
  --sdk-given: var(--rc-text-strong);
  --sdk-player: var(--rc-accent);
  /* le fond des cases, et les états du jeu par-dessus : la zone de la case choisie, le chiffre mis en évidence, les
     cases interdites pour ce chiffre */
  --sdk-bg: light-dark(oklch(99% .006 240), oklch(24% .02 250));
  --sdk-peer: light-dark(oklch(60% .12 245 / .12), oklch(75% .1 245 / .14));
  --sdk-same: light-dark(oklch(62% .16 250 / .45), oklch(68% .14 250 / .5));
  --sdk-forbidden: light-dark(oklch(25% .02 250 / .3), oklch(0% 0 0 / .5));
  /* les couleurs du joueur, de jour et de nuit (0 : le blanc, pas de couleur) : indigo, ambre, émeraude, cyan, fuchsia,
     gris-bleu */
  --sdk-c1: light-dark(oklch(80% .1 275), oklch(45% .12 275));
  --sdk-c2: light-dark(oklch(87% .13 80), oklch(52% .11 75));
  --sdk-c3: light-dark(oklch(84% .12 160), oklch(48% .1 160));
  --sdk-c4: light-dark(oklch(88% .09 205), oklch(50% .08 205));
  --sdk-c5: light-dark(oklch(82% .12 330), oklch(46% .13 330));
  --sdk-c6: light-dark(oklch(80% .03 250), oklch(44% .03 250));
}
game-sudoku .sdk-body { display: grid; grid-template-columns: max-content minmax(16rem, 26rem); align-items: start; gap: 1.5rem; padding: 1rem; }
/* la grille : 81 cases ; les traits épais des carrés par les bordures des cases */
game-sudoku .sdk-grid {
  display: grid; grid-template-columns: repeat(9, var(--sdk-cell)); grid-auto-rows: var(--sdk-cell);
  border: .15rem solid var(--sdk-box); background: var(--sdk-bg); user-select: none; touch-action: none;
}
game-sudoku .sdk-grid.sdk-edit { outline: .2rem dashed var(--rc-selected); outline-offset: .3rem; }
game-sudoku .sdk-grid.sdk-won { border-color: var(--rc-success, var(--rc-accent)); }
game-sudoku .sdk-cell {
  position: relative; display: grid; place-items: center; box-sizing: border-box; cursor: pointer;
  border-right: 1px solid var(--sdk-line); border-bottom: 1px solid var(--sdk-line);
}
game-sudoku .sdk-cell.sdk-r { border-right: .15rem solid var(--sdk-box); }
game-sudoku .sdk-cell.sdk-b { border-bottom: .15rem solid var(--sdk-box); }
game-sudoku .sdk-cell:nth-child(9n) { border-right: none; }
game-sudoku .sdk-cell:nth-child(n + 73) { border-bottom: none; }
/* la couche du joueur : la couleur de fond */
${COLORS.map(c => `game-sudoku .sdk-cell[color="${c}"] { background: var(--sdk-c${c}); }`).join('\n')}
/* les états du jeu, par-dessus : la ligne, la colonne et le carré de la case choisie, le chiffre mis en évidence */
game-sudoku .sdk-cell::before { content: ""; position: absolute; inset: 0; pointer-events: none; }
game-sudoku .sdk-cell[peer]::before { background: var(--sdk-peer); }
game-sudoku .sdk-cell[forbidden]::before { background: var(--sdk-forbidden); }
game-sudoku .sdk-cell[same]::before { background: var(--sdk-same); }
game-sudoku .sdk-cell[selected]::after { content: ""; position: absolute; inset: .1rem; pointer-events: none;
  border: .2rem solid var(--rc-focus); border-radius: .2rem; }
game-sudoku .sdk-value { position: relative; font-size: calc(var(--sdk-cell) * .56); font-weight: 500; color: var(--sdk-player); }
game-sudoku .sdk-cell[given] .sdk-value { font-weight: 700; color: var(--sdk-given); }
game-sudoku .sdk-cell[conflict] .sdk-value { color: var(--rc-danger); }
game-sudoku .sdk-notes { position: relative; display: grid; grid-template-columns: repeat(3, 1fr); width: 100%; height: 100%;
  font-size: calc(var(--sdk-cell) * .24); line-height: 1; color: var(--rc-text-muted); }
game-sudoku .sdk-notes > span { display: grid; place-items: center; border-radius: 50%; }
game-sudoku .sdk-notes > span.sdk-hl { font-weight: 700; color: var(--rc-text-strong); background: var(--sdk-same); }
/* un indice : les cases du raisonnement en pointillés, celles qui changent entourées */
game-sudoku .sdk-cell[hint] { outline: .15rem dashed var(--rc-selected); outline-offset: -.3rem; }
game-sudoku .sdk-cell[target] { outline: .2rem solid var(--rc-danger); outline-offset: -.3rem; }
/* un chiffre faux, après une vérification */
game-sudoku .sdk-cell[wrong] .sdk-value { text-decoration: underline wavy var(--rc-danger); text-underline-offset: .2em; }
/* à droite : l'état, le pavé, la palette, l'assistant, l'explication */
game-sudoku .sdk-side { display: grid; gap: .9rem; }
game-sudoku .sdk-status { display: flex; flex-wrap: wrap; gap: .3rem 1rem; align-items: center; color: var(--rc-text-muted); }
game-sudoku .sdk-status strong { color: var(--rc-text-strong); }
game-sudoku .sdk-status .sdk-time { margin-left: auto; font-variant-numeric: tabular-nums; }
game-sudoku .sdk-end { padding: .5rem .7rem; border-radius: .4rem; background: var(--rc-surface-raised); }
game-sudoku .sdk-keypad { display: grid; grid-template-columns: repeat(3, 1fr); gap: .35rem; }
game-sudoku .sdk-keypad > button, game-sudoku .sdk-tools > button, game-sudoku .sdk-colors > button {
  all: unset; box-sizing: border-box; display: grid; place-items: center; cursor: pointer; border-radius: .4rem;
  border: 1px solid var(--rc-border); background: var(--rc-surface-raised); color: var(--rc-text-strong);
}
game-sudoku .sdk-keypad > button { position: relative; height: 3rem; font-size: 1.5rem; font-weight: 600; }
game-sudoku .sdk-keypad > button > small { position: absolute; right: .35rem; bottom: .15rem; font-size: .7rem; font-weight: 400; color: var(--rc-text-muted); }
game-sudoku .sdk-keypad > button[done] { opacity: .4; }
game-sudoku .sdk-keypad > button[current] { border-color: var(--rc-accent); background: var(--sdk-same); }
game-sudoku .sdk-tools { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: .35rem; }
game-sudoku .sdk-tools > button { grid-auto-flow: column; gap: .4rem; height: 2.4rem; padding: 0 .5rem; }
game-sudoku .sdk-tools > button[aria-pressed="true"] { border-color: var(--rc-selected); background: var(--rc-selected); color: var(--rc-surface); }
game-sudoku .sdk-colors { display: grid; grid-template-columns: repeat(8, 1fr); gap: .35rem; }
game-sudoku .sdk-colors > button { height: 2.2rem; }
game-sudoku .sdk-colors > button[data-color="0"] { background: var(--sdk-bg); }
${COLORS.map(c => `game-sudoku .sdk-colors > button[data-color="${c}"] { background: var(--sdk-c${c}); }`).join('\n')}
@media (hover: hover) {
  game-sudoku :is(.sdk-keypad, .sdk-tools, .sdk-colors) > button:hover { border-color: var(--rc-accent); }
}
game-sudoku :is(.sdk-keypad, .sdk-tools, .sdk-colors) > button:focus-visible { outline: .15rem solid var(--rc-focus); }
game-sudoku details.sdk-assistant > summary { cursor: pointer; color: var(--rc-text-muted); }
game-sudoku .sdk-techniques { display: flex; flex-wrap: wrap; gap: .3rem; margin-top: .4rem; }
game-sudoku .sdk-explain { min-height: 3em; line-height: 1.4; }
game-sudoku .sdk-explain:empty { display: none; }
game-sudoku .sdk-explain > div + div { margin-top: .3rem; color: var(--rc-text-muted); }
game-sudoku .sdk-edit-help p { margin: 0 0 .5rem; }
game-sudoku.sdk-editing :is(.sdk-colors, .sdk-assistant, [name="mode"]) { display: none; }
game-sudoku rc-floating-group:is([name="sudoku-play"], [name="sudoku-edit"]) { --rc-floating: light-dark(oklch(80% .09 250), oklch(58% .09 250)); }
game-sudoku-level { display: grid; gap: .3rem; }
game-sudoku-level > span { font-size: .85em; color: var(--rc-text-muted); }
/* la fenêtre d'aide */
#sudoku-help > dialog { width: min(52rem, calc(100vw - 2rem)); }
#sudoku-help .sdk-help { max-height: min(34rem, 70vh); overflow-y: auto; padding: 0 .3rem; line-height: 1.45; }
#sudoku-help .sdk-help h3 { margin: 1rem 0 .4rem; font-size: 1.05em; text-decoration: none; color: var(--rc-text-strong); }
#sudoku-help .sdk-help :is(p, ul, ol) { margin: .4rem 0; }
#sudoku-help .sdk-help table { border-collapse: collapse; margin: .4rem 0; }
#sudoku-help .sdk-help :is(th, td) { padding: .25rem .6rem; border-bottom: 1px solid var(--rc-border); text-align: left; vertical-align: top; }
#sudoku-help .sdk-help td:first-child { white-space: nowrap; }
#sudoku-help .sdk-help code { padding: 0 .25em; border-radius: .25em; background: var(--rc-surface); }
/* téléphone : une colonne ; la grille prend toute la largeur (les tailles suivent --sdk-cell) ; au-dessus, le niveau et
   le temps ; dessous, le pavé sur une ligne, les outils, les couleurs, l'explication, l'assistant ; de la place en bas
   pour les boutons flottants */
[display-mode="phone"] game-sudoku { --sdk-cell: min(3.4rem, (100vw - 1.6rem) / 9); }
[display-mode="phone"] game-sudoku .sdk-body { display: flex; flex-direction: column; align-items: stretch; gap: .6rem;
  padding: .5rem .5rem 5rem; }
[display-mode="phone"] game-sudoku .sdk-grid { align-self: center; }
[display-mode="phone"] game-sudoku .sdk-grid.sdk-edit { outline-offset: .15rem; }
[display-mode="phone"] game-sudoku .sdk-side { display: contents; }
[display-mode="phone"] game-sudoku :is(.sdk-status, .sdk-edit-help) { order: -1; }
[display-mode="phone"] game-sudoku .sdk-edit-help p { margin: 0 0 .3rem; font-size: .95em; }
[display-mode="phone"] game-sudoku .sdk-end { order: 1; }
[display-mode="phone"] game-sudoku .sdk-explain { order: 2; min-height: 0; }
[display-mode="phone"] game-sudoku .sdk-keypad { order: 3; grid-template-columns: repeat(9, 1fr); gap: .25rem; }
[display-mode="phone"] game-sudoku .sdk-keypad > button { height: 3rem; font-size: 1.4rem; }
[display-mode="phone"] game-sudoku .sdk-keypad > button > small { right: .2rem; bottom: .1rem; font-size: .6rem; }
[display-mode="phone"] game-sudoku .sdk-tools { order: 4; }
[display-mode="phone"] game-sudoku .sdk-colors { order: 5; gap: .25rem; }
[display-mode="phone"] game-sudoku .sdk-colors > button { height: 2.4rem; }
[display-mode="phone"] game-sudoku .sdk-assistant { order: 6; }
/* les tableaux de l'aide, sur téléphone : une ligne devient un bloc (le nom en gras, puis le reste) */
[display-mode="phone"] #sudoku-help .sdk-help :is(table, tbody, tr, td) { display: block; }
[display-mode="phone"] #sudoku-help .sdk-help thead { display: none; }
[display-mode="phone"] #sudoku-help .sdk-help tr { padding: .35rem 0; border-bottom: 1px solid var(--rc-border); }
[display-mode="phone"] #sudoku-help .sdk-help td { padding: 0; border: none; }
[display-mode="phone"] #sudoku-help .sdk-help td:first-child { white-space: normal; font-weight: 600; color: var(--rc-text-strong); }
`, {name: 'game-sudoku'})

const PLAY_PATH = '#gam/sdk/table' // la partie
const EDIT_PATH = '#gam/sdk/table/edit' // la saisie de l'énoncé
const TICK_ID = 'sudoku-tick' // le temps affiché, une tâche planifiée chaque seconde
const EDIT_HELP = /* html */ `<div class="sdk-edit-help">
  <p><strong>Saisie de l'énoncé.</strong> Posez les chiffres de départ de la grille${displayMode === 'phone' ? ', avec le pavé' : ', au clavier ou avec le pavé'}.</p>
  <p>Validez pour commencer la partie : l'énoncé doit avoir une solution, et une seule. Abandonnez pour retrouver la
  partie d'avant.</p></div>`

// les voisines d'une case, et la case elle-même
const zoneOf = cell => new Set([cell, ...SUDOKU_PEERS[cell]])

// les touches du jeu ; les chiffres par la touche physique (`code`) : tous les claviers, avec ou sans Maj
const key = (keys, param) => ({key: keys, action: {event: 'sudokuKey', param}})
const KEYS = [
  key('ArrowLeft', {move: [0, -1]}), key('ArrowRight', {move: [0, 1]}), key('ArrowUp', {move: [-1, 0]}), key('ArrowDown', {move: [1, 0]}),
  key('Shift-ArrowLeft', {move: [0, -1], extend: true}), key('Shift-ArrowRight', {move: [0, 1], extend: true}),
  key('Shift-ArrowUp', {move: [-1, 0], extend: true}), key('Shift-ArrowDown', {move: [1, 0], extend: true}),
  {code: /^(Shift-)?(Digit|Numpad)[1-9]$/, action: {event: 'sudokuKey', param: {digit: true}}},
  key(['Delete', 'Backspace'], {erase: true}),
  {key: ['n', 'N'], action: {event: 'sudokuMode'}},
  {key: 'F1', action: {event: 'gameHelp'}}
]

/**
 * Le jeu « Sudoku » : la grille de la partie (le contrôleur `sudokuController`), le pavé, les couleurs, l'assistant,
 * les boutons des aides, le clavier et l'aide.
 *
 * Deux modes, selon la route (la vue est remontée quand il change) :
 *
 * - **La partie** (`#gam/sdk/table`, mode `sudoku`) : l'énoncé est verrouillé, le joueur remplit les autres cases.
 * - **La saisie de l'énoncé** (`#gam/sdk/table/edit`, mode `sudoku-edit`) : un brouillon, encadré de pointillés ; le
 *   valider commence une partie (retour au chemin de la partie), l'abandonner rend la partie d'avant.
 *
 * - **En-tête** : `<view-title>` avec le niveau, et les actions (`viewActions`) : grille générée (le niveau dans un menu,
 *   `<game-sudoku-level>` ; confirmation si une partie est commencée), grille vide, sauvegarder, reprendre, copier,
 *   coller, modifier l'énoncé (sauf pour une grille générée), et l'aide (`F1`). Pendant la saisie : copier, coller,
 *   l'aide.
 * - **Grille** : construite une fois ; ensuite, seules les cases qui changent sont redessinées. Deux couches : la couleur
 *   du joueur (le fond, attribut `color`), et les états du jeu par-dessus, par le CSS (attributs `selected`, `peer`,
 *   `same`, `forbidden`, `given`, `conflict`, `hint`, `target`, `wrong`).
 * - **Choix des cases** : un clic choisit une case, `Maj` + clic en ajoute ou en retire une, glisser en choisit
 *   plusieurs ; les flèches déplacent la case choisie (avec `Maj`, étendent le choix).
 * - **Mise en évidence** : le chiffre de la case choisie, ou le dernier touché sur le pavé (ou au clavier), partout dans
 *   la grille, notes comprises ; les cases où il ne peut pas aller sont assombries (les cases remplies, et la ligne, la
 *   colonne et le carré de chaque case qui l'a) ; la ligne, la colonne et le carré de la case choisie sont teintés.
 * - **À droite** : le niveau et le temps (récrit chaque seconde), le pavé (le nombre de chaque chiffre encore à poser ;
 *   un chiffre complet est estompé), le mode chiffres ou notes, effacer, la palette (le blanc, six couleurs, et tout retirer), l'assistant (une
 *   technique précise), l'explication du dernier indice ; pendant la saisie, le texte de la saisie.
 * - **Boutons flottants**, à droite. La partie : annuler (`Ctrl-z`), indice (`I`), vérifier (`V`), notes automatiques
 *   (`A`). La saisie : abandonner (`Échap`), annuler (`Ctrl-z`), vider l'énoncé (`Ctrl-Suppr`), valider (`Ctrl-Entrée`).
 * - **Aide** : l'action `gameHelp` de l'en-tête, ou `F1`, ouvre une fenêtre modale (`rc-dialog`) à deux onglets.
 * - **Messages** : le résultat d'une vérification et les échecs, par `showAlert()`.
 * - **Téléphone** : une colonne ; la grille prend la largeur de l'écran ; le niveau et le temps au-dessus ; dessous,
 *   l'explication de l'indice, le pavé sur une ligne, les outils, les couleurs et l'assistant. Plusieurs cases se
 *   choisissent en glissant le doigt (la grille ne fait pas défiler la page : `touch-action: none`).
 *
 * ```html
 * <game-sudoku></game-sudoku>
 * ```
 *
 * @listens sudokuStarted - La grille change entièrement : tout est redessiné.
 * @listens sudokuCells - Des cases changent ; les marques d'un indice ou d'une vérification s'effacent.
 * @listens sudokuState - Le mode, un coup à annuler, la génération.
 * @listens sudokuGenerating - L'avancement d'une génération.
 * @listens sudokuHinted - Un indice : l'explication, les cases du raisonnement et celles qui changent.
 * @listens sudokuChecked - Une vérification : le message, les chiffres faux soulignés.
 * @listens sudokuMessage - Un message.
 * @listens sudokuEnded - La fin : le temps, le message.
 * @listens sudokuValidated - L'énoncé est validé : retour au chemin de la partie.
 * @listens sudokuEditRequested - Un énoncé collé est refusé : chemin de la saisie.
 * @listens sudokuKey - (interne) Une touche du jeu : `{move, extend}`, `{digit, code}`, `{erase}`.
 * @listens sudokuTick - (interne) Le temps affiché.
 * @listens sudokuNewAsked - `{level}` : une grille générée, depuis le menu de l'en-tête ; confirmation si une partie est
 *   commencée.
 * @listens sudokuNewConfirmed - `{value}` : la réponse à la confirmation (`ok` : abandonner).
 * @listens gameHelp - Ouvre l'aide.
 * @fires sudokuDigit - `{cells, digit}` : le pavé ou une touche, dans les cases choisies.
 * @fires sudokuErase - `{cells}` : effacer.
 * @fires sudokuColor - `{cells, color}` : la palette.
 * @fires sudokuNew - `{level}` : après confirmation.
 */
export class GameSudoku extends WComponent {
  attach () {
    this.editing = router.current?.mode === 'sudoku-edit'
    const floating = (icon, keyName, title, event, name = '') =>
      `<rc-floating-button icon="${icon}"${name ? ` name="${name}"` : ''} key="${keyName}" title="${title}" data-event="${event}"></rc-floating-button>`
    const playButtons = /* html */ `
        <rc-floating-group name="sudoku-play" side="right" gradient="right">
          ${floating('undoflat', 'Ctrl-z', 'Annuler le dernier coup (Ctrl + Z)', 'sudokuUndo', 'undo')}
          ${floating('lightbulb', 'i', 'Indice : le prochain chiffre, avec le raisonnement qui le trouve (I)', 'sudokuHint')}
          ${floating('check', 'v', 'Vérifier les chiffres posés (V)', 'sudokuCheck')}
          ${floating('stickynote', 'a', 'Notes automatiques : tous les candidats de chaque case vide (A)', 'sudokuAutoNotes')}
        </rc-floating-group>`
    const editButtons = /* html */ `
        <rc-floating-group name="sudoku-edit" side="right" gradient="right">
          <rc-floating-button icon="ban" key="Escape" title="Abandonner la saisie : la partie d'avant revient (Échap)" data-path="${PLAY_PATH}"></rc-floating-button>
          ${floating('undoflat', 'Ctrl-z', 'Annuler la dernière saisie (Ctrl + Z)', 'sudokuUndo', 'undo')}
          ${floating('trash', 'Ctrl-Delete', 'Vider l\'énoncé (Ctrl + Suppr)', 'sudokuClear')}
          ${floating('lock', 'Ctrl-Enter', 'Valider l\'énoncé et commencer la partie (Ctrl + Entrée)', 'sudokuValidate')}
        </rc-floating-group>`
    const levels = ['easy', 'medium', 'hard']
    const techniques = levels.map(level => SUDOKU_TECHNIQUES.filter(t => t.level === level)
      .map(t => `<rc-text-button data-event="sudokuTechnique" data-param='{"id": "${t.id}"}' title="${t.name}">${t.label}</rc-text-button>`).join('')).join('')
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="sdk" actions="sudokuGenerate sudokuBlank sudokuSave sudokuLoad sudokuCopy sudokuPaste sudokuEdit gameHelp"></view-title>
        <div class="sdk-body">
          <div class="sdk-grid${this.editing ? ' sdk-edit' : ''}"></div>
          <div class="sdk-side">
            ${this.editing ? EDIT_HELP : '<div class="sdk-status"><span class="sdk-level"></span><span class="sdk-time" title="Le temps de jeu, depuis le premier coup"></span></div><div class="sdk-end" aria-live="polite" hidden></div>'}
            <div class="sdk-keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button type="button" data-digit="${d}">${d}<small></small></button>`).join('')}</div>
            <div class="sdk-tools">
              <button type="button" name="mode" data-mode="digit" title="Mode chiffres : les chiffres sont posés (N)"><rc-icon icon="squarefive"></rc-icon>Chiffres</button>
              <button type="button" name="mode" data-mode="note" title="Mode notes : les chiffres sont notés en petit (N)"><rc-icon icon="pencil"></rc-icon>Notes</button>
              <button type="button" name="erase" title="Vider les cases choisies (Suppr)"><rc-icon icon="eraser"></rc-icon>Effacer</button>
            </div>
            <div class="sdk-colors" role="group" aria-label="Couleurs des cases">${[0, ...COLORS].map(c =>
              `<button type="button" data-color="${c}" title="${c === 0 ? 'Retirer la couleur des cases choisies' : `Colorer les cases choisies en ${COLOR_NAMES[c]}`}"></button>`).join('')}<button type="button" name="uncolor" title="Retirer toutes les couleurs de la grille"><rc-icon icon="tintslash"></rc-icon></button></div>
            <details class="sdk-assistant"><summary>Assistant : une technique précise, sur vos notes</summary><div class="sdk-techniques">${techniques}</div></details>
            <div class="sdk-explain" aria-live="polite"></div>
          </div>
        </div>
      </div>
      <rc-floating-bar${displayMode === 'phone' ? ' size="22"' : ''}>
        ${this.editing ? editButtons : playButtons}
      </rc-floating-bar>`)
    const element = this.element
    element.classList.toggle('sdk-editing', this.editing)
    this.elTitle = element.querySelector('view-title')
    this.elGrid = element.querySelector('.sdk-grid')
    this.elLevel = element.querySelector('.sdk-level')
    this.elTime = element.querySelector('.sdk-time')
    this.elEnd = element.querySelector('.sdk-end')
    this.elKeypad = element.querySelector('.sdk-keypad')
    this.elDigits = [...this.elKeypad.children]
    this.elModes = [...element.querySelectorAll('[name="mode"]')]
    this.elExplain = element.querySelector('.sdk-explain')
    this.elUndo = element.querySelector('[name="undo"]')
    this.elHelp = null
    this.selection = new Set([40])
    this.cursor = 40
    this.highlight = 0
    this.marks = {hint: [], target: [], wrong: []}
    this.drag = null // pendant un glissement : 'add' ou 'remove'
    this.pendingLevel = null
    this.ticking = false
    this.#build()
    this.observeDom(this.elGrid, 'pointerdown', 'gridPressed')
    this.observeDom(this.elGrid, 'pointermove', 'gridMoved')
    this.observeDom(document, 'pointerup', 'pointerReleased')
    this.observeDom(document, 'pointercancel', 'pointerReleased')
    this.observeDom(this.elKeypad, 'click', 'keypadClicked')
    this.observeDom(element.querySelector('.sdk-tools'), 'click', 'toolsClicked')
    this.observeDom(element.querySelector('.sdk-colors'), 'click', 'colorsClicked')
    keyboard.setViewKeys(KEYS, this)
    this.listen(['sudokuStarted', 'sudokuCells', 'sudokuState', 'sudokuGenerating', 'sudokuHinted', 'sudokuChecked', 'sudokuMessage',
      'sudokuEnded', 'sudokuValidated', 'sudokuEditRequested', 'sudokuKey', 'sudokuTick', 'sudokuNewAsked', 'sudokuNewConfirmed', 'gameHelp'])
  }

  // ---------------------------------------------------------------- dessin

  // la grille : 81 cases, construites une fois ; puis tout est redessiné
  #build () {
    this.elGrid.innerHTML = Array.from({length: 81}, (_, cell) => {
      const border = (cell % 9 === 2 || cell % 9 === 5 ? ' sdk-r' : '') + (Math.floor(cell / 9) === 2 || Math.floor(cell / 9) === 5 ? ' sdk-b' : '')
      return `<div class="sdk-cell${border}" data-cell="${cell}"></div>`
    }).join('')
    this.cells = [...this.elGrid.children]
    this.#redraw()
  }

  #redraw () {
    for (let cell = 0; cell < 81; cell++) { this.#cell(cell) }
    this.#overlay()
    this.#side()
  }

  // une case : son chiffre ou ses notes, sa couleur
  #cell (cell) {
    const board = sudokuController.shown
    const el = this.cells[cell]
    const value = board.value(cell)
    if (value !== 0) {
      el.innerHTML = `<span class="sdk-value">${value}</span>`
    } else {
      const notes = board.notesOf(cell)
      el.innerHTML = notes.length === 0
        ? ''
        : `<div class="sdk-notes">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d =>
        `<span data-note="${d}">${notes.includes(d) ? d : ''}</span>`).join('')}</div>`
    }
    el.toggleAttribute('given', board.isGiven(cell))
    if (board.colors[cell] !== 0 && !this.editing) { el.setAttribute('color', board.colors[cell]) } else { el.removeAttribute('color') }
  }

  // les états du jeu, par-dessus : choix, zone, chiffre mis en évidence, conflits, marques
  #overlay () {
    const board = sudokuController.shown
    const conflicts = board.conflicts()
    const zone = this.selection.size === 1 ? zoneOf([...this.selection][0]) : new Set()
    const marks = {hint: new Set(this.marks.hint), target: new Set(this.marks.target), wrong: new Set(this.marks.wrong)}
    // les cases interdites pour le chiffre mis en évidence : les cases remplies, et les voisines de ses cases
    const forbidden = new Set()
    if (this.highlight !== 0) {
      for (let cell = 0; cell < 81; cell++) {
        const value = board.value(cell)
        if (value === 0) { continue }
        forbidden.add(cell)
        if (value === this.highlight) { for (const peer of SUDOKU_PEERS[cell]) { forbidden.add(peer) } }
      }
    }
    for (const [cell, el] of this.cells.entries()) {
      el.toggleAttribute('selected', this.selection.has(cell))
      el.toggleAttribute('peer', zone.has(cell))
      el.toggleAttribute('forbidden', forbidden.has(cell))
      el.toggleAttribute('same', this.highlight !== 0 && board.value(cell) === this.highlight)
      el.toggleAttribute('conflict', conflicts.has(cell))
      for (const name of ['hint', 'target', 'wrong']) { el.toggleAttribute(name, marks[name].has(cell)) }
      for (const note of el.querySelectorAll('[data-note]')) { note.classList.toggle('sdk-hl', Number(note.dataset.note) === this.highlight && note.textContent !== '') }
    }
    for (const button of this.elDigits) { button.toggleAttribute('current', Number(button.dataset.digit) === this.highlight) }
  }

  // à droite : le titre, le niveau, le temps, le pavé, le mode, l'annulation
  #side () {
    const c = sudokuController
    const level = c.level === null ? 'hors des techniques connues' : SUDOKU_LEVEL_LABELS[c.level]
    this.elTitle.setAttribute('label', this.editing ? 'Sudoku : saisie de l\'énoncé' : `Sudoku ${level.toLowerCase()}`)
    if (this.elLevel !== null) {
      this.elLevel.innerHTML = c.generating ? 'Génération…' : `Niveau : <strong>${level}</strong>${c.origin === 'statement' ? ' (énoncé saisi)' : ''}`
    }
    const counts = c.shown.counts()
    for (const button of this.elDigits) {
      const left = 9 - counts[Number(button.dataset.digit)]
      button.toggleAttribute('done', left <= 0)
      button.querySelector('small').textContent = this.editing || left <= 0 ? '' : left
    }
    for (const button of this.elModes) { button.setAttribute('aria-pressed', String(button.dataset.mode === c.mode)) }
    this.elUndo?.toggleAttribute('disabled', (c.editing ? c.draftHistory : c.history).length < 2)
    this.#end()
    this.#tick()
  }

  #end () {
    if (this.elEnd === null) { return }
    const ended = sudokuController.stats.ended
    this.elEnd.hidden = !ended
    this.elGrid.classList.toggle('sdk-won', ended)
    if (ended) { this.elEnd.innerHTML = `<strong>Gagné</strong> en ${formatDuration(sudokuController.duration * 1000, {style: 'clock'})}.` }
  }

  // le temps, récrit chaque seconde pendant la partie
  #tick () {
    if (this.elTime === null) { return }
    const {stopwatch, stats} = sudokuController
    const elapsed = stopwatch.elapsed
    this.elTime.textContent = formatDuration(stats.ended ? sudokuController.duration * 1000 : elapsed, {style: 'clock'})
    this.ticking = stopwatch.running
    if (stopwatch.running) {
      this.schedule('sudokuTick', {}, 1000 - elapsed % 1000, {id: TICK_ID, mode: 'restart'})
    } else {
      this.cancel(TICK_ID)
    }
  }

  sudokuTickDispatched () { this.#tick() }

  #clearMarks () {
    this.marks = {hint: [], target: [], wrong: []}
  }

  // ---------------------------------------------------------------- choix des cases

  #cellAt (x, y) {
    const el = document.elementFromPoint(x, y)?.closest('.sdk-cell')
    return el && this.elGrid.contains(el) ? Number(el.dataset.cell) : -1
  }

  // un clic (ou un doigt) : une case ; avec Maj, ajoutée ou retirée ; puis le glissement continue le choix
  gridPressed (e) {
    const cell = this.#cellAt(e.clientX, e.clientY)
    if (cell === -1) { return }
    e.preventDefault()
    if (e.shiftKey) {
      this.drag = this.selection.has(cell) ? 'remove' : 'add'
      if (this.drag === 'add') { this.selection.add(cell) } else if (this.selection.size > 1) { this.selection.delete(cell) }
    } else {
      this.drag = 'add'
      this.selection = new Set([cell])
      const value = sudokuController.shown.value(cell)
      if (value !== 0) { this.highlight = value }
    }
    this.cursor = cell
    this.#overlay()
  }

  gridMoved (e) {
    if (this.drag === null) { return }
    const cell = this.#cellAt(e.clientX, e.clientY)
    if (cell === -1 || (this.drag === 'add') === this.selection.has(cell)) { return }
    if (this.drag === 'add') { this.selection.add(cell) } else if (this.selection.size > 1) { this.selection.delete(cell) }
    this.cursor = cell
    this.#overlay()
  }

  pointerReleased () { this.drag = null }

  // ---------------------------------------------------------------- saisie

  #digit (digit) {
    this.highlight = digit
    const cells = [...this.selection]
    const board = sudokuController.shown
    // des cases toutes de l'énoncé, pendant la partie : seulement la mise en évidence
    if (this.editing || cells.some(cell => !board.isGiven(cell))) {
      this.emit('sudokuDigit', {cells, digit})
    }
    this.#overlay()
  }

  #erase () { this.emit('sudokuErase', {cells: [...this.selection]}) }

  keypadClicked (e) {
    const button = e.target.closest('[data-digit]')
    if (button !== null) { this.#digit(Number(button.dataset.digit)) }
  }

  toolsClicked (e) {
    const button = e.target.closest('button')
    if (button?.name === 'mode') { this.emit('sudokuMode', {mode: button.dataset.mode}) }
    if (button?.name === 'erase') { this.#erase() }
  }

  colorsClicked (e) {
    const button = e.target.closest('button')
    if (button === null) { return }
    if (button.name === 'uncolor') {
      this.emit('sudokuColorsClear')
      return
    }
    this.emit('sudokuColor', {cells: [...this.selection], color: Number(button.dataset.color)})
  }

  // une touche du jeu
  sudokuKeyDispatched ({move, extend, digit, code = '', erase}) {
    // un bouton qui garde le focus prendrait certaines touches
    if (document.activeElement !== null && document.activeElement !== document.body) { document.activeElement.blur() }
    if (move !== undefined) {
      const row = Math.min(8, Math.max(0, Math.floor(this.cursor / 9) + move[0]))
      const column = Math.min(8, Math.max(0, this.cursor % 9 + move[1]))
      this.cursor = row * 9 + column
      if (extend) {
        this.selection.add(this.cursor)
      } else {
        this.selection = new Set([this.cursor])
        const value = sudokuController.shown.value(this.cursor)
        if (value !== 0) { this.highlight = value }
      }
      this.#overlay()
    } else if (digit) {
      this.#digit(Number(code.at(-1)))
    } else if (erase) {
      this.#erase()
    }
  }

  // ---------------------------------------------------------------- événements du contrôleur

  sudokuStartedDispatched () {
    this.#clearMarks()
    this.elExplain.textContent = ''
    this.highlight = 0
    this.#redraw()
  }

  sudokuCellsDispatched ({cells}) {
    this.#clearMarks()
    this.elExplain.textContent = ''
    for (const cell of cells) { this.#cell(cell) }
    this.#overlay()
    this.#side()
  }

  sudokuStateDispatched () { this.#side() }

  sudokuGeneratingDispatched ({level, attempt}) {
    if (this.elLevel !== null) { this.elLevel.textContent = `Génération d'une grille ${SUDOKU_LEVEL_LABELS[level].toLowerCase()}… (essai ${attempt + 1})` }
  }

  sudokuHintedDispatched ({text, cells, targets}) {
    this.marks = {hint: cells, target: targets, wrong: []}
    this.elExplain.innerHTML = ''
    const line = document.createElement('div')
    line.textContent = text
    this.elExplain.append(line)
    this.#overlay()
  }

  sudokuCheckedDispatched ({wrong, message}) {
    this.marks = {hint: [], target: [], wrong}
    this.#overlay()
    showAlert({title: 'Sudoku', message})
  }

  sudokuMessageDispatched ({message}) { showAlert({title: 'Sudoku', message}) }

  sudokuEndedDispatched () { this.#side() }

  sudokuValidatedDispatched () { if (this.editing) { router.navigate(PLAY_PATH) } }

  sudokuEditRequestedDispatched () { if (!this.editing) { router.navigate(EDIT_PATH) } }

  // une grille générée, depuis le menu de l'en-tête : pendant une partie commencée, une confirmation (l'abandon compte
  // dans les statistiques)
  sudokuNewAskedDispatched ({level}) {
    if (!sudokuController.inProgress) {
      this.emit('sudokuNew', {level})
      return
    }
    this.pendingLevel = level
    showConfirm({
      title: 'Nouvelle grille',
      message: 'La partie en cours sera abandonnée : elle comptera comme abandonnée dans les statistiques.',
      ok: 'Abandonner',
      cancel: 'Continuer la partie',
      event: 'sudokuNewConfirmed'
    })
  }

  sudokuNewConfirmedDispatched ({value}) {
    if (value === 'ok' && this.pendingLevel !== null) { this.emit('sudokuNew', {level: this.pendingLevel}) }
    this.pendingLevel = null
  }

  // l'aide : une fenêtre modale à deux onglets, remplie à sa première ouverture
  gameHelpDispatched () {
    if (this.elHelp === null) {
      const tab = (value, label, icon, text) => `<rc-tab value="${value}" label="${label}" icon="${icon}"><div class="sdk-help">${markdownToHtml(text)}</div></rc-tab>`
      const help = document.createElement('div')
      this.elementInnerHTML(help, /* html */ `
        <rc-dialog id="sudoku-help" label="Sudoku : aide" closedby="any">
          <rc-tabs>
            ${tab('rules', 'Règle et techniques', 'graduationcap', SUDOKU_RULES)}
            ${tab('guide', "Mode d'emploi", 'bookopen', SUDOKU_GUIDE)}
          </rc-tabs>
          <footer><rc-text-button data-close="ok" default>Fermer</rc-text-button></footer>
        </rc-dialog>`)
      this.elHelp = help.firstElementChild
      this.element.append(this.elHelp)
    }
    this.elHelp.setAttribute('open', '')
  }
}
WComponent.define('game-sudoku', GameSudoku)

/**
 * Le choix du niveau d'une grille générée, dans le menu d'une action de l'en-tête du jeu « Sudoku » : un bouton par
 * niveau ; un clic émet `sudokuNewAsked {level}` (la vue demande confirmation si une partie est commencée), et ferme
 * le menu.
 *
 * ```html
 * <game-sudoku-level></game-sudoku-level>
 * ```
 */
export class GameSudokuLevel extends WComponent {
  attach () {
    this.innerHTML('<span>Grille générée</span>' + SUDOKU_LEVELS.map(level =>
      `<rc-text-button data-event="sudokuNewAsked" data-param='{"level": "${level}"}' data-close>${SUDOKU_LEVEL_LABELS[level]}</rc-text-button>`).join(''))
  }
}
WComponent.define('game-sudoku-level', GameSudokuLevel)
