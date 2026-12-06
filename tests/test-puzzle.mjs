// tests/test-puzzle.mjs — node tests/run.mjs Puzzle
// Le modèle du puzzle d'images (components/game-components/game-puzzle.mjs) : soudures, groupes, donne,
// déplacements et échanges, image complète et remplissage depuis le talon, fin, grille gardée et reprise.

import './browser-fakes.mjs'
import {readdirSync} from 'node:fs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {PuzzleBoard, puzzleImageUrl, puzzleMinImages, puzzlePiece, PUZZLE_COUNT, PUZZLE_FOLDER} from '/components/game-components/game-puzzle.mjs'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const _ = -1
// un morceau : image, quart (0 haut-gauche, 1 haut-droite, 2 bas-gauche, 3 bas-droite)
const p = (image, quarter) => image * 4 + quarter
// une grille 4 × 4 connue (les images non posées sont au talon)
const board = (cells, images = 4, talon = null, cleared = []) => {
  const b = new PuzzleBoard()
  const onBoard = new Set(cells.filter(piece => piece !== _))
  const done = new Set(cleared)
  talon ??= Array.from({length: images * 4}, (x, piece) => piece).filter(piece => !onBoard.has(piece) && !done.has(piece >> 2))
  if (!b.load({rows: 4, columns: 4, images, cells, talon, cleared})) { throw new Error('grille de test refusée') }
  return b
}
// aucun morceau soudé sur la grille
const noJoin = b => [...b.cells.keys()].every(cell => b.groupOf(cell).length <= 1)

describe('Puzzle — images et morceaux', () => {
  assert('adresse d\'une image', puzzleImageUrl(7) === `${PUZZLE_FOLDER}puzzle-007.png` && puzzleImageUrl(135) === `${PUZZLE_FOLDER}puzzle-135.png`)
  const files = readdirSync(new URL('../assets/puzzle/', import.meta.url)).filter(name => /^puzzle-\d{3}\.png$/.test(name))
  assert('PUZZLE_COUNT : autant que de fichiers dans le dossier, numérotés sans trou', PUZZLE_COUNT === files.length &&
    files.every(name => Number(name.slice(7, 10)) <= PUZZLE_COUNT))
  assert('minimum d\'images : une fois et demie la grille', puzzleMinImages(4, 4) === 6 && puzzleMinImages(5, 4) === 8 && puzzleMinImages(5, 8) === 15 && puzzleMinImages(6, 5) === 12)
  assert('morceau : image et quart', same(puzzlePiece(p(3, 2)), {image: 3, quarter: 2}))
})

describe('Puzzle — soudures et groupes', () => {
  const b = board([
    p(0, 0), p(0, 1), p(1, 1), p(1, 0),
    p(0, 2), _, p(1, 3), p(1, 2),
    p(2, 0), p(3, 0), _, _,
    p(2, 1), p(3, 2), _, _
  ])
  assert('côte à côte : soudés', same(b.sides(0), {top: false, right: true, bottom: true, left: false}))
  assert('un L de trois', same(b.groupOf(0), [0, 1, 4]) && same(b.groupOf(4), [0, 1, 4]))
  assert('quarts inversés : pas soudés', same(b.groupOf(2), [2, 6]) && same(b.sides(2), {top: false, right: false, bottom: true, left: false}))
  assert('haut-gauche au-dessus de haut-droite : pas soudés', same(b.groupOf(8), [8]))
  assert('l\'un au-dessus de l\'autre : soudés', same(b.groupOf(9), [9, 13]))
  assert('case vide : pas de groupe', same(b.groupOf(5), []) && b.pieceAt(5) === -1 && b.pieceAt(99) === -1)
  assert('images dont les quatre morceaux sont sur la grille', same(b.completable(), [1]))
})

describe('Puzzle — donne', () => {
  let ok = true
  for (let seed = 1; seed <= 60; seed++) {
    random.seed(seed)
    const b = new PuzzleBoard()
    const [rows, columns] = [[4, 4], [5, 8], [6, 5]][seed % 3]
    const images = puzzleMinImages(rows, columns)
    b.deal(rows, columns, images)
    const pieces = [...b.cells, ...b.talon].sort((x, y) => x - y)
    if (b.cells.includes(-1) || !same(pieces, Array.from({length: images * 4}, (x, i) => i)) || b.completable().length === 0 || !noJoin(b)) { ok = false }
  }
  assert('60 donnes : grille pleine, tous les morceaux une fois, une image entière, aucune soudure', ok)
  const b = new PuzzleBoard()
  random.seed(3)
  assert('4 × 4, 6 images : 16 sur la grille, 8 au talon, en cours', b.deal(4, 4, 6) && b.talon.length === 8 && b.state === 'playing' && b.remaining === 6)
  assert('valeurs refusées', !b.deal(1, 4, 6) && !b.deal(4, 4, 3) && !b.deal(4, 4.5, 6) && b.rows === 4)
})

describe('Puzzle — déplacements et échanges', () => {
  const grid = [
    p(0, 0), p(0, 1), p(1, 1), p(1, 0),
    p(0, 2), p(2, 0), p(1, 3), p(1, 2),
    p(2, 1), p(3, 0), p(3, 3), p(2, 3),
    p(2, 2), p(3, 2), p(3, 1), p(0, 3)
  ]
  let b = board(grid)
  let result = b.move(2, 3)
  assert('une paire verticale échangée avec une autre : l\'image 1 se complète et disparaît (talon vide)', result.ok && same(result.steps.map(s => s.type), ['move', 'clear']) && result.steps[0].moves.length === 4 && result.steps[1].image === 1)
  assert('ses cases sont vides', [2, 3, 6, 7].every(cell => b.pieceAt(cell) === -1))
  b = board(grid)
  assert('hors de la grille : refus', same(b.move(4, 15), {ok: false, reason: 'outside'}))
  assert('sur place, ou rien à prendre : refus', b.move(0, 0).reason === 'same' && b.move(0, 99).reason === 'empty')
  result = b.move(0, 4)
  assert('un L décalé d\'une ligne : il garde sa forme, les morceaux recouverts vont dans les cases libérées', result.ok && same(b.groupOf(4), [4, 5, 8]) && b.pieceAt(1) === p(2, 0) && b.pieceAt(0) === p(2, 1))
  b = board([
    p(0, 0), p(0, 1), p(1, 0), p(1, 1),
    p(0, 2), p(2, 0), p(1, 2), p(2, 2),
    p(3, 0), p(2, 1), p(3, 2), p(3, 3),
    p(3, 1), p(2, 3), p(1, 3), p(0, 3)
  ])
  result = b.move(0, 2)
  assert('un L échangé avec un L', result.ok && same(b.groupOf(2), [2, 3, 6]) && same(b.groupOf(0), [0, 1, 4]) && b.pieceAt(0) === p(1, 0))
  b = board([
    p(0, 0), p(0, 1), p(1, 0), p(1, 1),
    p(0, 2), p(2, 0), p(3, 0), p(2, 2),
    p(2, 1), p(1, 2), p(3, 3), p(3, 2),
    p(3, 1), p(2, 3), p(1, 3), p(0, 3)
  ])
  result = b.move(0, 2)
  assert('un L échangé avec un bloc de deux et un morceau seul', result.ok && same(b.groupOf(2), [2, 3, 6]) && same(b.groupOf(0), [0, 1]) && b.pieceAt(4) === p(3, 0))
  b = board([
    p(0, 0), p(0, 1), p(2, 0), p(3, 0),
    p(1, 0), p(1, 1), p(2, 2), p(3, 3),
    p(2, 1), p(1, 2), p(3, 2), p(0, 3),
    p(3, 1), p(2, 3), p(1, 3), p(0, 2)
  ])
  assert('un groupe recouvert en partie : refus (cut)', same(b.move(0, 5), {ok: false, reason: 'cut'}) && b.pieceAt(0) === p(0, 0) && b.pieceAt(5) === p(1, 1))
  result = b.move(0, 4)
  assert('deux paires horizontales : échange', result.ok && same(b.groupOf(4), [4, 5]) && same(b.groupOf(0), [0, 1]) && b.pieceAt(0) === p(1, 0))
  b = board([
    p(0, 0), p(1, 0), p(2, 0), p(3, 0),
    p(0, 2), p(1, 2), p(2, 2), p(3, 2),
    p(0, 1), p(1, 1), p(2, 1), p(3, 1),
    p(0, 3), p(1, 3), p(2, 3), p(3, 3)
  ])
  result = b.move(0, 1)
  assert('deux paires verticales : échange', result.ok && same(b.groupOf(1), [1, 5]) && same(b.groupOf(0), [0, 4]) && b.pieceAt(0) === p(1, 0))
})

describe('Puzzle — image complète, remplissage', () => {
  // l'image 0 en L, son dernier morceau un peu plus loin ; les images 1 à 3 entières sur la grille ; 4 et 5 au talon
  let b = board([
    p(0, 0), p(0, 1), p(0, 3), p(2, 0),
    p(0, 2), p(1, 0), p(3, 0), p(2, 1),
    p(1, 1), p(3, 1), p(1, 2), p(2, 2),
    p(3, 2), p(1, 3), p(2, 3), p(3, 3)
  ], 6)
  random.seed(4)
  let result = b.move(2, 5)
  assert('l\'image se complète : déplacement, disparition, remplissage', result.ok && same(result.steps.map(step => step.type), ['move', 'clear', 'deal']))
  const clear = result.steps[1]
  assert('disparition : l\'image et ses cases', clear.image === 0 && same(clear.cells, [0, 1, 4, 5]) && same(b.cleared, [0]) && b.remaining === 5)
  const dealt = result.steps[2].cells
  assert('remplissage : quatre cartes du talon dans ces cases', dealt.length === 4 && same(dealt.map(c => c.cell), [0, 1, 4, 5]) && b.talon.length === 4 && dealt.every(({cell, piece}) => b.pieceAt(cell) === piece))
  assert('le remplissage ne soude rien', noJoin(b))
  // plus aucune image entière après la disparition : le remplissage en complète une, prise au talon
  b = board([
    p(0, 0), p(0, 1), p(2, 0), p(3, 0),
    p(0, 3), p(0, 2), p(1, 0), p(2, 1),
    p(3, 1), p(1, 1), p(4, 0), p(5, 0),
    p(2, 2), p(3, 2), p(4, 1), p(5, 1)
  ], 6)
  assert('avant : une seule image entière sur la grille', same(b.completable(), [0]))
  random.seed(11)
  result = b.move(4, 5)
  assert('après le remplissage, une image entière (2 ou 3, à qui il ne manquait qu\'un morceau)', result.ok && result.steps[1]?.type === 'clear' && b.completable().some(image => image === 2 || image === 3))
  assert('et toujours sans soudure', noJoin(b))
  // talon vide : les cases restent vides
  b = board([
    p(0, 0), p(0, 1), p(1, 1), p(1, 0),
    p(0, 3), p(0, 2), p(1, 2), p(1, 3),
    p(2, 0), p(3, 0), p(2, 1), p(3, 1),
    p(2, 2), p(3, 2), p(2, 3), p(3, 3)
  ], 4, [])
  result = b.move(4, 5)
  assert('talon vide : pas de remplissage, cases vides', same(result.steps.map(s => s.type), ['move', 'clear']) && b.cells.filter(x => x === -1).length === 4)
  // la dernière image : gagnée
  b = board([
    p(0, 0), p(0, 1), _, _,
    p(0, 3), p(0, 2), _, _,
    _, _, _, _,
    _, _, _, _
  ], 4, [], [1, 2, 3])
  assert('une seule image, en cours', b.state === 'playing' && b.remaining === 1)
  result = b.move(4, 5)
  assert('la dernière image disparaît : gagnée', result.ok && b.state === 'won' && b.remaining === 0)
  assert('gagnée : plus de déplacement', b.move(0, 1).reason === 'over')
})

describe('Puzzle — parties au hasard', () => {
  // des coups au hasard : la grille garde toujours une image entière tant qu'il en reste, et chaque morceau une fois
  let ok = true
  for (let seed = 1; seed <= 20; seed++) {
    random.seed(seed)
    const b = new PuzzleBoard()
    b.deal(4, 4, 6)
    for (let i = 0; i < 400 && b.state === 'playing'; i++) {
      b.move(random.int(0, 15), random.int(0, 15))
      const pieces = [...b.cells.filter(x => x !== -1), ...b.talon]
      if (new Set(pieces).size !== pieces.length || pieces.length !== b.remaining * 4 || (b.remaining > 0 && b.completable().length === 0)) { ok = false }
    }
  }
  assert('20 parties de 400 coups au hasard : morceaux comptés, une image entière toujours sur la grille', ok)
})

describe('Puzzle — parties jouées jusqu\'au bout', () => {
  // un joueur simple : il prend une image entière sur la grille et amène ses morceaux dans un carré, quart par quart
  const solve = b => {
    for (let turn = 0; turn < 2000 && b.state === 'playing'; turn++) {
      const image = random.pick(b.completable())
      const row = random.int(0, b.rows - 2)
      const column = random.int(0, b.columns - 2)
      for (let q = 0; q < 4; q++) {
        const from = b.cells.indexOf(p(image, q))
        if (from === -1) { break }
        b.move(from, (row + (q >> 1)) * b.columns + column + (q & 1))
      }
      const pieces = [...b.cells.filter(x => x !== -1), ...b.talon]
      if (new Set(pieces).size !== pieces.length || pieces.length !== b.remaining * 4 || (b.remaining > 0 && b.completable().length === 0)) { return 'broken' }
    }
    return b.state
  }
  const results = []
  for (let seed = 1; seed <= 30; seed++) {
    random.seed(seed)
    const b = new PuzzleBoard()
    const [rows, columns] = [[4, 4], [4, 6], [5, 8], [6, 5], [5, 4]][seed % 5]
    b.deal(rows, columns, puzzleMinImages(rows, columns))
    results.push(solve(b))
  }
  assert('30 parties : jamais bloquées, une image entière toujours sur la grille, toutes gagnées', results.every(r => r === 'won'))
})

describe('Puzzle — mélange', () => {
  // deux L imbriqués en un bloc de 2 × 3 : images 0 et 1, plus d'autres morceaux ; talon : le reste
  const b = board([
    p(0, 0), p(0, 1), p(1, 1), p(2, 0),
    p(0, 2), p(1, 2), p(1, 3), p(3, 0),
    p(2, 1), p(3, 1), p(3, 2), p(2, 2),
    p(3, 3), p(2, 3), _, _
  ], 4, [p(0, 3), p(1, 0)])
  assert('avant : deux L imbriqués', same(b.groupOf(0), [0, 1, 4]) && same(b.groupOf(2), [2, 5, 6]))
  const before = b.cells.slice()
  random.seed(8)
  const result = b.shuffle()
  assert('mélange : un seul pas « move », les mêmes morceaux dans les mêmes cases occupées', result.ok && result.steps.length === 1 && result.steps[0].type === 'move' &&
    same([...b.cells].sort((x, y) => x - y), [...before].sort((x, y) => x - y)) && b.pieceAt(14) === -1 && b.pieceAt(15) === -1)
  assert('plus aucune soudure', noJoin(b))
  assert('chaque déplacement va de l\'ancienne case à la nouvelle', result.steps[0].moves.every(({from, to, piece}) => before[from] === piece && b.pieceAt(to) === piece && from !== to))
  assert('talon inchangé', same(b.talon, [p(0, 3), p(1, 0)]))
  b.state = 'won'
  assert('partie finie : refus', b.shuffle().reason === 'over')
})

describe('Puzzle — garder et reprendre', () => {
  random.seed(6)
  const b = new PuzzleBoard()
  b.deal(4, 4, 6)
  const saved = b.serialize()
  const again = new PuzzleBoard()
  assert('load : la même grille', again.load(saved) && same(again.serialize(), saved) && again.state === 'playing')
  const refused = [
    {...saved, cells: saved.cells.slice(1)},
    {...saved, talon: [...saved.talon, saved.talon[0]]},
    {...saved, talon: saved.talon.slice(1)},
    {...saved, cleared: [0]},
    {...saved, rows: 1},
    null
  ]
  assert('grilles refusées : la grille ne change pas', refused.every(data => !again.load(data ?? undefined)) && same(again.serialize(), saved))
})
