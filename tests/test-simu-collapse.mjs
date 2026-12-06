// tests/test-simu-collapse.mjs — node tests/run.mjs Collapse
// Wave Function Collapse (components/simu-components/simu-collapse.mjs) : les lots de tuiles, les réglages, la grille
// (entropie, propagation, reprises) : chaque image finie raccorde tous ses bords, pour chaque lot, fermée ou en tore.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {Random} from 'ricochet/ricochet-utils.mjs'
import {tileSets, CollapseGrid, collapseSettings, COLLAPSE_ITEMS, typesItem, exportSvg} from '/components/simu-components/simu-collapse.mjs'

const OPPOSITE = [2, 3, 0, 1]
// tous les bords raccordés (les cases vides ne comptent pas)
const consistent = grid => {
  for (let c = 0; c < grid.tile.length; c++) {
    const a = grid.tile[c]
    if (a < 0) { continue }
    for (let d = 0; d < 4; d++) {
      const nb = grid.neighbours[c * 4 + d]
      if (nb < 0 || grid.tile[nb] < 0) { continue }
      if (grid.tiles[a].edge[d] !== grid.tiles[grid.tile[nb]].edge[OPPOSITE[d]]) { return false }
    }
  }
  return true
}
const build = (set, width, height, torus, seed, allowed = set.tiles.map((_, t) => t)) => {
  const grid = new CollapseGrid(set.tiles)
  grid.allowed = allowed
  grid.init(width, height, torus)
  const random = new Random(seed)
  let guard = 0
  while (!grid.done && guard < 200000) {
    grid.step(random)
    guard += 1
  }
  return grid
}

describe('Collapse — les lots et les réglages', () => {
  assert('dix lots, des tuiles aux noms uniques', tileSets.length === 10 &&
    tileSets.every(set => new Set(set.tiles.map(t => t.name)).size === set.tiles.length))
  assert('chaque tuile a quatre bords et un dessin (vide pour la tuile vide)', tileSets.every(set => set.tiles.every(t => t.edge.length === 4 && typeof t.svg === 'string')))
  // un bord droit doit pouvoir rencontrer un bord gauche, un bord haut un bord bas (une faute de frappe le rend seul)
  const paired = set => [[1, 3], [0, 2]].every(([d, o]) => {
    const a = new Set(set.tiles.map(t => t.edge[d]))
    const b = new Set(set.tiles.map(t => t.edge[o]))
    return [...a].every(e => b.has(e)) && [...b].every(e => a.has(e))
  })
  assert('chaque bord a un vis-à-vis possible', tileSets.every(paired))
  const castle = tileSets.find(set => set.item === 'castle').tiles
  const road = castle.find(t => t.name === 'road-horizontal')
  assert('château : le chemin horizontal raccorde à gauche et à droite', road.edge[1] === 'C' && road.edge[3] === 'C')
  const rooms = tileSets.find(set => set.item === 'rooms').tiles
  assert('pièces : le côté gauche a sa bordure à gauche', rooms.find(t => t.name === 'side-left').edge.join() === 'BVV,VVV,BVV,BBB')
  assert('les types de chaque lot', tileSets.every(set => set.types.length >= 1 && set.types.every(type => set.tiles.some(t => t.type === type))))
  const initial = collapseSettings()
  assert('par défaut', initial.tileSet.item === 'pipeline' && initial.width === 20 && initial.height === 12 &&
    initial.edges === 'closed' && initial.steps === 5 && !initial.instant && initial.types.every(Boolean))
  const s = collapseSettings({[COLLAPSE_ITEMS.set]: 'landscape', [COLLAPSE_ITEMS.width]: '99', [COLLAPSE_ITEMS.edges]: 'torus',
    [COLLAPSE_ITEMS.instant]: 'yes', [typesItem('landscape')]: 'yes|no'})
  assert('lus et bornés', s.tileSet.item === 'landscape' && s.width === 50 && s.edges === 'torus' && s.instant &&
    s.types[0] === true && s.types[1] === false && s.types.slice(2).every(Boolean))
})

describe('Collapse — l\'algorithme', () => {
  const pipeline = tileSets.find(set => set.item === 'pipeline')
  const grid = new CollapseGrid(pipeline.tiles)
  grid.allowed = pipeline.tiles.map((_, t) => t)
  grid.init(6, 4, false)
  assert('vide : toutes les tuiles possibles, entropie maximale', grid.filled === 0 && grid.counts.every(c => c === pipeline.tiles.length) &&
    grid.entropies.every(e => Math.abs(e - grid.entropies[0]) < 1e-12) && grid.entropies[0] > 0)
  grid.step(new Random(1))
  const placed = grid.tile.findIndex(t => t >= 0)
  const narrowed = [0, 1, 2, 3].some(d => grid.neighbours[placed * 4 + d] >= 0 && grid.counts[grid.neighbours[placed * 4 + d]] < pipeline.tiles.length)
  assert('un pas : une tuile posée, les voisines contraintes', grid.filled >= 1 && grid.steps === 1 && narrowed)
  const corner = grid.neighbours.slice(0, 4)
  assert('bords fermés : pas de voisine hors de la grille', corner[0] === -1 && corner[3] === -1 && corner[1] === 1 && corner[2] === 6)
  const torus = new CollapseGrid(pipeline.tiles)
  torus.init(6, 4, true)
  assert('tore : les voisines à travers le bord', torus.neighbours[0] === 18 && torus.neighbours[3] === 5)
  const empty = new CollapseGrid(pipeline.tiles)
  empty.allowed = []
  empty.init(3, 3, false)
  assert('aucune tuile permise : impossible, aucun pas', empty.impossible && !empty.step(new Random(1)))
})

describe('Collapse — chaque lot donne une image raccordée', () => {
  for (const set of tileSets) {
    for (const torus of [false, true]) {
      const grid = build(set, 12, 8, torus, 7)
      assert(`${set.name}, ${torus ? 'tore' : 'fermée'} : complète et raccordée (${grid.steps} pas, ${grid.retries} reprises)`,
        grid.done && consistent(grid))
    }
  }
  const landscape = tileSets.find(set => set.item === 'landscape')
  const keep = landscape.tiles.flatMap((tile, t) => tile.type === 'cloud' ? [] : [t])
  const noCloud = build(landscape, 12, 8, false, 3, keep)
  assert('un type exclu n\'apparaît jamais', noCloud.done && Array.from(noCloud.tile).every(t => landscape.tiles[t].type !== 'cloud'))
  const svg = exportSvg(noCloud)
  assert('l\'export SVG : autonome, une case par tuile', svg.startsWith('<?xml') && svg.includes('viewBox="0 0 288 192"') &&
    (svg.match(/<use /g) || []).length === 96)
})

describe('Collapse — l\'abandon', () => {
  const wall = tileSets.find(set => set.item === 'wall')
  const grid = build(wall, 6, 5, true, 1)
  assert('briques sur un tore de 5 lignes : abandonnée, plus aucun pas', grid.abandoned && !grid.done && !grid.step(new Random(2)))
  grid.clear(grid.allowed)
  assert('vidée : l\'abandon est oublié', !grid.abandoned && grid.filled === 0)
  const even = build(wall, 6, 6, true, 1)
  assert('sur un tore de 6 lignes : complète', even.done && consistent(even))
})
