// tests/test-421-game.mjs — node tests/run.mjs 421Game
// Le contrôleur de la partie de 421 (components/game-components/game-421.mjs) : choix du 4, propositions (clic,
// glisser), erreurs, fin de partie (statistiques), partie gardée dans la session, événements émis.

import {storage} from './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {bus} from 'ricochet/core/bus.mjs'
import {Stopwatch} from 'ricochet/core/clock.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {game421Controller as controller, Game421Controller, DICE_SIZE} from '/components/game-components/game-421.mjs'

const SESSION_KEY = 'ricochet-session-game-421'
const stored = () => JSON.parse(storage.get(SESSION_KEY) ?? 'null')
const EVENTS = ['g421Started', 'g421Selected', 'g421Found', 'g421Missed', 'g421Won', 'gameEnded']
const got = []
for (const name of EVENTS) { bus.on(name, payload => got.push([name, payload])) }
const send = (name, payload) => {
  got.length = 0
  bus.emit(name, payload)
  return [...got]
}
const named = (events, name) => events.filter(e => e[0] === name).map(e => e[1])
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const at = (row, column) => row * DICE_SIZE + column
// une grille de 2 avec deux suites : (0,0)→(0,2) et (0,0)→(2,0) ; un 4 seul en (6,6), un 1 seul en (4,5)
const VALUES = (() => {
  const values = new Array(DICE_SIZE * DICE_SIZE).fill(2)
  for (const [index, value] of [[at(0, 0), 4], [at(0, 2), 1], [at(2, 0), 1], [at(6, 6), 4], [at(4, 5), 1]]) { values[index] = value }
  return values
})()
const known = () => {
  send('g421New')
  controller.grid.load(VALUES)
}

describe('421Game — départ', () => {
  assert('pas de partie en cours au départ', !controller.inProgress && stored() === null)
  assert('pas de partie : un clic ne fait rien', send('g421Select', {index: 0}).length === 0)
  random.seed(2)
  const events = send('g421New')
  assert('nouvelle grille : g421Started, partie en cours, gardée dans la session', named(events, 'g421Started').length === 1 && controller.inProgress && same(stored().values, controller.grid.values))
})

describe('421Game — choisir et proposer', () => {
  known()
  assert('nouvelle grille : pas encore de temps', !controller.stopwatch.running && controller.duration === 0)
  let events = send('g421Select', {index: at(0, 0)})
  assert('clic sur un 4 : il est choisi', same(named(events, 'g421Selected'), [{index: at(0, 0), previous: null}]) && controller.selected === at(0, 0))
  assert('le premier 4 choisi lance le temps, gardé dans la session', controller.stopwatch.running && stored().running === true)
  events = send('g421Select', {index: at(6, 6)})
  assert('clic sur un autre 4 : il prend sa place', same(named(events, 'g421Selected'), [{index: at(6, 6), previous: at(0, 0)}]))
  events = send('g421Select', {index: at(6, 6)})
  assert('clic sur le même 4 : libéré', same(named(events, 'g421Selected'), [{index: null, previous: at(6, 6)}]) && controller.selected === null)
  assert('clic sur un 1 sans 4 choisi : rien', send('g421Select', {index: at(0, 2)}).length === 0)
  assert('clic sur un 2 : rien', send('g421Select', {index: at(1, 1)}).length === 0)
  send('g421Select', {index: at(0, 0)})
  events = send('g421Select', {index: at(4, 5)})
  assert('4 puis 1 sans suite : libéré, erreur', named(events, 'g421Selected').length === 1 && same(named(events, 'g421Missed'), [{start: at(0, 0), end: at(4, 5), reason: 'no-line'}]) && controller.errors === 1)
  assert('le premier coup fixe le départ de la durée', controller.stopwatch.running)
  send('g421Select', {index: at(0, 0)})
  events = send('g421Select', {index: at(0, 2)})
  assert('4 puis 1 d\'une suite : trouvée', same(named(events, 'g421Found'), [{line: {start: at(0, 0), middle: at(0, 1), end: at(0, 2)}, found: 1, total: 2}]))
  events = send('g421Propose', {start: at(0, 0), end: at(0, 2)})
  assert('suite déjà trouvée (glisser) : pas une erreur', same(named(events, 'g421Missed'), [{start: at(0, 0), end: at(0, 2), reason: 'already'}]) && controller.errors === 1)
  events = send('g421Propose', {start: at(0, 2), end: at(0, 0)})
  assert('glisser du 1 au 4 : refusé, pas une erreur', named(events, 'g421Missed')[0].reason === 'not-four' && controller.errors === 1)
  assert('la session suit : suites trouvées, erreurs', same(stored().found, [{start: at(0, 0), end: at(0, 2)}]) && stored().errors === 1)
})

describe('421Game — fin de partie', () => {
  const events = send('g421Propose', {start: at(0, 0), end: at(2, 0)})
  const won = named(events, 'g421Won')[0]
  assert('dernière suite : g421Won', won !== undefined && won.lines === 2 && won.errors === 1 && Number.isInteger(won.duration))
  const stats = named(events, 'gameEnded')[0]
  assert('gameEnded : score = durée, détails', stats.game === '421' && stats.outcome === 'won' && stats.score === stats.duration && same(stats.details, {lines: 2, found: 2, errors: 1}))
  assert('gameEnded : date ISO locale, appareil', /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(stats.at) && stats.device === 'pc')
  assert('partie gagnée : plus en cours, plus de clic', !controller.inProgress && send('g421Select', {index: at(6, 6)}).length === 0 && send('g421Propose', {start: at(6, 6), end: at(4, 5)}).length === 0)
  send('g421New')
  assert('nouvelle grille : erreurs et durée remises à zéro', controller.inProgress && controller.errors === 0 && !controller.stopwatch.running && controller.stopwatch.elapsed === 0 && controller.grid.foundLines.length === 0)
})

describe('421Game — partie abandonnée', () => {
  known()
  assert('nouvelle grille sans coup joué : pas d\'abandon', named(send('g421New'), 'gameEnded').length === 0)
  known()
  send('g421Select', {index: at(0, 0)})
  send('g421Select', {index: at(0, 2)})
  const stats = named(send('g421New'), 'gameEnded')
  assert('nouvelle grille après un coup : abandonnée, score null', stats.length === 1 && stats[0].outcome === 'abandoned' && stats[0].score === null)
  assert('abandonnée : la durée, les suites trouvées', Number.isInteger(stats[0].duration) && stats[0].duration >= 0 && same(stats[0].details, {lines: 2, found: 1, errors: 0}))
})

describe('421Game — partie en cours dans la session', () => {
  known()
  send('g421Select', {index: at(0, 0)})
  send('g421Select', {index: at(0, 2)})
  send('g421Select', {index: at(6, 6)})
  const again = new Game421Controller()
  again.release()
  assert('rechargement : la grille, les suites trouvées, partie en cours', again.inProgress && same(again.grid.values, VALUES) && again.grid.foundLines.length === 1)
  assert('rechargement : le 4 choisi est libéré', again.selected === null)
  assert('rechargement : le temps de jeu reprend', again.stopwatch.running && again.stopwatch.elapsed >= stored().elapsed)
  again.stopwatch.stop() // la copie ne compte plus : seul le contrôleur du module garde la session
  storage.set(SESSION_KEY, JSON.stringify({...stored(), elapsed: 0}))
  Stopwatch.visibilityChanged(true)
  assert('onglet caché : le temps de jeu gardé dans la session', stored().running === true && stored().elapsed === controller.stopwatch.elapsed)
  Stopwatch.visibilityChanged(false)
  send('g421Propose', {start: at(0, 0), end: at(2, 0)})
  const won = new Game421Controller()
  won.release()
  assert('rechargement après la victoire : pas de partie en cours, temps arrêté', won.started && !won.inProgress && !won.stopwatch.running)
  storage.set(SESSION_KEY, JSON.stringify({values: [1, 2, 3], found: []}))
  const broken = new Game421Controller()
  broken.release()
  assert('session illisible : pas de partie', !broken.started && !broken.inProgress)
  storage.delete(SESSION_KEY)
})
