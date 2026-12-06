// tests/test-aliens.mjs — node tests/run.mjs Aliens
// Le modèle d'Aliens (components/game-components/game-aliens.mjs) : le canon et ses boulets, l'apparition et la chute
// des aliens, les collisions, l'avion, le score, les vies, le bonus, la fin, le temps de jeu. Le hasard vient d'une
// graine fixe.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {AliensGame, ALIENS_RULES as R, ALIENS_CANNON, ALIENS_GROUND, ALIENS_WIDTH, ALIENS_EXPLOSION_TIME} from '/components/game-components/game-aliens.mjs'

const near = (a, b) => Math.abs(a - b) < 1e-9
// fait avancer la partie par pas de 10 ms, et renvoie tous les événements
const run = (game, ms, step = 10) => {
  const events = []
  for (let t = 0; t < ms; t += step) { events.push(...game.step(step)) }
  return events
}
// un alien posé à la main
const alien = (x, y) => ({x, y, vy: 0.1, radius: R.alienRadius, exploded: false, boom: 0})

describe('Aliens — départ', () => {
  const game = new AliensGame()
  assert('3 vies, score nul, rien à l\'écran', game.lives === 3 && game.score === 0 && game.balls.length === 0 &&
    game.aliens.length === 0 && game.plane === null && !game.over && game.time === 0)
  assert('le canon vertical, sa bouche au-dessus de l\'axe', game.angle === 0 && near(game.mouth.x, ALIENS_CANNON.x) &&
    near(game.mouth.y, ALIENS_CANNON.y - ALIENS_CANNON.mouth))
})

describe('Aliens — canon et boulets', () => {
  const game = new AliensGame()
  game.aim(ALIENS_CANNON.x + 300, ALIENS_CANNON.y - 300)
  assert('viser : l\'angle vers le point', near(game.angle, Math.PI / 4))
  game.aim(0, ALIENS_GROUND + 1)
  assert('sous le sol : ignoré', near(game.angle, Math.PI / 4))
  assert('trois boulets au plus', game.fire() && game.fire() && game.fire() && !game.fire() && game.balls.length === 3)
  const ball = game.balls[0]
  assert('un boulet part de la bouche, dans l\'axe du canon', near(ball.x, game.mouth.x) && near(ball.vx, R.ballSpeed * Math.SQRT1_2) &&
    near(ball.vy, -R.ballSpeed * Math.SQRT1_2))
  game.step(100)
  assert('il avance, il vieillit', near(ball.x, game.mouth.x + 30 * Math.SQRT1_2) && ball.age === 100)
  run(game, 3000)
  assert('sorti de l\'écran : retiré, on peut tirer de nouveau', game.balls.length === 0 && game.fire())
})

describe('Aliens — aliens', () => {
  random.seed(7)
  const game = new AliensGame()
  run(game, 990)
  assert('pas d\'alien avant une seconde', game.aliens.length === 0)
  run(game, 20)
  const first = game.aliens[0]
  assert('puis un alien, en haut d\'une colonne facile, à la vitesse de départ', game.aliens.length === 1 &&
    R.alienColumnsEasy.includes(first.x) && first.y < 0 && first.vy === 0.1)
  run(game, 3100)
  assert('un par seconde, quatre au plus', game.aliens.length === 4)
  run(game, 500)
  assert('jamais plus de quatre', game.aliens.length === 4)
  const events = run(game, 5000)
  assert('au sol : une vie de moins par alien', events.filter(e => e === 'landed').length === 3 && game.lives === 0)
  assert('la partie finie après trois aliens au sol', game.over && game.lives <= 0 && events.at(-1) === 'over')
  assert('finie : plus rien ne bouge', game.step(100).length === 0 && !game.fire())
  const fast = new AliensGame()
  fast.score = 60
  run(fast, 1010)
  assert('plus tard : les autres colonnes, plus vite', R.alienColumns.includes(fast.aliens[0].x) && near(fast.aliens[0].vy, 0.1 + 0.015 * 3))
})

describe('Aliens — collisions et score', () => {
  const game = new AliensGame()
  game.alienTime = 1e9 // pas d'autre alien
  game.aliens.push(alien(ALIENS_CANNON.x, 200), alien(ALIENS_CANNON.x, 150))
  game.fire()
  let events = []
  for (let i = 0; i < 200 && !events.includes('hit'); i++) { events = game.step(10) }
  assert('un boulet abat un seul alien, le plus bas', events.filter(e => e === 'hit').length === 1 && game.score === 1 && game.kills === 1 &&
    game.aliens[0].exploded && !game.aliens[1].exploded && game.balls.length === 0)
  const exploded = game.aliens[0]
  const y = exploded.y
  run(game, ALIENS_EXPLOSION_TIME - 20)
  assert('l\'explosion garde sa place, sans bouger', game.aliens.includes(exploded) && exploded.y === y)
  run(game, 30)
  assert('puis il disparaît', !game.aliens.includes(exploded))
})

describe('Aliens — avion', () => {
  random.seed(11)
  const game = new AliensGame()
  game.alienTime = 1e9
  run(game, 4990)
  assert('pas d\'avion avant 5 s', game.plane === null)
  run(game, 20)
  const plane = game.plane
  assert('puis un avion, d\'un bord, dans la bande d\'altitude', plane !== null && plane.y >= R.planeAltitude[0] && plane.y <= R.planeAltitude[1] &&
    (plane.fromRight ? plane.vx < 0 && plane.x > ALIENS_WIDTH : plane.vx > 0 && plane.x < 0))
  // un boulet sur l'avion, une fois entré dans l'écran
  run(game, 2000)
  game.balls.push({x: plane.x, y: plane.y, vx: 0, vy: 0, radius: R.ballRadius, age: 0})
  const events = game.step(10)
  assert('abattu : −10, le score devient négatif', events.includes('plane') && game.score === -10 && game.planesHit === 1 && plane.exploded)
  run(game, ALIENS_EXPLOSION_TIME)
  assert('après l\'explosion : plus d\'avion', game.plane === null)
  run(game, 4990)
  assert('le suivant 5 s après', game.plane === null)
  run(game, 20)
  assert('le voici', game.plane !== null)
  run(game, 13000)
  assert('une traversée complète (1264 px à 0,1 px/ms), puis plus d\'avion', game.plane === null)
})

describe('Aliens — bonus, temps de jeu', () => {
  const game = new AliensGame()
  game.alienTime = 1e9
  game.planeTime = 1e9
  game.score = 12
  game.aliens.push(alien(ALIENS_CANNON.x, 200))
  game.fire()
  const events = run(game, 2000)
  assert('le score dépasse 12 : une vie de plus', events.includes('bonus') && game.lives === 4 && game.nextLife === 24)
  assert('le temps de jeu : la somme des pas', game.time === 2000)
  game.reset()
  assert('reset : une nouvelle partie', game.lives === 3 && game.score === 0 && game.time === 0 && game.aliens.length === 0)
})
