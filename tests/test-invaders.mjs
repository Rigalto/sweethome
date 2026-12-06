// tests/test-invaders.mjs — node tests/run.mjs Invaders
// Le modèle de Space Invaders (components/game-components/game-invaders.mjs) : la vague et ses à-coups, le vaisseau et
// son tir, les bombes, les boucliers, le boss, le score, les vies, la vague suivante, la fin. Le hasard vient d'une
// graine fixe.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {InvadersGame, INVADERS_RULES as R, INVADERS_WIDTH, INVADERS_HEIGHT, INVADERS_EXPLOSION_TIME} from '/components/game-components/game-invaders.mjs'

const near = (a, b) => Math.abs(a - b) < 1e-6
// fait avancer la partie par pas de 10 ms, et renvoie tous les événements
const run = (game, ms, step = 10) => {
  const events = []
  for (let t = 0; t < ms; t += step) { events.push(...game.step(step)) }
  return events
}
// une partie sans bombe ni boss (les délais repoussés), pour tester une chose à la fois
const quiet = () => {
  const game = new InvadersGame()
  game.bombTime = -1e9
  game.bossTime = -1e9
  return game
}

describe('Invaders — départ', () => {
  const game = new InvadersGame()
  assert('3 vies, score nul, aucune vague terminée', game.lives === 3 && game.score === 0 && game.waves === 0 && !game.over && game.time === 0)
  assert('55 aliens, 5 rangées de 11', game.aliens.length === 55 && game.aliens.filter(a => a.row === 0).length === 11)
  assert('les types par rangée : 1, 2, 2, 3, 3', game.aliens.filter(a => a.type === 1).length === 11 && game.aliens.filter(a => a.type === 3).length === 22)
  assert('le premier alien au point de départ', near(game.alienCenter(game.aliens[0]).x, R.swarmX) && near(game.alienCenter(game.aliens[0]).y, R.swarmY))
  assert('4 boucliers intacts', game.shields.length === 4 && game.shields.every(s => s.strength === R.shieldStrength))
  assert('le vaisseau au milieu, ni tir, ni bombe, ni boss', game.ship.x === INVADERS_WIDTH / 2 && game.laser === null && game.bombs.length === 0 && game.boss === null)
})

describe('Invaders — la vague', () => {
  const game = quiet()
  run(game, 500)
  assert('elle avance vers la droite', near(game.swarm.x, R.swarmX + R.swarmSpeed * 500))
  run(game, 510)
  const x = game.swarm.x
  run(game, 900)
  assert('après 1 s de mouvement : 1 s d\'arrêt', game.swarm.paused && game.swarm.x === x)
  run(game, 200)
  assert('puis elle repart', !game.swarm.paused && game.swarm.x > x)
  game.swarm.x = R.swarmRight - 0.01
  game.swarm.paused = false
  game.swarm.time = 0
  game.step(10)
  assert('au bord droit : demi-tour, descente, arrêt, accélération', game.swarm.direction === -1 && game.swarm.y === R.swarmY + R.swarmJump &&
    game.swarm.paused && near(game.swarm.speed, R.swarmSpeed * R.swarmEdgeSpeed))
  game.swarm.x = R.swarmLeft + 0.01
  game.swarm.paused = false
  game.swarm.time = 0
  game.step(10)
  assert('au bord gauche : de nouveau vers la droite, un cran plus bas', game.swarm.direction === 1 && game.swarm.y === R.swarmY + 2 * R.swarmJump)
})

describe('Invaders — le vaisseau et son tir', () => {
  const game = quiet()
  game.direction = 1
  game.step(100)
  assert('il suit la direction demandée', near(game.ship.x, INVADERS_WIDTH / 2 + R.shipSpeed * 100))
  game.direction = -1
  run(game, 5000)
  assert('il ne sort pas de l\'écran', game.ship.x === R.shipWidth / 2)
  game.direction = 0
  assert('un tir, pas deux à la fois', game.fire() && !game.fire())
  assert('le tir part du nez du vaisseau', game.laser.x === game.ship.x && game.laser.y === R.shipY - R.shipHeight / 2)
  game.ship.x = 300 // loin des boucliers
  game.laser.x = 300
  game.step(100)
  assert('il monte', near(game.laser.y, R.shipY - R.shipHeight / 2 - R.laserSpeed * 100))
  game.laser.y = 5
  game.aliens = [{col: 0, row: 0, type: 1, exploded: true, boom: 0}]
  run(game, 100)
  assert('sorti par le haut, il disparaît ; on peut retirer', game.laser === null && game.fire())
})

describe('Invaders — le tir touche', () => {
  const game = quiet()
  const target = game.aliens.find(a => a.row === 4 && a.col === 3)
  const {x, y} = game.alienCenter(target)
  game.laser = {x, y: y + 20}
  const events = game.step(1)
  assert('un alien de la rangée du bas : 10 points, il explose', events.includes('alien') && target.exploded && game.score === 10 && game.kills === 1 && game.laser === null)
  run(game, INVADERS_EXPLOSION_TIME + 10)
  assert('l\'explosion finie, il disparaît', !game.aliens.includes(target) && game.aliens.length === 54)
  const top = game.aliens.find(a => a.row === 0 && a.col === 0)
  const c = game.alienCenter(top)
  game.laser = {x: c.x, y: c.y}
  game.step(1)
  assert('un alien de la rangée du haut : 40 points', game.score === 50)
  game.boss = {x: 400, fromRight: false, speed: 0, exploded: false, boom: 0}
  game.laser = {x: 400, y: R.bossY}
  assert('le boss : 100 points', game.step(1).includes('boss') && game.score === 150 && game.bosses === 1 && game.boss.exploded)
  game.bombs = [{x: 200, y: 300, big: false}]
  game.laser = {x: 200, y: 300}
  assert('une bombe : détruite avec le tir', game.step(1).includes('bombHit') && game.bombs.length === 0 && game.laser === null)
  const shield = game.shields[1]
  game.laser = {x: shield.x, y: R.shieldY}
  assert('un bouclier : il s\'abîme', game.step(1).includes('shield') && shield.strength === R.shieldStrength - 1 && game.laser === null)
  shield.strength = 0
  game.laser = {x: shield.x, y: R.shieldY}
  game.step(1)
  assert('un bouclier détruit ne protège plus', game.laser !== null)
})

describe('Invaders — les bombes', () => {
  random.seed(3)
  const game = new InvadersGame()
  game.bossTime = -1e9
  const events = run(game, R.bombDelay + 10)
  assert('toutes les 2 s, un alien tire', game.bombs.length === 1 && (events.includes('bomb') || events.includes('bigBomb')))
  for (const alien of game.aliens) { alien.exploded = alien.row !== 0 || alien.col !== 5 }
  game.bombs = []
  game.bombTime = R.bombDelay
  const shot = game.step(1)
  const bomb = game.bombs[0]
  const {x, y} = game.alienCenter(game.aliens.find(a => !a.exploded))
  assert('seul un alien intact tire ; la rangée du haut : une super bombe, sous lui', shot.includes('bigBomb') && bomb.big && near(bomb.x, x) &&
    bomb.y > y)
  const b2 = quiet()
  b2.bombs = [{x: b2.shields[0].x, y: R.shieldY - 30, big: false}]
  assert('sur un bouclier : il s\'abîme, la bombe disparaît', run(b2, 200).includes('shield') && b2.shields[0].strength === R.shieldStrength - 1 && b2.bombs.length === 0)
  b2.ship.x = 300
  b2.bombs = [{x: 300, y: R.shipY - 30, big: true}]
  const hit = run(b2, 200)
  assert('sur le vaisseau : une vie de moins, il explose, ne tire plus', hit.includes('ship') && b2.lives === 2 && b2.ship.exploded && !b2.fire())
  b2.bombs = [{x: 300, y: R.shipY, big: false}]
  b2.step(1)
  assert('en explosion, il n\'est plus touché', b2.lives === 2)
  run(b2, INVADERS_EXPLOSION_TIME)
  assert('puis il revient au milieu', !b2.ship.exploded && b2.ship.x === INVADERS_WIDTH / 2)
  b2.bombs = [{x: 10, y: INVADERS_HEIGHT - 5, big: false}]
  run(b2, 200)
  assert('une bombe sortie par le bas disparaît', b2.bombs.length === 0)
})

describe('Invaders — le boss', () => {
  random.seed(1)
  const game = new InvadersGame()
  game.bombTime = -1e9
  run(game, R.bossDelay)
  assert('pas avant 4 s', game.boss === null)
  run(game, 20)
  const boss = game.boss
  assert('puis il entre par un côté', boss !== null && (boss.fromRight ? boss.x > INVADERS_WIDTH : boss.x < 0))
  run(game, 30000)
  assert('il traverse et sort ; le suivant 4 s plus tard', game.boss === null || game.boss !== boss)
  game.waves = 2
  game.boss = null
  game.bossTime = R.bossDelay
  game.step(10)
  assert('plus rapide à chaque vague', near(game.boss.speed, R.bossSpeed * (1 + 2 * R.swarmWaveSpeed)))
})

describe('Invaders — vague suivante, vies, fin', () => {
  const game = quiet()
  game.shields[0].strength = 1
  game.aliens = [{col: 0, row: 0, type: 1, exploded: true, boom: INVADERS_EXPLOSION_TIME}]
  const events = game.step(10)
  assert('la vague détruite : la suivante, une vie de plus', events.includes('wave') && events.includes('bonus') && game.waves === 1 && game.lives === 4 &&
    game.aliens.length === 55)
  assert('la vague suivante : plus rapide, boucliers neufs', near(game.swarm.speed, R.swarmSpeed * (1 + R.swarmWaveSpeed)) && game.shields[0].strength === R.shieldStrength)
  game.lives = R.maxLives
  game.aliens = []
  assert('5 vies au plus', !game.step(10).includes('bonus') && game.lives === R.maxLives)
  const low = quiet()
  low.swarm.y = R.invasion - 4 * R.alienDy + 1
  const over = low.step(10)
  assert('la vague trop basse : perdu (une seule fois)', over.filter(e => e === 'over').length === 1 && low.over && low.invaded)
  assert('perdu : plus rien ne bouge, plus de tir', low.step(10).length === 0 && !low.fire())
  for (const alien of low.aliens) { alien.exploded = alien.row !== 0 }
  low.over = false
  low.step(10)
  assert('seuls les aliens intacts comptent', !low.over)
  const dead = quiet()
  dead.lives = 1
  dead.ship.x = 300
  dead.bombs = [{x: 300, y: R.shipY, big: false}]
  const end = dead.step(1)
  assert('plus de vie : perdu', end.includes('ship') && end.at(-1) === 'over' && dead.over && !dead.invaded)
  assert('le temps de jeu', near(dead.time, 1))
  dead.reset()
  assert('reset : une partie neuve', !dead.over && dead.lives === 3 && dead.score === 0 && dead.time === 0 && dead.aliens.length === 55)
})

describe('Invaders — une partie reproductible', () => {
  const play = () => {
    random.seed(42)
    const game = new InvadersGame()
    let t = 0
    while (!game.over && t < 600000) {
      game.direction = Math.sin(t / 700) > 0 ? 1 : -1
      if (t % 300 === 0) { game.fire() }
      game.step(10)
      t += 10
    }
    return `${game.score}/${game.kills}/${game.waves}/${game.over}`
  }
  const first = play()
  assert('même graine, même partie : ' + first, first === play())
})
