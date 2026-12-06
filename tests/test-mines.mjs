// tests/test-mines.mjs — node tests/run.mjs Mines
// Le modèle du démineur (components/game-components/game-mines.mjs) : tirage des bombes au premier coup, cascade,
// drapeaux, ouverture rapide, victoire et défaite, grille gardée et reprise.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {MinesGrid} from '/components/game-components/game-mines.mjs'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const sorted = changed => [...changed].sort((a, b) => a.index - b.index)
// une grille 5 × 5 aux bombes connues : (1, 1) et (3, 4)
//   . . . . .
//   . B . . .
//   . . . . .
//   . . . . B
//   . . . . .
const W = 5
const at = (row, column) => row * W + column
const MINES = [at(1, 1), at(3, 4)]
const known = (extra = {}) => {
  const grid = new MinesGrid()
  grid.load({width: W, height: W, mines: MINES, ...extra})
  return grid
}
const values = grid => Array.from({length: grid.size}, (_, index) => grid.value(index))

describe('Mines — grille neuve', () => {
  const grid = new MinesGrid()
  assert('par défaut : 9 × 9, 10 bombes, prête', grid.width === 9 && grid.height === 9 && grid.bombs === 10 && grid.state === 'ready')
  assert('toutes les cases cachées, pas de drapeau', values(grid).every(v => v === '-') && grid.flags === 0 && grid.remaining === 10)
  assert('voisines : coin 3, bord 5, milieu 8', grid.around[0].length === 3 && grid.around[4].length === 5 && grid.around[40].length === 8)
  assert('valeurs refusées : la grille ne change pas', !grid.init(0, 9, 10) && !grid.init(9, 9, 0) && !grid.init(9, 9, 81) && !grid.init(9.5, 9, 10) && grid.width === 9)
  assert('init : une autre taille', grid.init(30, 16, 99) && grid.size === 480 && grid.bombs === 99 && grid.state === 'ready')
})

describe('Mines — tirage au premier coup', () => {
  random.seed(3)
  const grid = new MinesGrid(9, 9, 10)
  const changed = grid.reveal(40)
  const mines = [...grid.mines].reduce((n, v) => n + v, 0)
  assert('le premier coup tire les bombes : la partie commence', grid.state === 'playing' && mines === 10)
  assert('ni sous la case ni autour', grid.mines[40] === 0 && grid.around[40].every(i => grid.mines[i] === 0))
  assert('la case est un 0 : une zone s\'ouvre', grid.value(40) === 0 && changed.length > 1 && changed.some(c => c.index === 40 && c.value === 0))
  let ok = true
  for (let seed = 1; seed <= 40; seed++) {
    random.seed(seed)
    const expert = new MinesGrid(30, 16, 99)
    const first = random.int(0, expert.size - 1)
    expert.reveal(first)
    const count = [...expert.mines].reduce((n, v) => n + v, 0)
    if (count !== 99 || expert.mines[first] === 1 || expert.around[first].some(i => expert.mines[i] === 1)) { ok = false }
  }
  assert('40 tirages 30 × 16 : 99 bombes exactement, jamais autour du premier coup', ok)
  random.seed(4)
  const tight = new MinesGrid(3, 3, 8)
  const won = tight.reveal(4)
  assert('pas assez de place autour : seulement pas sous la case ; gagnée d\'un coup', tight.value(4) === 8 && tight.state === 'won')
  assert('gagnée : les bombes reçoivent un drapeau', tight.flags === 8 && won.filter(c => c.value === 'F').length === 8)
})

describe('Mines — dévoiler', () => {
  const grid = known()
  assert('grille connue : en cours, nombres voisins', grid.state === 'playing' && grid.counts[at(0, 0)] === 1 && grid.counts[at(2, 2)] === 1 && grid.counts[at(2, 4)] === 1 && grid.counts[at(4, 0)] === 0)
  let changed = grid.reveal(at(0, 0))
  assert('un chiffre : seulement sa case', same(changed, [{index: at(0, 0), value: 1}]) && grid.revealedCount === 1)
  assert('déjà dévoilée : rien', grid.reveal(at(0, 0)).length === 0)
  assert('hors de la grille : rien', grid.reveal(-1).length === 0 && grid.reveal(25).length === 0 && grid.reveal(1.5).length === 0)
  grid.toggleFlag(at(3, 3))
  changed = grid.reveal(at(4, 0))
  assert('un 0 : la cascade dévoile la zone et ses bords', changed.length === 11 && grid.value(at(3, 0)) === 0 && grid.value(at(2, 2)) === 1 && grid.value(at(4, 3)) === 1)
  assert('la cascade ne touche pas les drapeaux', grid.value(at(3, 3)) === 'F' && grid.revealed[at(3, 3)] === 0 && grid.flags === 1)
  assert('une autre zone reste cachée', grid.value(at(0, 4)) === '-' && grid.revealedCount === 12)
  grid.toggleFlag(at(3, 3))
  grid.reveal(at(3, 3))
  grid.reveal(at(0, 4))
  for (const index of [at(0, 1), at(1, 0)]) { grid.reveal(index) }
  assert('pas encore gagnée : une case sans bombe reste cachée', grid.state === 'playing' && grid.revealedCount === 22)
  changed = grid.reveal(at(4, 4))
  assert('dernière case sans bombe : gagnée, les deux bombes reçoivent un drapeau', grid.state === 'won' && same(sorted(changed), [{index: at(1, 1), value: 'F'}, {index: at(3, 4), value: 'F'}, {index: at(4, 4), value: 1}]))
  assert('gagnée : plus rien ne change', grid.reveal(at(1, 1)).length === 0 && grid.toggleFlag(at(1, 1)).length === 0 && grid.over && grid.remaining === 0)
})

describe('Mines — drapeaux', () => {
  const grid = known()
  assert('poser un drapeau', same(grid.toggleFlag(at(0, 0)), [{index: at(0, 0), value: 'F'}]) && grid.flags === 1 && grid.remaining === 1)
  assert('un drapeau protège sa case', grid.reveal(at(0, 0)).length === 0 && grid.value(at(0, 0)) === 'F')
  assert('retirer le drapeau', same(grid.toggleFlag(at(0, 0)), [{index: at(0, 0), value: '-'}]) && grid.flags === 0)
  grid.reveal(at(0, 0))
  assert('pas de drapeau sur une case dévoilée', grid.toggleFlag(at(0, 0)).length === 0 && grid.flags === 0)
  grid.toggleFlag(at(2, 0))
  grid.toggleFlag(at(2, 1))
  grid.toggleFlag(at(2, 2))
  assert('trop de drapeaux : bombes restantes négatives', grid.remaining === -1)
  const ready = new MinesGrid(9, 9, 10)
  assert('un drapeau avant le premier coup', ready.toggleFlag(0).length === 1 && ready.state === 'ready')
})

describe('Mines — ouverture rapide', () => {
  const grid = known()
  grid.reveal(at(0, 0))
  assert('sans drapeau voisin : rien', grid.chord(at(0, 0)).length === 0)
  grid.toggleFlag(at(1, 1))
  const changed = grid.chord(at(0, 0))
  assert('autant de drapeaux que de bombes : les autres voisines', same(sorted(changed), [{index: at(0, 1), value: 1}, {index: at(1, 0), value: 1}]))
  assert('sur une case cachée, ou un 0 : rien', grid.chord(at(4, 4)).length === 0 && grid.chord(at(1, 1)).length === 0)
  const wrong = known()
  wrong.reveal(at(0, 0))
  wrong.toggleFlag(at(0, 1))
  const lost = wrong.chord(at(0, 0))
  assert('un drapeau mal posé : la bombe voisine explose', wrong.state === 'lost' && lost.some(c => c.index === at(1, 1) && c.value === 'X'))
  assert('pas d\'ouverture avant le premier coup', new MinesGrid().chord(0).length === 0)
})

describe('Mines — défaite', () => {
  const grid = known()
  grid.reveal(at(0, 0))
  grid.toggleFlag(at(3, 4)) // juste
  grid.toggleFlag(at(0, 4)) // faux
  const changed = sorted(grid.reveal(at(1, 1)))
  assert('la bombe explose : X, les drapeaux faux : W, les drapeaux justes ne changent pas', same(changed, [{index: at(0, 4), value: 'W'}, {index: at(1, 1), value: 'X'}]) && grid.value(at(3, 4)) === 'F')
  assert('perdue : figée', grid.state === 'lost' && grid.reveal(at(4, 0)).length === 0 && grid.toggleFlag(at(4, 0)).length === 0 && grid.chord(at(0, 0)).length === 0)
  const other = known()
  other.reveal(at(3, 4))
  assert('sans drapeau : l\'autre bombe apparaît (B)', other.value(at(3, 4)) === 'X' && other.value(at(1, 1)) === 'B')
})

describe('Mines — garder et reprendre', () => {
  const grid = known()
  grid.reveal(at(4, 0))
  grid.toggleFlag(at(1, 1))
  const saved = grid.serialize()
  assert('serialize : listes de cases', same(saved.mines, MINES) && saved.flagged.length === 1 && saved.revealed.length === grid.revealedCount && saved.exploded === null)
  const again = new MinesGrid()
  assert('load : la même grille, le même état', again.load(saved) && same(values(again), values(grid)) && again.state === 'playing' && again.flags === 1 && again.revealedCount === grid.revealedCount)
  again.reveal(at(3, 4))
  const lost = new MinesGrid()
  assert('load d\'une partie perdue', lost.load(again.serialize()) && lost.state === 'lost' && lost.value(at(3, 4)) === 'X')
  const ready = new MinesGrid()
  assert('load d\'une grille prête (pas de bombes)', ready.load({width: 9, height: 9, bombs: 10}) && ready.state === 'ready' && ready.bombs === 10)
  const refused = [
    {width: W, height: W, bombs: 3, mines: MINES},
    {width: W, height: W, mines: [6, 6]},
    {width: W, height: W, mines: [6, 25]},
    {width: W, height: W, mines: MINES, revealed: [6]},
    {width: W, height: W, mines: MINES, revealed: [0], flagged: [0]},
    {width: W, height: W, mines: MINES, exploded: 0},
    {width: W, height: W, bombs: 2, revealed: [0]},
    {width: 0, height: W, mines: MINES},
    null
  ]
  const target = known()
  assert('grilles refusées : la grille ne change pas', refused.every(data => !target.load(data ?? undefined)) && same(target.serialize().mines, MINES) && target.revealedCount === 0)
})
