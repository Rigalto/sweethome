import {WComponent, WController, css, displayMode, keyboard, markdownToHtml} from 'ricochet/ricochet.mjs'
import {random, formatNumber, rectsOverlap, localDateTime, setupCanvas, loadImages, SoundBank} from 'ricochet/ricochet-utils.mjs'
import '/components/view-components/view-shared.mjs'

// Space Invaders, en quatre parties :
// 1. le modèle de la partie (InvadersGame) : les règles, sans canvas ni navigateur ;
// 2. le contrôleur (InvadersController, l'instance invadersController) : les états, la fin, les statistiques ;
// 3. le texte de l'aide ;
// 4. la vue (<game-invaders>) : le canvas, la boucle de Ricochet, les commandes, la musique et les bruitages.
// Les images et les sons sont dans /assets/invaders/.

// ////////////////////////////////////////////
// Le modèle de la partie
// ////////////////////////////////////////////

/** Le terrain du jeu, en pixels logiques (ceux des images, en pixel art). */
export const INVADERS_WIDTH = 704
export const INVADERS_HEIGHT = 448
/** La durée d'une explosion (11 vignettes de 40 ms). */
export const INVADERS_EXPLOSION_TIME = 11 * 40

/**
 * Les règles et la géométrie de Space Invaders. Les positions sont celles des **centres** ; les tailles, celles des
 * zones de collision (plus petites que les images).
 */
export const INVADERS_RULES = Object.freeze({
  cols: 11, // les aliens d'une rangée
  rows: 5, // les rangées d'une vague
  alienTypes: [1, 2, 2, 3, 3], // le type des aliens de chaque rangée (1 : le haut, le plus dangereux)
  alienPoints: [40, 20, 10], // les points d'un alien, selon son type
  alienWidth: 22,
  alienHeight: 16,
  alienDx: 32, // d'un centre à l'autre, dans une rangée
  alienDy: 26, // d'une rangée à l'autre
  swarmX: 16, // le départ d'une vague : le centre de l'alien en haut à gauche
  swarmY: 80,
  swarmSpeed: 0.035, // en px/ms, à la première vague
  swarmWaveSpeed: 0.15, // +15 % par vague terminée
  swarmEdgeSpeed: 1.1, // ×1,1 à chaque bord atteint
  swarmPhase: 1000, // la vague avance 1 s, s'arrête 1 s, et ainsi de suite
  swarmLeft: 50, // les bords où la vague fait demi-tour (abscisse du premier alien)
  swarmRight: 704 - 50 - 11 * 32,
  swarmJump: 32, // la descente à chaque bord
  invasion: 448 - 50, // un alien intact plus bas que cette ligne : la partie est perdue
  bossY: 50,
  bossWidth: 32,
  bossHeight: 24,
  bossDelay: 4000, // en ms, sans boss avant le suivant
  bossSpeed: 0.035, // en px/ms, à la première vague (+15 % par vague)
  bossPoints: 100,
  shipY: 448 - 10 - 13,
  shipWidth: 26,
  shipHeight: 26,
  shipSpeed: 0.18, // en px/ms
  laserWidth: 4, // le tir du vaisseau, et les petites bombes
  laserHeight: 26,
  laserSpeed: 0.4,
  bombDelay: 2000, // un alien tire toutes les 2 s
  bombSpeed: 0.2,
  bigBombWidth: 6, // les super bombes, tirées par la rangée du haut
  bigBombHeight: 28,
  bigBombSpeed: 0.3,
  shieldCount: 4,
  shieldX: 88, // le centre du premier bouclier
  shieldDx: 176,
  shieldY: 448 - 60,
  shieldWidth: 40,
  shieldHeight: 32,
  shieldStrength: 9, // les coups qu'encaisse un bouclier
  lives: 3,
  maxLives: 5 // une vie de plus à chaque vague terminée, jusqu'à 5
})
const R = INVADERS_RULES

// la zone de collision d'un objet, en rectangle {x, y, width, height}, à partir de son centre
const box = (x, y, width, height) => ({x: x - width / 2, y: y - height / 2, width, height})

/**
 * Une partie de Space Invaders, sans canvas ni navigateur : l'état des objets, les règles, le temps. Le contrôleur
 * fait avancer la partie (`step(dt)`), lui donne la direction du vaisseau (`direction`) et ses tirs (`fire()`) ; la
 * vue dessine l'état ; les sons viennent des événements que renvoie `step()`.
 *
 * - **La vague** : 5 rangées de 11 aliens ; elle avance par à-coups (1 s de mouvement, 1 s d'arrêt), descend de 32 px
 *   à chaque bord et accélère alors de 10 %. Chaque vague est 15 % plus rapide que la précédente ; les boucliers sont
 *   neufs à chaque vague. Un alien rapporte 40, 20 ou 10 points selon sa rangée.
 * - **Les bombes** : toutes les 2 s, un alien intact au hasard tire ; la rangée du haut lance des super bombes, plus
 *   rapides.
 * - **Le boss** : 4 s après le précédent (ou le départ de la vague), il traverse le haut de l'écran ; 100 points.
 * - **Le vaisseau** : un seul tir à l'écran à la fois ; touché, il explose, puis revient au milieu. Le tir détruit
 *   aussi une bombe, et abîme les boucliers, comme les bombes.
 * - **Vies** : 3 au départ, une de plus par vague terminée (5 au plus) ; à zéro, ou quand la vague descend trop bas,
 *   la partie est perdue.
 * - **Temps** : `time`, la somme des `dt` de la partie ; une explosion a son temps écoulé (`boom`), dont la vue tire
 *   la vignette.
 *
 * Le hasard vient de `random` de Ricochet : une graine fixe rend une partie reproductible (tests).
 */
export class InvadersGame {
  constructor () { this.reset() }

  /** Une nouvelle partie. */
  reset () {
    this.score = 0
    this.lives = R.lives
    this.waves = 0 // les vagues terminées
    this.kills = 0 // les aliens abattus
    this.bosses = 0 // les boss abattus
    this.time = 0
    this.over = false
    this.invaded = false // la partie perdue par une vague trop basse
    this.direction = 0 // le déplacement demandé du vaisseau : -1 (gauche), 0, 1 (droite)
    this.ship = {x: INVADERS_WIDTH / 2, exploded: false, boom: 0}
    this.laser = null // {x, y}
    this.bombs = [] // {x, y, big}
    this.boss = null // {x, fromRight, speed, exploded, boom}
    this.#newWave()
  }

  // une vague neuve, au niveau des vagues déjà terminées ; des boucliers neufs
  #newWave () {
    this.swarm = {x: R.swarmX, y: R.swarmY, speed: R.swarmSpeed * (1 + R.swarmWaveSpeed * this.waves), direction: 1, time: 0, paused: false}
    this.aliens = [] // {col, row, type, exploded, boom}
    for (let row = 0; row < R.rows; row++) {
      for (let col = 0; col < R.cols; col++) { this.aliens.push({col, row, type: R.alienTypes[row], exploded: false, boom: 0}) }
    }
    this.shields = Array.from({length: R.shieldCount}, (_, i) => ({x: R.shieldX + R.shieldDx * i, strength: R.shieldStrength}))
    this.bombTime = 0
    this.bossTime = 0
  }

  /**
   * Le centre d'un alien, à la position actuelle de la vague.
   * @param {{col: number, row: number}} alien - L'alien.
   * @returns {{x: number, y: number}}
   */
  alienCenter (alien) { return {x: this.swarm.x + alien.col * R.alienDx, y: this.swarm.y + alien.row * R.alienDy} }

  /**
   * Tire, si le vaisseau est là et qu'aucun tir n'est déjà en vol.
   * @returns {boolean} Si le tir est parti.
   */
  fire () {
    if (this.over || this.laser !== null || this.ship.exploded) { return false }
    this.laser = {x: this.ship.x, y: R.shipY - R.shipHeight / 2}
    return true
  }

  /**
   * Fait avancer la partie.
   * @param {number} dt - Le temps écoulé, en ms.
   * @returns {string[]} Ce qui s'est passé, dans l'ordre : `bomb` / `bigBomb` (un alien tire), `shield` (un bouclier
   *   touché), `bombHit` (une bombe détruite par le tir), `alien` (un alien abattu), `boss` (le boss abattu), `ship`
   *   (le vaisseau touché), `wave` (une nouvelle vague), `bonus` (une vie de plus), `over` (la partie est perdue).
   */
  step (dt) {
    if (this.over) { return [] }
    const events = []
    this.time += dt
    this.#moveSwarm(dt)
    // les explosions finies disparaissent
    for (const alien of this.aliens) { if (alien.exploded) { alien.boom += dt } }
    this.aliens = this.aliens.filter(alien => !(alien.exploded && alien.boom >= INVADERS_EXPLOSION_TIME))
    this.#moveShip(dt)
    this.#moveBoss(dt)
    if (this.laser !== null) {
      this.laser.y -= R.laserSpeed * dt
      if (this.laser.y <= -R.laserHeight / 2) { this.laser = null }
    }
    for (const bomb of this.bombs) { bomb.y += (bomb.big ? R.bigBombSpeed : R.bombSpeed) * dt }
    this.bombs = this.bombs.filter(bomb => bomb.y - this.#bombBox(bomb).height / 2 < INVADERS_HEIGHT)
    this.#dropBomb(dt, events)
    this.#laserHits(events)
    this.#bombHits(events)
    // la vague détruite (explosions comprises) : la suivante, et une vie de plus
    if (this.aliens.length === 0) {
      this.waves++
      this.#newWave()
      events.push('wave')
      if (this.lives < R.maxLives) {
        this.lives++
        events.push('bonus')
      }
    }
    // la fin : une vague trop basse, ou plus de vie
    this.invaded = this.aliens.some(alien => !alien.exploded && this.swarm.y + alien.row * R.alienDy > R.invasion)
    if (this.invaded || this.lives <= 0) {
      this.over = true
      events.push('over')
    }
    return events
  }

  // la vague : 1 s de mouvement, 1 s d'arrêt ; à un bord, elle descend, repart dans l'autre sens et accélère
  #moveSwarm (dt) {
    const swarm = this.swarm
    swarm.time += dt
    if (swarm.time > R.swarmPhase) {
      swarm.paused = !swarm.paused
      swarm.time = 0
    }
    if (swarm.paused) { return }
    swarm.x += swarm.speed * dt * swarm.direction
    if ((swarm.direction === -1 && swarm.x < R.swarmLeft) || (swarm.direction === 1 && swarm.x > R.swarmRight)) {
      swarm.direction = -swarm.direction
      swarm.y += R.swarmJump
      swarm.time = 0
      swarm.paused = true
      swarm.speed *= R.swarmEdgeSpeed
    }
  }

  // le vaisseau : il suit la direction demandée sans sortir de l'écran ; touché, il explose puis revient au milieu
  #moveShip (dt) {
    const ship = this.ship
    if (ship.exploded) {
      ship.boom += dt
      if (ship.boom >= INVADERS_EXPLOSION_TIME) { this.ship = {x: INVADERS_WIDTH / 2, exploded: false, boom: 0} }
      return
    }
    const half = R.shipWidth / 2
    ship.x = Math.min(INVADERS_WIDTH - half, Math.max(half, ship.x + this.direction * R.shipSpeed * dt))
  }

  // le boss : il traverse l'écran ; un nouveau 4 s après la fin du précédent
  #moveBoss (dt) {
    const boss = this.boss
    if (boss !== null) {
      if (boss.exploded) {
        boss.boom += dt
        if (boss.boom >= INVADERS_EXPLOSION_TIME) { this.boss = null }
      } else {
        boss.x += boss.speed * dt * (boss.fromRight ? -1 : 1)
        const half = R.bossWidth / 2
        if (boss.fromRight ? boss.x - half < 0 : boss.x + half > INVADERS_WIDTH) { this.boss = null }
      }
      this.bossTime = 0
      return
    }
    this.bossTime += dt
    if (this.bossTime > R.bossDelay) {
      const fromRight = random.bool()
      const speed = R.bossSpeed * (1 + R.swarmWaveSpeed * this.waves)
      this.boss = {x: fromRight ? INVADERS_WIDTH + R.bossWidth / 2 : -R.bossWidth / 2, fromRight, speed, exploded: false, boom: 0}
      this.bossTime = 0
    }
  }

  // toutes les 2 s, un alien intact au hasard tire, sous lui
  #dropBomb (dt, events) {
    this.bombTime += dt
    if (this.bombTime <= R.bombDelay) { return }
    this.bombTime -= R.bombDelay
    const alien = random.pick(this.aliens.filter(a => !a.exploded))
    if (alien === undefined) { return }
    const big = alien.type === 1
    const {x, y} = this.alienCenter(alien)
    this.bombs.push({x, y: y + R.alienHeight / 2 + (big ? R.bigBombHeight : R.laserHeight) / 2, big})
    events.push(big ? 'bigBomb' : 'bomb')
  }

  #bombBox (bomb) {
    return bomb.big ? box(bomb.x, bomb.y, R.bigBombWidth, R.bigBombHeight) : box(bomb.x, bomb.y, R.laserWidth, R.laserHeight)
  }

  #shieldBox (shield) { return box(shield.x, R.shieldY, R.shieldWidth, R.shieldHeight) }

  // le tir du vaisseau : le premier objet touché l'arrête (bouclier, bombe, alien, boss, dans cet ordre)
  #laserHits (events) {
    if (this.laser === null) { return }
    const laser = box(this.laser.x, this.laser.y, R.laserWidth, R.laserHeight)
    const shield = this.shields.find(s => s.strength > 0 && rectsOverlap(laser, this.#shieldBox(s)))
    if (shield !== undefined) {
      shield.strength--
      this.laser = null
      events.push('shield')
      return
    }
    const bomb = this.bombs.find(b => rectsOverlap(laser, this.#bombBox(b)))
    if (bomb !== undefined) {
      this.bombs.splice(this.bombs.indexOf(bomb), 1)
      this.laser = null
      events.push('bombHit')
      return
    }
    const alien = this.aliens.find(a => {
      if (a.exploded) { return false }
      const {x, y} = this.alienCenter(a)
      return rectsOverlap(laser, box(x, y, R.alienWidth, R.alienHeight))
    })
    if (alien !== undefined) {
      alien.exploded = true
      this.score += R.alienPoints[alien.type - 1]
      this.kills++
      this.laser = null
      events.push('alien')
      return
    }
    const boss = this.boss
    if (boss !== null && !boss.exploded && rectsOverlap(laser, box(boss.x, R.bossY, R.bossWidth, R.bossHeight))) {
      boss.exploded = true
      this.score += R.bossPoints
      this.bosses++
      this.laser = null
      events.push('boss')
    }
  }

  // les bombes : sur un bouclier, puis sur le vaisseau
  #bombHits (events) {
    this.bombs = this.bombs.filter(bomb => {
      const shape = this.#bombBox(bomb)
      const shield = this.shields.find(s => s.strength > 0 && rectsOverlap(shape, this.#shieldBox(s)))
      if (shield !== undefined) {
        shield.strength--
        events.push('shield')
        return false
      }
      if (!this.ship.exploded && rectsOverlap(shape, box(this.ship.x, R.shipY, R.shipWidth, R.shipHeight))) {
        this.ship.exploded = true
        this.lives--
        events.push('ship')
        return false
      }
      return true
    })
  }
}

// ////////////////////////////////////////////
// Le contrôleur de la partie
// ////////////////////////////////////////////

/** En fin de partie, le délai avant de pouvoir rejouer, en ms : les tirs lancés d'avance ne relancent pas une partie. */
export const INVADERS_REPLAY_DELAY = 1500

/**
 * La partie de Space Invaders : le modèle (`InvadersGame`), son état, la fin et les statistiques. Créé à l'import du
 * module (`invadersController`) : la partie survit quand on quitte la vue, en pause ; elle est perdue au rechargement de
 * la page.
 *
 * - **États** : `ready` (l'accueil, avant la première partie), `playing`, `paused`, `over` (perdue).
 * - **Avancer** : la vue appelle `update(dt)` à chaque cycle de la boucle (pas d'événement par image) ; elle reçoit
 *   ce qui s'est passé (`shot`, puis les événements de `InvadersGame.step()`) pour les bruitages.
 * - **Diriger** : `steer(direction)` (-1, 0 ou 1), appelé par la vue d'après les flèches tenues.
 * - **Ordres** : `invadersFire` (tirer pendant la partie ; sinon comme `invadersStart` : c'est la touche `Espace`),
 *   `invadersStart` (commencer, reprendre, rejouer), `invadersPause`, `invadersNew` (une nouvelle partie : celle en
 *   cours est abandonnée). En fin de partie, rejouer n'est possible qu'après `INVADERS_REPLAY_DELAY`.
 * - **Fin** : `gameEnded` pour les statistiques ; `lost` (une partie se termine toujours par une défaite), avec le
 *   score et la durée de jeu (le temps du jeu : il ne compte ni les pauses ni l'onglet masqué) ; `abandoned` pour une
 *   partie commencée remplacée par une autre.
 *
 * @listens invadersFire - Tirer (partie en cours), ou commencer, reprendre, rejouer.
 * @listens invadersStart - Commencer (accueil, fin) ou reprendre (pause).
 * @listens invadersPause - Mettre en pause une partie en cours.
 * @listens invadersNew - Une nouvelle partie, la partie en cours abandonnée.
 * @fires invadersStateChanged - `{state}` : `ready`, `playing`, `paused`, `over`.
 * @fires gameEnded - `{game: 'invaders', outcome, score, duration, at, device, details: {waves, kills, bosses}}`.
 */
export class InvadersController extends WController {
  #shots = 0 // les tirs partis depuis le dernier update(), pour leur bruitage
  #endedAt = 0 // l'heure de la fin de la partie (Date.now())

  constructor () {
    super()
    this.game = new InvadersGame()
    this.state = 'ready'
    this.listen(['invadersFire', 'invadersStart', 'invadersPause', 'invadersNew'])
  }

  /** Une partie commencée et pas finie. */
  get started () { return (this.state === 'playing' || this.state === 'paused') && this.game.time > 0 }

  /** En fin de partie : s'il est déjà possible de rejouer. */
  get canReplay () { return this.state === 'over' && Date.now() - this.#endedAt >= INVADERS_REPLAY_DELAY }

  invadersFireDispatched () {
    if (this.state === 'playing') {
      if (this.game.fire()) { this.#shots++ }
    } else {
      this.invadersStartDispatched()
    }
  }

  invadersStartDispatched () {
    if (this.state === 'paused') {
      this.#set('playing')
    } else if (this.state === 'ready' || this.canReplay) {
      this.#newGame()
    }
  }

  invadersPauseDispatched () {
    if (this.state === 'playing') {
      this.game.direction = 0
      this.#set('paused')
    }
  }

  invadersNewDispatched () {
    if (this.started) { this.#stats('abandoned') }
    this.#newGame()
  }

  /**
   * La direction du vaisseau (partie en cours).
   * @param {number} direction - -1 (gauche), 0, 1 (droite).
   */
  steer (direction) { if (this.state === 'playing') { this.game.direction = direction } }

  /**
   * Fait avancer la partie en cours.
   * @param {number} dt - Le temps écoulé, en ms.
   * @returns {string[]} Ce qui s'est passé : `shot` (un tir parti), puis les événements de `InvadersGame.step()`.
   */
  update (dt) {
    if (this.state !== 'playing') { return [] }
    const events = Array(this.#shots).fill('shot')
    this.#shots = 0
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
    this.#shots = 0
    this.#set('playing')
  }

  #set (state) {
    this.state = state
    this.emit('invadersStateChanged', {state})
  }

  #stats (outcome) {
    const {score, time, waves, kills, bosses} = this.game
    this.emit('gameEnded', {
      game: 'invaders',
      outcome,
      score,
      duration: Math.round(time / 1000),
      at: localDateTime(),
      device: displayMode === 'phone' ? 'phone' : 'pc',
      details: {waves, kills, bosses}
    })
  }
}

/** La partie de Space Invaders, créée à l'import. */
export const invadersController = new InvadersController()

// ////////////////////////////////////////////
// L'aide
// ////////////////////////////////////////////

const helpText = () => `
### Le but

Une vague d'aliens descend vers la Terre. Abattez-les tous avec votre vaisseau avant qu'ils n'arrivent en bas ; une
nouvelle vague, plus rapide, arrive aussitôt.

### La règle

- Le vaisseau se déplace en bas de l'écran ; **un seul tir** est en vol à la fois.
- Un alien rapporte **40, 20 ou 10 points** selon sa rangée (le haut vaut le plus). Le vaisseau mère, qui traverse le
  haut de l'écran de temps en temps, rapporte **100 points**.
- Toutes les deux secondes, un alien lâche une bombe ; ceux de la rangée du haut lâchent des **super bombes**, plus
  rapides. Votre tir peut détruire une bombe en vol.
- Les **quatre boucliers** arrêtent les bombes… et vos tirs : chaque coup les abîme. Ils sont neufs à chaque vague.
- La vague accélère chaque fois qu'elle touche un bord, et chaque nouvelle vague est plus rapide que la précédente.
- On commence avec **3 vies**, et l'on en gagne une à chaque vague détruite (5 au plus). Une bombe sur le vaisseau
  coûte une vie.
- La partie est perdue quand il n'y a plus de vie, ou quand la vague descend jusqu'aux boucliers.

### Les commandes

${displayMode === 'phone' ? HELP_PHONE : HELP_PC}

Le score et la durée de jeu de chaque partie sont gardés pour les statistiques.
`

const HELP_PC = `| Commande | Action |
| --- | --- |
| \`←\` \`→\` | déplacer le vaisseau |
| \`Espace\` | tirer ; commencer, reprendre, rejouer |
| \`Entrée\` | commencer, reprendre, rejouer |
| \`P\` ou \`Échap\` | mettre en pause |
| \`F1\` | cette aide |

La partie se met en pause toute seule quand on quitte la vue ou que l'onglet est masqué ; elle reprend là où elle en
était. Les boutons de l'en-tête coupent ou remettent la musique et les bruitages.`

const HELP_PHONE = `| Geste | Action |
| --- | --- |
| Pouce gauche sur ◀ ou ▶ | déplacer le vaisseau, tant qu'on appuie |
| Pouce droit sur FEU | tirer (hors partie : commencer, reprendre, rejouer) |
| Toucher l'écran d'accueil | commencer |
| Bouton pause | mettre en pause : reprendre, nouvelle partie, aide |

Les deux pouces peuvent agir en même temps : se déplacer et tirer.

**Téléphone en travers** : le jeu prend tout l'écran, les commandes de chaque côté ; remettre le téléphone droit pour
retrouver la page (la musique et les bruitages, dans le menu ⋮ de l'en-tête). La partie se met en pause toute seule
quand on tourne le téléphone, quand on change d'application ou quand l'écran s'éteint ; elle reprend là où elle en
était.`

// ////////////////////////////////////////////
// La vue
// ////////////////////////////////////////////

const ASSETS = import.meta.resolve('/assets/invaders/') // par la carte des imports (index.html)
const IMAGES = {
  stars: 'stars.png', // 64 × 64, en mosaïque sur le ciel
  floor: 'floor.png', // 64 × 128, en mosaïque sur le sol
  buildings: 'buildings.png', // 128 × 64, qui défilent au-dessus du sol
  ship: 'ship-32x32.png', // 2 vignettes
  shots: 'shots-16x32.png', // 2 vignettes par rangée : bombe, tir du vaisseau, super bombe
  aliens: 'aliens-32x16.png', // 2 vignettes par rangée : les 3 types
  boss: 'boss-32x32.png', // 2 vignettes
  shield: 'shield-48x32.png', // 9 vignettes : de neuf à presque détruit
  heart: 'heart-32x32.png', // 2 vignettes : vie, vie perdue
  explosion: 'explosion-32x32.png' // 11 vignettes
}
const SOUNDS = {
  shot: 'laser-ship.mp3',
  bomb: 'laser-boss.mp3',
  bigBomb: 'laser-alien.mp3',
  shield: 'shield-hit.wav',
  bombHit: 'bomb-hit.mp3',
  alien: 'alien-hit.wav',
  boss: 'boss-hit.wav',
  ship: 'ship-hit.wav',
  wave: 'new-wave.mp3',
  over: 'game-over.wav'
}
// le volume de chaque bruitage (1 par défaut)
const VOLUMES = {bombHit: 0.8}
const VOLUME_ITEM = 'game-invaders-volume' // les bruitages : 'yes' (par défaut) ou 'no'
const MUSIC_ITEM = 'game-invaders-ambiance' // la musique : 'yes' (par défaut) ou 'no'
const SKY_HEIGHT = INVADERS_HEIGHT - 128 // le sol occupe les 128 pixels du bas
const BUILDINGS_TIME = 8000 // le défilement des immeubles : 8 s pour la largeur d'une image
const SCORE_X = INVADERS_WIDTH - 16
const SCORE_Y = 32
const HEARTS = {x: 16, y: 8, dx: 32, slots: 3} // les vies : 3 cœurs au moins (pleins ou vides), plus s'il y a plus de vies

// une seule fois pour la page : les images (attendues avant de jouer) et les sons (jamais attendus)
let imagesLoading = null
const loadInvadersImages = () => {
  imagesLoading ??= loadImages(Object.fromEntries(Object.entries(IMAGES).map(([name, file]) => [name, ASSETS + file])))
  return imagesLoading
}
const sounds = new SoundBank(Object.fromEntries(Object.entries(SOUNDS).map(([name, file]) => [name, ASSETS + file])))
const music = new SoundBank({theme: ASSETS + 'music.mp3'})

const KEYS = [
  {key: ' ', action: {event: 'invadersFire'}},
  {key: 'Enter', action: {event: 'invadersStart'}},
  {key: ['p', 'P', 'Escape'], action: {event: 'invadersPause'}},
  {key: 'F1', action: {event: 'gameHelp'}}
]

css(`
game-invaders .iv-body { display: grid; justify-items: center; padding: 1rem; }
game-invaders .iv-stage { position: relative; width: min(100%, ${INVADERS_WIDTH}px, (100dvh - 11.5rem) * ${INVADERS_WIDTH / INVADERS_HEIGHT});
  border-radius: .4rem; overflow: hidden; background: #001018; user-select: none; container-type: inline-size; }
game-invaders .iv-stage > canvas { display: block; image-rendering: pixelated; touch-action: none; }
game-invaders .iv-overlay { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: .7rem;
  padding: 1rem; text-align: center; color: #fff; background: rgb(0 0 0 / .45); cursor: pointer; }
game-invaders .iv-overlay[hidden] { display: none; }
game-invaders .iv-overlay h2 { margin: 0; font: 400 clamp(1.8rem, 8cqw, 3.5rem)/1 Impact, 'Arial Narrow', sans-serif; letter-spacing: .05em;
  color: #a3e635; text-shadow: 0 .2rem .6rem rgb(0 0 0 / .6); }
game-invaders .iv-overlay p { margin: 0; font-size: clamp(.9rem, 2.4cqw, 1.15rem); text-shadow: 0 .1rem .3rem rgb(0 0 0 / .8); }
game-invaders .iv-overlay .iv-score { font: 400 clamp(1.5rem, 6cqw, 2.8rem)/1 Impact, 'Arial Narrow', sans-serif; color: #fde047; }
game-invaders .iv-overlay .iv-buttons { display: flex; gap: .6rem; flex-wrap: wrap; justify-content: center; }
game-invaders .iv-overlay[data-state="over"] { cursor: default; }
game-invaders .iv-overlay .iv-late { animation: iv-late 0s ${INVADERS_REPLAY_DELAY}ms both; }
@keyframes iv-late { from { visibility: hidden; } to { visibility: visible; } }
game-invaders .iv-overlay rc-text-button > button { color: var(--rc-text); font-size: 1.05rem; }
/* téléphone : les commandes hors du jeu ; debout, sous le jeu (◀ ▶, pause, FEU) ; en travers, le jeu prend tout l'écran
   et les commandes occupent les bandes de chaque côté (au moins 80 px : le jeu rétrécit s'il le faut) */
game-invaders :is(.iv-move, .iv-fire, .iv-pause) { display: none; }
[display-mode="phone"] game-invaders .iv-body { grid-template-columns: 1fr auto 1fr; grid-template-areas: "stage stage stage" "move pause fire";
  gap: .5rem; padding: .5rem; align-items: center; }
[display-mode="phone"] game-invaders .iv-stage { grid-area: stage; }
[display-mode="phone"] game-invaders .iv-overlay { gap: .4rem; padding: .5rem; }
[display-mode="phone"] game-invaders .iv-overlay rc-text-button > button { font-size: 1rem; }
[display-mode="phone"] game-invaders :is(.iv-move, .iv-fire) { display: flex; height: 5.5rem; justify-self: stretch; align-self: stretch; border-radius: .6rem;
  touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; color: #e5e7eb; background: #1f2937;
  font: 700 1.6rem/1 system-ui, sans-serif; }
[display-mode="phone"] game-invaders .iv-move { grid-area: move; }
[display-mode="phone"] game-invaders .iv-move > span { flex: 1; display: grid; place-items: center; border-radius: inherit; }
[display-mode="phone"] game-invaders .iv-fire { grid-area: fire; justify-content: center; align-items: center; letter-spacing: .1em; color: #fecaca;
  background: #7f1d1d; }
[display-mode="phone"] game-invaders :is(.iv-move > span, .iv-fire).pressed { background: rgb(255 255 255 / .25); }
[display-mode="phone"] game-invaders .iv-pause { display: block; grid-area: pause; visibility: hidden; }
[display-mode="phone"] game-invaders .iv-body[data-state="playing"] .iv-pause { visibility: visible; }
@media (orientation: landscape) {
  [display-mode="phone"] game-invaders .iv-body { position: fixed; inset: 0; z-index: 100; padding: .4rem max(.4rem, env(safe-area-inset-right)) .4rem max(.4rem, env(safe-area-inset-left));
    grid-template-columns: minmax(80px, 1fr) auto minmax(80px, 1fr); grid-template-rows: auto 1fr; grid-template-areas: "pause stage fire" "move stage fire";
    gap: .4rem; background: #000; }
  [display-mode="phone"] game-invaders .iv-stage { grid-row: 1 / 3; align-self: center; border-radius: 0;
    width: min(100dvw - 2 * 80px - 2rem, (100dvh - .8rem) * ${INVADERS_WIDTH / INVADERS_HEIGHT}); }
  [display-mode="phone"] game-invaders :is(.iv-move, .iv-fire) { height: auto; background: rgb(255 255 255 / .08); }
  [display-mode="phone"] game-invaders .iv-move { flex-direction: row; }
  [display-mode="phone"] game-invaders .iv-fire { background: rgb(220 38 38 / .3); }
  [display-mode="phone"] game-invaders .iv-pause { justify-self: start; }
  [display-mode="phone"] game-invaders .iv-portrait { display: none; }
}
[display-mode="phone"] game-invaders .iv-pause { color: #e5e7eb; }
#invaders-help > dialog { width: min(44rem, calc(100vw - 2rem)); }
#invaders-help .iv-help { max-height: min(32rem, 70vh); overflow-y: auto; padding: 0 .3rem; line-height: 1.45; }
#invaders-help .iv-help h3 { margin: 1rem 0 .4rem; font-size: 1.05em; text-decoration: none; color: var(--rc-text-strong); }
#invaders-help .iv-help :is(p, ul) { margin: .4rem 0; }
#invaders-help .iv-help table { border-collapse: collapse; margin: .4rem 0; }
#invaders-help .iv-help :is(th, td) { padding: .25rem .6rem; border-bottom: 1px solid var(--rc-border); text-align: left; vertical-align: top; }
#invaders-help .iv-help code { padding: 0 .25em; border-radius: .25em; background: var(--rc-surface); }
`, {name: 'game-invaders'})

/**
 * Le jeu « Space Invaders » : un canvas de 704 × 448 en pixel art (à sa taille d'origine, réduit si la place manque,
 * jamais lissé), les textes d'accueil, de pause et de fin en HTML par-dessus.
 *
 * - **Boucle** : pendant une partie seulement, la vue tient la boucle de Ricochet (`setAnimationFrame`) : `frameUpdate`
 *   lit les flèches tenues, fait avancer la partie et joue les bruitages, `frameRender` dessine. Hors partie (accueil,
 *   pause, fin), la boucle est relâchée : l'horloge de jeu s'arrête, l'image reste.
 * - **Pause automatique** : quand la vue est quittée ou que l'onglet est masqué ; la partie reprend au retour.
 * - **Commandes** : `←` `→` déplacer ; `Espace` tirer (hors partie : commencer, reprendre, rejouer) ; `Entrée`
 *   commencer, reprendre, rejouer ; `P` ou `Échap` pause ; `F1` l'aide ; un clic sur le texte d'accueil commence.
 * - **Téléphone** : les commandes hors du jeu, pour les deux pouces : ◀ ▶ (le vaisseau avance tant qu'on appuie,
 *   comme les flèches) et FEU (un toucher, un tir) ; plusieurs doigts à la fois. Debout, sous le jeu ; en travers, le
 *   jeu prend tout l'écran (CSS, `orientation: landscape`) et les commandes occupent les bandes de chaque côté. Un
 *   bouton pause pendant la partie ; tourner le téléphone met en pause.
 * - **Son** : deux banques de sons, deux réglages de l'en-tête : la musique (en boucle pendant la partie, depuis le
 *   début à chaque reprise ; item `game-invaders-ambiance`) et les bruitages (item `game-invaders-volume`). Le premier
 *   clic ou la première touche autorise le son.
 * - **Dessin** : le contexte 2D natif, en coordonnées logiques (`setupCanvas` de Ricochet, sans lissage) ; les
 *   vignettes animées d'après le temps de la partie, celles des explosions d'après leur temps écoulé.
 *
 * ```html
 * <game-invaders></game-invaders>
 * ```
 *
 * @listens invadersStateChanged - Le texte par-dessus le canvas, la boucle tenue ou relâchée, la musique.
 * @listens gameHelp - L'aide (bouton de l'en-tête ou `F1`).
 * @fires invadersStart - Un clic sur le texte d'accueil (en fin de partie : le bouton « Rejouer », après 1,5 s).
 * @fires invadersPause - L'onglet masqué, la vue quittée, l'aide ouverte, le téléphone tourné, le bouton pause.
 * @fires invadersFire - Le bouton FEU (téléphone).
 */
export class GameInvaders extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="spi" label="Space Invaders" actions="invadersMusicOff invadersMusicOn invadersSoundOff invadersSoundOn gameHelp"></view-title>
        <div class="iv-body">
          <div class="iv-stage">
            <canvas></canvas>
            <div class="iv-overlay" aria-live="polite"></div>
          </div>
          <rc-icon-button class="iv-pause" flat icon="pausecircle" size="2.2rem" title="Pause" data-event="invadersPause"></rc-icon-button>
          <div class="iv-move" aria-label="Déplacer le vaisseau"><span>◀</span><span>▶</span></div>
          <div class="iv-fire" aria-label="Tirer">FEU</div>
        </div>
      </div>`)
    this.elBody = this.element.querySelector('.iv-body')
    this.elStage = this.element.querySelector('.iv-stage')
    this.elCanvas = this.element.querySelector('canvas')
    this.elOverlay = this.element.querySelector('.iv-overlay')
    this.elHelp = null
    this.view = setupCanvas(this.elCanvas, INVADERS_WIDTH, INVADERS_HEIGHT, {smoothing: false})
    this.images = null
    this.musicOn = true
    this.playing = null // la musique en cours
    this.observeDom(this.elOverlay, 'click', 'overlayClicked')
    this.observeDom(document, 'keydown', 'unlockSound')
    this.observeDom(document, 'visibilitychange', 'pageVisibility')
    // téléphone : les doigts posés sur ◀ ▶ (identifiant → -1 ou 1 ; le dernier posé l'emporte), le bouton FEU
    this.touches = new Map()
    if (displayMode === 'phone') {
      this.elMove = this.element.querySelector('.iv-move')
      this.elFire = this.element.querySelector('.iv-fire')
      for (const name of ['pointerdown', 'pointermove']) { this.observeDom(this.elMove, name, 'movePressed') }
      for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) { this.observeDom(this.elMove, name, 'moveReleased') }
      this.observeDom(this.elFire, 'pointerdown', 'firePressed')
      for (const name of ['pointerup', 'pointercancel', 'pointerleave']) { this.observeDom(this.elFire, name, 'fireReleased') }
      this.orientation = matchMedia('(orientation: landscape)')
      this.observeDom(this.orientation, 'change', 'orientationChanged')
    }
    keyboard.setViewKeys(KEYS, this)
    this.listen(['invadersStateChanged', 'gameHelp'])
    this.observeItems([VOLUME_ITEM, MUSIC_ITEM])
    sounds.load()
    music.load().then(() => this.#music())
    this.#overlay('loading')
    loadInvadersImages().then(images => {
      if (!this.element.isConnected) { return }
      this.images = images
      this.#show()
    }, error => {
      console.error('Space Invaders : les images ne peuvent pas être chargées', error)
      this.#overlay('error')
    })
  }

  // la vue quittée : la partie en cours se met en pause (elle reprendra au retour), la musique s'arrête
  detach () {
    this.touches.clear()
    invadersController.invadersPauseDispatched()
    this.#stopMusic()
  }

  itemsChanged (items) {
    sounds.muted = items[VOLUME_ITEM] === 'no'
    this.musicOn = items[MUSIC_ITEM] !== 'no'
    this.#music()
  }

  // ---------------------------------------------------------------- état

  // l'état de la partie : le texte par-dessus, la boucle, l'image, la musique
  #show () {
    if (this.images === null) { return }
    const state = invadersController.state
    this.#overlay(state)
    if (state === 'playing') {
      this.setAnimationFrame('frameUpdate', 'frameRender')
    } else {
      this.unsetAnimationFrame()
      this.frameRender()
    }
    this.#music()
  }

  #overlay (state) {
    const {score, time, kills, bosses, waves, invaded} = invadersController.game
    const button = (event, label) => `<rc-text-button data-event="${event}">${label}</rc-text-button>`
    const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`
    const minutes = Math.floor(time / 60000)
    const seconds = String(Math.floor(time / 1000) % 60).padStart(2, '0')
    const phone = displayMode === 'phone'
    const html = {
      loading: '<p>Chargement…</p>',
      error: '<p>Les images du jeu ne peuvent pas être chargées.</p>',
      ready: phone
        ? '<h2>SPACE INVADERS</h2><p>Toucher l\'écran ou FEU pour commencer</p><p class="iv-portrait">Plus grand : tourner le téléphone</p>'
        : '<h2>SPACE INVADERS</h2><p>Cliquer, ou appuyer sur Espace ou Entrée pour commencer</p><p>← → pour se déplacer, Espace pour tirer</p>',
      paused: `<h2>PAUSE</h2><div class="iv-buttons">${button('invadersStart', 'Reprendre')}${button('invadersNew', 'Nouvelle partie')}${phone ? button('gameHelp', 'Aide') : ''}</div>
        ${phone ? '' : '<p>Espace ou Entrée pour reprendre</p>'}`,
      over: `<h2>PARTIE TERMINÉE</h2>${invaded ? '<p>Les aliens ont envahi la Terre !</p>' : ''}
        <div class="iv-score">${formatNumber(score, {locale: 'fr-FR'})}</div>
        <p>${plural(kills, 'alien')}${bosses > 0 ? ` et ${bosses} vaisseau${bosses > 1 ? 'x mères' : ' mère'}` : ''} abattu${kills + bosses > 1 ? 's' : ''},
          ${plural(waves, 'vague')} détruite${waves > 1 ? 's' : ''}, en ${minutes} min ${seconds} s</p>
        <div class="iv-buttons iv-late">${button('invadersStart', 'Rejouer')}</div>
        <p class="iv-late">${phone ? 'Ou FEU' : 'Espace ou Entrée'} pour rejouer</p>`,
      playing: ''
    }[state]
    this.elOverlay.hidden = state === 'playing'
    this.elOverlay.dataset.state = state
    this.elStage.dataset.state = state
    this.elBody.dataset.state = state
    this.elOverlay.innerHTML = html
  }

  invadersStateChangedDispatched ({state}) {
    if (state === 'over') { sounds.play('over') }
    this.#show()
  }

  // un clic sur le texte d'accueil : commencer (les boutons de la pause et de la fin ont leur propre événement ; en fin
  // de partie, un clic ailleurs ne fait rien) ; ce clic autorise le son pour la page
  overlayClicked (e) {
    this.unlockSound()
    if (e.target.closest('rc-text-button') !== null || this.images === null || invadersController.state !== 'ready') { return }
    this.emit('invadersStart')
  }

  // le navigateur ne joue aucun son avant un geste de l'utilisateur : le premier clic ou la première touche
  unlockSound () { sounds.unlock() }

  pageVisibility () { if (document.hidden) { this.emit('invadersPause') } }

  // le téléphone tourné : les commandes changent de place sous les pouces, la partie se met en pause
  orientationChanged () {
    this.touches.clear()
    this.#pressed()
    this.emit('invadersPause')
  }

  // ---------------------------------------------------------------- commandes du téléphone

  // un doigt posé ou glissé sur ◀ ▶ : la moitié de la zone sous le doigt donne la direction
  movePressed (e) {
    if (e.type === 'pointermove' && !this.touches.has(e.pointerId)) { return }
    e.preventDefault()
    if (e.type === 'pointerdown') {
      this.unlockSound()
      this.elMove.setPointerCapture?.(e.pointerId)
      this.touches.delete(e.pointerId) // le dernier doigt posé passe à la fin : c'est lui qui l'emporte
    }
    const box = this.elMove.getBoundingClientRect()
    this.touches.set(e.pointerId, e.clientX < box.left + box.width / 2 ? -1 : 1)
    this.#pressed()
  }

  moveReleased (e) {
    this.touches.delete(e.pointerId)
    this.#pressed()
  }

  // la direction des doigts posés : celle du dernier
  get touchDirection () { return [...this.touches.values()].at(-1) ?? 0 }

  firePressed (e) {
    e.preventDefault()
    this.unlockSound()
    this.elFire.classList.add('pressed')
    this.emit('invadersFire')
  }

  fireReleased () { this.elFire.classList.remove('pressed') }

  // l'aspect enfoncé de ◀ et ▶
  #pressed () {
    if (this.elMove === undefined) { return }
    const direction = this.touchDirection
    this.elMove.children[0].classList.toggle('pressed', direction === -1)
    this.elMove.children[1].classList.toggle('pressed', direction === 1)
  }

  // ---------------------------------------------------------------- musique

  // la musique joue pendant la partie, si elle est voulue ; sinon elle s'arrête (elle reprendra au début)
  #music () {
    const wanted = this.musicOn && invadersController.state === 'playing' && this.element.isConnected
    if (wanted && this.playing === null) {
      this.playing = music.play('theme', {loop: true})
    } else if (!wanted) {
      this.#stopMusic()
    }
  }

  #stopMusic () {
    this.playing?.stop()
    this.playing = null
  }

  // ---------------------------------------------------------------- boucle

  frameUpdate (time, dt) {
    const held = keyboard.keyboard
    const keys = (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0)
    invadersController.steer(keys !== 0 ? keys : this.touchDirection)
    for (const event of invadersController.update(dt)) {
      if (event !== 'over' && event !== 'bonus') { sounds.play(event, {volume: VOLUMES[event] ?? 1}) }
    }
  }

  frameRender () {
    const images = this.images
    if (images === null) { return }
    const {ctx} = this.view
    const game = invadersController.game
    const R = INVADERS_RULES
    this.view.reset()
    // le ciel, le sol, les immeubles qui défilent avec le temps de la partie
    for (let x = 0; x < INVADERS_WIDTH; x += 64) {
      for (let y = 0; y < SKY_HEIGHT; y += 64) { ctx.drawImage(images.stars, x, y) }
      ctx.drawImage(images.floor, x, SKY_HEIGHT)
    }
    const shift = Math.floor(128 * (game.time % BUILDINGS_TIME) / BUILDINGS_TIME)
    for (let x = -shift; x < INVADERS_WIDTH; x += 128) { ctx.drawImage(images.buildings, x, SKY_HEIGHT - 64) }
    // les vignettes animées : deux images en alternance
    const flip = period => Math.floor(game.time / period) % 2
    const sprite = (image, column, row, width, height, x, y) =>
      ctx.drawImage(image, column * width, row * height, width, height, Math.round(x - width / 2), Math.round(y - height / 2), width, height)
    const explosion = (x, y, boom) => sprite(images.explosion, Math.min(10, Math.floor(boom / 40)), 0, 32, 32, x, y)
    for (const alien of game.aliens) {
      const {x, y} = game.alienCenter(alien)
      if (alien.exploded) {
        explosion(x, y, alien.boom)
      } else {
        sprite(images.aliens, flip(200), alien.type - 1, 32, 16, x, y)
      }
    }
    const boss = game.boss
    if (boss !== null) {
      if (boss.exploded) {
        explosion(boss.x, R.bossY, boss.boom)
      } else {
        sprite(images.boss, flip(200), 0, 32, 32, boss.x, R.bossY)
      }
    }
    const ship = game.ship
    if (ship.exploded) {
      explosion(ship.x, R.shipY, ship.boom)
    } else {
      sprite(images.ship, flip(300), 0, 32, 32, ship.x, R.shipY)
    }
    if (game.laser !== null) { sprite(images.shots, flip(200), 1, 16, 32, game.laser.x, game.laser.y) }
    for (const bomb of game.bombs) { sprite(images.shots, flip(200), bomb.big ? 2 : 0, 16, 32, bomb.x, bomb.y) }
    for (const shield of game.shields) {
      if (shield.strength > 0) { sprite(images.shield, R.shieldStrength - shield.strength, 0, 48, 32, shield.x, R.shieldY) }
    }
    // les vies : des cœurs pleins, puis vides jusqu'à 3 ; le score, en haut à droite
    for (let i = 0; i < Math.max(HEARTS.slots, game.lives); i++) {
      ctx.drawImage(images.heart, i < game.lives ? 0 : 32, 0, 32, 32, HEARTS.x + i * HEARTS.dx, HEARTS.y, 32, 32)
    }
    ctx.font = '24px Impact, "Arial Narrow", sans-serif'
    ctx.fillStyle = 'yellow'
    ctx.textAlign = 'right'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(String(game.score), SCORE_X, SCORE_Y)
  }

  // ---------------------------------------------------------------- aide

  gameHelpDispatched () {
    if (this.elHelp === null) {
      const help = document.createElement('div')
      this.elementInnerHTML(help, /* html */ `
        <rc-dialog id="invaders-help" label="Space Invaders : aide" closedby="any">
          <div class="iv-help">${markdownToHtml(helpText())}</div>
          <footer><rc-text-button data-close="ok" default>Fermer</rc-text-button></footer>
        </rc-dialog>`)
      this.elHelp = help.firstElementChild
      this.element.append(this.elHelp)
    }
    this.emit('invadersPause')
    this.elHelp.setAttribute('open', '')
  }
}
WComponent.define('game-invaders', GameInvaders)
