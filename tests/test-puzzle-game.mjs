// tests/test-puzzle-game.mjs — node tests/run.mjs PuzzleGame
// Le contrôleur du puzzle d'images (components/game-components/game-puzzle.mjs) : réglages (niveaux, limites par
// appareil, items), images tirées, déplacements acceptés et refusés, fin de partie (statistiques), abandon, partie
// gardée dans la session, événements émis.

import {values, storage} from './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {bus} from 'ricochet/core/bus.mjs'
import {itemStore} from 'ricochet/core/items.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {puzzleController as controller, PuzzleController, puzzleSettings, puzzleItems, PUZZLE_COUNT, PUZZLE_FOLDER} from '/components/game-components/game-puzzle.mjs'

const SESSION_KEY = 'ricochet-session-game-puzzle'
const stored = () => JSON.parse(storage.get(SESSION_KEY) ?? 'null')
const EVENTS = ['puzzleStarted', 'puzzleMoved', 'puzzleRefused', 'puzzleEnded', 'gameEnded']
const got = []
for (const name of EVENTS) { bus.on(name, payload => got.push([name, payload])) }
const send = (name, payload) => {
  got.length = 0
  bus.emit(name, payload)
  return [...got]
}
const named = (events, name) => events.filter(e => e[0] === name).map(e => e[1])
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const p = (image, quarter) => image * 4 + quarter
const _ = -1
// une grille 4 × 4 connue, dans la partie du contrôleur (6 images : les images non posées sont au talon)
const known = (cells, cleared = []) => {
  send('puzzleNew')
  const onBoard = new Set(cells.filter(piece => piece !== _))
  const done = new Set(cleared)
  const talon = Array.from({length: 24}, (x, piece) => piece).filter(piece => !onBoard.has(piece) && !done.has(piece >> 2))
  if (!controller.board.load({rows: 4, columns: 4, images: 6, cells, talon, cleared})) { throw new Error('grille de test refusée') }
}
// l'image 0 à compléter en déplaçant la case 2 vers la case 5 (voir tests/test-puzzle.mjs)
const ALMOST = [
  p(0, 0), p(0, 1), p(0, 3), p(2, 0),
  p(0, 2), p(1, 0), p(3, 0), p(2, 1),
  p(1, 1), p(3, 1), p(1, 2), p(2, 2),
  p(3, 2), p(1, 3), p(2, 3), p(3, 3)
]

describe('PuzzleGame — réglages', () => {
  assert('par défaut : débutant', same(puzzleSettings('pc'), {level: 'beginner', rows: 4, columns: 4, images: 6}))
  assert('niveaux PC', same(puzzleSettings('pc', {level: 'intermediate'}), {level: 'intermediate', rows: 4, columns: 6, images: 9}) &&
    same(puzzleSettings('pc', {level: 'expert'}), {level: 'expert', rows: 5, columns: 8, images: 15}))
  assert('niveaux téléphone', same(puzzleSettings('phone', {level: 'intermediate'}), {level: 'intermediate', rows: 5, columns: 4, images: 8}) &&
    same(puzzleSettings('phone', {level: 'expert'}), {level: 'expert', rows: 6, columns: 5, images: 12}))
  assert('niveau inconnu : débutant', puzzleSettings('pc', {level: 'facile'}).level === 'beginner')
  assert('personnalisé : valeurs gardées, textes lus', same(puzzleSettings('pc', {level: 'custom', rows: '5', columns: '6', images: '20'}), {level: 'custom', rows: 5, columns: 6, images: 20}))
  assert('personnalisé PC : 3 à 6 lignes, 3 à 10 colonnes', same(puzzleSettings('pc', {level: 'custom', rows: 9, columns: 1, images: 10}), {level: 'custom', rows: 6, columns: 3, images: 10}))
  assert('personnalisé téléphone : 7 lignes, 5 colonnes au plus', same(puzzleSettings('phone', {level: 'custom', rows: 9, columns: 9, images: 20}), {level: 'custom', rows: 7, columns: 5, images: 20}))
  assert('images : au moins une fois et demie la grille, au plus le dossier', puzzleSettings('pc', {level: 'custom', rows: 4, columns: 4, images: 2}).images === 6 &&
    puzzleSettings('pc', {level: 'custom', rows: 4, columns: 4, images: PUZZLE_COUNT + 10}).images === PUZZLE_COUNT)
  assert('valeurs illisibles : celles du débutant, et le minimum d\'images', same(puzzleSettings('pc', {level: 'custom', rows: 'x', columns: '', images: null}), {level: 'custom', rows: 4, columns: 4, images: 6}))
  assert('items par appareil', puzzleItems('phone').level === 'game-puzzle-phone-level' && puzzleItems('pc').images === 'game-puzzle-pc-images')
})

describe('PuzzleGame — départ', () => {
  const {board, files} = controller
  assert('PC, débutant : 4 × 4, 6 images, en cours', controller.device === 'pc' && board.rows === 4 && board.columns === 4 && board.images === 6 && board.state === 'playing')
  assert('6 images du dossier, toutes différentes', files.length === 6 && new Set(files).size === 6 && files.every(n => n >= 1 && n <= PUZZLE_COUNT))
  assert('l\'adresse d\'une image', controller.imageUrl(0) === `${PUZZLE_FOLDER}puzzle-${String(files[0]).padStart(3, '0')}.png`)
  assert('pas encore de temps ni de déplacement', !controller.stopwatch.running && controller.moves === 0)
  random.seed(3)
  const events = send('puzzleNew')
  assert('puzzleNew : puzzleStarted, gardé dans la session', same(named(events, 'puzzleStarted'), [{rows: 4, columns: 4, images: 6}]) && same(stored().board, controller.board.serialize()) && same(stored().files, controller.files))
})

describe('PuzzleGame — déplacements', () => {
  known(ALMOST)
  let events = send('puzzleMove', {from: 0, to: 3})
  assert('refusé : puzzleRefused, sa raison ; le temps ne part pas', same(named(events, 'puzzleRefused'), [{from: 0, to: 3, reason: 'outside'}]) && !controller.stopwatch.running && controller.moves === 0)
  events = send('puzzleMove', {from: 6, to: 7})
  const moved = named(events, 'puzzleMoved')[0]
  assert('accepté : puzzleMoved, ses étapes, les images et le talon', moved?.steps[0].type === 'move' && moved.remaining === 6 && moved.talon === 8)
  assert('le premier déplacement lance le temps, gardé dans la session', controller.stopwatch.running && controller.moves === 1 && stored().running === true && stored().moves === 1)
  known(ALMOST)
  random.seed(4)
  events = send('puzzleMove', {from: 2, to: 5})
  const steps = named(events, 'puzzleMoved')[0].steps
  assert('une image faite : ses étapes, une image de moins, quatre cartes du talon en moins', same(steps.map(s => s.type), ['move', 'clear', 'deal']) && named(events, 'puzzleMoved')[0].remaining === 5 && named(events, 'puzzleMoved')[0].talon === 4)
})

describe('PuzzleGame — fin de partie', () => {
  known([
    p(0, 0), p(0, 1), _, _,
    p(0, 3), p(0, 2), _, _,
    _, _, _, _,
    _, _, _, _
  ], [1, 2, 3, 4, 5])
  send('puzzleMove', {from: 0, to: 0})
  const events = send('puzzleMove', {from: 4, to: 5})
  assert('la dernière image : puzzleEnded', named(events, 'puzzleEnded')[0]?.moves === 1 && Number.isInteger(named(events, 'puzzleEnded')[0].duration))
  const stats = named(events, 'gameEnded')[0]
  assert('gagnée : gameEnded, score = durée, détails', stats?.game === 'puzzle' && stats.outcome === 'won' && stats.score === stats.duration &&
    same(stats.details, {level: 'beginner', rows: 4, columns: 4, images: 6, cleared: 6, moves: 1, shuffles: 0}))
  assert('gameEnded : date ISO locale, appareil', /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(stats.at) && stats.device === 'pc')
  assert('gagnée : temps arrêté, plus de déplacement', !controller.stopwatch.running && named(send('puzzleMove', {from: 0, to: 1}), 'puzzleRefused')[0]?.reason === 'over')
  assert('nouvelle partie après la fin : pas d\'abandon', named(send('puzzleNew'), 'gameEnded').length === 0)
})

describe('PuzzleGame — mélange', () => {
  // deux L imbriqués (images 0 et 1) : le mélange les sépare
  known([
    p(0, 0), p(0, 1), p(1, 1), p(2, 0),
    p(0, 2), p(1, 2), p(1, 3), p(3, 0),
    p(2, 1), p(3, 1), p(3, 2), p(2, 2),
    p(3, 3), p(2, 3), p(5, 1), p(5, 0)
  ])
  assert('avant : deux L imbriqués', controller.board.groupOf(0).length === 3 && controller.board.groupOf(2).length === 3)
  random.seed(5)
  const events = send('puzzleShuffle')
  const moved = named(events, 'puzzleMoved')[0]
  assert('puzzleShuffle : puzzleMoved, un seul pas « move »', moved?.steps[0].type === 'move' && moved.steps[0].moves.length > 0 && moved.talon === 8)
  assert('plus aucun morceau soudé', [...controller.board.cells.keys()].every(cell => controller.board.groupOf(cell).length <= 1))
  assert('compté à part, pas comme un déplacement ; le temps part', controller.shuffles === 1 && controller.moves === 0 && controller.stopwatch.running && stored().shuffles === 1)
  assert('une partie en cours (inProgress)', controller.inProgress)
  const stats = named(send('puzzleNew'), 'gameEnded')[0]
  assert('abandonnée : les mélanges dans les détails', stats?.outcome === 'abandoned' && stats.details.shuffles === 1)
  assert('nouvelle partie : plus en cours, mélanges remis à zéro', !controller.inProgress && controller.shuffles === 0)
})

describe('PuzzleGame — partie abandonnée', () => {
  assert('nouvelle partie sans déplacement : pas d\'abandon', named(send('puzzleNew'), 'gameEnded').length === 0)
  known(ALMOST)
  send('puzzleMove', {from: 6, to: 7})
  const stats = named(send('puzzleNew'), 'gameEnded')
  assert('nouvelle partie après un déplacement : abandonnée, score null', stats.length === 1 && stats[0].outcome === 'abandoned' && stats[0].score === null && stats[0].details.moves === 1 && stats[0].details.cleared === 0)
  assert('la nouvelle partie repart de zéro', controller.moves === 0 && !controller.stopwatch.running)
})

describe('PuzzleGame — réglages et items', () => {
  let events = send('puzzleSettings', {level: 'expert'})
  assert('puzzleSettings : le niveau écrit, une seule nouvelle partie', values['game-puzzle-pc-level'] === 'expert' && same(named(events, 'puzzleStarted'), [{rows: 5, columns: 8, images: 15}]) && controller.files.length === 15)
  assert('les mêmes réglages : pas de nouvelle partie', send('puzzleSettings', {level: 'expert'}).length === 0)
  events = send('puzzleSettings', {level: 'custom', rows: 9, columns: 2, images: 1})
  assert('personnalisé : corrigé, écrit, gardé pour le menu', same(named(events, 'puzzleStarted'), [{rows: 6, columns: 3, images: 7}]) &&
    values['game-puzzle-pc-rows'] === '6' && values['game-puzzle-pc-images'] === '7' && same(controller.custom, {level: 'custom', rows: 6, columns: 3, images: 7}))
  send('puzzleSettings', {level: 'beginner'})
  assert('un niveau tout fait garde les valeurs du personnalisé', values['game-puzzle-pc-rows'] === '6' && controller.custom.rows === 6)
  got.length = 0
  itemStore().setItem('game-puzzle-pc-level', 'intermediate')
  assert('item changé ailleurs (un autre onglet) : nouvelle partie', same(named([...got], 'puzzleStarted'), [{rows: 4, columns: 6, images: 9}]))
  got.length = 0
  itemStore().setItem('game-puzzle-phone-level', 'expert')
  assert('les items d\'un autre appareil n\'y font rien', got.length === 0)
  send('puzzleSettings', {level: 'beginner'})
})

describe('PuzzleGame — partie en cours dans la session', () => {
  known(ALMOST)
  send('puzzleMove', {from: 6, to: 7})
  const again = new PuzzleController('pc')
  again.release()
  assert('rechargement : la grille, les images, les déplacements', same(again.board.serialize(), controller.board.serialize()) && same(again.files, controller.files) && again.moves === 1)
  assert('rechargement : le temps de jeu reprend', again.stopwatch.running && again.stopwatch.elapsed >= stored().elapsed)
  again.stopwatch.stop() // la copie ne compte plus : seul le contrôleur du module garde la session
  storage.set(SESSION_KEY, JSON.stringify({...stored(), files: [1, 1, 2, 3, 4, 5]}))
  const broken = new PuzzleController('pc')
  broken.release()
  assert('session illisible : une nouvelle donne', broken.moves === 0 && new Set(broken.files).size === 6 && !broken.stopwatch.running)
  storage.delete(SESSION_KEY)
  const phone = new PuzzleController('phone')
  phone.release()
  assert('téléphone : ses propres réglages', phone.settings.level === 'expert' && phone.board.rows === 6 && phone.board.columns === 5 && phone.files.length === 12)
  storage.delete(SESSION_KEY)
})
