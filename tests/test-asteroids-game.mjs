// tests/test-asteroids-game.mjs — node tests/run.mjs AsteroidsGame
// Le contrôleur d'Asteroids : l'accueil animé, la touche Espace (tirer ou commencer), les commandes, la pause, la fin et
// les statistiques, le délai avant de rejouer, l'abandon ; et la brique réservée au PC.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {bus} from 'ricochet/core/bus.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {asteroidsController as controller, ASTEROIDS_REPLAY_DELAY, ASTEROIDS_RULES as R} from '/components/game-components/game-asteroids.mjs'
import {brickOnDevice, brickOnlyOnPC} from '/components/config/com-param-brick.mjs'

const got = []
for (const name of ['asteroidsStateChanged', 'gameEnded']) { bus.on(name, payload => got.push([name, payload])) }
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

describe('AsteroidsGame — accueil et départ', () => {
  random.seed(5)
  const x = controller.game.asteroids[0].x
  assert('l\'accueil : 30 astéroïdes qui flottent, sans vaisseau', controller.state === 'ready' && controller.game.asteroids.length === R.demoCount &&
    controller.update(100).length === 0 && controller.game.asteroids[0].x !== x && !controller.game.ship.alive)
  controller.steer(1, true)
  assert('à l\'accueil : pas de commande', controller.game.rotation === 0 && !controller.game.thrust)
  const events = send('asteroidsFire')
  assert('Espace à l\'accueil : une partie commence (sans tirer)', controller.state === 'playing' &&
    named(events, 'asteroidsStateChanged')[0].state === 'playing' && controller.game.missiles.length === 0 && controller.game.asteroids.length === 4 &&
    controller.game.ship.alive)
})

describe('AsteroidsGame — piloter et tirer', () => {
  controller.game.alienTime = 1e9
  controller.steer(1, true)
  run(100)
  assert('tourner et accélérer', controller.game.ship.angle > 0 && Math.hypot(controller.game.ship.vx, controller.game.ship.vy) > 0)
  controller.steer(0, false)
  send('asteroidsFire')
  send('asteroidsFire')
  const events = controller.update(10)
  assert('Espace en partie : un missile par appui, et son bruitage au cycle suivant', controller.game.missiles.length === 2 &&
    events.filter(e => e === 'shot').length === 2)
  assert('le bruitage n\'est rendu qu\'une fois', !controller.update(10).includes('shot'))
})

describe('AsteroidsGame — pause', () => {
  controller.steer(-1, true)
  run(200)
  const time = controller.game.time
  send('asteroidsPause')
  assert('en pause : le temps ne passe plus, les commandes relâchées', controller.state === 'paused' && controller.update(100).length === 0 &&
    controller.game.time === time && controller.game.rotation === 0 && !controller.game.thrust)
  send('asteroidsFire')
  assert('Espace en pause : reprendre la même partie, sans tirer', controller.state === 'playing' && controller.game.time === time)
  send('asteroidsPause')
  send('asteroidsStart')
  assert('Entrée en pause : reprendre', controller.state === 'playing')
})

describe('AsteroidsGame — fin, statistiques, rejouer', () => {
  got.length = 0
  const game = controller.game
  game.lives = 1
  game.ship.alive = true
  game.alienMissile = {x: game.ship.x, y: game.ship.y, vx: 0, vy: 0, time: 100}
  run(10)
  const ended = named(got, 'gameEnded')[0]
  assert('plus de vie : over, gameEnded lost', controller.state === 'over' && ended?.game === 'asteroids' && ended.outcome === 'lost' &&
    ended.score === game.score && ended.duration === Math.round(game.time / 1000) && typeof ended.at === 'string' && ended.device === 'pc' &&
    ended.details.levels === game.level - 1 && ended.details.asteroids === game.destroyed && ended.details.aliens === game.aliensDestroyed)
  assert('finie : plus rien ne bouge', controller.update(100).length === 0)
  now += ASTEROIDS_REPLAY_DELAY - 100
  send('asteroidsFire')
  send('asteroidsStart')
  assert('avant le délai : Espace et Entrée ne relancent pas', controller.state === 'over' && !controller.canReplay)
  now += 100
  send('asteroidsFire')
  assert('après le délai : Espace relance une partie neuve', controller.state === 'playing' && controller.game.time === 0 && controller.game.lives === 3)
})

describe('AsteroidsGame — abandon', () => {
  run(1000)
  const events = send('asteroidsNew')
  const ended = named(events, 'gameEnded')[0]
  assert('une partie commencée remplacée : abandonnée', ended?.outcome === 'abandoned' && controller.state === 'playing' && controller.game.time === 0)
  const again = send('asteroidsNew')
  assert('une partie pas encore commencée : rien d\'abandonné', named(again, 'gameEnded').length === 0)
})

describe('AsteroidsGame — réservé au PC', () => {
  assert('Asteroids : seulement sur PC', brickOnlyOnPC.split('|').includes('ast') && brickOnDevice('ast', 'pc') && !brickOnDevice('ast', 'phone'))
  assert('les autres jeux : partout', ['alx', 'spi', 'bko', 'sdk'].every(b => brickOnDevice(b, 'pc') && brickOnDevice(b, 'phone')))
})

Date.now = realNow
