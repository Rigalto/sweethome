// tests/test-asteroids.mjs — node tests/run.mjs Asteroids
// Le modèle d'Asteroids (components/game-components/game-asteroids.mjs) : le vaisseau (rotation, poussée, friction
// indépendante de la cadence, univers torique), les missiles, les astéroïdes et leur découpe, les niveaux, les aliens,
// les vies, le retour du vaisseau, la fin, l'accueil. Le hasard vient d'une graine fixe.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {AsteroidsGame, ASTEROIDS_RULES as R, ASTEROIDS_WIDTH as W, ASTEROIDS_HEIGHT as H} from '/components/game-components/game-asteroids.mjs'

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps
const run = (game, ms, step = 10) => {
  const events = []
  for (let i = Math.round(ms / step); i > 0; i--) { events.push(...game.step(step)) }
  return events
}
// une partie sans astéroïde ni alien, pour tester une chose à la fois (un astéroïde lointain évite le niveau suivant)
const empty = () => {
  const game = new AsteroidsGame()
  game.asteroids = [{x: 30, y: 30, vx: 0, vy: 0, size: 4, radius: 12, rotation: 0, spin: 0, shape: []}]
  game.alienTime = 1e9
  return game
}
const rock = (x, y, size = 1) => ({x, y, vx: 0, vy: 0, size, radius: R.asteroidRadius / size, rotation: 0, spin: 0, shape: []})

describe('Asteroids — départ', () => {
  random.seed(1)
  const game = new AsteroidsGame()
  assert('3 vies, niveau 1, score nul', game.lives === 3 && game.level === 1 && game.score === 0 && !game.over && game.time === 0)
  assert('le vaisseau au centre, immobile, nez en haut', game.ship.alive && game.ship.x === W / 2 && game.ship.y === H / 2 && game.ship.angle === 0 &&
    game.ship.vx === 0)
  assert('niveau 1 : 4 gros astéroïdes, loin du vaisseau', game.asteroids.length === 4 && game.asteroids.every(a => a.size === 1 &&
    Math.hypot(a.x - W / 2, a.y - H / 2) >= R.asteroidSafeZone))
  assert('une forme pour chacun', game.asteroids.every(a => a.shape.length >= 8 && a.shape.every(p => Math.hypot(p.x, p.y) <= a.radius + 1)))
  assert('ni missile ni alien', game.missiles.length === 0 && game.alien === null && game.alienMissile === null)
})

describe('Asteroids — le vaisseau', () => {
  const game = empty()
  game.rotation = 1
  game.step(100)
  assert('il tourne', near(game.ship.angle, R.shipRotation * 100))
  game.rotation = 0
  game.ship.angle = 0
  game.thrust = true
  game.step(10)
  assert('la poussée l\'envoie vers son nez (le haut)', game.ship.vy < 0 && near(game.ship.vx, 0) && game.flames.length > 0)
  run(game, 5000)
  assert('sa vitesse est bornée', Math.hypot(game.ship.vx, game.ship.vy) <= R.shipMaxSpeed + 1e-9)
  game.thrust = false
  // la friction ne dépend pas de la cadence : 60 ou 120 images par seconde donnent la même vitesse
  const a = empty()
  const b = empty()
  a.ship.vx = b.ship.vx = 0.2
  run(a, 1000, 1000 / 60)
  run(b, 1000, 1000 / 120)
  assert('la friction ne dépend pas de la cadence', near(a.ship.vx, b.ship.vx, 1e-4) && a.ship.vx < 0.2)
  const c = empty()
  c.ship.x = W + R.shipRadius - 1
  c.ship.vx = 0.1
  c.step(20)
  assert('univers torique : sorti à droite, il rentre à gauche', c.ship.x < 0)
  run(c, 2000)
  assert('la flamme s\'éteint sans poussée', c.flames.length === 0)
})

describe('Asteroids — les missiles', () => {
  const game = empty()
  assert('4 missiles en vol, pas plus', [1, 2, 3, 4].every(() => game.fire()) && !game.fire() && game.missiles.length === 4)
  const missile = game.missiles[0]
  assert('ils partent du nez, vers le nez', near(missile.x, W / 2) && near(missile.y, H / 2 - R.shipNose) && near(missile.vy, -R.missileSpeed))
  run(game, R.missileTime + 20)
  assert('ils disparaissent après 0,65 s', game.missiles.length === 0 && game.fire())
})

describe('Asteroids — les astéroïdes', () => {
  random.seed(2)
  const game = empty()
  game.asteroids = [rock(W / 2, 100), rock(50, 50, 4)]
  game.missiles = [{x: W / 2, y: 100, vx: 0, vy: 0, time: 100}]
  const events = game.step(1)
  assert('un gros touché : deux moyens à sa place, 20 points', events.includes('asteroid') && game.score === 20 && game.destroyed === 1 &&
    game.asteroids.filter(a => a.size === 2).length === 2 && game.asteroids.filter(a => a.size === 2).every(a => near(a.x, W / 2, 1) && near(a.y, 100, 1)) &&
    game.missiles.length === 0)
  game.asteroids = [rock(W / 2, 100, 2), rock(50, 50, 4)]
  game.missiles = [{x: W / 2, y: 100, vx: 0, vy: 0, time: 100}, {x: W / 2 + 1, y: 100, vx: 0, vy: 0, time: 100}]
  game.step(1)
  assert('deux missiles sur le même astéroïde : coupé une seule fois', game.score === 70 && game.asteroids.filter(a => a.size === 4).length === 3 &&
    game.missiles.length === 1)
  game.missiles = []
  game.asteroids = [rock(W / 2, 100, 4)]
  game.missiles = [{x: W / 2, y: 100, vx: 0, vy: 0, time: 100}]
  const last = game.step(1)
  assert('le dernier petit : 100 points, et le niveau suivant (5 gros)', game.score === 170 && last.includes('level') && game.level === 2 &&
    game.asteroids.length === 5 && game.asteroids.every(a => a.size === 1))
})

describe('Asteroids — le vaisseau détruit', () => {
  const game = empty()
  game.asteroids = [rock(W / 2 + 10, H / 2), rock(W / 2 - 10, H / 2)]
  const events = game.step(1)
  assert('contre deux astéroïdes à la fois : une seule vie perdue', events.filter(e => e === 'ship').length === 1 && game.lives === 2 && !game.ship.alive &&
    game.fragments.length === R.fragmentCount)
  assert('détruit, il ne tire plus', !game.fire())
  game.asteroids = [rock(30, 30, 4)]
  run(game, R.fragmentTime - 20)
  assert('pas de retour tant que les débris volent', !game.ship.alive)
  run(game, 40)
  assert('les débris disparus, la place libre : il revient au centre', game.ship.alive && game.ship.x === W / 2 && game.ship.vx === 0)
  game.ship.alive = false
  game.asteroids = [rock(W / 2 + 60, H / 2, 4)] // à 48 px du centre (bord compris)
  game.safeZone = R.shipSafeZone
  run(game, 1000)
  assert('un astéroïde trop près du centre : il attend', !game.ship.alive)
  run(game, 9000)
  assert('la marge exigée diminue avec l\'attente : il finit par revenir', game.ship.alive)
})

describe('Asteroids — les aliens', () => {
  random.seed(4)
  const game = empty()
  game.alienTime = 10
  game.step(20)
  const alien = game.alien
  assert('il apparaît sur un bord, de côté', alien !== null && (alien.x < 0 || alien.x > W) && alien.vy === 0 && near(Math.abs(alien.vx), R.alienSpeed))
  assert('niveau 1 : un mineur', alien.type === 'miner' && alien.radius === R.alienRadius.miner)
  alien.x = 300
  game.missiles = [{x: alien.x, y: alien.y, vx: 0, vy: 0, time: 100}]
  const events = game.step(1)
  assert('abattu : 150 points, le suivant plus tard', events.includes('alien') && game.score === 150 && game.aliensDestroyed === 1 && game.alien === null &&
    near(game.alienTime, Math.max(R.alienRespawnMin, R.alienRespawnTime - R.alienRespawnDelta)))
  const army = empty()
  army.alien = {type: 'army', radius: 14, x: 100, y: 100, vx: R.alienSpeed, vy: 0, turnTime: 1e9}
  army.alienFireTime = 1
  const shot = army.step(5)
  const m = army.alienMissile
  const toShip = Math.atan2(H / 2 - 100, W / 2 - 100)
  assert('le militaire tire vers le vaisseau', shot.includes('alienShot') && m !== null && near(Math.atan2(m.vy, m.vx), toShip, 0.01))
  army.alienMissile = {x: W / 2, y: H / 2, vx: 0, vy: 0, time: 100}
  army.step(1)
  assert('son tir détruit le vaisseau', !army.ship.alive && army.lives === 2 && army.alienMissile === null)
  const crash = empty()
  crash.asteroids = [rock(200, 200, 2), rock(30, 30, 4)]
  crash.alien = {type: 'miner', radius: 24, x: 200, y: 200, vx: 0, vy: 0, turnTime: 1e9}
  assert('contre un astéroïde : détruit, sans points', crash.step(1).includes('alienCrash') && crash.alien === null && crash.score === 0)
  crash.alien = {type: 'miner', radius: 24, x: 400, y: 400, vx: 0, vy: 0, turnTime: 1e9}
  crash.alienMissile = {x: 200, y: 200, vx: 0, vy: 0, time: 100}
  crash.step(1)
  assert('son tir casse un astéroïde, sans points', crash.asteroids.filter(a => a.size === 4).length === 3 && crash.score === 0)
  const ram = empty()
  ram.alien = {type: 'miner', radius: 24, x: W / 2 + 20, y: H / 2, vx: 0, vy: 0, turnTime: 1e9}
  const both = ram.step(1)
  assert('contre le vaisseau : les deux détruits', both.includes('alienCrash') && both.includes('ship') && ram.lives === 2 && ram.alien === null)
  ram.alien = {type: 'miner', radius: 24, x: W / 2, y: H / 2, vx: 0, vy: 0, turnTime: 1e9}
  ram.step(1)
  assert('le vaisseau détruit ne perd plus de vie contre l\'alien', ram.lives === 2)
  const late = empty()
  late.level = 20
  let armies = 0
  random.seed(9)
  for (let i = 0; i < 200; i++) {
    late.alien = null
    late.alienTime = 0
    late.step(1)
    if (late.alien?.type === 'army') { armies++ }
  }
  assert('aux niveaux élevés, le militaire est plus fréquent (' + armies + '/200)', armies > 80)
})

describe('Asteroids — vies et fin', () => {
  const game = empty()
  game.score = R.lifeBonus + 1
  assert('une vie de plus au-delà de 10 000 points', game.step(1).includes('bonus') && game.lives === 4 && !game.step(1).includes('bonus'))
  const end = empty()
  end.lives = 1
  end.asteroids.push(rock(W / 2, H / 2, 4))
  const events = end.step(1)
  assert('la dernière vie perdue : perdu (une seule fois)', events.at(-1) === 'over' && end.over && events.filter(e => e === 'over').length === 1)
  assert('perdu : plus rien ne bouge', end.step(10).length === 0 && !end.fire())
  end.reset()
  assert('reset : une partie neuve', !end.over && end.lives === 3 && end.score === 0 && end.level === 1 && end.asteroids.length === 4)
})

describe('Asteroids — accueil', () => {
  random.seed(6)
  const game = new AsteroidsGame()
  game.demo()
  assert('30 astéroïdes de toutes tailles, pas de vaisseau', game.asteroids.length === R.demoCount && !game.ship.alive &&
    new Set(game.asteroids.map(a => a.size)).size === 3)
  const x = game.asteroids[0].x
  game.drift(100)
  assert('ils flottent', game.asteroids[0].x !== x && game.time === 0)
})

describe('Asteroids — une partie reproductible', () => {
  const play = () => {
    random.seed(42)
    const game = new AsteroidsGame()
    let t = 0
    while (!game.over && t < 300000) {
      game.rotation = Math.sin(t / 900) > 0 ? 1 : -1
      game.thrust = Math.sin(t / 2300) > 0.6
      if (t % 200 === 0) { game.fire() }
      game.step(10)
      t += 10
    }
    return `${game.score}/${game.destroyed}/${game.aliensDestroyed}/${game.level}/${game.over}`
  }
  const first = play()
  assert('même graine, même partie : ' + first, first === play())
})
