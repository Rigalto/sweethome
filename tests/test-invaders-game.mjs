// tests/test-invaders-game.mjs — node tests/run.mjs InvadersGame
// Le contrôleur de Space Invaders : les états, la touche Espace (tirer ou commencer), la direction, la pause, la fin
// et les statistiques, le délai avant de rejouer, l'abandon.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {bus} from 'ricochet/core/bus.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {invadersController as controller, INVADERS_REPLAY_DELAY, INVADERS_RULES as R} from '/components/game-components/game-invaders.mjs'

const got = []
for (const name of ['invadersStateChanged', 'gameEnded']) { bus.on(name, payload => got.push([name, payload])) }
const send = (name, payload) => {
  got.length = 0
  bus.emit(name, payload)
  return [...got]
}
const named = (events, name) => events.filter(e => e[0] === name).map(e => e[1])
const run = ms => {
  const events = []
  for (let t = 0; t < ms; t += 10) { events.push(...controller.update(10)) }
  return events
}
// l'horloge de Date.now(), réglée à la main
const realNow = Date.now
let now = 1_000_000
Date.now = () => now

describe('InvadersGame — accueil et départ', () => {
  random.seed(5)
  controller.steer(1)
  assert('l\'accueil : rien ne bouge, pas de direction', controller.state === 'ready' && controller.update(100).length === 0 && controller.game.direction === 0)
  const events = send('invadersFire')
  assert('Espace à l\'accueil : une partie commence (sans tirer)', controller.state === 'playing' &&
    named(events, 'invadersStateChanged')[0].state === 'playing' && controller.game.laser === null)
})

describe('InvadersGame — diriger et tirer', () => {
  controller.steer(-1)
  const x = controller.game.ship.x
  run(100)
  assert('la direction demandée', controller.game.ship.x < x)
  controller.steer(0)
  send('invadersFire')
  send('invadersFire')
  const events = controller.update(10)
  assert('Espace en partie : un tir, et son bruitage au cycle suivant (un seul : un tir à la fois)', controller.game.laser !== null &&
    events.filter(e => e === 'shot').length === 1)
  assert('le bruitage n\'est rendu qu\'une fois', !controller.update(10).includes('shot'))
})

describe('InvadersGame — pause', () => {
  controller.steer(1)
  run(500)
  const time = controller.game.time
  send('invadersPause')
  assert('en pause : le temps ne passe plus, le vaisseau s\'arrête', controller.state === 'paused' && controller.update(100).length === 0 &&
    controller.game.time === time && controller.game.direction === 0)
  controller.steer(1)
  assert('en pause : pas de direction', controller.game.direction === 0)
  send('invadersFire')
  assert('Espace en pause : reprendre la même partie, sans tirer', controller.state === 'playing' && controller.game.time === time)
  send('invadersPause')
  send('invadersStart')
  assert('Entrée en pause : reprendre', controller.state === 'playing')
})

describe('InvadersGame — fin, statistiques, rejouer', () => {
  got.length = 0
  controller.game.lives = 1
  controller.game.ship.exploded = false
  controller.game.bombs.push({x: controller.game.ship.x, y: R.shipY, big: false})
  run(10)
  const ended = named(got, 'gameEnded')[0]
  const game = controller.game
  assert('plus de vie : over, gameEnded lost', controller.state === 'over' && ended?.game === 'invaders' && ended.outcome === 'lost' &&
    ended.score === game.score && ended.duration === Math.round(game.time / 1000) && typeof ended.at === 'string' && ended.device === 'pc' &&
    ended.details.waves === game.waves && ended.details.kills === game.kills && ended.details.bosses === game.bosses)
  assert('finie : plus rien ne bouge', controller.update(100).length === 0)
  now += INVADERS_REPLAY_DELAY - 100
  send('invadersFire')
  send('invadersStart')
  assert('avant le délai : Espace et Entrée ne relancent pas', controller.state === 'over' && !controller.canReplay)
  now += 100
  send('invadersFire')
  assert('après le délai : Espace relance une partie neuve', controller.state === 'playing' && controller.game.time === 0 && controller.game.lives === 3)
})

describe('InvadersGame — abandon', () => {
  run(1000)
  const events = send('invadersNew')
  const ended = named(events, 'gameEnded')[0]
  assert('une partie commencée remplacée : abandonnée', ended?.outcome === 'abandoned' && controller.state === 'playing' && controller.game.time === 0)
  const again = send('invadersNew')
  assert('une partie pas encore commencée : rien d\'abandonné', named(again, 'gameEnded').length === 0)
})

Date.now = realNow
