// tests/test-wordle-game.mjs — node tests/run.mjs WordleGame
// Le contrôleur de la partie de Wordle (components/game-components/game-wordle.mjs) : saisie, propositions, refus,
// fin de partie (Encyclopédie, statistiques), nouvelle partie, partie gardée dans la session, événements émis.

import {values, storage} from './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {bus} from 'ricochet/core/bus.mjs'
import {wordleController as controller, WordleController, WORDLE_ATTEMPTS} from '/components/game-components/game-wordle.mjs'

const ENCYCLOPEDIA = 'modencyclopedia-term-$'
const SESSION_KEY = 'ricochet-session-game-wordle'
const stored = () => JSON.parse(storage.get(SESSION_KEY) ?? 'null')

// les événements émis par le contrôleur pendant une action
const EVENTS = ['wordleStarted', 'wordleInput', 'wordleGuess', 'wordleKeys', 'wordleRejected', 'wordleEnded', 'gameEnded']
const got = []
for (const name of EVENTS) { bus.on(name, payload => got.push([name, payload])) }
const send = (name, payload) => {
  got.length = 0
  bus.emit(name, payload)
  return [...got]
}
const named = (events, name) => events.filter(e => e[0] === name).map(e => e[1])
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const type = word => { for (const letter of word) { send('wordleLetter', {letter}) } }
const propose = word => {
  send('wordleClear')
  type(word)
  return send('wordleSubmit')
}
// une partie dont le mot cherché est connu
const startWith = target => {
  send('wordleNew')
  controller.game.start(target)
}

describe('WordleGame — départ et saisie', () => {
  assert('une partie au départ, gardée dans la session', controller.game.state === 'playing' && stored().target === controller.game.target)
  startWith('CASER')
  let events = send('wordleLetter', {letter: 'c'})
  assert('une lettre : la case et elle seule', same(named(events, 'wordleInput'), [{cells: [{index: 0, letter: 'C'}]}]))
  events = send('wordleLetter', {key: 'Shift-A'})
  assert('une touche du clavier, majuscule', same(named(events, 'wordleInput'), [{cells: [{index: 1, letter: 'A'}]}]))
  assert('caractère refusé : rien', send('wordleLetter', {key: '1'}).length === 0)
  events = send('wordleErase')
  assert('effacer : la dernière case', same(named(events, 'wordleInput'), [{cells: [{index: 1, letter: ''}]}]))
  type('ASE')
  events = send('wordleClear')
  assert('vider : les cases remplies', named(events, 'wordleInput')[0].cells.length === 4 && controller.game.input === '')
  assert('vider une saisie vide : rien', send('wordleClear').length === 0)
  assert('la saisie est gardée dans la session', (type('CA'), stored().input === 'CA'))
})

describe('WordleGame — propositions et refus', () => {
  startWith('CASER')
  type('CAS')
  let events = send('wordleSubmit')
  assert('saisie incomplète : refusée', same(named(events, 'wordleRejected'), [{reason: 'incomplete', word: 'CAS'}]) && controller.game.input === 'CAS')
  send('wordleClear')
  type('XXXXX')
  events = send('wordleSubmit')
  assert('mot inconnu : refusé, la saisie reste', same(named(events, 'wordleRejected'), [{reason: 'unknown', word: 'XXXXX'}]) && controller.game.input === 'XXXXX')
  events = propose('CACAO')
  assert('proposition : sa ligne et ses couleurs', same(named(events, 'wordleGuess'), [{row: 0, word: 'CACAO', statuses: ['ok', 'ok', 'not', 'not', 'not']}]))
  assert('proposition : les touches qui changent', same(named(events, 'wordleKeys'), [{keys: {C: 'ok', A: 'ok', O: 'not'}}]))
  assert('proposition : la saisie se vide', named(events, 'wordleInput')[0].cells.length === 5 && controller.game.input === '')
  assert('pas de fin, rien à l\'Encyclopédie', named(events, 'wordleEnded').length === 0 && values[ENCYCLOPEDIA] !== 'cacao')
  events = propose('CACAO')
  assert('les mêmes couleurs : aucune touche ne change', named(events, 'wordleKeys').length === 0 && named(events, 'wordleGuess')[0].row === 1)
  assert('les propositions sont gardées dans la session', same(stored().guesses, ['CACAO', 'CACAO']))
})

describe('WordleGame — fin de partie', () => {
  startWith('CASER')
  propose('TERRE')
  let events = propose('CASER')
  assert('gagnée : le mot trouvé', same(named(events, 'wordleEnded'), [{state: 'won', word: 'CASER'}]))
  assert('gagnée : le mot à l\'Encyclopédie', values[ENCYCLOPEDIA] === 'caser')
  const stats = named(events, 'gameEnded')[0]
  assert('gagnée : gameEnded, score = nombre d\'essais', stats.game === 'wordle' && stats.outcome === 'won' && stats.score === 2 && same(stats.details, {word: 'CASER'}))
  assert('gameEnded : durée en secondes, date ISO locale, appareil', Number.isInteger(stats.duration) && stats.duration >= 0 && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(stats.at) && stats.device === 'pc')
  assert('partie finie : plus de saisie', send('wordleLetter', {letter: 'A'}).length === 0)
  events = send('wordleSubmit')
  assert('valider après la fin : une nouvelle partie', named(events, 'wordleStarted').length === 1 && controller.game.guesses.length === 0 && controller.game.state === 'playing')
  controller.game.start('CASER')
  for (let i = 0; i < WORDLE_ATTEMPTS - 1; i++) { propose('TERRE') }
  events = propose('ABDOS')
  assert('perdue : le mot révélé', same(named(events, 'wordleEnded'), [{state: 'lost', word: 'CASER'}]) && controller.game.revealed === 'CASER')
  assert('perdue : le mot à l\'Encyclopédie aussi', values[ENCYCLOPEDIA] === 'caser')
  assert('perdue : gameEnded, score null', named(events, 'gameEnded')[0].outcome === 'lost' && named(events, 'gameEnded')[0].score === null)
  events = send('wordleNew')
  assert('nouvelle partie : wordleStarted, tout est vide', same(named(events, 'wordleStarted'), [undefined]) && controller.game.guesses.length === 0 && controller.game.keyStatus('C') === 'none')
})

describe('WordleGame — partie abandonnée', () => {
  startWith('TERRE')
  assert('nouvelle partie sans lettre tapée : pas d\'abandon', named(send('wordleNew'), 'gameEnded').length === 0)
  startWith('TERRE')
  type('CA')
  const stats = named(send('wordleNew'), 'gameEnded')
  assert('nouvelle partie après une lettre : abandonnée, score null, durée', stats.length === 1 && stats[0].outcome === 'abandoned' && stats[0].score === null && Number.isInteger(stats[0].duration) && same(stats[0].details, {word: 'TERRE'}))
  assert('abandonnée : le mot ne va pas à l\'Encyclopédie', values[ENCYCLOPEDIA] !== 'terre')
})

describe('WordleGame — partie en cours dans la session', () => {
  startWith('CASER')
  propose('CACAO')
  type('TER')
  const again = new WordleController()
  again.release()
  assert('rechargement : le mot, les propositions rejouées, la saisie', again.game.target === 'CASER' && again.game.guesses.length === 1 && again.game.input === 'TER')
  assert('rechargement : les couleurs des touches', again.game.keyStatus('C') === 'ok' && again.game.keyStatus('O') === 'not')
  assert('rechargement : le temps de jeu reprend', again.stopwatch.running && again.stopwatch.elapsed >= stored().elapsed)
  again.stopwatch.stop() // la copie ne compte plus : seul le contrôleur du module garde la session
  storage.set(SESSION_KEY, JSON.stringify({target: 'XXXXX', guesses: [], input: ''}))
  const unknown = new WordleController()
  unknown.release()
  assert('mot cherché inconnu : une nouvelle partie', unknown.game.target !== 'XXXXX' && unknown.game.guesses.length === 0)
  storage.set(SESSION_KEY, JSON.stringify({target: 'CASER', guesses: ['ZZZZZ'], input: ''}))
  const broken = new WordleController()
  broken.release()
  assert('proposition illisible : une nouvelle partie', broken.game.guesses.length === 0)
  storage.delete(SESSION_KEY)
  const fresh = new WordleController()
  fresh.release()
  assert('nouvel onglet : une nouvelle partie', fresh.game.guesses.length === 0 && fresh.game.input === '' && !fresh.stopwatch.running && fresh.stopwatch.elapsed === 0)
})
