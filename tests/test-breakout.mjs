// tests/test-breakout.mjs — node tests/run.mjs Breakout
// Le modèle du casse-brique (components/game-components/game-breakout.mjs) : les niveaux et leurs briques, la raquette
// (clavier, souris), le lancement, les rebonds, les briques (simples, saumon, argent, or), les pilules et leurs effets,
// la balle perdue, le niveau suivant, la triche, la fin, les petits pas. Le hasard vient d'une graine fixe.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {BreakoutGame, BREAKOUT_RULES as R, BREAKOUT_WIDTH as W, BREAKOUT_HEIGHT as H} from '/components/game-components/game-breakout.mjs'
import {gameLevels} from '/components/game-components/game-breakout-levels.mjs'

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps
const run = (game, ms, step = 10) => {
  const events = []
  for (let i = Math.round(ms / step); i > 0; i--) { events.push(...game.step(step)) }
  return events
}
const gold = {x: 0, y: 0, width: 55, height: 20, color: 'gold', hits: Infinity}
// une brique lointaine, qui garde le niveau ouvert (l'or ne compte pas : un niveau d'or seul est fini)
const keeper = () => ({x: 458, y: 0, width: 55, height: 20, color: 'blue', hits: 1})
// une partie lancée, avec une seule brique (et la brique lointaine)
const lone = brick => {
  const game = new BreakoutGame()
  game.bricks = [brick, keeper()]
  game.launch()
  return game
}
const ballAt = (game, x, y, vx, vy) => Object.assign(game.balls[0], {x, y, vx, vy, speed: Math.hypot(vx, vy)})

describe('Breakout — départ', () => {
  random.seed(1)
  const game = new BreakoutGame()
  assert('5 vies, niveau 1, score nul', game.lives === 5 && game.level === 1 && game.score === 0 && !game.over && game.time === 0 && !game.cheated)
  const count = gameLevels[0].join('').replace(/-/g, '').length
  assert('les briques du premier tableau (' + count + ')', game.bricks.length === count && game.bricks[0].color === 'silver' && game.bricks[0].hits === 3)
  assert('les briques en grille, 9 colonnes', game.bricks.every(b => b.x >= 0 && b.x + b.width <= W) && game.bricks[1].x - game.bricks[0].x === R.brickWidth + R.brickGap)
  assert('la raquette normale, au milieu', game.paddle.width === 128 && near(game.paddle.x + 64, W / 2))
  const ball = game.balls[0]
  assert('une balle, collée sur la raquette, prête à monter', game.balls.length === 1 && game.stuck && near(ball.x, W / 2) && ball.vy < 0 &&
    Math.abs(Math.atan2(ball.vx, -ball.vy)) <= R.ballLaunch + 1e-9)
})

describe('Breakout — raquette et lancement', () => {
  const game = new BreakoutGame()
  game.direction = -1
  game.step(100)
  assert('le clavier la déplace', near(game.paddle.x, W / 2 - 64 - R.paddleSpeed * 100))
  assert('la balle collée la suit', near(game.balls[0].x, game.paddle.x + 64))
  run(game, 3000)
  assert('elle ne sort pas du terrain', game.paddle.x === 0)
  game.direction = 0
  game.moveTo(400)
  game.step(100)
  assert('la souris : la raquette rejoint le pointeur à la vitesse du clavier', near(game.paddle.x, R.paddleSpeed * 100))
  run(game, 2000)
  assert('… et s\'y arrête, le milieu sous le pointeur', game.paddle.x === 336)
  game.moveTo(1000)
  run(game, 2000)
  assert('bornée à droite', game.paddle.x === W - 128)
  game.moveTo(100)
  game.direction = -1
  game.step(100)
  game.direction = 0
  const x = game.paddle.x
  game.step(100)
  assert('le clavier l\'emporte, et fait oublier le pointeur', game.target === null && game.paddle.x === x)
  assert('lancer : la balle part', game.launch() && !game.stuck && !game.launch())
  const y = game.balls[0].y
  game.step(10)
  assert('elle monte', game.balls[0].y < y)
})

describe('Breakout — rebonds', () => {
  const game = lone({x: 0, y: 40, width: 55, height: 20, color: 'blue', hits: 1})
  ballAt(game, 300, 15, 0.1, -0.3)
  assert('le plafond', game.step(20).includes('wall') && game.balls[0].vy > 0)
  ballAt(game, 508, 300, 0.3, 0.1)
  assert('le mur de droite', game.step(20).includes('wall') && game.balls[0].vx < 0)
  game.paddle.x = 200
  ballAt(game, 264, R.paddleY - 12, 0, 0.3)
  assert('la raquette, au milieu : droit vers le haut', game.step(20).includes('paddle') && near(game.balls[0].vx, 0) && game.balls[0].vy < 0)
  ballAt(game, 200 + 128 * 0.9, R.paddleY - 12, 0, 0.3)
  game.step(20)
  const angle = Math.atan2(game.balls[0].vx, -game.balls[0].vy)
  assert('près du bord droit : vers la droite (' + angle.toFixed(2) + ' rad)', near(angle, R.ballBounce * 0.8, 0.02))
})

describe('Breakout — briques', () => {
  const blue = {x: 100, y: 100, width: 55, height: 20, color: 'blue', hits: 1}
  random.seed(2)
  const game = lone(blue)
  ballAt(game, 127, 128, 0, -0.3)
  const events = game.step(20)
  assert('une brique simple : cassée, 10 points, la balle rebondit', events.includes('break') && !game.bricks.includes(blue) && game.score === 10 &&
    game.broken === 1 && game.balls[0].vy > 0)
  const silver = {x: 100, y: 100, width: 55, height: 20, color: 'silver', hits: 3}
  const g2 = lone(silver)
  for (let i = 0; i < 2; i++) {
    ballAt(g2, 127, 128, 0, -0.3)
    g2.step(20)
  }
  assert('l\'argent : 3 coups (2 encaissés)', silver.hits === 1 && g2.bricks.includes(silver) && g2.score === 0)
  ballAt(g2, 127, 128, 0, -0.3)
  assert('au troisième : cassée', g2.step(20).includes('break') && !g2.bricks.includes(silver))
  const g3 = lone({...gold, x: 100, y: 100})
  ballAt(g3, 127, 128, 0, -0.3)
  const hit = g3.step(20)
  assert('l\'or : incassable, la balle rebondit', hit.includes('gold') && g3.bricks.length === 2 && g3.balls[0].vy > 0)
})

describe('Breakout — la balle rapide ne traverse pas', () => {
  const thin = {x: 100, y: 100, width: 55, height: 20, color: 'blue', hits: 1}
  const game = lone(thin)
  ballAt(game, 127, 160, 0, -3) // 10 fois la vitesse normale
  game.step(30) // 90 px d'un coup : découpé en petits pas
  assert('la brique est touchée, la balle repart vers le bas', !game.bricks.includes(thin) && game.balls[0].vy > 0 && game.balls[0].y > 120)
})

describe('Breakout — pilules', () => {
  random.seed(3)
  let drops = 0
  for (let i = 0; i < 200; i++) {
    const game = lone({x: 100, y: 100, width: 55, height: 20, color: 'blue', hits: 1})
    ballAt(game, 127, 128, 0, -0.3)
    game.step(20)
    drops += game.pills.length
  }
  assert('une brique cassée lâche une pilule avec la chance pillRate (' + drops + '/200)', Math.abs(drops / 200 - R.pillRate) < 0.12)
  const catchAt = (bonus, pillX, setup) => {
    const game = new BreakoutGame()
    setup?.(game)
    game.paddle.x = 200
    game.pills = [{x: pillX, y: R.paddleY - 10, vy: 0.2, width: 32, height: 12.6, color: 'x', bonus}]
    const events = run(game, 100)
    return {game, events}
  }
  assert('attrapée au bord gauche (le centre 15 px avant la raquette)', catchAt('wall', 185).game.wall === R.wallBounces)
  assert('ratée 17 px avant', catchAt('wall', 183).game.wall === 0)
  assert('attrapée au bord droit (le centre 15 px après)', catchAt('wall', 343).game.wall === R.wallBounces)
  assert('ratée 17 px après', catchAt('wall', 345).game.wall === 0)
  const life = catchAt('life', 264)
  assert('vie : une de plus, 1 point', life.game.lives === 6 && life.game.score === 1 && life.events.includes('life'))
  assert('balle : une de plus', catchAt('ball', 264).game.balls.length === 2)
  const big = catchAt('expand', 264).game
  assert('grande raquette, autour de son milieu', big.paddle.width === 192 && big.paddle.x === 168)
  assert('petite raquette', catchAt('shrink', 264).game.paddle.width === 96)
  assert('pas plus grande que grande', catchAt('expand', 264, g => { g.paddle.width = 192 }).game.paddle.width === 192)
  const fast = catchAt('fast', 264, g => g.launch()).game
  assert('rapide : ×1,2', near(fast.balls[0].speed, R.ballSpeed * 1.2) && near(Math.hypot(fast.balls[0].vx, fast.balls[0].vy), R.ballSpeed * 1.2))
  assert('lent : ÷1,2', near(catchAt('slow', 264, g => g.launch()).game.balls[0].speed, R.ballSpeed / 1.2))
  const paste = catchAt('pasted', 264, g => g.launch()).game
  assert('colle : les balles reviennent sur la raquette, jusqu\'au lancement', paste.stuck && near(paste.balls[0].x, 264) && paste.launch() && !paste.stuck)
  const through = catchAt('through', 264, g => g.launch()).game
  assert('traverse : 20 s', near(through.balls[0].through - through.time, R.throughTime - 80, 1))
})

describe('Breakout — traverser', () => {
  const salmon = {x: 100, y: 100, width: 55, height: 20, color: 'salmon', hits: 2}
  const game = lone(salmon)
  ballAt(game, 127, 135, 0, -0.3)
  game.balls[0].through = 1e9
  run(game, 60)
  assert('une brique traversée compte un seul coup', salmon.hits === 1 && game.balls[0].vy < 0)
  ballAt(game, 127, 135, 0, -0.3)
  run(game, 60)
  assert('la traversée suivante la casse', !game.bricks.includes(salmon))
  const g2 = lone({...gold, x: 100, y: 100})
  ballAt(g2, 127, 135, 0, -0.3)
  g2.balls[0].through = 1e9
  run(g2, 200)
  assert('elle traverse aussi l\'or, sans le casser', g2.balls[0].y < 90 && g2.bricks.length === 2)
})

describe('Breakout — le mur du bas', () => {
  const game = lone({x: 0, y: 40, width: 55, height: 20, color: 'blue', hits: 1})
  game.wall = 1
  game.paddle.x = 0
  ballAt(game, 400, 500, 0, 0.3)
  assert('il renvoie la balle', run(game, 60).includes('wall') && game.balls[0].vy < 0 && game.wall === 0)
})

describe('Breakout — balle perdue, niveau, fin', () => {
  const game = lone({x: 0, y: 40, width: 55, height: 20, color: 'blue', hits: 1})
  game.wall = 3
  game.pills = [{x: 10, y: 100, vy: 0, width: 32, height: 12.6, bonus: 'life'}]
  game.paddle.width = 192
  game.paddle.x = 0
  ballAt(game, 400, 505, 0, 0.3)
  game.wall = 0
  const events = run(game, 40)
  assert('la dernière balle perdue : une vie de moins, une balle neuve collée', events.includes('lost') && game.lives === 4 && game.balls.length === 1 &&
    game.stuck)
  assert('… raquette normale, ni pilule ni mur', game.paddle.width === 128 && game.pills.length === 0 && game.wall === 0)
  const two = lone({x: 0, y: 40, width: 55, height: 20, color: 'blue', hits: 1})
  two.balls.push({...two.balls[0], x: 450, y: 505, vx: 0, vy: 0.3})
  assert('une balle perdue sur deux : rien', !run(two, 40).includes('lost') && two.lives === 5 && two.balls.length === 1)
  const last = lone({x: 100, y: 100, width: 55, height: 20, color: 'blue', hits: 1})
  last.bricks[1] = {...gold}
  last.wall = 3
  ballAt(last, 127, 128, 0, -0.3)
  const next = last.step(20)
  assert('il ne reste que de l\'or : le niveau suivant', next.includes('level') && last.level === 2 && last.bricks.length === gameLevels[1].join('').replace(/-/g, '').length &&
    last.stuck && last.wall === 0)
  const end = new BreakoutGame()
  end.lives = 1
  end.launch()
  ballAt(end, 400, 505, 0, 0.3)
  const over = run(end, 40)
  assert('la dernière vie : perdu', over.at(-1) === 'over' && end.over && end.lives === 0)
  assert('perdu : plus rien ne bouge', end.step(10).length === 0 && !end.launch())
  const after = new BreakoutGame()
  after.level = 32
  after.cheatLevel()
  assert('après le 32ᵉ, le premier tableau (niveau 33)', after.level === 33 && after.bricks.length === gameLevels[0].join('').replace(/-/g, '').length)
})

describe('Breakout — triche', () => {
  const game = new BreakoutGame()
  game.cheatLife()
  assert('une vie de plus, la partie marquée', game.lives === 6 && game.cheated)
  game.cheatLevel()
  game.wall = 3
  game.cheatLevel()
  assert('le niveau suivant (sans mur)', game.level === 3 && game.stuck && game.wall === 0)
  game.reset()
  assert('reset : une partie neuve, sans triche', !game.cheated && game.lives === 5 && game.level === 1 && game.score === 0)
})

describe('Breakout — une partie reproductible', () => {
  const play = () => {
    random.seed(42)
    const game = new BreakoutGame()
    game.launch()
    let t = 0
    while (!game.over && t < 600000) {
      const ball = game.balls[0]
      game.moveTo(ball.x + Math.sin(t / 500) * 40)
      game.launch()
      game.step(16)
      t += 16
    }
    return `${game.score}/${game.broken}/${game.level}/${game.over}`
  }
  const first = play()
  assert('même graine, même partie : ' + first, first === play())
})
