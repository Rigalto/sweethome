import {Stopwatch, WComponent, WController, css, displayMode, keyboard, markdownToHtml, router, session, writeClipboard} from 'ricochet/ricochet.mjs'
import {localDateTime, random} from 'ricochet/ricochet-utils.mjs'
import {showAlert} from 'ricochet/ui/all.mjs'
import '/components/view-components/view-shared.mjs'

// Le jeu de takuzu, en quatre parties :
// 1. le modèle de la grille (TakuzuGrid) : règles, indices, résolution, génération ; sans DOM ni bus ;
// 2. le contrôleur de la partie (TakuzuGame, l'instance takuzuGame) : historique, énoncé, sauvegarde, session ;
// 3. les textes de l'aide ;
// 4. la vue (<game-takuzu>, <game-takuzu-size>).

// ////////////////////////////////////////////
// Le modèle de la grille
// ////////////////////////////////////////////

/**
 * Le modèle d'une grille de takuzu : les cases, les règles, les indices, la résolution et la génération. Aucun accès
 * au DOM ni au bus : le modèle se teste seul (`tests/test-takuzu.mjs`).
 *
 * **Les cases** (une lettre chacune, de gauche à droite et de haut en bas) :
 *
 * | Valeur | Sens |
 * | --- | --- |
 * | `-` | case vide |
 * | `0`, `1` | chiffre posé par le joueur (à la main ou par un indice), modifiable |
 * | `A`, `B` | `0` et `1` de l'énoncé (la grille de départ), verrouillés |
 *
 * **Les règles** : autant de `0` que de `1` dans chaque ligne et chaque colonne, jamais plus de deux chiffres
 * identiques consécutifs, deux lignes (ou deux colonnes) complètes jamais identiques. Taille : 6, 8, 10 ou 12.
 *
 * Les lignes et les colonnes (« lignes » au sens large) sont décrites une fois par taille : leurs cases, leur nom.
 *
 * La génération tire au hasard avec le générateur de Ricochet (`random`) : une graine (`random.seed(1)`) rend la
 * suite prévisible, pour les tests.
 *
 * ```js
 * const grid = new TakuzuGrid()
 * grid.generate(8) // une grille à une seule solution, chiffres de départ verrouillés
 * grid.validate() // {ok: true, complete: false, message: 'Grille valide, mais incomplète.', cells: []}
 * ```
 */

const SIZES = [6, 8, 10, 12]
const DIGIT = {'-': '-', 0: '0', 1: '1', A: '0', B: '1'} // valeur d'une case → chiffre lu
const LOCKED = {0: 'A', 1: 'B'}
const UNLOCKED = {A: '0', B: '1'}
const NEXT = {'-': '0', 0: '1', 1: '-'} // clic sur une case modifiable

// les lignes et colonnes d'une taille : {row, index, cells (indices des cases), name}
const linesCache = new Map()
const linesOf = size => {
  let lines = linesCache.get(size)
  if (lines === undefined) {
    lines = []
    for (let i = 0; i < size; i++) {
      lines.push({row: true, index: i, cells: Array.from({length: size}, (_, j) => i * size + j), name: `ligne ${i + 1}`})
    }
    for (let j = 0; j < size; j++) {
      lines.push({row: false, index: j, cells: Array.from({length: size}, (_, i) => i * size + j), name: `colonne ${j + 1}`})
    }
    linesCache.set(size, lines)
  }
  return lines
}

// le nom d'une case d'une ligne : '(ligne 2, colonne 5)'
const cellName = (line, position) => line.row
  ? `(ligne ${line.index + 1}, colonne ${position + 1})`
  : `(ligne ${position + 1}, colonne ${line.index + 1})`

export class TakuzuGrid {
  constructor () {
    this.grid = []
    this.init(8)
  }

  /** Les tailles possibles. */
  static get sizes () { return SIZES }

  /** `true` si la taille est possible : 6, 8, 10 ou 12. */
  isValidSize (size) { return SIZES.includes(size) }

  /** Une grille vide de `size` × `size`. */
  init (size) {
    this.size = size
    this.lines = linesOf(size)
    this.clear()
  }

  /** Toutes les cases vides, sans changer la taille. */
  clear () { this.grid = new Array(this.size * this.size).fill('-') }

  getIndex (index) { return this.grid[index] }

  setIndex (value, index) { this.grid[index] = value }

  /** Une case modifiable passe à la valeur suivante : vide → 0 → 1 → vide ; sans effet sur une case verrouillée. */
  toggleIndex (index) {
    const next = NEXT[this.grid[index]]
    if (next !== undefined) { this.grid[index] = next }
  }

  /**
   * L'énoncé : les chiffres de départ (`A`, `B`) écrits `0` et `1`, les autres cases vides (`-`).
   * @returns {string} Une lettre par case.
   */
  statement () { return this.grid.map(v => UNLOCKED[v] ?? '-').join('') }

  /**
   * Lit un énoncé écrit en texte : `0`, `1`, `-` ou `.` (case vide) ; les blancs et les retours à la ligne sont
   * ignorés. Il n'est pas vérifié selon les règles.
   * @param {string} text - Le texte.
   * @returns {string|null} L'énoncé, une lettre par case (`0`, `1`, `-`), ou `null` si le texte ne convient pas.
   */
  static readStatement (text) {
    const statement = String(text).replace(/\s/g, '').replaceAll('.', '-')
    return SIZES.includes(Math.sqrt(statement.length)) && /^[-01]+$/.test(statement) ? statement : null
  }

  /**
   * Écrit un énoncé en texte, une ligne de texte par ligne de la grille.
   * @param {string} statement - L'énoncé, une lettre par case.
   * @returns {string} Le texte.
   */
  static writeStatement (statement) {
    const size = Math.sqrt(statement.length)
    return Array.from({length: size}, (_, row) => statement.slice(row * size, (row + 1) * size)).join('\n')
  }

  /** Les chiffres posés deviennent les chiffres de départ (`0` → `A`, `1` → `B`). */
  lock () { this.grid = this.grid.map(v => LOCKED[v] ?? v) }

  /** Les chiffres de départ redeviennent modifiables. */
  unlock () { this.grid = this.grid.map(v => UNLOCKED[v] ?? v) }

  forEachCell (f) { this.grid.forEach(f) }

  /** Les indices des cases vides. */
  getEmptyCells () { return this.grid.reduce((acc, v, i) => v === '-' ? (acc.push(i), acc) : acc, []) }

  /** Les indices des cases remplies. */
  getFullCells () { return this.grid.reduce((acc, v, i) => v !== '-' ? (acc.push(i), acc) : acc, []) }

  /** La grille écrite en une chaîne (une lettre par case). */
  serialize () { return this.grid.join('') }

  /**
   * Reprend une grille écrite en une chaîne ; sa longueur donne la taille.
   * @returns {boolean} `false` si la longueur ou les lettres ne conviennent pas (la grille ne change pas).
   */
  unserialize (text) {
    const size = Math.sqrt(text.length)
    if (!this.isValidSize(size) || !/^[-01AB]*$/.test(text)) { return false }
    if (size !== this.size) {
      this.size = size
      this.lines = linesOf(size)
    }
    this.grid = text.split('')
    return true
  }

  // le texte d'une ligne, en chiffres : '01-10-'
  #text (line) {
    let text = ''
    for (const i of line.cells) { text += DIGIT[this.grid[i]] }
    return text
  }

  /**
   * L'état de la grille : la première règle enfreinte, avec ses cases.
   * @returns {{ok: boolean, complete: boolean, message: string, cells: number[]}} `cells` : les cases fautives.
   */
  validate () {
    const half = this.size / 2
    const complete = {true: new Map(), false: new Map()} // lignes complètes, par sens : texte → ligne
    for (const line of this.lines) {
      const text = this.#text(line)
      const triple = text.search(/000|111/)
      if (triple !== -1) {
        return {ok: false, complete: false, message: `La ${line.name} a plus de deux '${text[triple]}' consécutifs.`, cells: line.cells.slice(triple, triple + 3)}
      }
      const zeros = text.split('0').length - 1
      const ones = text.split('1').length - 1
      if (zeros > half || ones > half || (zeros + ones === this.size && zeros !== half)) {
        return {ok: false, complete: false, message: `La ${line.name} n'a pas le même nombre de '0' et de '1'.`, cells: line.cells}
      }
      if (zeros + ones === this.size) {
        const same = complete[line.row].get(text)
        if (same !== undefined) {
          const kind = line.row ? 'lignes' : 'colonnes'
          return {ok: false, complete: false, message: `Deux ${kind} sont identiques (${same.index + 1} et ${line.index + 1}).`, cells: [...same.cells, ...line.cells]}
        }
        complete[line.row].set(text, line)
      }
    }
    const full = !this.grid.includes('-')
    return {ok: true, complete: full, message: full ? 'Grille valide.' : 'Grille valide, mais incomplète.', cells: []}
  }

  /** L'état de la grille, en une phrase. */
  check () { return this.validate().message }

  /** `true` si aucune règle n'est enfreinte (la grille peut être incomplète). */
  quickCheck () { return this.validate().ok }

  /**
   * Les déductions possibles, chacune avec la règle qui la justifie. Une déduction pose une valeur dans une ou
   * plusieurs cases (`index`, `value`), ou deux valeurs différentes dans deux cases (`index1`, `value1`, `index2`,
   * `value2`). Les valeurs posées sont `A` et `B`.
   * @returns {Array<object>} Les déductions, avec `tips` : la règle, à afficher.
   */
  hints () {
    const result = []
    const half = this.size / 2
    const texts = this.lines.map(line => this.#text(line))
    this.lines.forEach((line, l) => {
      const text = texts[l]
      const at = position => line.cells[position]
      // jamais trois chiffres identiques consécutifs : la case qui compléterait le trio prend l'autre chiffre
      for (const [pattern, offset, digit, value] of [
        [/-11/, 0, '1', '0'], [/1-1/, 1, '1', '0'], [/11-/, 2, '1', '0'],
        [/-00/, 0, '0', '1'], [/0-0/, 1, '0', '1'], [/00-/, 2, '0', '1']
      ]) {
        const found = text.search(pattern)
        if (found !== -1) {
          result.push({index: [at(found + offset)], value, tips: `Pas plus de deux '${digit}' consécutifs ${cellName(line, found + offset)}`})
        }
      }
      const zeros = text.split('0').length - 1
      const ones = text.split('1').length - 1
      const empties = []
      for (let p = 0; p < text.length; p++) { if (text[p] === '-') { empties.push(p) } }
      // tous les '0' (ou tous les '1') sont posés : les cases vides prennent l'autre chiffre
      if (zeros === half && ones !== half) {
        result.push({index: empties.map(at), value: '1', tips: `Tous les '0' sont présents (${line.name})`})
      }
      if (ones === half && zeros !== half) {
        result.push({index: empties.map(at), value: '0', tips: `Tous les '1' sont présents (${line.name})`})
      }
      // il reste un seul '0' à poser : là où il ferait apparaître trois '1', la case prend un '1'
      if (zeros === half - 1) {
        const index = empties.filter(p => /111/.test((text.slice(0, p) + '0' + text.slice(p + 1)).replaceAll('-', '1'))).map(at)
        if (index.length !== 0) { result.push({index, value: '1', tips: `Poser un '0' => plus de deux '1' (${line.name})`}) }
      }
      if (ones === half - 1) {
        const index = empties.filter(p => /000/.test((text.slice(0, p) + '1' + text.slice(p + 1)).replaceAll('-', '0'))).map(at)
        if (index.length !== 0) { result.push({index, value: '0', tips: `Poser un '1' => plus de deux '0' (${line.name})`}) }
      }
      // il reste un '0' et un '1' à poser : l'ordre qui recopierait une ligne complète est interdit
      if (zeros === half - 1 && ones === half - 1) {
        const line01 = text.replace('-', '0').replace('-', '1')
        const line10 = text.replace('-', '1').replace('-', '0')
        const kind = line.row ? 'lignes' : 'colonnes'
        this.lines.forEach((other, o) => {
          if (other.row !== line.row) { return }
          const tips = `La ${line.name} ne doit pas reproduire la ${other.name} (deux ${kind} identiques)`
          if (texts[o] === line01) {
            result.push({index1: at(empties[0]), value1: '1', index2: at(empties[1]), value2: '0', tips})
          } else if (texts[o] === line10) {
            result.push({index1: at(empties[0]), value1: '0', index2: at(empties[1]), value2: '1', tips})
          }
        })
      }
    })
    return result
  }

  // applique une déduction
  #apply (hint) {
    if (hint.index !== undefined) {
      for (const index of hint.index) { this.grid[index] = hint.value }
    } else {
      this.grid[hint.index1] = hint.value1
      this.grid[hint.index2] = hint.value2
    }
  }

  /** Applique les déductions tant qu'il y en a. */
  solve () {
    for (let hints = this.hints(); hints.length > 0; hints = this.hints()) {
      for (const hint of hints) { this.#apply(hint) }
    }
  }

  /**
   * La grille, résolue autant que possible par déduction, est-elle complète et valide ? La grille ne change pas.
   * @returns {boolean} `true` si les règles suffisent à la résoudre.
   */
  solvable () {
    const saved = this.grid
    this.grid = saved.slice()
    this.solve()
    const solved = !this.grid.includes('-') && this.quickCheck()
    this.grid = saved
    return solved
  }

  // un chiffre au hasard
  #digit () { return random.bool() ? '1' : '0' }

  /**
   * Génération, phase A : `size - 2` chiffres posés au hasard dans des cases vides, sans que la grille enfreigne une
   * règle (sa résolution n'est pas vérifiée).
   */
  generatePhaseA () {
    let count = this.size - 2
    while (count > 0) {
      const index = random.index(this.grid)
      if (this.grid[index] !== '-') { continue }
      this.grid[index] = this.#digit()
      if (this.quickCheck()) { count -= 1 } else { this.grid[index] = '-' }
    }
  }

  /**
   * Génération, phase B : on résout la grille ; si elle reste incomplète, on pose un chiffre au hasard dans une case
   * vide de la grille résolue et on recommence ; si elle devient invalide, on revient d'un pas en arrière.
   * @returns {boolean} `true` si une grille complète a été trouvée (la grille est alors celle qui la donne).
   */
  generatePhaseB () {
    const founds = [this.grid.slice()]
    for (let i = 0; i < 50; i++) {
      this.grid = founds[0].slice()
      this.solve()
      const valid = this.quickCheck()
      const empties = this.getEmptyCells()
      if (valid && empties.length === 0) {
        this.grid = founds[0].slice()
        return true
      }
      if (!valid) {
        // grille invalide : on repart de la grille précédente
        if (founds.length > 1) { founds.shift() }
        this.grid = founds[0].slice()
        this.solve()
      }
      const free = this.getEmptyCells()
      if (free.length === 0) { continue }
      const index = random.pick(free)
      this.grid = founds[0].slice()
      this.grid[index] = this.#digit()
      founds.unshift(this.grid.slice())
    }
    this.grid = (founds[1] ?? founds[0]).slice()
    return false
  }

  /**
   * Génération, phase C : on retire, dans un ordre au hasard, chaque chiffre dont l'absence laisse la grille
   * résoluble. Un seul passage suffit : retirer des chiffres ne rend jamais résoluble une grille qui ne l'était pas.
   */
  generatePhaseC () {
    const cells = this.getFullCells()
    random.shuffle(cells)
    for (const index of cells) {
      const value = this.grid[index]
      this.grid[index] = '-'
      if (!this.solvable()) { this.grid[index] = value }
    }
  }

  /**
   * Génère une grille de `size` × `size` à une seule solution par déduction, chiffres de départ verrouillés.
   * @param {number} size - La taille.
   * @param {number} [attempts=20] - Le nombre d'essais de la phase B avant d'abandonner.
   * @returns {boolean} `false` si aucune grille n'a été trouvée (la grille est alors vide).
   */
  generate (size, attempts = 20) {
    for (let attempt = 0; attempt < attempts; attempt++) {
      this.init(size)
      this.generatePhaseA()
      if (this.generatePhaseB()) {
        this.generatePhaseC()
        this.lock()
        return true
      }
    }
    this.init(size)
    return false
  }
}

// ////////////////////////////////////////////
// Le contrôleur de la partie
// ////////////////////////////////////////////

const SAVED_ITEM = 'game-takuzu-grid' // la grille sauvegardée (bouton « Sauvegarder ») ; 'g:' devant : grille générée
const GENERATED_ITEM = 'game-takuzu-generated' // 'yes' : la partie vient d'une grille générée (l'en-tête le lit)
const SESSION_NAME = 'game-takuzu' // la partie en cours, dans la session de Ricochet (sessionStorage)
const EDIT_MODE = 'takuzu-edit' // le mode de la route de la saisie de l'énoncé
const CHECK_ID = 'takuzu-check' // la vérification automatique d'une grille remplie
const CHECK_DELAY = 2000
/** Le nombre de règles gardées dans la liste des indices. */
export const MAX_TIPS = 10

/**
 * La partie de takuzu : l'énoncé et la partie (le modèle, `TakuzuGrid`), l'historique des coups, les marques des
 * indices, les dernières règles appliquées, la grille sauvegardée, et le brouillon de l'énoncé pendant sa saisie. Sans
 * DOM : la vue envoie des ordres, le contrôleur répond par des événements qui disent exactement ce qui change.
 *
 * Le contrôleur est créé à l'import du module (`takuzuGame`) : la partie survit quand on quitte la vue et qu'on y
 * revient. À l'affichage, la vue lit l'état (`shown`, `editing`, `marks`, `tips`, `state`), puis suit les événements.
 *
 * - **Énoncé et partie** : les chiffres de l'énoncé (`A`, `B`) ne changent pas pendant la partie ; les cases du
 *   joueur (`-`, `0`, `1`) sont remplies à la main ou par les indices.
 * - **Saisie de l'énoncé** : pendant que la route est en mode `takuzu-edit` (chemin `#gam/tkz/table/edit`), le
 *   contrôleur travaille sur un brouillon de l'énoncé, avec son propre historique ; la partie n'est pas touchée.
 *   « Valider l'énoncé » le contrôle : une règle enfreinte le refuse (cases fautives), un énoncé que les règles ne
 *   suffisent pas à résoudre donne un avertissement ; validé, il devient l'énoncé d'une nouvelle partie. Quitter la
 *   saisie sans valider (une autre route) jette le brouillon : la partie d'avant revient.
 * - **Origine** : une grille générée n'a pas de saisie de son énoncé ; l'item `game-takuzu-generated` le dit à
 *   l'en-tête.
 * - **Historique** : une grille par coup. Des clics successifs sur la même case (0, puis 1, puis vide) comptent pour
 *   un seul coup. « Recommencer » (retour à l'énoncé) est un coup, qu'on peut annuler. Une nouvelle grille repart d'un
 *   historique à une seule grille.
 * - **Marques** : les cases remplies par un indice ou par la résolution, entourées par la vue jusqu'à « Effacer les
 *   marques » ; une case marquée qui se vide perd sa marque.
 * - **Règles** : les `MAX_TIPS` dernières règles appliquées par les indices, effacées à chaque nouvelle grille et au
 *   retour à l'énoncé.
 * - **Presse-papiers** : il ne porte que l'énoncé, une ligne de texte par ligne de la grille (`0`, `1`, `-` ; `.` est
 *   aussi lu comme une case vide). Collé pendant la partie, l'énoncé est validé comme une saisie : s'il est refusé, il
 *   reste en brouillon et le contrôleur demande la saisie (`takuzuEditRequested`) ; collé pendant la saisie, il
 *   remplace le brouillon.
 * - **Partie en cours** : gardée dans la session de Ricochet (`session`, `sessionStorage`) après chaque action :
 *   l'historique, les marques, les règles, l'origine et le brouillon. Un rechargement reprend tout ; un nouvel onglet
 *   commence par une grille vide 8 × 8. La grille sauvegardée, elle, est un item de configuration : elle dure.
 * - **Statistiques** : la première fois que la partie est vérifiée complète et valide, `gameEnded` l'annonce aux
 *   statistiques (`game-stats` ; score : le temps de jeu d'une partie gagnée, `null` sinon ; temps de jeu, taille, origine, indices et résolutions utilisés) ; une
 *   partie commencée et remplacée par une autre avant d'être gagnée est annoncée abandonnée, avec sa durée.
 * - **Vérification automatique** : deux secondes après le dernier coup qui remplit la grille, le contrôleur la vérifie
 *   (une tâche planifiée, `schedule()`, relancée à chaque coup).
 *
 * @item {in,out} game-takuzu-grid - La grille sauvegardée (énoncé et partie ; `g:` devant pour une grille générée).
 * @item {out} game-takuzu-generated - `yes` si la partie vient d'une grille générée, `no` sinon.
 * @listens routeChanged - Le mode `takuzu-edit` ouvre la saisie de l'énoncé ; un autre mode la referme sans valider.
 * @listens takuzuToggle - `{index}` : la case change (vide → 0 → 1 → vide) ; sans effet sur un chiffre de l'énoncé.
 * @listens takuzuSet - `{index, value}` : la case prend la valeur `'0'`, `'1'` ou `'-'` (vide) ; sans effet sur un
 *   chiffre de l'énoncé.
 * @listens takuzuNew - `{size}` : un brouillon d'énoncé vide (6, 8, 10 ou 12), pour la saisie.
 * @listens takuzuGenerate - `{size}` : une grille générée, à une seule solution.
 * @listens takuzuValidate - La saisie : le brouillon devient l'énoncé d'une nouvelle partie, s'il respecte les règles.
 * @listens takuzuClear - La saisie : le brouillon est vidé.
 * @listens takuzuSave - La partie devient la grille sauvegardée.
 * @listens takuzuLoad - La grille sauvegardée devient la partie.
 * @listens takuzuCopy - L'énoncé (le brouillon pendant la saisie) dans le presse-papiers.
 * @listens takuzuPaste - L'énoncé du presse-papiers.
 * @listens takuzuReset - Retour à l'énoncé seul.
 * @listens takuzuUndo - Annule le dernier coup (de la partie, ou de la saisie).
 * @listens takuzuHint - Applique une déduction tirée au hasard parmi celles possibles, et ajoute sa règle.
 * @listens takuzuSolve - Applique toutes les déductions, tant qu'il y en a.
 * @listens takuzuErase - Efface les marques des indices.
 * @listens takuzuCheck - Vérifie la grille affichée.
 * @listens takuzuAutoCheck - (interne) La vérification automatique, planifiée.
 * @fires takuzuGrid - `{size, editing}` : la grille affichée change entièrement (taille, entrée ou sortie de la
 *   saisie) ; la vue la redessine (`shown`, `marks`).
 * @fires takuzuCells - `{cells}` : des cases changent, `[{index, value, mark}]` (valeur `-`, `0`, `1`, `A`, `B`).
 * @fires takuzuState - `{undoable, saved, marked}` : un coup à annuler, une grille sauvegardée, des marques ;
 *   émis quand l'un d'eux change.
 * @fires takuzuTipAdded - `{tip}` : une règle s'ajoute à la fin de la liste (au-delà de `MAX_TIPS`, la plus ancienne
 *   sort).
 * @fires takuzuTipsCleared - La liste des règles est vidée.
 * @fires takuzuChecked - `{ok, complete, message, cells}` : le résultat d'une vérification ; `cells` : les cases
 *   fautives.
 * @fires takuzuMessage - `{message}` : un échec ou un avertissement (génération, presse-papiers, énoncé).
 * @fires takuzuValidated - L'énoncé est validé : la partie commence (la vue revient au chemin du jeu).
 * @fires takuzuEditRequested - Un énoncé collé est refusé : il attend dans la saisie (la vue va au chemin de la saisie).
 * @fires gameEnded - `{game: 'takuzu', outcome, score, duration, at, device, details: {size, origin, hints,
 *   solves}}` : pour les statistiques ; `won` la première fois que la partie est vérifiée complète et valide
 *   (vérification demandée ou automatique), `abandoned` quand une autre grille remplace une partie commencée (un coup
 *   joué) et pas gagnée (grille générée, énoncé validé ou collé, grille sauvegardée reprise) ; `device` : `pc` ou
 *   `phone` ; `origin` : `generated` ou `statement` (énoncé saisi ou collé) ; `hints`, `solves` : le nombre d'indices
 *   et de « Tout résoudre » utilisés ; la durée est le temps de jeu, depuis le premier coup, onglet visible seulement
 *   (`Stopwatch` de Ricochet).
 */
export class TakuzuGame extends WController {
  constructor () {
    super()
    this.grid = new TakuzuGrid() // la partie
    this.history = [this.grid.serialize()] // de la grille de départ à la grille courante
    this.marks = new Set()
    this.tips = []
    this.generated = false
    this.draft = null // le brouillon de l'énoncé, pendant la saisie
    this.draftHistory = []
    // pour les statistiques : les indices et résolutions utilisés, la fin déjà annoncée ; le temps de jeu, depuis le
    // premier coup, onglet visible seulement (gardé dans la session quand l'onglet est caché)
    this.stats = {hints: 0, solves: 0, ended: false}
    this.stopwatch = new Stopwatch({onPause: () => this.#persist()})
    this.#restore()
    this.saved = ''
    this.generatedWritten = null // la dernière valeur écrite dans l'item game-takuzu-generated
    this.state = {undoable: false, saved: false, marked: false}
    this.toggled = null // la case des derniers clics successifs
    this.listen(['routeChanged', 'takuzuToggle', 'takuzuSet', 'takuzuNew', 'takuzuGenerate', 'takuzuValidate',
      'takuzuClear', 'takuzuSave', 'takuzuLoad', 'takuzuCopy', 'takuzuPaste', 'takuzuReset', 'takuzuUndo', 'takuzuHint',
      'takuzuSolve', 'takuzuErase', 'takuzuCheck', 'takuzuAutoCheck'])
    this.observeItems([SAVED_ITEM])
  }

  /** `true` pendant la saisie de l'énoncé. */
  get editing () { return this.draft !== null }

  /** La grille affichée : le brouillon pendant la saisie, la partie sinon. */
  get shown () { return this.draft ?? this.grid }

  itemsChanged (items) {
    this.saved = items[SAVED_ITEM] ?? ''
    this.#state()
  }

  // ------------------------------------------------------------------ saisie de l'énoncé

  routeChangedDispatched ({mode} = {}) {
    if (mode === EDIT_MODE) {
      if (!this.editing) { this.#startEdit(this.grid.statement()) }
    } else if (this.editing) {
      this.#endEdit()
    }
  }

  takuzuNewDispatched ({size = this.shown.size} = {}) {
    size = Number(size)
    if (!this.grid.isValidSize(size)) { return }
    this.#startEdit('-'.repeat(size * size))
  }

  takuzuClearDispatched () {
    if (!this.editing) { return }
    this.#change(() => this.draft.clear())
    this.#record()
  }

  takuzuValidateDispatched () {
    if (this.editing) { this.#validate() }
  }

  // le brouillon devient l'énoncé d'une nouvelle partie, s'il n'est pas vide et respecte les règles
  #validate () {
    const draft = this.draft
    if (draft.getFullCells().length === 0) {
      this.emit('takuzuMessage', {message: 'L\'énoncé est vide.'})
      return false
    }
    const result = draft.validate()
    if (!result.ok) {
      this.emit('takuzuChecked', {...result, message: `L'énoncé enfreint une règle. ${result.message}`})
      return false
    }
    if (!draft.solvable()) {
      this.emit('takuzuMessage', {
        message: 'Attention : les règles ne suffisent pas à résoudre cet énoncé. Il est peut-être ' +
        'mal recopié, ou il demande de faire des hypothèses.'
      })
    }
    const statement = draft.serialize()
    this.#abandon()
    this.draft = null
    this.draftHistory = []
    this.generated = false
    this.#newGrid(() => {
      this.grid.unserialize(statement)
      this.grid.lock()
    })
    this.emit('takuzuValidated')
    return true
  }

  // la saisie commence, avec un brouillon (un énoncé : '0', '1', '-')
  #startEdit (statement) {
    this.cancel(CHECK_ID)
    this.#change(() => {
      this.draft = new TakuzuGrid()
      this.draft.unserialize(statement)
      this.draftHistory = [statement]
    })
  }

  // la saisie se termine sans valider : le brouillon est jeté
  #endEdit () {
    this.#change(() => {
      this.draft = null
      this.draftHistory = []
    })
  }

  // ------------------------------------------------------------------ coups

  takuzuToggleDispatched ({index}) {
    index = Number(index)
    if (this.#locked(index)) { return }
    const repeated = this.toggled === index
    this.#played()
    this.#change(() => this.shown.toggleIndex(index))
    // des clics successifs sur la même case : un seul coup
    const history = this.#history()
    if (repeated && history.length > 1) { history.pop() }
    this.#record()
    this.toggled = index
    this.#planCheck()
  }

  takuzuSetDispatched ({index, value}) {
    index = Number(index)
    if (this.#locked(index) || !['0', '1', '-'].includes(value) || this.shown.getIndex(index) === value) { return }
    this.#played()
    this.#change(() => this.shown.setIndex(value, index))
    this.#record()
    this.#planCheck()
  }

  takuzuUndoDispatched () {
    const history = this.#history()
    if (history.length < 2) { return }
    history.pop()
    this.#change(() => this.shown.unserialize(history.at(-1)))
  }

  takuzuResetDispatched () {
    if (this.editing) { return }
    this.#change(() => { this.grid.grid = this.grid.grid.map(value => value === 'A' || value === 'B' ? value : '-') })
    this.#clearTips()
    this.#record()
    this.cancel(CHECK_ID)
  }

  takuzuHintDispatched () {
    if (this.editing) { return }
    const hints = this.grid.hints()
    if (hints.length === 0) {
      this.#addTip('Aucun indice disponible')
      return
    }
    const hint = random.pick(hints)
    this.#played()
    this.stats.hints += 1
    this.#change(() => {
      if (hint.index !== undefined) {
        for (const index of hint.index) { this.#mark(index, hint.value) }
      } else {
        this.#mark(hint.index1, hint.value1)
        this.#mark(hint.index2, hint.value2)
      }
    })
    this.#addTip(hint.tips)
    this.#record()
    this.#planCheck()
  }

  takuzuSolveDispatched () {
    if (this.editing) { return }
    const before = this.grid.serialize()
    let found = 0
    this.#change(() => {
      this.grid.solve()
      this.grid.forEachCell((value, index) => {
        if (value !== before[index]) {
          this.marks.add(index)
          found++
        }
      })
    })
    if (found !== 0) {
      this.#played()
      this.stats.solves += 1
    }
    const left = this.grid.getEmptyCells().length
    this.#addTip(found === 0
      ? 'Aucune déduction possible'
      : `${found} chiffre${found > 1 ? 's' : ''} déduit${found > 1 ? 's' : ''}` +
        (left === 0 ? '' : `, ${left} case${left > 1 ? 's' : ''} sans déduction possible`))
    this.#record()
    this.#planCheck()
  }

  takuzuEraseDispatched () {
    if (this.editing || this.marks.size === 0) { return }
    this.#change(() => this.marks.clear())
  }

  takuzuCheckDispatched () {
    const result = this.shown.validate()
    this.emit('takuzuChecked', result)
    if (!this.editing && result.ok && result.complete && !this.stats.ended) { this.#end() }
  }

  // la fin de la partie, annoncée une fois aux statistiques : gagnée, ou abandonnée
  #end (outcome = 'won') {
    this.stats.ended = true
    this.stopwatch.stop()
    const now = Date.now()
    this.emit('gameEnded', {
      game: 'takuzu',
      outcome,
      score: outcome === 'won' ? Math.round(this.stopwatch.elapsed / 1000) : null, // le temps de jeu, comme au sudoku
      duration: Math.round(this.stopwatch.elapsed / 1000),
      at: localDateTime(new Date(now)),
      device: displayMode, // 'pc' ou 'phone'
      details: {size: this.grid.size, origin: this.generated ? 'generated' : 'statement', hints: this.stats.hints, solves: this.stats.solves}
    })
    this.#persist()
  }

  // une partie commencée (un coup joué) et pas gagnée, qu'une autre remplace : abandonnée ; appelé avant que la
  // grille ou son origine change
  #abandon () { if (this.stopwatch.running && !this.stats.ended) { this.#end('abandoned') } }

  // un coup de la partie : le premier lance le temps de jeu (pas après la fin annoncée)
  #played () { if (!this.editing && !this.stats.ended) { this.stopwatch.start() } }

  takuzuAutoCheckDispatched () {
    if (!this.editing && this.grid.getEmptyCells().length === 0) { this.takuzuCheckDispatched() }
  }

  // ------------------------------------------------------------------ grilles

  takuzuGenerateDispatched ({size = this.grid.size} = {}) {
    size = Number(size)
    if (this.editing || !this.grid.isValidSize(size)) { return }
    this.#abandon()
    this.#newGrid(() => { this.generated = this.grid.generate(size) })
    if (!this.generated) { this.emit('takuzuMessage', {message: 'Impossible de générer une grille. Essayer à nouveau !'}) }
  }

  takuzuSaveDispatched () {
    if (this.editing) { return }
    this.setItem(SAVED_ITEM, (this.generated ? 'g:' : '') + this.grid.serialize())
  }

  takuzuLoadDispatched () {
    if (this.editing || this.saved === '') { return }
    const generated = this.saved.startsWith('g:')
    const text = generated ? this.saved.slice(2) : this.saved
    if (!new TakuzuGrid().unserialize(text)) { return }
    this.#abandon()
    this.generated = generated
    this.#newGrid(() => this.grid.unserialize(text))
  }

  takuzuCopyDispatched () {
    const statement = this.editing ? this.draft.serialize() : this.grid.statement()
    return writeClipboard(TakuzuGrid.writeStatement(statement))
      .catch(() => this.emit('takuzuMessage', {message: 'Le presse-papiers n\'est pas accessible.'}))
  }

  takuzuPasteDispatched () {
    const message = message => this.emit('takuzuMessage', {message})
    if (navigator.clipboard?.readText === undefined) {
      message('Le navigateur ne permet pas de lire le presse-papiers sur cette page (il faut une page en https, ou en local).')
      return Promise.resolve()
    }
    return navigator.clipboard.readText().then(
      text => {
        const statement = TakuzuGrid.readStatement(text)
        if (statement === null) {
          message(text.trim() === ''
            ? 'Le presse-papiers ne contient pas de texte.'
            : 'Le presse-papiers ne contient pas un énoncé de takuzu : il faut 36, 64, 100 ou 144 cases, une par ' +
              'caractère (0, 1, et - ou . pour une case vide), les retours à la ligne étant ignorés.')
        } else if (this.editing) {
          this.#change(() => this.draft.unserialize(statement))
          this.#record()
        } else {
          // collé pendant la partie : validé comme une saisie ; refusé, il attend dans la saisie
          this.#startEdit(statement)
          if (!this.#validate()) { this.emit('takuzuEditRequested') }
        }
      },
      error => message(error?.name === 'NotAllowedError'
        ? 'Le navigateur a refusé la lecture du presse-papiers (autorisation refusée ou page sans le focus).'
        : `Le presse-papiers n'a pas pu être lu (${error?.message ?? error}).`)
    )
  }

  // ------------------------------------------------------------------ outils

  // l'historique de la grille affichée
  #history () { return this.editing ? this.draftHistory : this.history }

  #locked (index) {
    const value = this.shown.getIndex(index)
    return value === undefined || value === 'A' || value === 'B'
  }

  // une case remplie par un indice : sa valeur et sa marque
  #mark (index, value) {
    this.grid.setIndex(value, index)
    this.marks.add(index)
  }

  // applique une modification, puis émet les cases affichées qui changent (valeur ou marque), ou toute la grille si
  // la grille affichée ou sa taille change ; une case vide perd sa marque
  #change (action) {
    const shown = this.shown
    const size = shown.size
    const before = shown.serialize()
    const marked = new Set(this.editing ? [] : this.marks)
    action()
    this.toggled = null
    for (const index of this.marks) { if (this.grid.getIndex(index) === '-') { this.marks.delete(index) } }
    if (this.shown !== shown || this.shown.size !== size) {
      this.emit('takuzuGrid', {size: this.shown.size, editing: this.editing})
    } else {
      const cells = []
      this.shown.forEachCell((value, index) => {
        const mark = !this.editing && this.marks.has(index)
        if (value !== before[index] || mark !== marked.has(index)) { cells.push({index, value, mark}) }
      })
      if (cells.length !== 0) { this.emit('takuzuCells', {cells}) }
    }
    this.#state()
  }

  // une nouvelle partie : historique à une grille, ni marques, ni règles, pas de vérification en attente
  #newGrid (action) {
    this.cancel(CHECK_ID)
    this.#change(() => {
      action()
      this.marks.clear()
    })
    this.#clearTips()
    this.history = [this.grid.serialize()]
    this.stats = {hints: 0, solves: 0, ended: false}
    this.stopwatch.reset()
    this.#state()
  }

  // la grille affichée s'ajoute à son historique, si elle a changé
  #record () {
    const history = this.#history()
    const text = this.shown.serialize()
    if (text !== history.at(-1)) { history.push(text) }
    this.#state()
  }

  // une partie remplie est vérifiée deux secondes après le dernier coup
  #planCheck () {
    if (!this.editing && this.grid.getEmptyCells().length === 0) {
      this.schedule('takuzuAutoCheck', {}, CHECK_DELAY, {id: CHECK_ID, mode: 'restart'})
    } else {
      this.cancel(CHECK_ID)
    }
  }

  #addTip (tip) {
    this.tips.push(tip)
    if (this.tips.length > MAX_TIPS) { this.tips.shift() }
    this.emit('takuzuTipAdded', {tip})
    this.#persist()
  }

  #clearTips () {
    if (this.tips.length === 0) { return }
    this.tips.length = 0
    this.emit('takuzuTipsCleared')
  }

  // la partie en cours, reprise de la session si elle y est et qu'elle est lisible
  #restore () {
    const saved = session.get(SESSION_NAME, null)
    const history = saved?.history
    if (!Array.isArray(history) || history.length === 0) { return }
    const grid = new TakuzuGrid()
    if (!history.every(text => typeof text === 'string' && text.length === history[0].length && grid.unserialize(text))) { return }
    this.grid = grid // la dernière grille lue : la grille courante
    this.history = history
    const marks = Array.isArray(saved.marks) ? saved.marks : []
    this.marks = new Set(marks.filter(index => Number.isInteger(index) && grid.getIndex(index) !== undefined && grid.getIndex(index) !== '-'))
    this.tips = (Array.isArray(saved.tips) ? saved.tips : []).filter(tip => typeof tip === 'string').slice(-MAX_TIPS)
    this.generated = saved.generated === true
    const stats = saved.stats ?? {}
    const count = value => Number.isInteger(value) && value >= 0 ? value : 0
    this.stats = {hints: count(stats.hints), solves: count(stats.solves), ended: stats.ended === true}
    this.stopwatch.reset(saved.elapsed)
    if (saved.running === true && !this.stats.ended) { this.stopwatch.start() }
    // le brouillon de la saisie : des énoncés ('0', '1', '-'), le dernier est le brouillon courant
    const drafts = saved.draft
    if (Array.isArray(drafts) && drafts.length > 0 && drafts.every(text => typeof text === 'string' && TakuzuGrid.readStatement(text) === text)) {
      this.draft = new TakuzuGrid()
      this.draft.unserialize(drafts.at(-1))
      this.draftHistory = drafts
    }
  }

  // la partie en cours, dans la session
  #persist () {
    session.set(SESSION_NAME, {
      history: this.history,
      marks: [...this.marks],
      tips: this.tips,
      generated: this.generated,
      stats: this.stats,
      elapsed: this.stopwatch.elapsed,
      running: this.stopwatch.running,
      draft: this.editing ? this.draftHistory : null
    })
  }

  // l'état des boutons ; appelé à la fin de chaque action, il garde aussi la partie dans la session
  #state () {
    this.#persist()
    // l'item suit l'origine de la partie : écrit au démarrage, puis quand elle change
    const generated = this.generated ? 'yes' : 'no'
    if (this.generatedWritten !== generated) {
      this.generatedWritten = generated
      this.setItem(GENERATED_ITEM, generated)
    }
    const state = {undoable: this.#history().length > 1, saved: this.saved !== '', marked: !this.editing && this.marks.size !== 0}
    if (Object.keys(state).every(key => state[key] === this.state[key])) { return }
    this.state = state
    this.emit('takuzuState', state)
  }
}

/** La partie de takuzu, créée à l'import. */
export const takuzuGame = new TakuzuGame()

// ////////////////////////////////////////////
// Les textes de l'aide (Markdown de Ricochet)
// ////////////////////////////////////////////

/** Premier onglet de l'aide : la règle du jeu et les conseils de résolution. */
const TAKUZU_RULES = `
### La règle

Le takuzu (ou binairo) se joue sur une grille carrée de taille paire : 6 × 6, 8 × 8, 10 × 10 ou 12 × 12. Il faut
remplir chaque case avec un **0** ou un **1**, en respectant trois règles :

1. **Pas plus de deux chiffres identiques côte à côte**, en ligne comme en colonne : \`001\` est permis, \`000\` ne l'est pas.
2. **Autant de 0 que de 1** dans chaque ligne et dans chaque colonne : quatre de chaque dans une grille 8 × 8.
3. **Deux lignes ne peuvent pas être identiques**, ni deux colonnes.

Une grille bien construite n'a qu'une solution, et elle se trouve par déduction, sans jamais deviner.

### Les conseils

- **Les paires** : deux chiffres identiques côte à côte sont entourés de l'autre chiffre. \`-00-\` devient \`1001\`.
- **Les trous** : une case vide entre deux chiffres identiques prend l'autre chiffre. \`0-0\` devient \`010\`.
- **Le compte** : quand une ligne a déjà tous ses 0 (la moitié de ses cases), ses cases vides sont des 1, et
  inversement.
- **Le dernier chiffre** : quand il ne reste qu'un 0 à placer dans une ligne, essayez-le dans chaque case vide ; si,
  posé là, il oblige à mettre trois 1 de suite ailleurs dans la ligne, cette case est un 1.
- **Les lignes presque complètes** : quand il reste un 0 et un 1 à placer, comparez avec les lignes déjà complètes ;
  l'ordre qui recopierait l'une d'elles est interdit.
- **Alterner** : chaque chiffre trouvé en ligne en donne souvent d'autres en colonne. Passez d'une direction à l'autre.
- **En dernier recours** : supposez un chiffre et suivez les conséquences ; une contradiction (trois chiffres de suite,
  trop de 0 dans une ligne…) prouve que c'était l'autre.
`

/** Second onglet de l'aide : le mode d'emploi du takuzu de SweetHome. */
const TAKUZU_GUIDE = `
### Trois façons de commencer

- **Une grille générée** (:magic:) : une grille tirée au hasard, à solution unique. On joue tout de suite.
- **Une grille recopiée** d'un journal (:borderall: grille vide) : la grille s'ouvre dans la **saisie de l'énoncé**
  (la grille est encadrée de pointillés). On y pose les chiffres de départ, puis on **valide** (:lock:) pour jouer.
- **Une grille d'un autre site** (:paste: coller) : l'énoncé copié sur l'autre site devient celui de la partie. S'il
  enfreint une règle, il s'ouvre dans la saisie, pour le corriger.

À la validation, un énoncé qui enfreint une règle est refusé, et ses cases fautives sont signalées. Un énoncé que les
règles ne suffisent pas à résoudre est accepté, avec un avertissement : il est peut-être mal recopié.

Une **erreur dans l'énoncé** d'une grille recopiée ou collée se corrige avec :pen: (modifier l'énoncé) : la saisie
s'ouvre sur l'énoncé, on corrige, on valide, et la partie recommence à partir de l'énoncé corrigé. Abandonner la
saisie (:ban:, \`Échap\`, ou le retour du navigateur) rend la partie telle qu'elle était.

### Jouer

- **Un clic** sur une case la fait tourner : vide, puis 0, puis 1, puis vide. Plusieurs clics de suite sur la même case
  ne comptent que pour un coup.
- Les **chiffres de l'énoncé** n'ont pas de bordure : on ne peut pas les changer pendant la partie.
- Les chiffres posés par un **indice** sont des chiffres comme les autres ; leur cercle rouge les signale seulement,
  jusqu'à ce qu'on l'efface.
- Quand la grille est remplie, elle est **vérifiée toute seule** au bout de deux secondes.
- La partie en cours est gardée tant que l'onglet est ouvert : un rechargement de la page la reprend, annulations
  comprises.

### Le clavier

| Touche | Action |
| --- | --- |
| \`←\` \`→\` \`↑\` \`↓\` | déplacer le curseur (le cadre autour d'une case) |
| \`0\` \`1\` | poser un 0 ou un 1 dans la case du curseur |
| \`Espace\` | faire tourner la case du curseur, comme un clic |
| \`Suppr\` ou \`⌫\` | vider la case du curseur |
| \`Ctrl\` + \`Z\` | annuler le dernier coup |
| \`R\` \`I\` \`S\` \`E\` \`V\` | pendant la partie : recommencer, indice, tout résoudre, effacer les marques, vérifier |
| \`Échap\`, \`Ctrl\` + \`Suppr\`, \`V\`, \`Ctrl\` + \`Entrée\` | pendant la saisie : abandonner, vider l'énoncé, vérifier, valider |
| \`F1\` | cette aide |

### Les boutons du bas, pendant la partie

| Bouton | Action |
| --- | --- |
| :remotebackward: Recommencer (\`R\`) | revenir à l'énoncé seul (on peut l'annuler) |
| :undoflat: Annuler (\`Ctrl\` + \`Z\`) | annuler le dernier coup |
| :lightbulb: Indice (\`I\`) | poser un chiffre déduit des règles, entouré de rouge ; la règle suivie s'affiche à droite de la grille |
| :wand: Tout résoudre (\`S\`) | poser tous les chiffres que les règles permettent de déduire |
| :eraser: Effacer les marques (\`E\`) | retirer les cercles rouges des indices |
| :check: Vérifier (\`V\`) | vérifier la grille ; les cases fautives sont soulignées en pointillés rouges jusqu'au coup suivant |

### Les boutons du bas, pendant la saisie de l'énoncé

| Bouton | Action |
| --- | --- |
| :ban: Abandonner (\`Échap\`) | quitter la saisie sans rien changer : la partie d'avant revient |
| :undoflat: Annuler (\`Ctrl\` + \`Z\`) | annuler la dernière saisie |
| :trash: Vider l'énoncé (\`Ctrl\` + \`Suppr\`) | effacer tous les chiffres de l'énoncé |
| :check: Vérifier (\`V\`) | vérifier l'énoncé selon les règles |
| :lock: Valider (\`Ctrl\` + \`Entrée\`) | l'énoncé devient celui d'une nouvelle partie |

### Les boutons de l'en-tête

| Bouton | Action |
| --- | --- |
| :borderall: Grille vide | ouvrir la saisie d'un énoncé, de la taille choisie |
| :magic: Grille générée | une grille tirée au hasard, à solution unique, de la taille choisie |
| :save: Sauvegarder | garder la partie de côté (énoncé et chiffres posés), pour la reprendre un autre jour ou sur un autre appareil |
| :database: Reprendre | reprendre la partie sauvegardée (le bouton n'apparaît que s'il y en a une) |
| :copy: Copier | copier l'énoncé dans le presse-papiers |
| :paste: Coller | prendre l'énoncé du presse-papiers |
| :pen: Modifier l'énoncé | ouvrir la saisie sur l'énoncé de la partie (pas pour une grille générée) |

Pendant la saisie, l'en-tête ne garde que Copier et Coller.

Le **texte d'un énoncé** (copier, coller) a une ligne par ligne de la grille ; une case est \`0\`, \`1\`, ou \`-\` (ou
\`.\`) si elle est vide. Les blancs et les retours à la ligne sont ignorés : une grille écrite sur une seule ligne
convient aussi.
`

// ////////////////////////////////////////////
// La vue
// ////////////////////////////////////////////

css(`
game-takuzu {
  /* les couleurs des chiffres, de jour et de nuit */
  --tkz-zero: light-dark(oklch(76% .16 132), oklch(62% .13 132));
  --tkz-one: light-dark(oklch(66% .09 232), oklch(55% .09 232));
  --tkz-digit: oklch(25% .02 250);
}
/* la grille à gauche, les règles à droite : la colonne de droite prend la place qui reste */
game-takuzu .tkz-body { display: grid; grid-template-columns: max-content minmax(12rem, 1fr); align-items: start; gap: 1.5rem;
  padding: 1rem; }
game-takuzu .tkz-grid {
  display: grid; grid-template-columns: repeat(var(--tkz-size), var(--tkz-cell)); gap: .3rem;
  padding: .5rem; border-radius: .6rem; background: var(--rc-surface-raised); user-select: none;
}
game-takuzu .tkz-grid > div {
  display: flex; align-items: center; justify-content: center; width: var(--tkz-cell); height: var(--tkz-cell);
  box-sizing: border-box; border: .2rem solid var(--rc-border); border-radius: 50%;
  font-size: calc(var(--tkz-cell) * .38); font-weight: 700; color: var(--tkz-digit); cursor: pointer;
}
game-takuzu .tkz-grid > div:is([value="0"], [value="A"]) { background: var(--tkz-zero); }
game-takuzu .tkz-grid > div:is([value="1"], [value="B"]) { background: var(--tkz-one); }
/* un chiffre verrouillé : sans bordure, pas de clic */
game-takuzu .tkz-grid > div:is([value="A"], [value="B"]) { border-color: transparent; cursor: default; }
@media (hover: hover) {
  game-takuzu .tkz-grid > div:is([value="-"], [value="0"], [value="1"]):hover { border-color: var(--rc-accent); }
}
/* une case remplie par un indice */
game-takuzu .tkz-grid > div.tkz-mark { border-color: var(--rc-danger); }
/* une case fautive, après une vérification */
game-takuzu .tkz-grid > div.tkz-fault { outline: .2rem dashed var(--rc-danger); outline-offset: .12rem; }
/* le curseur du clavier, montré dès qu'une touche du jeu est utilisée */
game-takuzu .tkz-grid.tkz-keyboard > div.tkz-cursor { outline: .2rem solid var(--rc-focus); outline-offset: .12rem; }
game-takuzu .tkz-side { display: grid; gap: .2rem; font-size: .9em; color: var(--rc-text-muted); }
game-takuzu .tkz-side:empty { display: none; }
/* la saisie de l'énoncé : un cadre en pointillés autour de la grille */
game-takuzu .tkz-grid.tkz-edit { outline: .2rem dashed var(--rc-selected); outline-offset: .3rem; }
game-takuzu .tkz-edit-help { max-width: 28rem; }
game-takuzu .tkz-edit-help p { margin: 0 0 .5rem; }
game-takuzu rc-floating-group:is([name="takuzu-play"], [name="takuzu-edit"]) { --rc-floating: light-dark(oklch(80% .09 200), oklch(58% .09 200)); }
game-takuzu-size { display: grid; grid-template-columns: repeat(2, 1fr); gap: .3rem; }
game-takuzu-size > span { grid-column: 1 / -1; font-size: .85em; color: var(--rc-text-muted); }
/* la fenêtre d'aide */
#takuzu-help > dialog { width: min(46rem, calc(100vw - 2rem)); }
#takuzu-help .tkz-help { max-height: min(32rem, 70vh); overflow-y: auto; padding: 0 .3rem; line-height: 1.45; }
#takuzu-help .tkz-help h3 { margin: 1rem 0 .4rem; font-size: 1.05em; text-decoration: none; color: var(--rc-text-strong); }
#takuzu-help .tkz-help :is(p, ul, ol) { margin: .4rem 0; }
#takuzu-help .tkz-help table { border-collapse: collapse; margin: .4rem 0; }
#takuzu-help .tkz-help :is(th, td) { padding: .25rem .6rem; border-bottom: 1px solid var(--rc-border); text-align: left;
  vertical-align: top; }
#takuzu-help .tkz-help td:first-child { white-space: nowrap; }
#takuzu-help .tkz-help code { padding: 0 .25em; border-radius: .25em; background: var(--rc-surface); }
/* téléphone : la grille prend toute la largeur (une case : une part de la largeur, carrée ; le chiffre suit), les
   règles passent dessous, les tableaux de l'aide se replient */
[display-mode="phone"] game-takuzu .tkz-body { grid-template-columns: minmax(0, 1fr); gap: .8rem; padding: .5rem; }
[display-mode="phone"] game-takuzu .tkz-grid {
  grid-template-columns: repeat(var(--tkz-size), minmax(0, 1fr)); gap: min(.3rem, 1vw); padding: .3rem;
  container-type: inline-size;
}
[display-mode="phone"] game-takuzu .tkz-grid > div {
  width: auto; height: auto; aspect-ratio: 1; border-width: .15rem; font-size: calc(100cqw / var(--tkz-size) * .42);
}
[display-mode="phone"] game-takuzu .tkz-grid.tkz-edit { outline-offset: .1rem; }
[display-mode="phone"] #takuzu-help .tkz-help td:first-child { white-space: normal; }
`, {name: 'game-takuzu'})

const PLAY_PATH = '#gam/tkz/table' // la partie
const EDIT_PATH = '#gam/tkz/table/edit' // la saisie de l'énoncé
const EDIT_HELP = /* html */ `<div class="tkz-edit-help">
  <p><strong>Saisie de l'énoncé.</strong> Posez les chiffres de départ de la grille${displayMode === 'phone' ? '' : ', au clic ou au clavier'}.</p>
  <p>Validez pour commencer la partie : un énoncé qui enfreint une règle est refusé, et ses cases fautives sont
  signalées. Abandonnez pour retrouver la partie d'avant.</p></div>`

const cellSize = size => size > 10 ? '2.6rem' : '3.4rem'
const digit = value => ({0: '0', A: '0', 1: '1', B: '1'})[value] ?? ''

// les touches du jeu : déplacer le curseur, poser un chiffre, faire tourner ou vider la case du curseur
// ('Shift-0' : la rangée du haut d'un clavier AZERTY ; 'à' et '&' : la même rangée, sans Maj)
const key = (keys, param) => ({key: keys, action: {event: 'takuzuKey', param}})
const KEYS = [
  key('ArrowLeft', {move: [0, -1]}), key('ArrowRight', {move: [0, 1]}),
  key('ArrowUp', {move: [-1, 0]}), key('ArrowDown', {move: [1, 0]}),
  key(['0', 'Shift-0', 'à'], {value: '0'}), key(['1', 'Shift-1', '&'], {value: '1'}),
  key(['Delete', 'Backspace'], {value: '-'}), key(' ', {toggle: true}),
  {key: 'F1', action: {event: 'gameHelp'}}
]

/**
 * Le jeu « Takuzu » : la grille de la partie (le contrôleur `takuzuGame`), les règles appliquées par les indices, les
 * boutons de jeu, le clavier et l'aide.
 *
 * Deux modes, selon la route (la vue est remontée quand il change) :
 *
 * - **La partie** (`#gam/tkz/table`, mode `takuzu`) : l'énoncé est fixe, le joueur remplit les autres cases.
 * - **La saisie de l'énoncé** (`#gam/tkz/table/edit`, mode `takuzu-edit`) : un brouillon, encadré de pointillés ; le
 *   valider commence une partie (retour au chemin de la partie), l'abandonner rend la partie d'avant.
 *
 * - **En-tête** : `<view-title>` avec la taille de la grille, et les actions (`viewActions`). La partie : grille vide
 *   (la taille se choisit dans un menu, puis la saisie s'ouvre), grille générée, sauvegarder, reprendre (s'il y a une
 *   grille sauvegardée), copier, coller, modifier l'énoncé (sauf pour une grille générée). La saisie : copier, coller.
 *   Dans les deux modes, en dernier, l'aide (`F1`).
 * - **Grille** : construite une fois par taille ; ensuite, seules les cases qui changent sont modifiées. Un clic sur
 *   une case la fait tourner (vide → 0 → 1 → vide), sauf sur un chiffre verrouillé ; une case remplie par un indice
 *   est entourée de rouge jusqu'à « Effacer les marques » ; après une vérification, les cases fautives sont soulignées
 *   en pointillés rouges jusqu'au coup suivant.
 * - **Boutons flottants**, à droite. La partie : recommencer (`R`), annuler (`Ctrl-z`), un indice (`I`), tout résoudre
 *   (`S`), effacer les marques (`E`), vérifier (`V`). La saisie : abandonner (`Échap`), annuler (`Ctrl-z`), vider
 *   l'énoncé (`Ctrl-Suppr`), vérifier (`V`), valider (`Ctrl-Entrée`). Annuler et effacer
 *   sont inactifs quand il n'y a rien à faire. La touche est rappelée dans le titre de chaque bouton.
 * - **Clavier** (touches de la vue) : les flèches déplacent un curseur, montré dès la première touche ; `0` et `1`
 *   posent un chiffre, `Espace` fait tourner la case, `Suppr` et `Retour arrière` la vident. Un clic sur une case y
 *   amène le curseur. Une touche du jeu retire le focus du bouton qui l'a (sinon \`Espace\` cliquerait ce bouton).
 * - **Aide** : l'action `gameHelp` de l'en-tête, ou `F1` (touche de la vue), ouvre une fenêtre modale (`rc-dialog`) à
 *   deux onglets, la règle et les conseils, et le mode d'emploi (textes plus haut dans ce fichier), remplie à sa
 *   première ouverture.
 * - **Messages** : le résultat d'une vérification et les échecs (génération, presse-papiers), par `showAlert()`.
 *
 * **Téléphone** : la grille prend toute la largeur (cases carrées, chiffres à leur taille), les règles et le texte de la
 * saisie passent sous la grille, les boutons flottants sont plus petits (`size="22"`) ; les actions de l'en-tête sont
 * dans son menu (⋮), sauf l'aide. Un toucher sur une case la fait tourner, comme un clic.
 *
 * Les couleurs des chiffres sont des variables de la vue (`--tkz-zero`, `--tkz-one`), de jour et de nuit ; le reste
 * vient de la palette `view`.
 *
 * ```html
 * <game-takuzu></game-takuzu>
 * ```
 *
 * @listens takuzuGrid - La grille affichée change entièrement : elle est reconstruite.
 * @listens takuzuCells - Des cases changent.
 * @listens takuzuState - Un coup à annuler, des marques.
 * @listens takuzuTipAdded - Une règle de plus.
 * @listens takuzuTipsCleared - Plus de règles.
 * @listens takuzuChecked - Le résultat d'une vérification : message et cases fautives.
 * @listens takuzuMessage - Un échec.
 * @listens takuzuKey - `{move}`, `{value}` ou `{toggle}` : une touche du jeu.
 * @fires takuzuToggle - `{index}` : clic sur une case, ou `Espace`.
 * @listens takuzuValidated - L'énoncé est validé : retour au chemin de la partie.
 * @listens gameHelp - Ouvre l'aide (l'action de l'en-tête, ou `F1`).
 * @listens takuzuEditRequested - Un énoncé collé est refusé : chemin de la saisie.
 * @fires takuzuSet - `{index, value}` : `0`, `1`, `Suppr`.
 */
export class GameTakuzu extends WComponent {
  attach () {
    // le mode de la route : la partie, ou la saisie de l'énoncé (la vue est remontée quand il change)
    this.editing = router.current?.mode === 'takuzu-edit'
    // deux noms de groupes : les touches d'un groupe sont oubliées quand la vue d'avant est démontée, après le montage
    // de la nouvelle
    const playButtons = /* html */ `
        <rc-floating-group name="takuzu-play" side="right" gradient="right">
          <rc-floating-button icon="remotebackward" key="r" title="Recommencer : retour à l'énoncé (R)" data-event="takuzuReset"></rc-floating-button>
          <rc-floating-button icon="undoflat" name="undo" key="Ctrl-z" title="Annuler le dernier coup (Ctrl + Z)" data-event="takuzuUndo"></rc-floating-button>
          <rc-floating-button icon="lightbulb" key="i" title="Indice : un chiffre, avec la règle qui permet de le trouver (I)" data-event="takuzuHint"></rc-floating-button>
          <rc-floating-button icon="wand" key="s" title="Tout résoudre : toutes les déductions possibles (S)" data-event="takuzuSolve"></rc-floating-button>
          <rc-floating-button icon="eraser" name="erase" key="e" title="Effacer les marques des indices, les cercles rouges (E)" data-event="takuzuErase"></rc-floating-button>
          <rc-floating-button icon="check" key="v" title="Vérifier la grille (V)" data-event="takuzuCheck"></rc-floating-button>
        </rc-floating-group>`
    const editButtons = /* html */ `
        <rc-floating-group name="takuzu-edit" side="right" gradient="right">
          <rc-floating-button icon="ban" key="Escape" title="Abandonner la saisie : la partie d'avant revient (Échap)" data-path="${PLAY_PATH}"></rc-floating-button>
          <rc-floating-button icon="undoflat" name="undo" key="Ctrl-z" title="Annuler la dernière saisie (Ctrl + Z)" data-event="takuzuUndo"></rc-floating-button>
          <rc-floating-button icon="trash" key="Ctrl-Delete" title="Vider l'énoncé (Ctrl + Suppr)" data-event="takuzuClear"></rc-floating-button>
          <rc-floating-button icon="check" key="v" title="Vérifier l'énoncé (V)" data-event="takuzuCheck"></rc-floating-button>
          <rc-floating-button icon="lock" key="Ctrl-Enter" title="Valider l'énoncé et commencer la partie (Ctrl + Entrée)" data-event="takuzuValidate"></rc-floating-button>
        </rc-floating-group>`
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="tkz" actions="takuzuNew takuzuGenerate takuzuSave takuzuLoad takuzuCopy takuzuPaste takuzuEdit gameHelp"></view-title>
        <div class="tkz-body">
          <div class="tkz-grid${this.editing ? ' tkz-edit' : ''}"></div>
          <div class="tkz-side">${this.editing ? EDIT_HELP : ''}</div>
        </div>
      </div>
      <rc-floating-bar${displayMode === 'phone' ? ' size="22"' : ''}>
        ${this.editing ? editButtons : playButtons}
      </rc-floating-bar>`)
    const element = this.element
    this.elTitle = element.querySelector('view-title')
    this.elGrid = element.querySelector('.tkz-grid')
    this.elUndo = element.querySelector('[name="undo"]')
    this.elErase = element.querySelector('[name="erase"]')
    this.elTips = element.querySelector('.tkz-side')
    this.elHelp = null // la fenêtre d'aide, créée à sa première ouverture
    this.cursor = 0
    this.faults = []
    this.#build()
    if (!this.editing) { for (const tip of takuzuGame.tips) { this.takuzuTipAddedDispatched({tip}) } }
    this.takuzuStateDispatched(takuzuGame.state)
    this.observeDom(this.elGrid, 'click', 'gridClicked')
    keyboard.setViewKeys(KEYS, this)
    this.listen(['takuzuGrid', 'takuzuCells', 'takuzuState', 'takuzuTipAdded', 'takuzuTipsCleared', 'takuzuChecked',
      'takuzuMessage', 'takuzuKey', 'gameHelp', 'takuzuValidated', 'takuzuEditRequested'])
  }

  // la grille : une case par chiffre, construite une fois par taille
  #build () {
    const grid = takuzuGame.shown
    this.elGrid.style.setProperty('--tkz-size', grid.size)
    this.elGrid.style.setProperty('--tkz-cell', cellSize(grid.size))
    const cells = []
    grid.forEachCell((value, index) => {
      const mark = !takuzuGame.editing && takuzuGame.marks.has(index)
      cells.push(`<div value="${value}"${mark ? ' class="tkz-mark"' : ''}>${digit(value)}</div>`)
    })
    this.elGrid.innerHTML = cells.join('')
    this.cells = [...this.elGrid.children]
    this.faults = []
    this.cursor = Math.min(this.cursor, this.cells.length - 1)
    this.cells[this.cursor].classList.add('tkz-cursor')
    this.elTitle.setAttribute('label', `Takuzu ${grid.size} × ${grid.size}${this.editing ? ' : saisie de l\'énoncé' : ''}`)
  }

  gridClicked (e) {
    const index = this.cells.indexOf(e.target.closest('.tkz-grid > div'))
    if (index === -1) { return }
    this.#moveTo(index)
    this.emit('takuzuToggle', {index})
  }

  #moveTo (index) {
    if (index === this.cursor) { return }
    this.cells[this.cursor].classList.remove('tkz-cursor')
    this.cursor = index
    this.cells[index].classList.add('tkz-cursor')
  }

  // une touche du jeu : le curseur se montre, puis se déplace, ou la case du curseur change
  takuzuKeyDispatched ({move, value, toggle}) {
    this.elGrid.classList.add('tkz-keyboard')
    // le jeu au clavier : un bouton qui garde le focus (celui d'un menu de l'en-tête) prendrait la touche Espace
    if (document.activeElement !== null && document.activeElement !== document.body) { document.activeElement.blur() }
    if (move !== undefined) {
      const size = takuzuGame.shown.size
      const row = Math.min(size - 1, Math.max(0, Math.floor(this.cursor / size) + move[0]))
      const column = Math.min(size - 1, Math.max(0, this.cursor % size + move[1]))
      this.#moveTo(row * size + column)
    } else if (toggle) {
      this.emit('takuzuToggle', {index: this.cursor})
    } else if (value !== undefined) {
      this.emit('takuzuSet', {index: this.cursor, value})
    }
  }

  takuzuGridDispatched () { this.#build() }

  takuzuCellsDispatched ({cells}) {
    this.#clearFaults()
    for (const {index, value, mark} of cells) {
      const cell = this.cells[index]
      if (cell.getAttribute('value') !== value) {
        cell.setAttribute('value', value)
        cell.textContent = digit(value)
      }
      cell.classList.toggle('tkz-mark', mark)
    }
  }

  takuzuStateDispatched ({undoable, marked}) {
    this.elUndo.toggleAttribute('disabled', !undoable)
    this.elErase?.toggleAttribute('disabled', !marked)
  }

  takuzuTipAddedDispatched ({tip}) {
    if (this.editing) { return }
    const line = document.createElement('div')
    line.textContent = tip
    this.elTips.append(line)
    if (this.elTips.childElementCount > MAX_TIPS) { this.elTips.firstElementChild.remove() }
  }

  takuzuTipsClearedDispatched () { if (!this.editing) { this.elTips.textContent = '' } }

  // l'énoncé est validé : la partie commence, au chemin du jeu
  takuzuValidatedDispatched () { if (this.editing) { router.navigate(PLAY_PATH) } }

  // un énoncé collé est refusé : il attend dans la saisie
  takuzuEditRequestedDispatched () { if (!this.editing) { router.navigate(EDIT_PATH) } }

  // le résultat d'une vérification : les cases fautives sont soulignées jusqu'au coup suivant
  takuzuCheckedDispatched ({message, cells}) {
    this.#clearFaults()
    this.faults = cells
    for (const index of cells) { this.cells[index]?.classList.add('tkz-fault') }
    showAlert({title: 'Takuzu', message})
  }

  #clearFaults () {
    for (const index of this.faults) { this.cells[index]?.classList.remove('tkz-fault') }
    this.faults = []
  }

  takuzuMessageDispatched ({message}) { showAlert({title: 'Takuzu', message}) }

  // l'aide : une fenêtre modale à deux onglets, remplie à sa première ouverture
  gameHelpDispatched () {
    if (this.elHelp === null) {
      const tab = (value, label, icon, text) => `<rc-tab value="${value}" label="${label}" icon="${icon}"><div class="tkz-help">${markdownToHtml(text)}</div></rc-tab>`
      const help = document.createElement('div')
      this.elementInnerHTML(help, /* html */ `
        <rc-dialog id="takuzu-help" label="Takuzu : aide" closedby="any">
          <rc-tabs>
            ${tab('rules', 'Règle et conseils', 'graduationcap', TAKUZU_RULES)}
            ${tab('guide', "Mode d'emploi", 'bookopen', TAKUZU_GUIDE)}
          </rc-tabs>
          <footer><rc-text-button data-close="ok" default>Fermer</rc-text-button></footer>
        </rc-dialog>`)
      this.elHelp = help.firstElementChild
      this.element.append(this.elHelp)
    }
    this.elHelp.setAttribute('open', '')
  }
}
WComponent.define('game-takuzu', GameTakuzu)

/**
 * Le choix de la taille d'une nouvelle grille, dans le menu d'une action de l'en-tête du jeu « Takuzu » : un
 * bouton par taille (6, 8, 10, 12) ; un clic émet l'événement de l'attribut `event` avec la taille, et ferme le menu.
 *
 * ```html
 * <game-takuzu-size event="takuzuGenerate"></game-takuzu-size>
 * ```
 *
 * @attr {string} event - L'événement émis, avec `{size}` : `takuzuNew` ou `takuzuGenerate`.
 * @attr {string} [path] - Le chemin où aller ensuite (la saisie de l'énoncé, pour une grille vide).
 * @attr {string} [label] - Le texte au-dessus des boutons.
 */
export class GameTakuzuSize extends WComponent {
  attach () {
    const event = this.element.getAttribute('event')
    const path = this.element.getAttribute('path')
    const label = this.element.getAttribute('label') ?? 'Taille de la grille'
    const data = `data-event="${event}"${path === null ? '' : ` data-path="${path}"`}`
    this.innerHTML(`<span>${label}</span>` + TakuzuGrid.sizes.map(size =>
      `<rc-text-button ${data} data-param='{"size": ${size}}' data-close>${size} × ${size}</rc-text-button>`).join(''))
  }
}
WComponent.define('game-takuzu-size', GameTakuzuSize)
