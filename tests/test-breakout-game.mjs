// tests/test-breakout-game.mjs — node tests/run.mjs BreakoutGame
// Le contrôleur du casse-brique : l'accueil, la touche Espace (lancer ou commencer), la raquette, la pause, la triche,
// la fin et les statistiques, le délai avant de rejouer, l'abandon.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {bus} from 'ricochet/core/bus.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {breakoutController as controller, BREAKOUT_REPLAY_DELAY, BREAKOUT_WIDTH as W} from '/components/game-components/game-breakout.mjs'

const got = []
for (const name of ['breakoutStateChanged', 'breakoutCheated', 'gameEnded']) { bus.on(name, payload => got.push([name, payload])) }
const send = (name, payload) => {
  got.length = 0
  bus.emit(name, payload)
  return [...got]
}
const named = (events, name) => events.filter(e => e[0] === name).map(e => e[1])
const run = ms => {
  const events = []
  for (let i = ms / 10; i > 0; i--) { events.push(...controller.update(10)) }
  return events
}
// l'horloge de Date.now(), réglée à la main
const realNow = Date.now
let now = 1_000_000
Date.now = () => now

describe('BreakoutGame — accueil et départ', () => {
  random.seed(5)
  controller.moveTo(100)
  controller.steer(1)
  assert('l\'accueil : rien ne bouge, ni raquette ni direction', controller.state === 'ready' && controller.update(100).length === 0 &&
    controller.game.direction === 0 && controller.game.paddle.x !== 36)
  send('breakoutCheatLife')
  assert('l\'accueil : pas de triche', controller.game.lives === 5 && !controller.game.cheated)
  const events = send('breakoutFire')
  assert('Espace à l\'accueil : une partie commence, la balle collée', controller.state === 'playing' &&
    named(events, 'breakoutStateChanged')[0].state === 'playing' && controller.game.stuck)
})

describe('BreakoutGame — raquette et lancement', () => {
  controller.steer(-1)
  const x = controller.game.paddle.x
  run(100)
  assert('le clavier', controller.game.paddle.x < x)
  controller.steer(0)
  controller.moveTo(W / 2)
  run(2000)
  assert('la souris', controller.game.paddle.x === W / 2 - 64)
  send('breakoutFire')
  const events = controller.update(10)
  assert('Espace en partie : la balle part, et son bruitage', !controller.game.stuck && events[0] === 'launch')
  send('breakoutFire')
  assert('déjà lancée : rien', !controller.update(10).includes('launch'))
})

describe('BreakoutGame — pause', () => {
  controller.steer(1)
  run(200)
  const time = controller.game.time
  send('breakoutPause')
  assert('en pause : le temps ne passe plus, la raquette s\'arrête', controller.state === 'paused' && controller.update(100).length === 0 &&
    controller.game.time === time && controller.game.direction === 0)
  const x = controller.game.paddle.x
  controller.moveTo(10)
  assert('en pause : la souris ne bouge pas la raquette', controller.game.paddle.x === x)
  send('breakoutFire')
  assert('Espace en pause : reprendre', controller.state === 'playing' && controller.game.time === time)
})

describe('BreakoutGame — triche', () => {
  const lives = controller.game.lives
  const events = send('breakoutCheatLife')
  assert('une vie de plus, la partie marquée', controller.game.lives === lives + 1 && controller.game.cheated &&
    named(events, 'breakoutCheated')[0].cheat === 'life')
  send('breakoutPause')
  const level = controller.game.level
  send('breakoutCheatLevel')
  assert('en pause aussi : le tableau suivant', controller.game.level === level + 1 && controller.state === 'paused')
  send('breakoutStart')
})

describe('BreakoutGame — fin, statistiques, rejouer', () => {
  got.length = 0
  const game = controller.game
  game.lives = 1
  game.launch()
  game.balls = [{...game.balls[0], x: 400, y: 505, vx: 0, vy: 0.3}]
  game.paddle.x = 0
  run(60)
  const ended = named(got, 'gameEnded')[0]
  assert('plus de vie : over, gameEnded lost avec la triche', controller.state === 'over' && ended?.game === 'breakout' && ended.outcome === 'lost' &&
    ended.score === game.score && ended.duration === Math.round(game.time / 1000) && typeof ended.at === 'string' && ended.device === 'pc' &&
    ended.details.level === game.level && ended.details.bricks === game.broken && ended.details.cheated === true)
  assert('finie : plus rien ne bouge', controller.update(100).length === 0)
  send('breakoutCheatLife')
  assert('finie : plus de triche', game.lives === 0)
  now += BREAKOUT_REPLAY_DELAY - 100
  send('breakoutFire')
  send('breakoutStart')
  assert('avant le délai : clic, Espace et Entrée ne relancent pas', controller.state === 'over' && !controller.canReplay)
  now += 100
  send('breakoutFire')
  assert('après le délai : une partie neuve, sans triche', controller.state === 'playing' && controller.game.time === 0 && controller.game.lives === 5 &&
    !controller.game.cheated)
})

describe('BreakoutGame — abandon', () => {
  run(1000)
  const events = send('breakoutNew')
  const ended = named(events, 'gameEnded')[0]
  assert('une partie commencée remplacée : abandonnée', ended?.outcome === 'abandoned' && controller.state === 'playing' && controller.game.time === 0)
  const again = send('breakoutNew')
  assert('une partie pas encore commencée : rien d\'abandonné', named(again, 'gameEnded').length === 0)
})

Date.now = realNow
