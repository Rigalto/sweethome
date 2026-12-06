// tests/test-simu-conway.mjs — node tests/run.mjs Conway
// Le jeu de la vie (components/simu-components/simu-conway.mjs) : la grille torique, la règle, les motifs (format
// RLE), les réglages lus dans les items.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {Random} from 'ricochet/ricochet-utils.mjs'
import {LifeGrid, PATTERNS, CONWAY_ITEMS, CONWAY_SIZES, parseRle, conwaySettings, sizeForEngine} from '/components/simu-components/simu-conway.mjs'

// les cellules vivantes, triées, ramenées à leur coin haut gauche (la forme, sans la position)
const alive = grid => {
  const list = []
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) { if (grid.get(x, y)) { list.push([x, y]) } }
  }
  return list
}
const shape = cells => {
  const minX = Math.min(...cells.map(c => c[0]))
  const minY = Math.min(...cells.map(c => c[1]))
  return cells.map(([x, y]) => `${x - minX},${y - minY}`).sort().join(' ')
}
const withPattern = (key, size = 40) => {
  const grid = new LifeGrid(size, size)
  grid.place(PATTERNS[key])
  return grid
}
// la période d'un motif immobile : la première génération où la grille redevient la même
const period = (key, max = 40) => {
  const grid = withPattern(key)
  const start = grid.cells.join('')
  for (let k = 1; k <= max; k++) {
    grid.step()
    if (grid.cells.join('') === start) { return k }
  }
  return 0
}

describe('Conway — la grille', () => {
  const grid = new LifeGrid(8, 6)
  assert('vide au départ', grid.population === 0 && grid.cells.length === 48)
  grid.set(0, 0, true)
  grid.toggle(-1, -1)
  assert('torique : (-1, -1) est (7, 5)', grid.get(7, 5) === 1 && grid.index(-1, -1) === 47 && grid.population === 2)
  grid.toggle(7, 5)
  assert('inverser', grid.get(7, 5) === 0 && grid.population === 1)
  grid.clear()
  assert('effacer', grid.population === 0 && grid.cells.every(c => c === 0))
  const big = new LifeGrid(100, 100)
  big.randomize(0.3, new Random(1))
  assert('le remplissage (30 %)', big.population > 2700 && big.population < 3300 && big.count() === big.population)
  const blinker = new LifeGrid(5, 5)
  blinker.place(PATTERNS.blinker)
  assert('un motif centré', blinker.get(1, 2) && blinker.get(2, 2) && blinker.get(3, 2) && blinker.population === 3)
  blinker.step()
  assert('la règle : le clignotant tourne', blinker.get(2, 1) && blinker.get(2, 2) && blinker.get(2, 3) && blinker.population === 3)
  const corner = new LifeGrid(6, 6)
  corner.place(PATTERNS.blinker, -1, 0) // à cheval sur le bord gauche
  corner.step(2)
  assert('à travers le bord', corner.get(5, 0) && corner.get(0, 0) && corner.get(1, 0) && corner.population === 3)
})

describe('Conway — les motifs', () => {
  const glider = parseRle('bo$2bo$3o!')
  assert('lecture RLE', glider.width === 3 && glider.height === 3 && glider.cells.length === 5)
  assert('lecture RLE : nombres et lignes vides', parseRle('2b3o2$o!').height === 3 && parseRle('2b3o2$o!').width === 5)
  assert('tailles', PATTERNS.gosper.width === 36 && PATTERNS.gosper.height === 9 && PATTERNS.pulsar.width === 13 && PATTERNS.pulsar.height === 13)
  for (const key of ['block', 'beehive', 'loaf']) { assert(`stable : ${key}`, period(key) === 1) }
  for (const [key, p] of [['blinker', 2], ['toad', 2], ['beacon', 2], ['pulsar', 3], ['pentadecathlon', 15]]) {
    assert(`oscillateur : ${key}, période ${p}`, period(key) === p)
  }
  const g = withPattern('glider')
  const before = alive(g)
  g.step(4)
  const after = alive(g)
  assert('le planeur : même forme, une case en diagonale', shape(before) === shape(after) &&
    after[0][0] - before[0][0] === 1 && after[0][1] - before[0][1] === 1)
  const torus = new LifeGrid(16, 16)
  torus.place(PATTERNS.glider)
  const start = torus.cells.join('')
  torus.step(64)
  assert('le planeur fait le tour du tore en 64 générations', torus.cells.join('') === start)
  const l = withPattern('lwss')
  const lBefore = alive(l)
  l.step(4)
  const lAfter = alive(l)
  const dx = Math.min(...lAfter.map(c => c[0])) - Math.min(...lBefore.map(c => c[0]))
  assert('le vaisseau léger : même forme, deux cases', shape(lBefore) === shape(lAfter) && Math.abs(dx) === 2)
  const gun = new LifeGrid(120, 60)
  gun.place(PATTERNS.gosper, 2, 2)
  const gunStart = gun.population
  gun.step(120)
  assert('le canon : des planeurs (5 cellules) en plus', gun.population > gunStart + 10 && (gun.population - gunStart) % 5 === 0)
  const diehard = withPattern('diehard', 80)
  diehard.step(129)
  const late = diehard.population
  diehard.step(1)
  assert('diehard : vivant à 129, mort à 130', late > 0 && diehard.population === 0)
})

describe('Conway — les réglages', () => {
  const initial = conwaySettings()
  assert('par défaut', initial.size.value === '64x64' && initial.rate === 0.35 && initial.speed === 30 &&
    initial.engine === 'gpu' && initial.pattern === PATTERNS.glider)
  const s = conwaySettings({[CONWAY_ITEMS.size]: '64x128', [CONWAY_ITEMS.rate]: '200', [CONWAY_ITEMS.speed]: '7',
    [CONWAY_ITEMS.engine]: 'cpu', [CONWAY_ITEMS.pattern]: 'gosper'})
  assert('lus et bornés', s.size.width === 128 && s.size.height === 64 && s.rate === 0.95 && s.speed === 30 &&
    s.engine === 'cpu' && s.pattern === PATTERNS.gosper)
  const big = CONWAY_SIZES.find(size => size.value === '512x512')
  assert('512 × 512 : carte graphique seulement', sizeForEngine(big, 'gpu') === big && sizeForEngine(big, 'cpu').value === '64x64')
})
