// tests/test-takuzu.mjs — node tests/run.mjs Takuzu
// Le modèle du takuzu (components/game-components/game-takuzu.mjs) : cases, règles, indices, résolution,
// génération.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {TakuzuGrid} from '/components/game-components/game-takuzu.mjs'

// une grille 6 × 6 complète et valide
const SOLUTION = '001011' + '001101' + '110010' + '010011' + '101100' + '110100'
const gridOf = text => {
  const grid = new TakuzuGrid()
  assert(`grille de test lue : ${text.slice(0, 12)}…`, grid.unserialize(text))
  return grid
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
// la ligne r et la colonne c remplacées par une chaîne
const withRow = (text, size, r, row) => text.slice(0, r * size) + row + text.slice((r + 1) * size)

describe('Takuzu — cases', () => {
  const grid = new TakuzuGrid()
  assert('8 × 8 vide au départ', grid.size === 8 && grid.serialize() === '-'.repeat(64))
  assert('tailles possibles', grid.isValidSize(6) && grid.isValidSize(12) && !grid.isValidSize(7) && !grid.isValidSize(14) && !grid.isValidSize(4))
  grid.init(6)
  assert('init change la taille', grid.size === 6 && grid.serialize().length === 36)
  grid.toggleIndex(0)
  assert('clic : vide → 0', grid.getIndex(0) === '0')
  grid.toggleIndex(0)
  assert('clic : 0 → 1', grid.getIndex(0) === '1')
  grid.toggleIndex(0)
  assert('clic : 1 → vide', grid.getIndex(0) === '-')
  grid.setIndex('1', 0)
  grid.setIndex('0', 1)
  grid.lock()
  assert('verrouillage : 0 → A, 1 → B', grid.getIndex(0) === 'B' && grid.getIndex(1) === 'A')
  grid.toggleIndex(0)
  assert('clic sans effet sur une case verrouillée', grid.getIndex(0) === 'B')
  grid.unlock()
  assert('déverrouillage', grid.getIndex(0) === '1' && grid.getIndex(1) === '0')
  assert('cases vides et remplies', same(grid.getFullCells(), [0, 1]) && grid.getEmptyCells().length === 34)
  grid.clear()
  assert('clear garde la taille', grid.size === 6 && grid.getFullCells().length === 0)
})

describe('Takuzu — lecture et écriture', () => {
  const grid = new TakuzuGrid()
  assert('lecture d\'une 6 × 6', grid.unserialize(SOLUTION) && grid.size === 6 && grid.serialize() === SOLUTION)
  assert('longueur incorrecte refusée, grille inchangée', !grid.unserialize('0101') && grid.serialize() === SOLUTION)
  assert('taille impaire refusée', !grid.unserialize('-'.repeat(49)))
  assert('lettre inconnue refusée', !grid.unserialize('x'.repeat(36)))
  assert('lecture d\'une 12 × 12', grid.unserialize('-'.repeat(144)) && grid.size === 12)
})

describe('Takuzu — énoncé', () => {
  const grid = gridOf('AB01--' + '-'.repeat(30))
  assert('énoncé : les chiffres de départ seuls', grid.statement() === '01' + '-'.repeat(34))
  assert('lecture : . pour une case vide, blancs ignorés', TakuzuGrid.readStatement('01..--\n' + '-'.repeat(30)) === '01----' + '-'.repeat(30))
  assert('lecture : A et B refusés', TakuzuGrid.readStatement('AB' + '-'.repeat(34)) === null)
  assert('lecture : longueur incorrecte refusée', TakuzuGrid.readStatement('0101') === null)
  assert('écriture : une ligne de texte par ligne', TakuzuGrid.writeStatement('01' + '-'.repeat(34)) === '01----\n' + '------\n'.repeat(4) + '------')
  assert('solvable : la solution privée d\'un chiffre', gridOf('-' + SOLUTION.slice(1)).solvable() && !gridOf('-'.repeat(36)).solvable())
})

describe('Takuzu — règles', () => {
  assert('grille complète valide', same(gridOf(SOLUTION).validate(), {ok: true, complete: true, message: 'Grille valide.', cells: []}))
  const empty = gridOf('-'.repeat(36)).validate()
  assert('grille vide valide et incomplète', empty.ok && !empty.complete && empty.message === 'Grille valide, mais incomplète.')
  const triple = gridOf(withRow('-'.repeat(36), 6, 1, '-111--')).validate()
  assert('trois 1 consécutifs dans une ligne', !triple.ok && triple.message === "La ligne 2 a plus de deux '1' consécutifs." && same(triple.cells, [7, 8, 9]))
  const column = gridOf('0-----0-----0-----' + '-'.repeat(18)).validate()
  assert('trois 0 consécutifs dans une colonne', !column.ok && column.message === "La colonne 1 a plus de deux '0' consécutifs." && same(column.cells, [0, 6, 12]))
  const locked = gridOf('AB----A-----A-----' + '-'.repeat(18)).validate()
  assert('les chiffres verrouillés comptent', !locked.ok && same(locked.cells, [0, 6, 12]))
  const unbalanced = gridOf(withRow('-'.repeat(36), 6, 0, '011011')).validate()
  assert('ligne complète déséquilibrée', !unbalanced.ok && unbalanced.message === "La ligne 1 n'a pas le même nombre de '0' et de '1'." && same(unbalanced.cells, [0, 1, 2, 3, 4, 5]))
  const tooMany = gridOf(withRow('-'.repeat(36), 6, 0, '1-1-1-')).validate().ok && gridOf(withRow('-'.repeat(36), 6, 0, '1-1-11')).validate().ok
  assert('ligne incomplète avec trop de 1', !tooMany)
  const twin = gridOf(withRow(withRow('-'.repeat(36), 6, 0, '001011'), 6, 3, '001011')).validate()
  assert('deux lignes identiques', !twin.ok && twin.message === 'Deux lignes sont identiques (1 et 4).' && twin.cells.length === 12)
  assert('check et quickCheck', gridOf(SOLUTION).check() === 'Grille valide.' && !gridOf(withRow('-'.repeat(36), 6, 1, '-111--')).quickCheck())
})

describe('Takuzu — indices', () => {
  const tips = text => gridOf(text).hints()
  const one = (text, index, value) => tips(text).some(h => same(h.index, index) && h.value === value)
  assert('-11 : la case vide prend un 0', one(withRow('-'.repeat(36), 6, 0, '-11---'), [0], '0'))
  assert('1-1 : la case du milieu prend un 0', one(withRow('-'.repeat(36), 6, 0, '1-1---'), [1], '0'))
  assert('00- : la case vide prend un 1', one(withRow('-'.repeat(36), 6, 0, '00----'), [2], '1'))
  assert('dans une colonne', one('1-----1-----' + '-'.repeat(24), [12], '0'))
  assert('tous les 0 présents : les vides prennent un 1', one(withRow('-'.repeat(36), 6, 0, '0-0-0-'), [1, 3, 5], '1'))
  assert('tous les 1 présents : les vides prennent un 0', one(withRow('-'.repeat(36), 6, 0, '-11-1-'), [0, 3, 5], '0'))
  const last = tips(withRow('-'.repeat(36), 6, 0, '00----')).find(h => h.tips.startsWith("Poser un '0'"))
  assert('dernier 0 : interdit là où il ferait 111', last !== undefined && same(last.index, [2, 5]) && last.value === '1')
  const solution = gridOf(SOLUTION)
  assert('grille complète : aucun indice', solution.hints().length === 0)
  // deux lignes identiques, avec des chiffres verrouillés (bug corrigé : les A/B n'étaient pas lus comme 0/1)
  const twin = withRow(withRow('-'.repeat(36), 6, 0, 'AABABB'), 6, 3, '001-1-')
  const hint = tips(twin).find(h => h.index1 !== undefined)
  assert('deux lignes identiques, chiffres verrouillés', hint !== undefined && hint.index1 === 21 && hint.value1 === '1' && hint.index2 === 23 && hint.value2 === '0')
  assert('deux lignes identiques : la règle nomme les lignes à partir de 1', hint?.tips === 'La ligne 4 ne doit pas reproduire la ligne 1 (deux lignes identiques)')
})

describe('Takuzu — résolution', () => {
  random.seed(1)
  // la solution, privée de chiffres que les règles permettent de retrouver
  const grid = gridOf(SOLUTION)
  grid.generatePhaseC()
  const puzzle = grid.serialize()
  assert('des chiffres ont été retirés', puzzle.includes('-'))
  grid.solve()
  assert('la résolution retrouve la solution', grid.serialize().replaceAll('A', '0').replaceAll('B', '1') === SOLUTION)
  // grille minimale : chaque chiffre restant est nécessaire
  let minimal = true
  for (let i = 0; i < puzzle.length; i++) {
    if (puzzle[i] === '-') { continue }
    const less = gridOf(puzzle.slice(0, i) + '-' + puzzle.slice(i + 1))
    less.solve()
    if (!less.serialize().includes('-') && less.quickCheck()) { minimal = false }
  }
  assert('phase C : aucun chiffre ne peut plus être retiré', minimal)
})

describe('Takuzu — génération', () => {
  for (const size of [6, 8, 10, 12]) {
    random.seed(size * 7)
    const grid = new TakuzuGrid()
    const start = performance.now()
    const ok = grid.generate(size)
    const time = Math.round(performance.now() - start)
    const text = grid.serialize()
    assert(`${size} × ${size} générée en ${time} ms`, ok && text.length === size * size)
    assert(`${size} × ${size} : seulement des cases vides et verrouillées`, /^[-AB]+$/.test(text) && text.includes('-'))
    grid.solve()
    const result = grid.validate()
    assert(`${size} × ${size} : résolue par déduction, valide et complète`, result.ok && result.complete)
  }
  const a = new TakuzuGrid()
  const b = new TakuzuGrid()
  random.seed(42)
  a.generate(8)
  random.seed(42)
  b.generate(8)
  assert('même graine, même grille', a.serialize() === b.serialize())
})
