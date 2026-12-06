import {WComponent, WController, css, displayMode, keyboard, markdownToHtml} from 'ricochet/ricochet.mjs'
import {random, formatNumber, bounceCircleOnRect, localDateTime, setupCanvas, canvasPoint, SoundBank} from 'ricochet/ricochet-utils.mjs'
import {iconset} from 'ricochet/icons/iconset.mjs'
import {gameLevels, gameBrickColor, gameBrickCount, gamePills} from '/components/game-components/game-breakout-levels.mjs'
import '/components/view-components/view-shared.mjs'

// Le casse-brique, en quatre parties :
// 1. le modèle de la partie (BreakoutGame) : les règles, sans canvas ni navigateur ;
// 2. le contrôleur (BreakoutController, l'instance breakoutController) : les états, la triche, la fin, les statistiques ;
// 3. le texte de l'aide ;
// 4. la vue (<game-breakout>) : le canvas, la boucle de Ricochet, le clavier et la souris, les bruitages.
// Les niveaux et les pilules sont dans game-breakout-levels.mjs ; les sons dans /assets/breakout/.

// ////////////////////////////////////////////
// Le modèle de la partie
// ////////////////////////////////////////////

/** Le terrain du jeu, en pixels logiques. */
export const BREAKOUT_WIDTH = 515
export const BREAKOUT_HEIGHT = 512

/** Les règles et la géométrie du casse-brique (vitesses en px/ms, temps en ms). */
export const BREAKOUT_RULES = Object.freeze({
  ballRadius: 10,
  ballSpeed: 0.35,
  ballLaunch: Math.PI / 4, // une balle neuve part vers le haut, à ± 45° au plus
  ballBounce: Math.PI / 3, // sur la raquette : de -60° (bord gauche) à +60° (bord droit)
  speedFactor: 1.2, // les pilules « rapide » et « lent » : ×1,2 ou ÷1,2
  throughTime: 20000, // la durée de la pilule « traverse »
  brickWidth: 55,
  brickHeight: 20,
  brickGap: 2,
  brickTop: 40, // le haut de la première rangée
  brickPoints: 10,
  pillPoints: 1, // une pilule attrapée
  // la chance qu'une brique cassée lâche une pilule (de l'ordre de celle du jeu original ; les « prob » de gamePills ne
  // servent qu'à répartir les pilules entre elles)
  pillRate: 0.25,
  pillWidth: 32,
  pillHeight: 12.6,
  paddleY: 512 - 24,
  paddleHeight: 24,
  paddleWidths: [96, 128, 192], // petite, normale, grande
  paddleSpeed: 0.3, // au clavier comme à la souris ou au doigt : la raquette rejoint le pointeur à cette vitesse
  wallBounces: 3, // la pilule « mur » : 3 rebonds de plus sur le mur du bas
  lives: 5
})
const BR = BREAKOUT_RULES

// les murs : de larges rectangles hors du terrain, sur lesquels la balle rebondit
const WALLS = [
  {x: -500, y: -500, width: BREAKOUT_WIDTH + 1000, height: 500}, // le plafond
  {x: -500, y: -500, width: 500, height: BREAKOUT_HEIGHT + 1000}, // à gauche
  {x: BREAKOUT_WIDTH, y: -500, width: 500, height: BREAKOUT_HEIGHT + 1000} // à droite
]
const FLOOR = {x: -500, y: BREAKOUT_HEIGHT, width: BREAKOUT_WIDTH + 1000, height: 500} // le mur du bas (pilule « mur »)

/**
 * Une partie de casse-brique, sans canvas ni navigateur : l'état des objets, les règles, le temps. Le contrôleur fait
 * avancer la partie (`step(dt)`), lui donne les commandes de la raquette (`direction`, ou `moveTo(x)` pour la souris
 * et le doigt : la raquette rejoint le point à la vitesse du clavier), le lancement (`launch()`) et la triche (`cheatLife()`, `cheatLevel()`) ; la vue dessine l'état ; les
 * sons viennent des événements que renvoie `step()`.
 *
 * - **Les niveaux** : les 32 tableaux de `game-breakout-levels.mjs` (9 colonnes), puis de nouveau le premier ;
 *   `level` compte les niveaux sans fin (le 33ᵉ est le tableau 1). Une brique vaut 10 points ; l'or est incassable,
 *   le saumon demande 2 coups, l'argent 3. Le niveau est fini quand il ne reste que de l'or.
 * - **Les balles** : collées à la raquette au départ de chaque balle ou de chaque niveau, jusqu'au lancement. Elles
 *   rebondissent sur les murs, les briques et la raquette (l'angle dépend de l'endroit touché). Une balle qui sort par
 *   le bas est perdue ; la dernière perdue, c'est une vie de moins.
 * - **Les pilules** : une brique cassée en lâche une avec la chance `pillRate` (son type au hasard, d'après les poids de
 *   `gamePills`) ; attrapée par la raquette,
 *   elle rapporte 1 point et son effet : `pasted` (les balles se collent à la raquette), `life`, `fast`, `slow`,
 *   `expand`, `shrink`, `through` (les balles traversent les briques pendant 20 s ; une brique traversée compte un
 *   coup), `ball` (une balle de plus), `wall` (le mur du bas renvoie la balle 3 fois de plus).
 * - **Vies** : 5 au départ ; à zéro, la partie est perdue.
 * - **Triche** : une vie de plus, le niveau suivant ; la partie est alors marquée (`cheated`).
 * - **Temps** : chaque pas est découpé en petits pas (une balle n'avance jamais de plus de la moitié de son rayon) :
 *   même rapide, elle ne traverse ni brique ni raquette.
 *
 * Le hasard vient de `random` de Ricochet : une graine fixe rend une partie reproductible (tests).
 */
export class BreakoutGame {
  constructor () { this.reset() }

  /** Une nouvelle partie. */
  reset () {
    this.score = 0
    this.lives = BR.lives
    this.level = 1 // le niveau atteint (sans fin : le 33ᵉ est le tableau 1)
    this.broken = 0 // les briques cassées
    this.cheated = false
    this.time = 0
    this.over = false
    this.direction = 0 // le déplacement demandé de la raquette : -1 (gauche), 0, 1 (droite)
    this.target = null // l'abscisse que le milieu de la raquette rejoint (souris, doigt), ou null
    this.paddle = {x: BREAKOUT_WIDTH / 2 - BR.paddleWidths[1] / 2, width: BR.paddleWidths[1]}
    this.#startLevel()
  }

  // un niveau : ses briques ; une balle collée à la raquette normale ; ni pilule ni mur
  #startLevel () {
    const rows = gameLevels[(this.level - 1) % gameLevels.length]
    this.bricks = [] // {x, y, width, height, color, hits}
    rows.forEach((line, row) => [...line].forEach((letter, col) => {
      if (letter === '-') { return }
      this.bricks.push({
        x: BR.brickGap + col * (BR.brickWidth + BR.brickGap),
        y: BR.brickTop + row * (BR.brickHeight + BR.brickGap),
        width: BR.brickWidth,
        height: BR.brickHeight,
        color: gameBrickColor[letter],
        hits: letter === 'G' ? Infinity : gameBrickCount[letter]
      })
    }))
    this.#newRound()
  }

  // une nouvelle balle collée à la raquette normale ; ni pilule ni mur
  #newRound () {
    this.launched = false // les balles restent collées à la raquette jusqu'au lancement
    this.pasted = false // la pilule « colle » : les balles reviennent sur la raquette
    this.wall = 0 // les rebonds restants sur le mur du bas
    this.pills = [] // {x, y, vy, width, height, color, bonus}
    this.paddle.width = BR.paddleWidths[1]
    this.paddle.x = Math.min(this.paddle.x, BREAKOUT_WIDTH - this.paddle.width)
    this.balls = [] // {x, y, radius, vx, vy, speed, through, inside}
    this.#addBall()
  }

  // une balle sur la raquette, prête à partir vers le haut
  #addBall () {
    const angle = random.float(-BR.ballLaunch, BR.ballLaunch)
    this.balls.push({
      x: this.paddle.x + this.paddle.width / 2,
      y: BR.paddleY - BR.ballRadius - 0.5,
      radius: BR.ballRadius,
      vx: Math.sin(angle) * BR.ballSpeed,
      vy: -Math.cos(angle) * BR.ballSpeed,
      speed: BR.ballSpeed,
      through: 0, // la fin de l'effet « traverse » (temps de la partie)
      inside: null // la brique traversée en ce moment (elle ne compte qu'un coup)
    })
  }

  /** Si les balles sont collées à la raquette (avant le lancement, ou pilule « colle »). */
  get stuck () { return !this.launched || this.pasted }

  /** La raquette, en rectangle. */
  get paddleRect () { return {x: this.paddle.x, y: BR.paddleY, width: this.paddle.width, height: BR.paddleHeight} }

  /**
   * Lance les balles collées à la raquette.
   * @returns {boolean} Si des balles sont parties.
   */
  launch () {
    if (this.over || !this.stuck) { return false }
    this.launched = true
    this.pasted = false
    return true
  }

  /**
   * Envoie la raquette sous un point (souris, doigt) : elle le rejoint à sa vitesse, comme au clavier.
   * @param {number} x - L'abscisse visée par le milieu de la raquette.
   */
  moveTo (x) {
    if (this.over) { return }
    this.target = x
  }

  /** Triche : une vie de plus. */
  cheatLife () {
    if (this.over) { return }
    this.lives++
    this.cheated = true
  }

  /** Triche : le niveau suivant. */
  cheatLevel () {
    if (this.over) { return }
    this.cheated = true
    this.level++
    this.#startLevel()
  }

  /**
   * Fait avancer la partie.
   * @param {number} dt - Le temps écoulé, en ms.
   * @returns {string[]} Ce qui s'est passé : `wall` (un mur), `paddle` (la raquette), `brick` (une brique touchée, pas
   *   cassée), `gold` (une brique d'or), `break` (une brique cassée), `pill` (une pilule attrapée), `life` (la
   *   pilule « vie »), `lost` (la dernière balle perdue : une vie de moins), `level` (un nouveau niveau), `over` (la
   *   partie est perdue).
   */
  step (dt) {
    if (this.over) { return [] }
    const events = []
    // des petits pas : aucune balle n'avance de plus de la moitié de son rayon
    const fastest = Math.max(0, ...this.balls.map(b => b.speed))
    const count = Math.max(1, Math.ceil(fastest * dt / (BR.ballRadius / 2)))
    for (let i = 0; i < count && !this.over; i++) { this.#substep(dt / count, events) }
    return events
  }

  #substep (dt, events) {
    this.time += dt
    // la raquette : au clavier (la direction l'emporte, et oublie le pointeur), ou vers le pointeur, à la même vitesse
    if (this.direction !== 0) {
      this.target = null
      this.#placePaddle(this.paddle.x + this.direction * BR.paddleSpeed * dt)
    } else if (this.target !== null) {
      const gap = this.target - (this.paddle.x + this.paddle.width / 2)
      this.#placePaddle(this.paddle.x + Math.sign(gap) * Math.min(Math.abs(gap), BR.paddleSpeed * dt))
    }
    for (const ball of this.balls) { this.#moveBall(ball, dt, events) }
    this.balls = this.balls.filter(b => !b.lost)
    this.#movePills(dt, events)
    if (this.bricks.every(b => b.hits === Infinity)) {
      this.level++
      this.#startLevel()
      events.push('level')
    } else if (this.balls.length === 0) {
      this.lives--
      events.push('lost')
      if (this.lives <= 0) {
        this.over = true
        events.push('over')
      } else {
        this.#newRound()
      }
    }
  }

  // la raquette à une position, bornée au terrain ; une balle qu'elle recouvre est poussée de côté
  #placePaddle (x) {
    this.paddle.x = Math.min(BREAKOUT_WIDTH - this.paddle.width, Math.max(0, x))
    if (this.stuck) { return }
    const rect = this.paddleRect
    for (const ball of this.balls) {
      const left = rect.x - ball.radius
      const right = rect.x + rect.width + ball.radius
      if (ball.x >= left && ball.x <= right && ball.y >= rect.y - ball.radius && ball.y <= rect.y + rect.height + ball.radius) {
        ball.x = ball.x - left < right - ball.x ? left - 0.1 : right + 0.1
      }
    }
  }

  #moveBall (ball, dt, events) {
    if (this.stuck) {
      ball.x = this.paddle.x + this.paddle.width / 2
      ball.y = BR.paddleY - ball.radius - 0.5
      return
    }
    ball.x += ball.vx * dt
    ball.y += ball.vy * dt
    if (ball.y > BREAKOUT_HEIGHT) {
      ball.lost = true
      return
    }
    for (const wall of WALLS) { if (bounceCircleOnRect(ball, wall) !== null) { events.push('wall') } }
    if (this.wall > 0 && bounceCircleOnRect(ball, FLOOR) !== null) {
      this.wall--
      events.push('wall')
    }
    // la raquette : l'angle dépend de l'endroit touché
    if (bounceCircleOnRect(ball, this.paddleRect) === 'top') {
      const angle = BR.ballBounce * (2 * (ball.x - this.paddle.x) / this.paddle.width - 1)
      ball.vx = Math.sin(angle) * ball.speed
      ball.vy = -Math.cos(angle) * ball.speed
      events.push('paddle')
    }
    if (ball.through > this.time) {
      this.#throughBricks(ball, events)
    } else {
      ball.inside = null
      const brick = this.bricks.find(b => bounceCircleOnRect(ball, b) !== null)
      if (brick !== undefined) { this.#hit(brick, events) }
    }
  }

  // la balle traverse les briques : chacune compte un coup en y entrant ; l'or ne compte pas
  #throughBricks (ball, events) {
    const brick = this.bricks.find(b => ball.x >= b.x - ball.radius && ball.x <= b.x + b.width + ball.radius &&
      ball.y >= b.y - ball.radius && ball.y <= b.y + b.height + ball.radius)
    if (brick !== undefined && brick !== ball.inside) { this.#hit(brick, events) }
    ball.inside = brick ?? null
  }

  // une brique touchée : un coup de moins ; cassée, 10 points et peut-être une pilule
  #hit (brick, events) {
    if (brick.hits === Infinity) {
      events.push('gold')
      return
    }
    brick.hits--
    if (brick.hits > 0) {
      events.push('brick')
      return
    }
    this.bricks.splice(this.bricks.indexOf(brick), 1)
    this.score += BR.brickPoints
    this.broken++
    events.push('break')
    this.#dropPill(brick)
  }

  // une pilule (ou aucune : pillRate), sous la brique cassée ; son type au hasard, d'après les poids de gamePills
  #dropPill (brick) {
    if (random.next() >= BR.pillRate) { return }
    const dice = random.next() * gamePills.reduce((total, pill) => total + pill.prob, 0)
    let sum = 0
    for (const pill of gamePills) {
      sum += pill.prob
      if (dice < sum) {
        this.pills.push({
          x: brick.x + brick.width / 2,
          y: brick.y + brick.height,
          vy: pill.dy,
          width: BR.pillWidth,
          height: BR.pillHeight,
          color: pill.color,
          bonus: pill.bonus
        })
        return
      }
    }
  }

  // les pilules tombent ; arrivées à la raquette, elles sont attrapées si elles la touchent, sinon perdues
  #movePills (dt, events) {
    this.pills = this.pills.filter(pill => {
      pill.y += pill.vy * dt
      if (pill.y + pill.height / 2 <= BR.paddleY) { return true }
      if (pill.x + pill.width / 2 >= this.paddle.x && pill.x - pill.width / 2 <= this.paddle.x + this.paddle.width) {
        this.score += BR.pillPoints
        this.#bonus(pill.bonus)
        events.push(pill.bonus === 'life' ? 'life' : 'pill')
      }
      return false
    })
  }

  #bonus (bonus) {
    const widths = BR.paddleWidths
    const index = widths.indexOf(this.paddle.width)
    switch (bonus) {
      case 'life': this.lives++; break
      case 'ball': this.#addBall(); break
      case 'wall': this.wall += BR.wallBounces; break
      case 'pasted': this.pasted = true; break
      case 'shrink':
      case 'expand': {
        const width = widths[Math.min(widths.length - 1, Math.max(0, index + (bonus === 'expand' ? 1 : -1)))]
        this.paddle.x -= (width - this.paddle.width) / 2 // la raquette change de taille autour de son milieu
        this.paddle.width = width
        this.#placePaddle(this.paddle.x)
        break
      }
      case 'fast':
      case 'slow': {
        const factor = bonus === 'fast' ? BR.speedFactor : 1 / BR.speedFactor
        for (const ball of this.balls) {
          ball.speed *= factor
          ball.vx *= factor
          ball.vy *= factor
        }
        break
      }
      case 'through':
        for (const ball of this.balls) { ball.through = this.time + BR.throughTime }
        break
    }
  }
}

// ////////////////////////////////////////////
// Le contrôleur de la partie
// ////////////////////////////////////////////

/** En fin de partie, le délai avant de pouvoir rejouer, en ms : les lancements anticipés ne relancent pas une partie. */
export const BREAKOUT_REPLAY_DELAY = 1500

/**
 * La partie de casse-brique : le modèle (`BreakoutGame`), son état, la triche, la fin et les statistiques. Créé à
 * l'import du module (`breakoutController`) : la partie survit quand on quitte la vue, en pause ; elle est perdue au
 * rechargement de la page.
 *
 * - **États** : `ready` (l'accueil), `playing`, `paused`, `over` (perdue).
 * - **Avancer** : la vue appelle `update(dt)` à chaque cycle de la boucle (pas d'événement par image) ; elle reçoit ce
 *   qui s'est passé (`launch`, puis les événements de `BreakoutGame.step()`) pour les bruitages.
 * - **Diriger** : `steer(direction)` (flèches, Q/D), `moveTo(x)` (souris, doigt), en partie seulement.
 * - **Ordres** : `breakoutFire` (lancer la balle pendant la partie ; sinon comme `breakoutStart` : c'est la touche
 *   `Espace` et le clic), `breakoutStart` (commencer, reprendre, rejouer), `breakoutPause`, `breakoutNew` (une
 *   nouvelle partie : celle en cours est abandonnée), `breakoutCheatLife` et `breakoutCheatLevel` (la triche, partie
 *   en cours ou en pause). En fin de partie, rejouer n'est possible qu'après `BREAKOUT_REPLAY_DELAY`.
 * - **Fin** : `gameEnded` pour les statistiques ; `lost` (une partie se termine toujours par une défaite), avec le
 *   score, la durée de jeu (le temps du jeu : il ne compte ni les pauses ni l'onglet masqué) et la triche ;
 *   `abandoned` pour une partie commencée remplacée par une autre.
 *
 * @listens breakoutFire - Lancer la balle (partie en cours), ou commencer, reprendre, rejouer.
 * @listens breakoutStart - Commencer (accueil, fin) ou reprendre (pause).
 * @listens breakoutPause - Mettre en pause une partie en cours.
 * @listens breakoutNew - Une nouvelle partie, la partie en cours abandonnée.
 * @listens breakoutCheatLife - Triche : une vie de plus.
 * @listens breakoutCheatLevel - Triche : le niveau suivant.
 * @fires breakoutStateChanged - `{state}` : `ready`, `playing`, `paused`, `over`.
 * @fires breakoutCheated - `{cheat}` : `life` ou `level` (pour l'image, en pause).
 * @fires gameEnded - `{game: 'breakout', outcome, score, duration, at, device, details: {level, bricks, cheated}}`.
 */
export class BreakoutController extends WController {
  #launches = 0 // les lancements depuis le dernier update(), pour leur bruitage
  #endedAt = 0 // l'heure de la fin de la partie (Date.now())

  constructor () {
    super()
    this.game = new BreakoutGame()
    this.state = 'ready'
    this.listen(['breakoutFire', 'breakoutStart', 'breakoutPause', 'breakoutNew', 'breakoutCheatLife', 'breakoutCheatLevel'])
  }

  /** Une partie commencée et pas finie. */
  get started () { return (this.state === 'playing' || this.state === 'paused') && this.game.time > 0 }

  /** En fin de partie : s'il est déjà possible de rejouer. */
  get canReplay () { return this.state === 'over' && Date.now() - this.#endedAt >= BREAKOUT_REPLAY_DELAY }

  breakoutFireDispatched () {
    if (this.state === 'playing') {
      if (this.game.launch()) { this.#launches++ }
    } else {
      this.breakoutStartDispatched()
    }
  }

  breakoutStartDispatched () {
    if (this.state === 'paused') {
      this.#set('playing')
    } else if (this.state === 'ready' || this.canReplay) {
      this.#newGame()
    }
  }

  breakoutPauseDispatched () {
    if (this.state === 'playing') {
      this.game.direction = 0
      this.#set('paused')
    }
  }

  breakoutNewDispatched () {
    if (this.started) { this.#stats('abandoned') }
    this.#newGame()
  }

  breakoutCheatLifeDispatched () { this.#cheat('life') }

  breakoutCheatLevelDispatched () { this.#cheat('level') }

  #cheat (cheat) {
    if (this.state !== 'playing' && this.state !== 'paused') { return }
    if (cheat === 'life') { this.game.cheatLife() } else { this.game.cheatLevel() }
    this.emit('breakoutCheated', {cheat})
  }

  /**
   * La direction de la raquette (partie en cours).
   * @param {number} direction - -1 (gauche), 0, 1 (droite).
   */
  steer (direction) { if (this.state === 'playing') { this.game.direction = direction } }

  /**
   * Place la raquette sous un point (partie en cours).
   * @param {number} x - L'abscisse du milieu de la raquette, en pixels logiques.
   */
  moveTo (x) { if (this.state === 'playing') { this.game.moveTo(x) } }

  /**
   * Fait avancer la partie en cours.
   * @param {number} dt - Le temps écoulé, en ms.
   * @returns {string[]} Ce qui s'est passé : `launch` (la balle lancée), puis les événements de `BreakoutGame.step()`.
   */
  update (dt) {
    if (this.state !== 'playing') { return [] }
    const events = Array(this.#launches).fill('launch')
    this.#launches = 0
    events.push(...this.game.step(dt))
    if (this.game.over) {
      this.#endedAt = Date.now()
      this.#stats('lost')
      this.#set('over')
    }
    return events
  }

  #newGame () {
    this.game.reset()
    this.#launches = 0
    this.#set('playing')
  }

  #set (state) {
    this.state = state
    this.emit('breakoutStateChanged', {state})
  }

  #stats (outcome) {
    const {score, time, level, broken, cheated} = this.game
    this.emit('gameEnded', {
      game: 'breakout',
      outcome,
      score,
      duration: Math.round(time / 1000),
      at: localDateTime(),
      device: displayMode === 'phone' ? 'phone' : 'pc',
      details: {level, bricks: broken, cheated}
    })
  }
}

/** La partie de casse-brique, créée à l'import. */
export const breakoutController = new BreakoutController()

// ////////////////////////////////////////////
// L'aide
// ////////////////////////////////////////////

const PILL_HELP = {
  pasted: 'les balles se collent à la raquette, jusqu\'au prochain lancement',
  life: 'une vie de plus',
  fast: 'les balles accélèrent',
  slow: 'les balles ralentissent',
  expand: 'la raquette grandit',
  shrink: 'la raquette rétrécit',
  through: 'pendant 20 secondes, les balles traversent les briques au lieu de rebondir',
  ball: 'une balle de plus',
  wall: 'un mur en bas renvoie la balle trois fois'
}
const PILL_NAMES = {
  magenta: 'Magenta',
  red: 'Rouge',
  blue: 'Bleue',
  cyan: 'Cyan',
  green: 'Verte',
  lime: 'Vert clair',
  yellow: 'Jaune',
  orange: 'Orange',
  silver: 'Argent'
}

const helpText = () => `
### Le but

Cassez toutes les briques de chaque tableau en les frappant avec la balle, sans la laisser tomber. Les 32 tableaux se
suivent, puis recommencent.

### La règle

- La balle part collée à la raquette ; on la lance quand on veut.
- Elle rebondit sur les murs, les briques et la raquette ; l'angle du rebond dépend de l'endroit où elle touche la
  raquette (vers le bord, elle part en biais).
- Une brique vaut **10 points**. Les briques **saumon** demandent 2 coups, les **argent** 3 ; les **dorées** sont
  incassables. Le tableau est fini quand il ne reste que des briques dorées.
- On commence avec **5 vies** ; on en perd une quand la dernière balle tombe.

### Les pilules

Une brique cassée lâche parfois une pilule. Attrapée avec la raquette, elle rapporte 1 point et son effet :

| Pilule | Effet |
| --- | --- |
${gamePills.map(pill => `| ${PILL_NAMES[pill.color]} | ${PILL_HELP[pill.bonus]} |`).join('\n')}

Les effets cessent quand on perd une vie ou que l'on change de tableau.

### Les commandes

${displayMode === 'phone' ? HELP_PHONE : HELP_PC}

Le score et la durée de jeu de chaque partie sont gardés pour les statistiques.
`

const HELP_PC = `| Commande | Action |
| --- | --- |
| Souris | déplacer la raquette |
| \`←\` \`→\`, ou \`Q\` \`D\` | déplacer la raquette |
| Clic, \`Espace\` | lancer la balle ; commencer, reprendre, rejouer |
| \`Entrée\` | commencer, reprendre, rejouer |
| \`P\` ou \`Échap\` | mettre en pause |
| \`K\` | triche : une vie de plus |
| \`L\` | triche : le tableau suivant |
| \`F1\` | cette aide |

Les boutons de l'en-tête donnent aussi la triche (la partie est alors notée « trichée » dans les statistiques) et
coupent ou remettent le son. La partie se met en pause toute seule quand on quitte la vue ou que l'onglet est masqué.`

const HELP_PHONE = `| Geste | Action |
| --- | --- |
| Glisser le doigt sur la bande sous le jeu | déplacer la raquette (elle rejoint le doigt) |
| Toucher le jeu | lancer la balle ; commencer |
| Bouton pause | mettre en pause : reprendre, nouvelle partie, aide |

Les boutons de l'en-tête donnent la triche (la partie est alors notée « trichée » dans les statistiques) et coupent ou
remettent le son. Le jeu se joue téléphone droit ; la partie se met en pause toute seule quand on tourne le téléphone,
quand on change d'application ou quand l'écran s'éteint.`

// ////////////////////////////////////////////
// La vue
// ////////////////////////////////////////////

const ASSETS = import.meta.resolve('/assets/breakout/') // par la carte des imports (index.html)
const SOUNDS = ['launch', 'wall', 'paddle', 'brick', 'gold', 'break', 'pill', 'life', 'lost', 'level', 'over']
const VOLUME_ITEM = 'game-breakout-volume' // les bruitages : 'yes' (par défaut) ou 'no'
const VOLUME = 0.4 // le volume de tous les bruitages (de 0 à 1), sans toucher aux fichiers
const MAX_SCALE = 1.5 // le jeu agrandi jusqu'à 1,5 fois
const BACKGROUND = 'hsl(248 40% 47%)' // un bleu ardoise, plus clair que celui d'origine (darkslateblue)
const WALL_COLOR = 'hsl(185 100% 65%)' // le mur du bas (pilule « mur ») : bien visible sur le fond
// les couleurs : la teinte, la saturation et la clarté du milieu, du reflet et de l'ombre
const shades = (hue, saturation, main = 60, light = 80, dark = 40) =>
  ({main: `hsl(${hue} ${saturation}% ${main}%)`, light: `hsl(${hue} ${saturation}% ${light}%)`, dark: `hsl(${hue} ${saturation}% ${dark}%)`})
const COLORS = {
  red: shades(0, 100),
  salmon: shades(4, 93, 71, 81, 50),
  orange: shades(20, 100),
  gold: shades(34, 100),
  yellow: shades(60, 100, 60, 80, 45),
  green: shades(110, 100),
  lime: shades(133, 60, 50, 80, 40),
  silver: shades(160, 0),
  cyan: shades(180, 100),
  blue: shades(240, 100),
  magenta: shades(300, 100),
  paddle: {main: 'hsl(240 100% 60%)', light: 'hsl(200 100% 90%)', dark: 'hsl(240 90% 30%)'}
}
let heart = null // le cœur des vies (24 × 24), créé au premier dessin
const HEARTS = {x: 4, y: 4, dx: 30, max: 10} // au-delà de 10 vies : « ♥ × 12 »

// une seule fois pour la page : les sons (jamais attendus)
const sounds = new SoundBank(Object.fromEntries(SOUNDS.map(name => [name, `${ASSETS}${name}.wav`])))

const KEYS = [
  {key: ' ', action: {event: 'breakoutFire'}},
  {key: 'Enter', action: {event: 'breakoutStart'}},
  {key: ['p', 'P', 'Escape'], action: {event: 'breakoutPause'}},
  {code: 'KeyK', action: {event: 'breakoutCheatLife'}},
  {code: 'KeyL', action: {event: 'breakoutCheatLevel'}},
  {key: 'F1', action: {event: 'gameHelp'}}
]

css(`
game-breakout .bk-body { display: grid; justify-items: center; padding: 1rem; }
game-breakout .bk-stage { position: relative; border-radius: .4rem; overflow: hidden; user-select: none; container-type: inline-size;
  width: min(100%, ${Math.round(BREAKOUT_WIDTH * MAX_SCALE)}px, (100dvh - 11.5rem) * ${BREAKOUT_WIDTH / BREAKOUT_HEIGHT}); background: ${BACKGROUND}; }
game-breakout .bk-stage > canvas { display: block; touch-action: none; }
game-breakout .bk-stage[data-state="playing"] > canvas { cursor: none; }
game-breakout .bk-overlay { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: .7rem;
  padding: 1rem; text-align: center; color: #fff; background: rgb(0 0 0 / .4); cursor: pointer; }
game-breakout .bk-overlay[hidden] { display: none; }
game-breakout .bk-overlay h2 { margin: 0; font: 800 clamp(1.6rem, 7.5cqw, 3.5rem)/1 system-ui, sans-serif; letter-spacing: .03em;
  color: hsl(60 100% 70%); text-shadow: .15rem .15rem 0 hsl(0 100% 45%), 0 .3rem .8rem rgb(0 0 0 / .6); }
game-breakout .bk-overlay p { margin: 0; font-size: clamp(.9rem, 2.8cqw, 1.25rem); text-shadow: 0 .1rem .3rem rgb(0 0 0 / .8); }
game-breakout .bk-overlay .bk-score { font: 800 clamp(1.5rem, 8cqw, 3.5rem)/1 system-ui, sans-serif; color: gold; }
game-breakout .bk-overlay .bk-buttons { display: flex; gap: .6rem; flex-wrap: wrap; justify-content: center; }
game-breakout .bk-overlay[data-state="over"] { cursor: default; }
game-breakout .bk-overlay .bk-late { animation: bk-late 0s ${BREAKOUT_REPLAY_DELAY}ms both; }
@keyframes bk-late { from { visibility: hidden; } to { visibility: visible; } }
game-breakout .bk-overlay rc-text-button > button { color: var(--rc-text); font-size: 1.05rem; }
/* téléphone (debout) : sous le jeu, la bande où glisser le doigt, et le bouton pause pendant la partie */
game-breakout :is(.bk-pad, .bk-pause) { display: none; }
[display-mode="phone"] game-breakout .bk-body { grid-template-columns: 1fr auto; grid-template-areas: "stage stage" "pad pause"; gap: .5rem;
  padding: .5rem; align-items: center; }
[display-mode="phone"] game-breakout .bk-stage { grid-area: stage; justify-self: center; }
[display-mode="phone"] game-breakout .bk-overlay { gap: .4rem; padding: .5rem; }
[display-mode="phone"] game-breakout .bk-pad { display: grid; grid-area: pad; justify-self: stretch; place-items: center; height: 5.5rem; border-radius: .6rem;
  touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; color: #e5e7eb; background: #1f2937;
  font: 600 1.1rem/1 system-ui, sans-serif; }
[display-mode="phone"] game-breakout .bk-pad.pressed { background: #374151; }
[display-mode="phone"] game-breakout .bk-pause { display: block; grid-area: pause; visibility: hidden; color: var(--rc-text); }
[display-mode="phone"] game-breakout .bk-body[data-state="playing"] .bk-pause { visibility: visible; }
#breakout-help > dialog { width: min(44rem, calc(100vw - 2rem)); }
#breakout-help .bk-help { max-height: min(32rem, 70vh); overflow-y: auto; padding: 0 .3rem; line-height: 1.45; }
#breakout-help .bk-help h3 { margin: 1rem 0 .4rem; font-size: 1.05em; text-decoration: none; color: var(--rc-text-strong); }
#breakout-help .bk-help :is(p, ul) { margin: .4rem 0; }
#breakout-help .bk-help table { border-collapse: collapse; margin: .4rem 0; }
#breakout-help .bk-help :is(th, td) { padding: .25rem .6rem; border-bottom: 1px solid var(--rc-border); text-align: left; vertical-align: top; }
#breakout-help .bk-help code { padding: 0 .25em; border-radius: .25em; background: var(--rc-surface); }
`, {name: 'game-breakout'})

/**
 * Le jeu « Casse-brique » : un canvas de 515 × 512 pixels logiques, agrandi à la place disponible (jusqu'à 1,5 fois,
 * dans la hauteur de la fenêtre) ; les textes d'accueil, de pause et de fin en HTML par-dessus.
 *
 * - **Boucle** : pendant une partie seulement, la vue tient la boucle de Ricochet (`setAnimationFrame`) : `frameUpdate`
 *   lit les touches tenues, fait avancer la partie et joue les bruitages, `frameRender` dessine. Hors partie, la boucle
 *   est relâchée : l'image reste.
 * - **Pause automatique** : quand la vue est quittée ou que l'onglet est masqué ; la partie reprend au retour.
 * - **Commandes** : la souris déplace la raquette (le pointeur est caché sur le jeu), un clic lance la balle ; `←` `→`
 *   ou `Q` `D` (les touches physiques `KeyA` et `KeyD` : Q et D en AZERTY, A et D en QWERTY) ; `Espace` lance (hors
 *   partie : commencer, reprendre, rejouer) ; `Entrée` commencer, reprendre, rejouer ; `P` ou `Échap` pause ; `F1`
 *   l'aide ; `K` et `L` la triche, aussi dans l'en-tête.
 * - **Téléphone** (debout) : sous le jeu, une bande où glisser le doigt (la raquette rejoint le point correspondant, à
 *   sa vitesse) ; un toucher sur le jeu lance la balle ; un bouton pause pendant la partie ; tourner le téléphone met
 *   en pause.
 * - **Son** : des bruitages façon années 80 (volume `VOLUME`), coupés ou remis par le bouton de l'en-tête (item
 *   `game-breakout-volume`) ; le premier clic ou la première touche autorise le son.
 * - **Dessin** : le contexte 2D natif, en coordonnées logiques (`setupCanvas` de Ricochet, avec la densité de l'écran
 *   multipliée par l'agrandissement maximal : le dessin reste net).
 *
 * ```html
 * <game-breakout></game-breakout>
 * ```
 *
 * @listens breakoutStateChanged - Le texte par-dessus le canvas, la boucle tenue ou relâchée.
 * @listens breakoutCheated - L'image redessinée (la triche en pause).
 * @listens gameHelp - L'aide (bouton de l'en-tête ou `F1`).
 * @fires breakoutStart - Un clic sur le texte d'accueil (en fin de partie : le bouton « Rejouer », après 1,5 s).
 * @fires breakoutFire - Un clic ou un toucher sur le jeu.
 * @fires breakoutPause - L'onglet masqué, la vue quittée, l'aide ouverte, le téléphone tourné, le bouton pause.
 */
export class GameBreakout extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="bko" label="Casse-brique" actions="breakoutCheatLife breakoutCheatLevel breakoutSoundOff breakoutSoundOn gameHelp"></view-title>
        <div class="bk-body">
          <div class="bk-stage">
            <canvas></canvas>
            <div class="bk-overlay" aria-live="polite"></div>
          </div>
          <div class="bk-pad" aria-label="Déplacer la raquette">◀ glisser ici ▶</div>
          <rc-icon-button class="bk-pause" flat icon="pausecircle" size="2.6rem" title="Pause" data-event="breakoutPause"></rc-icon-button>
        </div>
      </div>`)
    this.elBody = this.element.querySelector('.bk-body')
    this.elStage = this.element.querySelector('.bk-stage')
    this.elCanvas = this.element.querySelector('canvas')
    this.elOverlay = this.element.querySelector('.bk-overlay')
    this.elHelp = null
    const ratio = Math.min(3, Math.max(1, globalThis.devicePixelRatio ?? 1) * MAX_SCALE)
    this.view = setupCanvas(this.elCanvas, BREAKOUT_WIDTH, BREAKOUT_HEIGHT, {ratio})
    this.observeDom(this.elOverlay, 'click', 'overlayClicked')
    this.observeDom(this.elCanvas, 'pointermove', 'pointerMoved')
    this.observeDom(this.elCanvas, 'pointerdown', 'pointerPressed')
    this.observeDom(document, 'keydown', 'unlockSound')
    this.observeDom(document, 'visibilitychange', 'pageVisibility')
    if (displayMode === 'phone') {
      this.elPad = this.element.querySelector('.bk-pad')
      for (const name of ['pointerdown', 'pointermove']) { this.observeDom(this.elPad, name, 'padMoved') }
      for (const name of ['pointerup', 'pointercancel']) { this.observeDom(this.elPad, name, 'padReleased') }
      this.orientation = matchMedia('(orientation: landscape)')
      this.observeDom(this.orientation, 'change', 'orientationChanged')
    }
    keyboard.setViewKeys(KEYS, this)
    this.listen(['breakoutStateChanged', 'breakoutCheated', 'gameHelp'])
    this.observeItems([VOLUME_ITEM])
    sounds.load()
    this.#show()
  }

  // la vue quittée : la partie en cours se met en pause (elle reprendra au retour)
  detach () { breakoutController.breakoutPauseDispatched() }

  itemsChanged (items) { sounds.muted = items[VOLUME_ITEM] === 'no' }

  // ---------------------------------------------------------------- état

  // l'état de la partie : le texte par-dessus, la boucle, l'image
  #show () {
    const state = breakoutController.state
    this.#overlay(state)
    if (state === 'playing') {
      this.setAnimationFrame('frameUpdate', 'frameRender')
    } else {
      this.unsetAnimationFrame()
      this.frameRender()
    }
  }

  #overlay (state) {
    const {score, time, level, broken, cheated} = breakoutController.game
    const button = (event, label) => `<rc-text-button data-event="${event}">${label}</rc-text-button>`
    const minutes = Math.floor(time / 60000)
    const seconds = String(Math.floor(time / 1000) % 60).padStart(2, '0')
    const phone = displayMode === 'phone'
    const html = {
      ready: phone
        ? '<h2>CASSE-BRIQUE</h2><p>Toucher l\'écran pour commencer</p><p>Le doigt sur la bande, sous le jeu, pour la raquette</p>'
        : '<h2>CASSE-BRIQUE</h2><p>Cliquer, ou appuyer sur Espace ou Entrée pour commencer</p><p>La souris, ou ← → (Q D), pour la raquette ; clic ou Espace pour lancer</p>',
      paused: `<h2>PAUSE</h2><div class="bk-buttons">${button('breakoutStart', 'Reprendre')}${button('breakoutNew', 'Nouvelle partie')}${phone ? button('gameHelp', 'Aide') : ''}</div>
        ${phone ? '' : '<p>Espace ou Entrée pour reprendre</p>'}`,
      over: `<h2>PARTIE TERMINÉE</h2>
        <div class="bk-score">${formatNumber(score, {locale: 'fr-FR'})}</div>
        <p>${formatNumber(broken, {locale: 'fr-FR'})} brique${broken > 1 ? 's' : ''}, tableau ${level}, en ${minutes} min ${seconds} s${cheated ? ' (avec triche)' : ''}</p>
        <div class="bk-buttons bk-late">${button('breakoutStart', 'Rejouer')}</div>
        ${phone ? '' : '<p class="bk-late">Espace ou Entrée pour rejouer</p>'}`,
      playing: ''
    }[state]
    this.elOverlay.hidden = state === 'playing'
    this.elOverlay.dataset.state = state
    this.elStage.dataset.state = state
    this.elBody.dataset.state = state
    this.elOverlay.innerHTML = html
  }

  breakoutStateChangedDispatched ({state}) {
    if (state === 'over') { sounds.play('over', {volume: VOLUME}) }
    this.#show()
  }

  breakoutCheatedDispatched ({cheat}) {
    sounds.play(cheat === 'life' ? 'life' : 'level', {volume: VOLUME})
    if (breakoutController.state !== 'playing') { this.frameRender() }
  }

  // un clic sur le texte d'accueil : commencer (les boutons de la pause et de la fin ont leur propre événement ; en fin
  // de partie, un clic ailleurs ne fait rien) ; ce clic autorise le son pour la page
  overlayClicked (e) {
    this.unlockSound()
    if (e.target.closest('rc-text-button') !== null || breakoutController.state !== 'ready') { return }
    this.emit('breakoutStart')
  }

  // la souris sur le jeu : la raquette suit le pointeur
  pointerMoved (e) {
    if (e.pointerType !== 'mouse') { return }
    breakoutController.moveTo(canvasPoint(this.elCanvas, e, BREAKOUT_WIDTH, BREAKOUT_HEIGHT).x)
  }

  // un clic ou un toucher sur le jeu : lancer la balle
  pointerPressed (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) { return }
    e.preventDefault()
    this.unlockSound()
    this.emit('breakoutFire')
  }

  // téléphone : le doigt sur la bande, sous le jeu ; la raquette rejoint le point du jeu qui lui correspond
  padMoved (e) {
    if (e.type === 'pointermove' && !this.elPad.classList.contains('pressed')) { return }
    e.preventDefault()
    if (e.type === 'pointerdown') {
      this.unlockSound()
      this.elPad.setPointerCapture?.(e.pointerId)
      this.elPad.classList.add('pressed')
    }
    const box = this.elPad.getBoundingClientRect()
    breakoutController.moveTo((e.clientX - box.left) / box.width * BREAKOUT_WIDTH)
  }

  padReleased () { this.elPad.classList.remove('pressed') }

  // le téléphone tourné : la partie se met en pause
  orientationChanged () { this.emit('breakoutPause') }

  // le navigateur ne joue aucun son avant un geste de l'utilisateur : le premier clic ou la première touche
  unlockSound () { sounds.unlock() }

  pageVisibility () { if (document.hidden) { this.emit('breakoutPause') } }

  // ---------------------------------------------------------------- boucle

  frameUpdate (time, dt) {
    const held = keyboard.keyboard
    const right = held.has('ArrowRight') || held.has('KeyD')
    const left = held.has('ArrowLeft') || held.has('KeyA')
    breakoutController.steer((right ? 1 : 0) - (left ? 1 : 0))
    for (const event of breakoutController.update(dt)) {
      if (event !== 'over') { sounds.play(event, {volume: VOLUME}) }
    }
  }

  frameRender () {
    const {ctx} = this.view
    const game = breakoutController.game
    const R = BREAKOUT_RULES
    this.view.reset(BACKGROUND)
    // le mur du bas (pilule « mur ») : d'autant plus épais qu'il lui reste de rebonds
    if (game.wall > 0) {
      ctx.fillStyle = WALL_COLOR
      ctx.fillRect(0, BREAKOUT_HEIGHT - game.wall - 1, BREAKOUT_WIDTH, game.wall + 1)
    }
    // les briques : le milieu, un reflet en haut à gauche, une ombre en bas à droite
    for (const brick of game.bricks) {
      const c = COLORS[brick.color]
      const {x, y, width: w, height: h} = brick
      ctx.fillStyle = c.main
      ctx.fillRect(x, y, w, h)
      ctx.fillStyle = c.light
      ctx.fillRect(x, y, w, 3)
      ctx.fillRect(x, y, 3, h - 3)
      ctx.fillStyle = c.dark
      ctx.fillRect(x, y + h - 3, w - 3, 3)
      ctx.fillRect(x + w - 3, y + 3, 3, h - 3)
    }
    // les pilules : une gélule en trois tons
    for (const pill of game.pills) {
      const c = COLORS[pill.color]
      const capsule = (half, height, dy, color) => {
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.roundRect(pill.x - half, pill.y + dy, 2 * half, height, height / 2)
        ctx.fill()
      }
      capsule(16, 12.6, -6.3, c.dark)
      capsule(14.5, 9.6, -6.3, c.main)
      capsule(10.5, 4, -4.8, c.light)
    }
    // la raquette
    const p = game.paddleRect
    ctx.fillStyle = COLORS.paddle.main
    ctx.fillRect(p.x, p.y, p.width, p.height)
    ctx.fillStyle = COLORS.paddle.light
    ctx.fillRect(p.x, p.y + 2.8, p.width, 3)
    ctx.fillStyle = COLORS.paddle.dark
    ctx.fillRect(p.x, p.y + 18, p.width, 6)
    // les balles : rouges, saumon quand elles traversent les briques
    for (const ball of game.balls) {
      const c = COLORS[ball.through > game.time ? 'salmon' : 'red']
      const disc = (dx, dy, r, color) => {
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.arc(ball.x + dx, ball.y + dy, r, 0, 2 * Math.PI)
        ctx.fill()
      }
      disc(0, 0, R.ballRadius, c.dark)
      disc(-1, -1, R.ballRadius - 2, c.main)
      disc(-4, -4, 3, c.light)
    }
    // les vies (au-delà de 10 : un cœur et le nombre), le score, le tableau
    heart ??= new Path2D(iconset.heart)
    ctx.fillStyle = 'red'
    const hearts = game.lives > HEARTS.max ? 1 : game.lives
    for (let i = 0; i < hearts; i++) {
      ctx.save()
      ctx.translate(HEARTS.x + i * HEARTS.dx, HEARTS.y)
      ctx.fill(heart)
      ctx.restore()
    }
    ctx.shadowColor = 'black'
    ctx.shadowOffsetX = 1
    ctx.shadowOffsetY = 1
    ctx.shadowBlur = 2
    ctx.font = 'bold 20px system-ui, sans-serif'
    ctx.textBaseline = 'alphabetic'
    if (game.lives > HEARTS.max) {
      ctx.fillStyle = 'white'
      ctx.textAlign = 'left'
      ctx.fillText(`× ${game.lives}`, HEARTS.x + 30, HEARTS.y + 19)
    }
    ctx.fillStyle = 'gold'
    ctx.textAlign = 'left'
    ctx.fillText(formatNumber(game.score, {locale: 'fr-FR'}), 6, 506)
    ctx.fillStyle = 'greenyellow'
    ctx.textAlign = 'right'
    ctx.fillText(String(game.level), BREAKOUT_WIDTH - 8, 506)
    // la balle à lancer : un rappel
    if (!game.launched && breakoutController.state === 'playing') {
      ctx.fillStyle = 'white'
      ctx.textAlign = 'center'
      ctx.font = '16px system-ui, sans-serif'
      ctx.fillText(displayMode === 'phone' ? 'Toucher pour lancer la balle' : 'Clic ou Espace pour lancer la balle', BREAKOUT_WIDTH / 2, 420)
    }
    ctx.shadowColor = 'transparent'
  }

  // ---------------------------------------------------------------- aide

  gameHelpDispatched () {
    if (this.elHelp === null) {
      const help = document.createElement('div')
      this.elementInnerHTML(help, /* html */ `
        <rc-dialog id="breakout-help" label="Casse-brique : aide" closedby="any">
          <div class="bk-help">${markdownToHtml(helpText())}</div>
          <footer><rc-text-button data-close="ok" default>Fermer</rc-text-button></footer>
        </rc-dialog>`)
      this.elHelp = help.firstElementChild
      this.element.append(this.elHelp)
    }
    this.emit('breakoutPause')
    this.elHelp.setAttribute('open', '')
  }
}
WComponent.define('game-breakout', GameBreakout)
