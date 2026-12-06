// tests/test-wordle.mjs — node tests/run.mjs Wordle
// Le modèle du Wordle (components/game-components/game-wordle.mjs) : couleurs d'une proposition (lettres doubles),
// saisie, propositions, fin de partie, clavier, tirage.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {scoreGuess, WordleGame, WORDLE_ATTEMPTS} from '/components/game-components/game-wordle.mjs'
import {viewWordleData} from '/components/game-components/game-wordle-data.mjs'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
// les couleurs écrites en une chaîne : V (bien placée), O (mal placée), . (absente)
const short = statuses => statuses.map(s => ({ok: 'V', wrong: 'O', not: '.'})[s]).join('')
const play = (game, word) => {
  game.clear()
  for (const letter of word) { game.type(letter) }
  return game.submit()
}
const WORDS = ['CASER', 'CACAO', 'TERRE', 'ERRER', 'SEVES', 'ABACA', 'ABALE', 'ABATS', 'ABBES', 'ABCES', 'ABDOS']

describe('Wordle — couleurs d\'une proposition', () => {
  assert('mot trouvé : tout vert', short(scoreGuess('CASER', 'CASER')) === 'VVVVV')
  assert('aucune lettre commune', short(scoreGuess('ABDOS', 'TERRE')) === '.....')
  assert('lettres mal placées', short(scoreGuess('ERRER', 'TERRE')) === 'OOVO.')
  assert('CACAO / CASER : le second C et le second A sont absents', short(scoreGuess('CACAO', 'CASER')) === 'VV...')
  assert('SEVES / CASER : un seul S à placer, le second est absent', short(scoreGuess('SEVES', 'CASER')) === 'O..V.')
  assert('lettre double bien placée et en trop ailleurs', short(scoreGuess('ABACA', 'ABATS')) === 'VVV..')
  assert('lettre double cherchée, une seule proposée', short(scoreGuess('ABCES', 'ABBES')) === 'VV.VV')
  assert('les verts d\'abord, puis les orange de gauche à droite ; le E en trop est absent', short(scoreGuess('EEXXE', 'XEXEX')) === 'OVVO.')
})

describe('Wordle — saisie', () => {
  const game = new WordleGame(WORDS)
  game.start('CASER')
  assert('une lettre, en majuscule', game.type('c') && game.input === 'C')
  assert('pas un caractère hors de A à Z', !game.type('é') && !game.type('1') && !game.type('ab') && game.input === 'C')
  for (const letter of 'ASER') { game.type(letter) }
  assert('cinq lettres au plus', !game.type('X') && game.input === 'CASER')
  assert('effacer la dernière lettre', game.erase() && game.input === 'CASE')
  assert('tout effacer', game.clear() && game.input === '' && !game.clear() && !game.erase())
})

describe('Wordle — propositions et fin de partie', () => {
  const game = new WordleGame(WORDS)
  game.start('CASER')
  game.type('A')
  assert('saisie incomplète : refusée', same(game.submit(), {ok: false, reason: 'incomplete'}) && game.input === 'A')
  for (const letter of 'BCDE') { game.type(letter) }
  assert('mot absent de la liste : refusé, la saisie reste', same(game.submit(), {ok: false, reason: 'unknown'}) && game.input === 'ABCDE' && game.guesses.length === 0)
  const result = play(game, 'CACAO')
  assert('proposition acceptée : ses couleurs, la saisie vidée', result.ok && short(result.statuses) === 'VV...' && game.input === '' && game.attemptsLeft === WORDLE_ATTEMPTS - 1)
  assert('clavier : les touches qui changent', same(result.keys, {C: 'ok', A: 'ok', O: 'not'}))
  assert('clavier : une lettre verte le reste, malgré le même mot proposé en trop', game.keyStatus('C') === 'ok' && game.keyStatus('A') === 'ok')
  const seves = play(game, 'SEVES')
  assert('clavier : S orange, E vert (pas gris), V gris', game.keyStatus('S') === 'wrong' && game.keyStatus('E') === 'ok' && game.keyStatus('V') === 'not' && same(seves.keys, {S: 'wrong', E: 'ok', V: 'not'}))
  assert('partie en cours, pas de mot révélé', game.state === 'playing' && game.revealed === null)
  play(game, 'CASER')
  assert('gagnée : le mot trouvé, rien de révélé', game.state === 'won' && game.revealed === null)
  assert('partie finie : plus de saisie ni de proposition', !game.type('A') && same(game.submit(), {ok: false, reason: 'over'}))
  game.start('CASER')
  assert('nouvelle partie : tout est vide', game.guesses.length === 0 && game.input === '' && game.keyStatus('C') === 'none' && game.state === 'playing')
  for (let i = 0; i < WORDLE_ATTEMPTS - 1; i++) { play(game, 'TERRE') }
  assert(`${WORDLE_ATTEMPTS - 1} essais : la partie continue`, game.state === 'playing' && game.attemptsLeft === 1)
  play(game, 'ABDOS')
  assert(`${WORDLE_ATTEMPTS} essais sans le trouver : perdue, le mot révélé`, game.state === 'lost' && game.revealed === 'CASER')
  game.start('CASER')
  for (let i = 0; i < WORDLE_ATTEMPTS - 1; i++) { play(game, 'TERRE') }
  play(game, 'CASER')
  assert('trouvé au dernier essai : gagnée', game.state === 'won' && game.revealed === null)
})

describe('Wordle — tirage et liste des mots', () => {
  const game = new WordleGame(viewWordleData)
  random.seed(7)
  game.start()
  const first = game.target
  random.seed(7)
  game.start()
  assert('même graine, même mot', game.target === first && viewWordleData.includes(first))
  assert('liste : 7 980 mots de cinq lettres de A à Z', viewWordleData.length === 7980 && viewWordleData.every(w => /^[A-Z]{5}$/.test(w)))
  assert('mot de la liste reconnu, autre mot refusé', game.isWord('CASER') && !game.isWord('XXXXX'))
})
