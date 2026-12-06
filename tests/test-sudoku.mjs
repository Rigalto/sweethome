// tests/test-sudoku.mjs — node tests/run.mjs Sudoku
// Le sudoku (components/game-components/game-sudoku.mjs) : la géométrie, le modèle (énoncé, chiffres, notes nettoyées
// automatiquement, couleurs, conflits), le résolveur (chaque technique sur un cas qui l'exige) et le générateur
// (niveau atteint, solution unique).

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {SUDOKU_UNITS, SUDOKU_PEERS, SUDOKU_TECHNIQUES, SUDOKU_LEVELS, SudokuBoard, SudokuSolver, sudokuExplain, sudokuGenerator, sudokuGenerate, sudokuPosition}
  from '/components/game-components/game-sudoku.mjs'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const at = (row, column) => row * 9 + column
const ALL = 0x1ff
const bit = d => 1 << (d - 1)
// une grille facile (chiffres cachés seulement) et sa solution
const EASY = '530070000600195000098000060800060003400803001700020006060000280000419005000080079'
const EASY_SOLUTION = '534678912672195348198342567859761423426853791713924856961537284287419635345286179'
// une grille qui demande un X-Wing
const XWING = '100000569492056108056109240009640801064010000218035604040500016905061402621000005'

describe('Sudoku — géométrie', () => {
  assert('27 unités de 9 cases, chaque case dans 3 unités', SUDOKU_UNITS.length === 27 && SUDOKU_UNITS.every(u => u.length === 9 && new Set(u).size === 9) &&
    Array.from({length: 81}, (_, c) => SUDOKU_UNITS.filter(u => u.includes(c)).length).every(n => n === 3))
  assert('20 voisines par case, réciproques', SUDOKU_PEERS.every((peers, c) => peers.length === 20 && !peers.includes(c) && peers.every(p => SUDOKU_PEERS[p].includes(c))))
  assert('carré 8 : les cases 60 à 80 du coin', same(SUDOKU_UNITS[26], [60, 61, 62, 69, 70, 71, 78, 79, 80]) && same(sudokuPosition(40), {row: 4, column: 4, box: 4}))
})

describe('Sudoku — modèle : énoncé et chiffres', () => {
  const b = new SudokuBoard()
  assert('énoncé chargé ; « . » accepté', b.load(EASY.replace(/0/g, '.')) && b.statement === EASY && b.value(0) === 5 && b.isGiven(0) && !b.isGiven(2))
  assert('énoncé illisible : refusé', !b.load('123') && !b.load('x'.repeat(81)) && b.statement === EASY)
  assert('une case de l\'énoncé ne change pas', b.place(0, 1).length === 0 && b.erase(0).length === 0 && b.clearCell(0).length === 0 && b.value(0) === 5)
  assert('poser un chiffre', same(b.place(2, 4), [2]) && b.value(2) === 4 && !b.isGiven(2))
  assert('le même chiffre : rien', b.place(2, 4).length === 0)
  assert('valeurs : énoncé et joueur', b.values[2] === '4' && b.values.length === 81)
  assert('effacer', same(b.erase(2), [2]) && b.value(2) === 0 && b.erase(2).length === 0)
  assert('valeurs refusées', b.place(2, 0).length === 0 && b.place(2, 10).length === 0 && b.place(81, 1).length === 0 && b.place(-1, 1).length === 0)
  b.place(2, 4)
  b.place(5, 4)
  assert('conflit : le 4 répété dans la ligne', same([...b.conflicts()].sort((x, y) => x - y), [2, 5]))
  b.erase(5)
  assert('sans conflit', b.conflicts().size === 0)
  const counts = b.counts()
  assert('compte des chiffres', counts[5] === 3 && counts[4] === 3 && counts.reduce((s, n) => s + n) === 81)
  const full = new SudokuBoard()
  full.load(EASY)
  for (let c = 0; c < 81; c++) { if (!full.isGiven(c)) { full.place(c, Number(EASY_SOLUTION[c])) } }
  assert('grille pleine et juste : résolue', full.complete && full.solved)
  full.place(2, 2)
  assert('pleine avec un conflit : pas résolue', full.complete && !full.solved)
})

describe('Sudoku — modèle : notes et nettoyage', () => {
  const b = new SudokuBoard()
  b.load('0'.repeat(81))
  assert('une note', same(b.toggleNote(1, 5), [1]) && same(b.notesOf(1), [5]))
  b.toggleNote(1, 7)
  b.toggleNote(10, 5) // carré 0
  b.toggleNote(72, 5) // colonne 0
  b.toggleNote(80, 5) // ni ligne, ni colonne, ni carré de la case 0
  let changed = b.place(0, 5)
  assert('poser le 5 : retiré des notes des voisines', same(changed, [0, 1, 10, 72]) && same(b.notesOf(1), [7]) && b.notesOf(10).length === 0 && same(b.notesOf(80), [5]))
  assert('pas de note sur une case pleine', b.toggleNote(0, 3).length === 0)
  changed = b.erase(0)
  assert('l\'effacer : les notes reviennent', same(changed, [0, 1, 10, 72]) && same(b.notesOf(1), [5, 7]) && same(b.notesOf(10), [5]))
  // un autre 5 voit encore la case 72 : sa note ne revient pas
  b.place(0, 5)
  b.place(76, 5) // ligne 8, voit la case 72
  b.erase(0)
  assert('une voisine qui voit encore le chiffre ailleurs : sa note ne revient pas', same(b.notesOf(1), [5, 7]) && b.notesOf(72).length === 0)
  b.erase(76)
  b.toggleNote(1, 6)
  b.place(0, 5)
  changed = b.place(0, 6)
  assert('changer de chiffre : les notes du 5 reviennent, celles du 6 partent', same(b.notesOf(1), [5, 7]) && changed.includes(1))
  b.toggleNote(0, 9)
  assert('les notes de la case restent sous son chiffre', b.notesOf(0).length === 0)
  b.erase(0)
  b.toggleNote(0, 9)
  b.place(0, 2)
  b.erase(0)
  assert('… et réapparaissent quand on l\'efface', same(b.notesOf(0), [9]))
  assert('setNotes', same(b.setNotes(0, [1, 3]), [0]) && same(b.notesOf(0), [1, 3]) && b.setNotes(0, [1, 3]).length === 0)
  assert('vider une case : chiffre et notes', b.clearCell(0).includes(0) && b.notesOf(0).length === 0)
})

describe('Sudoku — modèle : couleurs, garder et reprendre', () => {
  const b = new SudokuBoard()
  b.load(EASY)
  assert('une couleur, couche à part (même sur l\'énoncé)', same(b.setColor(0, 3), [0]) && b.colors[0] === 3 && b.value(0) === 5 && b.setColor(0, 3).length === 0 && b.setColor(0, 12).length === 0)
  b.toggleNote(6, 4)
  b.place(2, 4)
  b.toggleNote(6, 2)
  const saved = b.serialize()
  const again = new SudokuBoard()
  assert('reprendre : tout revient', again.restore(saved) && same(again.serialize(), saved) && again.value(2) === 4 && again.colors[0] === 3)
  again.erase(2)
  assert('… y compris le nettoyage mémorisé : la note 4 revient', same(again.notesOf(6), [2, 4]))
  const refused = [{...saved, givens: 'x'}, {...saved, notes: [1]}, {...saved, digits: '5' + saved.digits.slice(1)}, {...saved, notes: saved.notes.map(() => 9999)}, {}]
  assert('grilles refusées : rien ne change', refused.every(data => !again.restore(data)) && again.value(2) === 0)
})

// un résolveur sur une grille vide, avec des candidats choisis (les notes)
const crafted = edit => {
  const notes = new Array(81).fill(ALL)
  edit(notes)
  return new SudokuSolver('0'.repeat(81), notes)
}

describe('Sudoku — résolveur : les techniques', () => {
  assert('8 techniques, 3 niveaux, dans l\'ordre', SUDOKU_TECHNIQUES.map(t => t.id).join() === 'hs,ns,pp,br,np,hp,nt,xw' && same(SUDOKU_LEVELS, ['easy', 'medium', 'hard']))
  let solver = new SudokuSolver(EASY)
  let step = solver.next()
  assert('chiffre caché (hs) : une place dans une unité', step.technique === 'hs' && step.place !== null && step.eliminate.length === 0)
  solver = crafted(n => { n[0] = bit(4) })
  step = solver.next()
  assert('dernière possibilité (ns)', step.technique === 'ns' && same(step.place, {cell: 0, digit: 4}))
  // paire pointante : dans le carré 0, le 1 n'est que sur la ligne 0 (cases 0 et 1)
  solver = crafted(n => { for (const c of [9, 10, 11, 18, 19, 20, 2]) { n[c] = ALL & ~bit(1) } })
  step = solver.next()
  assert('paire pointante (pp) : le 1 retiré du reste de la ligne 0', step.technique === 'pp' && step.unit === 18 && same(step.cells, [0, 1]) &&
    same(step.eliminate.map(e => e.cell), [3, 4, 5, 6, 7, 8]))
  // réduction par le carré : dans la ligne 0, le 1 n'est que dans le carré 0
  solver = crafted(n => { for (const c of [2, 3, 4, 5, 6, 7, 8]) { n[c] = ALL & ~bit(1) } })
  step = solver.next()
  assert('réduction par le carré (br) : le 1 retiré du reste du carré 0', step.technique === 'br' && step.unit === 0 &&
    same(step.eliminate.map(e => e.cell), [9, 10, 11, 18, 19, 20]))
  // paire nue : les cases 0 et 1 ne peuvent recevoir que 1 et 2
  solver = crafted(n => { n[0] = bit(1) | bit(2); n[1] = bit(1) | bit(2) })
  step = solver.next()
  assert('paire nue (np) : 1 et 2 retirés des autres cases de la ligne', step.technique === 'np' && step.unit === 0 && same(step.digits, [1, 2]) && step.eliminate.length === 14)
  // paire cachée : dans la ligne 0, 1 et 2 ne vont que dans les cases 0 et 3
  solver = crafted(n => { for (const c of [1, 2, 4, 5, 6, 7, 8]) { n[c] = ALL & ~bit(1) & ~bit(2) } })
  step = solver.next()
  assert('paire cachée (hp) : les cases 0 et 3 perdent leurs autres candidats', step.technique === 'hp' && same(step.cells, [0, 3]) && step.eliminate.length === 14 &&
    step.eliminate.every(e => e.digit > 2))
  // triplet nu : {1,2} {2,3} {1,3} dans les cases 0 à 2
  solver = crafted(n => { n[0] = bit(1) | bit(2); n[1] = bit(2) | bit(3); n[2] = bit(1) | bit(3) })
  step = solver.next()
  assert('triplet nu (nt) : 1, 2, 3 retirés du reste de la ligne', step.technique === 'nt' && same(step.digits, [1, 2, 3]) && step.eliminate.length === 18)
  // X-Wing : le 1 n'a que deux places dans les lignes 0 et 4, colonnes 2 et 6
  solver = crafted(n => { for (const r of [0, 4]) { for (let c = 0; c < 9; c++) { if (c !== 2 && c !== 6) { n[at(r, c)] = ALL & ~bit(1) } } } })
  step = solver.next()
  assert('X-Wing (xw) : le 1 retiré du reste des colonnes 2 et 6', step.technique === 'xw' && same(step.cells, [2, 6, 38, 42]) && step.eliminate.length === 14 &&
    step.eliminate.every(e => e.digit === 1 && (e.cell % 9 === 2 || e.cell % 9 === 6)))
  assert('chaque étape a son explication', ['hs', 'ns', 'pp', 'br', 'np', 'hp', 'nt', 'xw'].every(technique =>
    sudokuExplain({technique, unit: 0, digits: [1, 2], cells: [0], place: {cell: 0, digit: 1}, eliminate: []}).length > 20))
})

describe('Sudoku — résolveur : grilles entières', () => {
  let result = new SudokuSolver(EASY).solve()
  assert('grille facile : résolue, la bonne solution, niveau facile', result.solved && result.values === EASY_SOLUTION && result.level === 'easy')
  result = new SudokuSolver(XWING).solve()
  assert('grille à X-Wing : résolue, niveau difficile', result.solved && result.level === 'hard' && result.steps.some(s => s.technique === 'xw'))
  result = new SudokuSolver('55' + '0'.repeat(79)).solve()
  assert('grille contradictoire : pas valide', !result.valid && !result.solved)
  result = new SudokuSolver('0'.repeat(81)).solve()
  assert('grille vide : pas résolue (plusieurs solutions)', !result.solved && result.valid)
  const solver = new SudokuSolver(EASY)
  const step = solver.next()
  solver.apply(step)
  assert('apply : le chiffre posé', solver.values[step.place.cell] === step.place.digit)
})

describe('Sudoku — générateur', () => {
  let ok = true
  const seen = {}
  for (const level of SUDOKU_LEVELS) {
    for (let seed = 1; seed <= 4; seed++) {
      random.seed(seed)
      const g = sudokuGenerate(level)
      const check = new SudokuSolver(g.statement).solve()
      seen[level] = [...(seen[level] ?? []), g.givens]
      if (!g.exact || g.level !== level || !check.solved || check.values !== g.solution || check.level !== level ||
        [...g.statement].some((c, i) => c !== '0' && c !== g.solution[i])) { ok = false }
    }
  }
  assert('4 grilles par niveau : le niveau visé, résolubles sans deviner (solution unique), énoncé conforme à la solution', ok)
  assert('entre 20 et 35 chiffres', Object.values(seen).flat().every(n => n >= 20 && n <= 35))
  random.seed(2)
  const generator = sudokuGenerator('easy')
  const first = generator.next()
  assert('par petits pas : chaque pas rend son avancement', !first.done && first.value.attempt === 1 && Number.isInteger(first.value.removed))
  let count = 1
  let state = first
  while (!state.done) {
    state = generator.next()
    count++
  }
  assert('… 81 pas par tentative, puis la grille', count >= 82 && state.value.exact)
  random.seed(1)
  const capped = sudokuGenerate('hard', {attempts: 1})
  assert('nombre de tentatives limité : la grille la plus proche, signalée', typeof capped.statement === 'string' && (capped.exact || capped.level !== 'hard'))
})
