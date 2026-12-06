// tests/test-421.mjs — node tests/run.mjs 421
// Le modèle du jeu de 421 (components/game-components/game-421.mjs) : suites 4-2-1 dans les quatre directions et les
// deux sens, propositions, fin de partie, tirage.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {findLines, DiceGrid, DICE_SIZE, MIN_LINES} from '/components/game-components/game-421.mjs'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
// une grille 7 × 7 de 2 (aucune suite), où l'on pose des dés : {case: valeur}
const gridOf = dice => {
  const values = new Array(DICE_SIZE * DICE_SIZE).fill(2)
  for (const [index, value] of Object.entries(dice)) { values[index] = value }
  return values
}
const at = (row, column) => row * DICE_SIZE + column

describe('421 — suites', () => {
  assert('aucune suite', findLines(gridOf({})).length === 0)
  assert('horizontale 4-2-1', same(findLines(gridOf({[at(0, 0)]: 4, [at(0, 2)]: 1})), [{start: at(0, 0), middle: at(0, 1), end: at(0, 2)}]))
  assert('horizontale 1-2-4 : du 4 au 1', same(findLines(gridOf({[at(3, 4)]: 1, [at(3, 6)]: 4})), [{start: at(3, 6), middle: at(3, 5), end: at(3, 4)}]))
  assert('verticale', same(findLines(gridOf({[at(1, 3)]: 4, [at(3, 3)]: 1})), [{start: at(1, 3), middle: at(2, 3), end: at(3, 3)}]))
  assert('diagonale descendante', same(findLines(gridOf({[at(4, 4)]: 4, [at(6, 6)]: 1})), [{start: at(4, 4), middle: at(5, 5), end: at(6, 6)}]))
  assert('diagonale montante', same(findLines(gridOf({[at(6, 0)]: 4, [at(4, 2)]: 1})), [{start: at(6, 0), middle: at(5, 1), end: at(4, 2)}]))
  assert('pas de suite à travers le bord', findLines(gridOf({[at(0, 6)]: 4, [at(1, 1)]: 1})).length === 0)
  const star = findLines(gridOf({[at(3, 3)]: 4, [at(1, 3)]: 1, [at(5, 3)]: 1, [at(3, 1)]: 1, [at(3, 5)]: 1, [at(1, 1)]: 1, [at(5, 5)]: 1, [at(1, 5)]: 1, [at(5, 1)]: 1}))
  assert('un 4 au centre de huit suites', star.length === 8 && star.every(line => line.start === at(3, 3)))
  assert('le milieu doit être un 2', findLines(gridOf({[at(0, 0)]: 4, [at(0, 1)]: 4, [at(0, 2)]: 1})).length === 0)
})

describe('421 — propositions et fin de partie', () => {
  const grid = new DiceGrid()
  assert('reprise d\'une grille', grid.load(gridOf({[at(0, 0)]: 4, [at(0, 2)]: 1, [at(2, 0)]: 1, [at(6, 6)]: 1})))
  assert('deux suites à trouver', grid.lines.length === 2 && grid.remaining === 2 && !grid.won)
  assert('premier dé qui n\'est pas un 4', same(grid.propose(at(0, 2), at(0, 0)), {ok: false, reason: 'not-four'}))
  assert('second dé qui n\'est pas un 1', same(grid.propose(at(0, 0), at(0, 1)), {ok: false, reason: 'not-one'}))
  assert('un 4 et un 1 sans suite entre eux', same(grid.propose(at(0, 0), at(6, 6)), {ok: false, reason: 'no-line'}))
  const first = grid.propose(at(0, 0), at(0, 2))
  assert('suite trouvée', first.ok && first.line.middle === at(0, 1) && grid.remaining === 1)
  assert('suite déjà trouvée', grid.propose(at(0, 0), at(0, 2)).reason === 'already' && grid.remaining === 1)
  assert('les suites trouvées', same(grid.foundLines, [first.line]))
  grid.propose(at(0, 0), at(2, 0))
  assert('toutes trouvées : gagné', grid.won && grid.remaining === 0)
  assert('reprise avec les suites trouvées', new DiceGrid().load(grid.values, grid.foundLines) && new DiceGrid().load(grid.values, [{start: at(0, 0), end: at(0, 2)}]))
  assert('reprise refusée : valeurs ou suites qui ne conviennent pas', !grid.load([4, 2, 1]) && !grid.load(gridOf({0: 3})) &&
    !new DiceGrid().load(gridOf({}), [{start: 0, end: 2}]))
})

describe('421 — tirage', () => {
  const grid = new DiceGrid()
  random.seed(3)
  grid.generate()
  const first = grid.values.join('')
  assert(`au moins ${MIN_LINES} suites, aucune trouvée`, grid.lines.length >= MIN_LINES && grid.remaining === grid.lines.length)
  assert('des dés de 4, 2 et 1', grid.values.length === 49 && grid.values.every(v => [4, 2, 1].includes(v)))
  random.seed(3)
  grid.generate()
  assert('même graine, même grille', grid.values.join('') === first)
  let min = Infinity
  for (let i = 0; i < 200; i++) {
    grid.generate()
    min = Math.min(min, grid.lines.length)
  }
  assert(`200 tirages : jamais moins de ${MIN_LINES} suites`, min >= MIN_LINES)
  grid.generate(12)
  assert('un minimum plus élevé est respecté', grid.lines.length >= 12)
})
