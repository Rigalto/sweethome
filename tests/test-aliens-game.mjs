// tests/test-aliens-game.mjs — node tests/run.mjs AliensGame
// Le contrôleur d'Aliens : les états, la pause, la fin et les statistiques, l'abandon.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {bus} from 'ricochet/core/bus.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {aliensController as controller, ALIENS_BACKGROUNDS} from '/components/game-components/game-aliens.mjs'

const got = []
for (const name of ['aliensStateChanged', 'gameEnded']) { bus.on(name, payload => got.push([name, payload])) }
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

describe('AliensGame — accueil et départ', () => {
  random.seed(5)
  assert('l\'accueil : rien ne bouge, pas de tir', controller.state === 'ready' && controller.update(100).length === 0 && !controller.fire())
  const events = send('aliensStart')
  assert('commencer : une partie, un fond au hasard', controller.state === 'playing' && named(events, 'aliensStateChanged')[0].state === 'playing' &&
    controller.background >= 1 && controller.background <= ALIENS_BACKGROUNDS)
  assert('viser et tirer pendant la partie', (controller.aim(900, 100), controller.game.angle > 0) && controller.fire())
})

describe('AliensGame — pause', () => {
  run(500)
  const time = controller.game.time
  send('aliensPause')
  assert('en pause : le temps ne passe plus, pas de tir', controller.state === 'paused' && controller.update(100).length === 0 &&
    controller.game.time === time && !controller.fire())
  send('aliensStart')
  assert('reprendre : la même partie', controller.state === 'playing' && controller.game.time === time)
})

describe('AliensGame — fin et statistiques', () => {
  got.length = 0
  run(20000)
  const ended = named(got, 'gameEnded')[0]
  assert('les vies perdues : over, gameEnded lost', controller.state === 'over' && ended?.game === 'aliens' && ended.outcome === 'lost' &&
    ended.score === controller.game.score && ended.duration === Math.round(controller.game.time / 1000) && typeof ended.at === 'string' &&
    ended.device === 'pc' && ended.details.kills === controller.game.kills)
  assert('finie : plus rien ne bouge', controller.update(100).length === 0)
  send('aliensStart')
  assert('rejouer : une nouvelle partie', controller.state === 'playing' && controller.game.time === 0 && controller.game.lives === 3)
})

describe('AliensGame — abandon', () => {
  run(1000)
  const events = send('aliensNew')
  const ended = named(events, 'gameEnded')[0]
  assert('une partie commencée remplacée : abandonnée', ended?.outcome === 'abandoned' && controller.state === 'playing' && controller.game.time === 0)
  const again = send('aliensNew')
  assert('une partie pas encore commencée : rien d\'abandonné', named(again, 'gameEnded').length === 0)
})
