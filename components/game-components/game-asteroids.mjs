import {WComponent, WController, css, displayMode, keyboard, markdownToHtml} from 'ricochet/ricochet.mjs'
import {random, formatNumber, circlesOverlap, localDateTime, setupCanvas, SoundBank} from 'ricochet/ricochet-utils.mjs'
import '/components/view-components/view-shared.mjs'

// Asteroids, en quatre parties :
// 1. le modèle de la partie (AsteroidsGame) : les règles, sans canvas ni navigateur ;
// 2. le contrôleur (AsteroidsController, l'instance asteroidsController) : les états, la fin, les statistiques ;
// 3. le texte de l'aide ;
// 4. la vue (<game-asteroids>) : le canvas, la boucle de Ricochet, le clavier, les bruitages.
// Le fond et les sons sont dans /assets/asteroids/. Pas de version téléphone : la brique n'y est pas proposée
// (brickOnlyOnPC, dans com-param-brick.mjs).

// ////////////////////////////////////////////
// Le modèle de la partie
// ////////////////////////////////////////////

/** Le terrain du jeu, en pixels logiques : un univers torique (ce qui sort d'un côté rentre par l'autre). */
export const ASTEROIDS_WIDTH = 700
export const ASTEROIDS_HEIGHT = 500
const FRAME = 1000 / 60 // l'ancien jeu comptait certains effets par image : ils sont convertis en temps (60 images/s)

/** Les règles de la partie (vitesses en px/ms, temps en ms, angles en radians). */
export const ASTEROIDS_RULES = Object.freeze({
  asteroidRadius: 48, // le rayon d'un gros astéroïde ; moyen : la moitié, petit : le quart
  asteroidSpeed: [0.03, 0.06],
  asteroidSpin: [0.0003, 0.0012],
  asteroidVertices: 11, // les sommets d'un astéroïde : autour de ce nombre moins sa taille (1, 2 ou 4)
  asteroidRoughness: 0.6, // 1 : polygone régulier ; vers 0 : en étoile
  asteroidSafeZone: 200, // la distance minimale entre le vaisseau et un astéroïde d'un nouveau niveau
  asteroidPoints: {1: 20, 2: 50, 4: 100}, // les points d'un astéroïde touché, selon sa taille
  demoCount: 30, // les astéroïdes qui flottent derrière l'accueil
  demoSizes: [1, 2, 2, 4, 4, 4],
  shipRadius: 16,
  shipRotation: Math.PI / 500,
  shipFriction: 0.988, // par 1/60 s
  shipThrust: 0.0003, // en px/ms²
  shipMaxSpeed: 0.3,
  shipNose: 16, // du centre au nez (le départ des missiles)
  shipSafeZone: 100, // au retour : la marge libre autour du centre…
  shipSafeZoneDecrease: 0.006, // … qui diminue avec l'attente, en px/ms
  missileRadius: 2,
  missileCount: 4, // les missiles du vaisseau en vol, au plus
  missileSpeed: 0.5,
  missileTime: 650, // la durée de vie d'un missile
  alienRadius: {miner: 24, army: 14},
  alienSpeed: ASTEROIDS_WIDTH / 10000, // 10 s pour traverser l'écran
  alienTurn: [800, 1200], // le délai entre deux changements de cap
  alienFire: {miner: [700, 900], army: [900, 1100]}, // le délai entre deux tirs
  alienPoints: {miner: 150, army: 1000},
  alienSafeTime: 10000, // avant le premier alien d'une partie…
  alienSafeDelta: 5000, // … moins ceci par niveau (au début d'un niveau, au retour du vaisseau)…
  alienSafeMin: 5000, // … et au moins ceci
  alienRespawnTime: 10000, // après un alien détruit…
  alienRespawnDelta: 2000, // … moins ceci par niveau…
  alienRespawnMin: 4000, // … et au moins ceci
  lives: 3,
  lifeBonus: 10000, // une vie de plus tous les 10 000 points
  flameRate: 2 / FRAME, // les particules de la flamme, par ms
  flameSpeed: 0.12,
  flameDispersion: 0.6,
  flameHue: [10, 50],
  flameTime: 10 * FRAME, // la durée de vie d'une particule de la flamme
  fragmentCount: 20, // les débris du vaisseau qui explose
  fragmentSpeed: [0.03, 0.09],
  fragmentSpin: [0.002, 0.004],
  fragmentTime: 50 * FRAME // la durée de vie d'un débris
})
const AR = ASTEROIDS_RULES

// un objet sorti du terrain rentre par le côté opposé, une fois entièrement sorti
const wrapX = (o, radius) => {
  if (o.x < -radius) { o.x += ASTEROIDS_WIDTH + 2 * radius } else if (o.x > ASTEROIDS_WIDTH + radius) { o.x -= ASTEROIDS_WIDTH + 2 * radius }
}
const wrapY = (o, radius) => {
  if (o.y < -radius) { o.y += ASTEROIDS_HEIGHT + 2 * radius } else if (o.y > ASTEROIDS_HEIGHT + radius) { o.y -= ASTEROIDS_HEIGHT + 2 * radius }
}
const move = (o, dt, radius) => {
  o.x += o.vx * dt
  o.y += o.vy * dt
  wrapX(o, radius)
  wrapY(o, radius)
}
const polar = (speed, angle) => ({vx: speed * Math.cos(angle), vy: speed * Math.sin(angle)})
const sign = () => random.bool() ? 1 : -1
const CENTER = {x: ASTEROIDS_WIDTH / 2, y: ASTEROIDS_HEIGHT / 2}

/**
 * Une partie d'Asteroids, sans canvas ni navigateur : l'état des objets, les règles, le temps. Le contrôleur fait
 * avancer la partie (`step(dt)`), lui donne les commandes du vaisseau (`rotation`, `thrust`) et ses tirs (`fire()`) ;
 * la vue dessine l'état ; les sons viennent des événements que renvoie `step()`.
 *
 * - **Le vaisseau** : il tourne, avance (avec une flamme), glisse et ralentit ; 4 missiles en vol au plus, qui vivent
 *   0,65 s. Touché, il explose en débris ; il revient au centre quand les débris ont disparu, qu'aucun alien n'est là
 *   et que la place est libre (la marge exigée diminue avec l'attente).
 * - **Les astéroïdes** : le niveau N commence avec N + 3 gros astéroïdes, loin du vaisseau. Un missile coupe un gros
 *   en deux moyens (20 points), un moyen en deux petits (50 points) ; un petit disparaît (100 points). Le niveau est
 *   fini quand il n'en reste plus.
 * - **Les aliens** : un à la fois, de temps en temps ; le « mineur » (150 points) tire au hasard, le « militaire »
 *   (1 000 points, de plus en plus fréquent) vise le vaisseau. Ils changent de cap en traversant, meurent en heurtant
 *   un astéroïde ; leurs tirs cassent aussi les astéroïdes (sans points).
 * - **Vies** : 3 au départ, une de plus tous les 10 000 points ; à zéro, la partie est perdue.
 * - **Accueil** : `demo()` remplit le terrain d'astéroïdes de toutes tailles, que `drift(dt)` fait flotter.
 * - **Temps** : tout est compté en ms (la friction et les effets, comptés par image dans l'ancien jeu, aussi) : le jeu
 *   est le même quelle que soit la fréquence de l'écran.
 *
 * Le hasard vient de `random` de Ricochet : une graine fixe rend une partie reproductible (tests).
 */
export class AsteroidsGame {
  constructor () { this.reset() }

  /** Une nouvelle partie. */
  reset () {
    this.score = 0
    this.lives = AR.lives
    this.nextLife = AR.lifeBonus
    this.level = 1
    this.destroyed = 0 // les astéroïdes touchés par le vaisseau
    this.aliensDestroyed = 0
    this.time = 0
    this.over = false
    this.rotation = 0 // la rotation demandée : -1 (gauche), 0, 1 (droite)
    this.thrust = false // la poussée demandée
    this.ship = this.#newShip()
    this.flames = [] // {x, y, vx, vy, hue, age}
    this.fragments = [] // {x, y, vx, vy, angle, spin, hue, age}
    this.missiles = [] // {x, y, vx, vy, time}
    this.alien = null // {type, x, y, vx, vy, radius, turnTime}
    this.alienMissile = null // {x, y, vx, vy, time}
    this.alienTime = AR.alienSafeTime
    this.alienFireTime = 0
    this.safeZone = AR.shipSafeZone
    this.flameDue = 0
    this.#buildLevel()
  }

  /** L'accueil : des astéroïdes de toutes tailles, partout, sans vaisseau. */
  demo () {
    this.reset()
    this.ship.alive = false
    this.asteroids = Array.from({length: AR.demoCount}, () => {
      const asteroid = this.#newAsteroid(random.pick(AR.demoSizes))
      asteroid.x = random.float(ASTEROIDS_WIDTH)
      asteroid.y = random.float(ASTEROIDS_HEIGHT)
      return asteroid
    })
  }

  /**
   * L'accueil : seuls les astéroïdes bougent.
   * @param {number} dt - Le temps écoulé, en ms.
   */
  drift (dt) { this.#moveAsteroids(dt) }

  #newShip () { return {x: CENTER.x, y: CENTER.y, vx: 0, vy: 0, angle: 0, radius: AR.shipRadius, alive: true} }

  // un astéroïde de la taille donnée (1, 2 ou 4), de vitesse, de rotation et de forme au hasard
  #newAsteroid (size, at = CENTER) {
    const radius = AR.asteroidRadius / size
    const vertices = AR.asteroidVertices - size
    const count = random.int(vertices * 0.8, vertices * 2)
    const shape = []
    for (let i = 0; i < count; i++) {
      const angle = i * 2 * Math.PI / count
      const r = i % 2 === 0 ? radius * random.float(AR.asteroidRoughness, 1) : radius
      shape.push({x: Math.floor(r * Math.cos(angle)), y: Math.floor(r * Math.sin(angle))})
    }
    return {
      x: at.x,
      y: at.y,
      ...polar(random.float(AR.asteroidSpeed[0], AR.asteroidSpeed[1]), random.float(2 * Math.PI)),
      size,
      radius,
      rotation: 0,
      spin: random.float(AR.asteroidSpin[0], AR.asteroidSpin[1]) * sign(),
      shape
    }
  }

  // un niveau : niveau + 3 gros astéroïdes, loin du vaisseau
  #buildLevel () {
    this.asteroids = Array.from({length: this.level + 3}, () => {
      const asteroid = this.#newAsteroid(1)
      do {
        asteroid.x = random.float(ASTEROIDS_WIDTH)
        asteroid.y = random.float(ASTEROIDS_HEIGHT)
      } while (Math.hypot(asteroid.x - this.ship.x, asteroid.y - this.ship.y) < AR.asteroidSafeZone)
      return asteroid
    })
  }

  // le délai avant un alien, au début d'un niveau ou au retour du vaisseau
  #safeTime () { return Math.max(AR.alienSafeMin, AR.alienSafeTime - this.level * AR.alienSafeDelta) }
  // le délai avant un alien, après un alien détruit
  #respawnTime () { return Math.max(AR.alienRespawnMin, AR.alienRespawnTime - this.level * AR.alienRespawnDelta) }

  /** Le nez du vaisseau, d'où partent les missiles. */
  get nose () {
    const {x, y, angle} = this.ship
    return {x: x + AR.shipNose * Math.sin(angle), y: y - AR.shipNose * Math.cos(angle)}
  }

  /**
   * Tire un missile, si le vaisseau est là et qu'il en reste (4 en vol au plus).
   * @returns {boolean} Si le missile est parti.
   */
  fire () {
    if (this.over || !this.ship.alive || this.missiles.length >= AR.missileCount) { return false }
    this.missiles.push({...this.nose, ...polar(AR.missileSpeed, this.ship.angle - Math.PI / 2), time: AR.missileTime})
    return true
  }

  /**
   * Fait avancer la partie.
   * @param {number} dt - Le temps écoulé, en ms.
   * @returns {string[]} Ce qui s'est passé, dans l'ordre : `asteroid` (un astéroïde cassé), `level` (un nouveau niveau),
   *   `ship` (le vaisseau détruit), `alien` (un alien abattu), `alienCrash` (un alien contre un astéroïde),
   *   `alienShot` (un alien tire), `bonus` (une vie de plus), `over` (la partie est perdue).
   */
  step (dt) {
    if (this.over) { return [] }
    const events = []
    this.time += dt
    this.#moveShip(dt)
    this.#moveAsteroids(dt)
    for (const missile of this.missiles) {
      move(missile, dt, AR.missileRadius)
      missile.time -= dt
    }
    this.missiles = this.missiles.filter(m => m.time > 0)
    this.#moveAlien(dt)
    if (this.alienMissile !== null) {
      move(this.alienMissile, dt, AR.missileRadius)
      this.alienMissile.time -= dt
      if (this.alienMissile.time <= 0) { this.alienMissile = null }
    }
    // les missiles du vaisseau sur les astéroïdes (un missile, un astéroïde ; pas les morceaux nés dans ce cycle)
    const targets = [...this.asteroids]
    for (const missile of this.missiles) {
      const asteroid = targets.find(a => !a.hit && circlesOverlap({...missile, radius: AR.missileRadius}, a))
      if (asteroid !== undefined) {
        missile.time = 0
        this.score += AR.asteroidPoints[asteroid.size]
        this.destroyed++
        this.#split(asteroid)
        events.push('asteroid')
      }
    }
    this.missiles = this.missiles.filter(m => m.time > 0)
    this.asteroids = this.asteroids.filter(a => !a.hit)
    // la ceinture vidée : le niveau suivant
    if (this.asteroids.length === 0) {
      this.level++
      this.#buildLevel()
      this.alienTime = this.#safeTime()
      events.push('level')
    }
    // le vaisseau contre un astéroïde
    if (this.ship.alive && this.asteroids.some(a => circlesOverlap(this.ship, a))) { this.#explode(events) }
    this.#respawn(dt)
    this.#alienEvents(dt, events)
    // une vie de plus tous les 10 000 points
    if (this.score > this.nextLife) {
      this.lives++
      this.nextLife += AR.lifeBonus
      events.push('bonus')
    }
    if (this.lives <= 0) {
      this.over = true
      events.push('over')
    }
    return events
  }

  // le vaisseau : rotation, poussée, friction, vitesse bornée ; la flamme ; les débris
  #moveShip (dt) {
    const ship = this.ship
    if (ship.alive) {
      ship.angle += this.rotation * AR.shipRotation * dt
      if (ship.angle > Math.PI * 2) { ship.angle -= Math.PI * 2 }
      if (ship.angle < -Math.PI * 2) { ship.angle += Math.PI * 2 }
      if (this.thrust) {
        ship.vx += AR.shipThrust * dt * Math.sin(ship.angle)
        ship.vy -= AR.shipThrust * dt * Math.cos(ship.angle)
      }
      const friction = AR.shipFriction ** (dt / FRAME)
      ship.vx *= friction
      ship.vy *= friction
      const speed = Math.hypot(ship.vx, ship.vy)
      if (speed > AR.shipMaxSpeed) {
        ship.vx *= AR.shipMaxSpeed / speed
        ship.vy *= AR.shipMaxSpeed / speed
      }
      move(ship, dt, ship.radius)
      if (this.thrust) { this.#flame(dt) }
    }
    for (const particle of this.flames) {
      move(particle, dt, 2)
      particle.age += dt
    }
    this.flames = this.flames.filter(p => p.age < AR.flameTime)
    for (const particle of this.fragments) {
      move(particle, dt, 2)
      particle.angle += particle.spin * dt
      particle.age += dt
    }
    this.fragments = this.fragments.filter(p => p.age < AR.fragmentTime)
  }

  // la flamme : des particules à l'arrière du vaisseau, vers l'arrière, à cadence fixe
  #flame (dt) {
    const {x, y, angle} = this.ship
    this.flameDue += AR.flameRate * dt
    while (this.flameDue >= 1) {
      this.flameDue--
      const direction = angle + Math.PI / 2 + random.float(-AR.flameDispersion, AR.flameDispersion)
      this.flames.push({
        x: x - 6 * Math.sin(angle),
        y: y + 6 * Math.cos(angle),
        ...polar(AR.flameSpeed, direction),
        hue: random.int(AR.flameHue[0], AR.flameHue[1]),
        age: 0
      })
    }
  }

  #moveAsteroids (dt) {
    for (const asteroid of this.asteroids) {
      move(asteroid, dt, asteroid.radius)
      asteroid.rotation += asteroid.spin * dt
      if (asteroid.rotation > Math.PI * 2) { asteroid.rotation -= Math.PI * 2 }
    }
  }

  // un astéroïde touché : deux plus petits à sa place (sauf le plus petit) ; il disparaît à la fin du cycle
  #split (asteroid) {
    asteroid.hit = true
    if (asteroid.size < 4) { this.asteroids.push(this.#newAsteroid(asteroid.size * 2, asteroid), this.#newAsteroid(asteroid.size * 2, asteroid)) }
  }

  // le vaisseau détruit : une vie de moins, des débris
  #explode (events) {
    const {x, y} = this.ship
    this.ship.alive = false
    this.lives--
    this.safeZone = AR.shipSafeZone
    this.flames = []
    for (let i = 0; i < AR.fragmentCount; i++) {
      this.fragments.push({
        x,
        y,
        ...polar(random.float(AR.fragmentSpeed[0], AR.fragmentSpeed[1]), random.float(2 * Math.PI)),
        angle: random.float(2 * Math.PI),
        spin: random.float(AR.fragmentSpin[0], AR.fragmentSpin[1]) * sign(),
        hue: random.int(359),
        age: 0
      })
    }
    events.push('ship')
  }

  // le retour du vaisseau au centre : débris disparus, pas d'alien, la place libre
  #respawn (dt) {
    if (this.ship.alive || this.fragments.length > 0 || this.alien !== null || this.lives <= 0) { return }
    const free = this.asteroids.reduce((min, a) => Math.min(min, Math.hypot(a.x - CENTER.x, a.y - CENTER.y) - a.radius), ASTEROIDS_WIDTH + ASTEROIDS_HEIGHT)
    if (free > this.safeZone) {
      this.ship = this.#newShip()
      this.alienTime = this.#safeTime()
    }
    this.safeZone -= AR.shipSafeZoneDecrease * dt
  }

  // l'alien : il traverse l'écran de gauche à droite ou l'inverse, change de cap de temps en temps (en haut, en bas,
  // tout droit) ; il réapparaît en bas s'il sort par le haut, et l'inverse
  #moveAlien (dt) {
    const alien = this.alien
    if (alien === null) { return }
    alien.turnTime -= dt
    if (alien.turnTime < 0) {
      alien.vy = random.pick([AR.alienSpeed, 0, 0, -AR.alienSpeed])
      alien.turnTime = random.float(AR.alienTurn[0], AR.alienTurn[1])
    }
    alien.x += alien.vx * dt
    alien.y += alien.vy * dt
    wrapY(alien, 12)
    if (alien.x < -alien.radius || alien.x > ASTEROIDS_WIDTH + alien.radius) { this.alien = null }
  }

  // l'apparition des aliens, leurs collisions, leurs tirs
  #alienEvents (dt, events) {
    this.alienTime -= dt
    if (this.alien === null && this.ship.alive && this.alienTime <= 0) {
      const type = random.next() < 0.45 + 0.55 / this.level ? 'miner' : 'army'
      const radius = AR.alienRadius[type]
      const fromLeft = random.bool()
      this.alien = {
        type,
        radius,
        x: fromLeft ? -radius : ASTEROIDS_WIDTH + radius,
        y: random.int(ASTEROIDS_HEIGHT),
        vx: fromLeft ? AR.alienSpeed : -AR.alienSpeed,
        vy: 0,
        turnTime: random.float(AR.alienTurn[0], AR.alienTurn[1])
      }
      this.alienFireTime = random.float(...AR.alienFire[type])
    }
    let alien = this.alien
    if (alien === null) { return this.#alienMissileHits(events) }
    // contre un astéroïde : détruit, sans points
    if (this.asteroids.some(a => circlesOverlap(alien, a))) {
      this.#alienGone('alienCrash', events)
    } else {
      // touché par un missile du vaisseau
      const missile = this.missiles.find(m => circlesOverlap(alien, {...m, radius: AR.missileRadius}))
      if (missile !== undefined) {
        missile.time = 0
        this.missiles = this.missiles.filter(m => m.time > 0)
        this.score += AR.alienPoints[alien.type]
        this.aliensDestroyed++
        this.#alienGone('alien', events)
      } else if (this.ship.alive && circlesOverlap(this.ship, alien)) {
        // contre le vaisseau : les deux sont détruits
        this.#alienGone('alienCrash', events)
        this.#explode(events)
      }
    }
    alien = this.alien
    // un tir, s'il n'en a pas déjà un en vol : au hasard (mineur), vers le vaisseau (militaire)
    if (alien !== null && this.alienMissile === null) {
      this.alienFireTime -= dt
      if (this.alienFireTime < 0) {
        const aimed = alien.type === 'army' && this.ship.alive
        const angle = aimed ? Math.atan2(this.ship.y - alien.y, this.ship.x - alien.x) : random.float(2 * Math.PI)
        this.alienMissile = {x: alien.x, y: alien.y, ...polar(AR.missileSpeed, angle), time: AR.missileTime}
        this.alienFireTime = random.float(...AR.alienFire[alien.type])
        events.push('alienShot')
      }
    }
    this.#alienMissileHits(events)
  }

  #alienGone (event, events) {
    this.alien = null
    this.alienTime = this.#respawnTime()
    events.push(event)
  }

  // le tir de l'alien : il casse un astéroïde (sans points), ou détruit le vaisseau
  #alienMissileHits (events) {
    const missile = this.alienMissile
    if (missile === null) { return }
    const shot = {...missile, radius: AR.missileRadius}
    const asteroid = this.asteroids.find(a => circlesOverlap(shot, a))
    if (asteroid !== undefined) {
      this.#split(asteroid)
      this.asteroids = this.asteroids.filter(a => !a.hit)
      this.alienMissile = null
      events.push('asteroid')
    } else if (this.ship.alive && circlesOverlap(shot, this.ship)) {
      this.alienMissile = null
      this.#explode(events)
    }
  }
}

// ////////////////////////////////////////////
// Le contrôleur de la partie
// ////////////////////////////////////////////

/** En fin de partie, le délai avant de pouvoir rejouer, en ms : les tirs lancés d'avance ne relancent pas une partie. */
export const ASTEROIDS_REPLAY_DELAY = 1500

/**
 * La partie d'Asteroids : le modèle (`AsteroidsGame`), son état, la fin et les statistiques. Créé à l'import du module
 * (`asteroidsController`) : la partie survit quand on quitte la vue, en pause ; elle est perdue au rechargement de la
 * page.
 *
 * - **États** : `ready` (l'accueil : des astéroïdes flottent derrière le titre), `playing`, `paused`, `over` (perdue).
 * - **Avancer** : la vue appelle `update(dt)` à chaque cycle de la boucle (pas d'événement par image) ; à l'accueil,
 *   les astéroïdes dérivent ; en partie, elle reçoit ce qui s'est passé (`shot`, puis les événements de
 *   `AsteroidsGame.step()`) pour les bruitages.
 * - **Piloter** : `steer(rotation, thrust)`, appelé par la vue d'après les flèches tenues.
 * - **Ordres** : `asteroidsFire` (tirer pendant la partie ; sinon comme `asteroidsStart` : c'est la touche `Espace`),
 *   `asteroidsStart` (commencer, reprendre, rejouer), `asteroidsPause`, `asteroidsNew` (une nouvelle partie : celle en
 *   cours est abandonnée). En fin de partie, rejouer n'est possible qu'après `ASTEROIDS_REPLAY_DELAY`.
 * - **Fin** : `gameEnded` pour les statistiques ; `lost` (une partie se termine toujours par une défaite), avec le
 *   score et la durée de jeu (le temps du jeu : il ne compte ni les pauses ni l'onglet masqué) ; `abandoned` pour une
 *   partie commencée remplacée par une autre.
 *
 * @listens asteroidsFire - Tirer (partie en cours), ou commencer, reprendre, rejouer.
 * @listens asteroidsStart - Commencer (accueil, fin) ou reprendre (pause).
 * @listens asteroidsPause - Mettre en pause une partie en cours.
 * @listens asteroidsNew - Une nouvelle partie, la partie en cours abandonnée.
 * @fires asteroidsStateChanged - `{state}` : `ready`, `playing`, `paused`, `over`.
 * @fires gameEnded - `{game: 'asteroids', outcome, score, duration, at, device, details: {levels, asteroids, aliens}}`.
 */
export class AsteroidsController extends WController {
  #shots = 0 // les missiles partis depuis le dernier update(), pour leur bruitage
  #endedAt = 0 // l'heure de la fin de la partie (Date.now())

  constructor () {
    super()
    this.game = new AsteroidsGame()
    this.game.demo()
    this.state = 'ready'
    this.listen(['asteroidsFire', 'asteroidsStart', 'asteroidsPause', 'asteroidsNew'])
  }

  /** Une partie commencée et pas finie. */
  get started () { return (this.state === 'playing' || this.state === 'paused') && this.game.time > 0 }

  /** En fin de partie : s'il est déjà possible de rejouer. */
  get canReplay () { return this.state === 'over' && Date.now() - this.#endedAt >= ASTEROIDS_REPLAY_DELAY }

  asteroidsFireDispatched () {
    if (this.state === 'playing') {
      if (this.game.fire()) { this.#shots++ }
    } else {
      this.asteroidsStartDispatched()
    }
  }

  asteroidsStartDispatched () {
    if (this.state === 'paused') {
      this.#set('playing')
    } else if (this.state === 'ready' || this.canReplay) {
      this.#newGame()
    }
  }

  asteroidsPauseDispatched () {
    if (this.state === 'playing') {
      this.steer(0, false)
      this.#set('paused')
    }
  }

  asteroidsNewDispatched () {
    if (this.started) { this.#stats('abandoned') }
    this.#newGame()
  }

  /**
   * Les commandes du vaisseau (partie en cours).
   * @param {number} rotation - -1 (gauche), 0, 1 (droite).
   * @param {boolean} thrust - La poussée.
   */
  steer (rotation, thrust) {
    if (this.state !== 'playing' && (rotation !== 0 || thrust)) { return }
    this.game.rotation = rotation
    this.game.thrust = thrust
  }

  /**
   * Fait avancer l'accueil ou la partie en cours.
   * @param {number} dt - Le temps écoulé, en ms.
   * @returns {string[]} En partie, ce qui s'est passé : `shot` (un missile parti), puis les événements de
   *   `AsteroidsGame.step()`.
   */
  update (dt) {
    if (this.state === 'ready') {
      this.game.drift(dt)
      return []
    }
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
    this.emit('asteroidsStateChanged', {state})
  }

  #stats (outcome) {
    const {score, time, level, destroyed, aliensDestroyed} = this.game
    this.emit('gameEnded', {
      game: 'asteroids',
      outcome,
      score,
      duration: Math.round(time / 1000),
      at: localDateTime(),
      device: displayMode === 'phone' ? 'phone' : 'pc',
      details: {levels: level - 1, asteroids: destroyed, aliens: aliensDestroyed}
    })
  }
}

/** La partie d'Asteroids, créée à l'import. */
export const asteroidsController = new AsteroidsController()

// ////////////////////////////////////////////
// L'aide
// ////////////////////////////////////////////

const HELP_TEXT = `
### Le but

Votre vaisseau mine une ceinture d'astéroïdes. Cassez-les tous sans vous faire percuter, et méfiez-vous des aliens
qui la traversent.

### La règle

- L'espace se referme sur lui-même : ce qui sort d'un côté rentre par le côté opposé.
- Le vaisseau tourne, accélère, puis glisse en ralentissant peu à peu. **Quatre missiles** au plus sont en vol, et
  chacun ne vole qu'un court instant.
- Un missile coupe un **gros astéroïde** en deux moyens (**20 points**), un **moyen** en deux petits (**50 points**) ;
  un **petit** disparaît (**100 points**). Quand la ceinture est vide, la suivante arrive, avec un astéroïde de plus.
- De temps en temps, un **alien** traverse l'écran : le gros (**150 points**) tire au hasard ; le petit
  (**1 000 points**), de plus en plus fréquent, vise votre vaisseau. Un alien qui heurte un astéroïde est détruit, et
  ses tirs cassent aussi les astéroïdes.
- On commence avec **3 vies**, et l'on en gagne une tous les **10 000 points**. Un astéroïde, un alien ou un tir
  d'alien détruit le vaisseau ; il revient au centre dès que la place est libre.

### Les commandes

| Commande | Action |
| --- | --- |
| \`←\` \`→\` | tourner le vaisseau |
| \`↑\` | accélérer |
| \`Espace\` | tirer (tenue : en rafale) ; commencer, reprendre, rejouer |
| \`Entrée\` | commencer, reprendre, rejouer |
| \`P\` ou \`Échap\` | mettre en pause |
| \`F1\` | cette aide |

La partie se met en pause toute seule quand on quitte la vue ou que l'onglet est masqué ; elle reprend là où elle en
était. Le bouton du haut-parleur, dans l'en-tête, coupe ou remet les bruitages.

Le score et la durée de jeu de chaque partie sont gardés pour les statistiques.
`

// ////////////////////////////////////////////
// La vue
// ////////////////////////////////////////////

const ASSETS = import.meta.resolve('/assets/asteroids/') // par la carte des imports (index.html)
const SOUNDS = {
  shot: 'laser.wav',
  asteroid: 'asteroid-explode.wav',
  ship: 'ship-explode.wav',
  alien: 'alien-explode.wav',
  alienShot: 'alien-laser.wav',
  over: 'game-over.mp3'
}
// le son et le volume de chaque événement de la partie (pas de son pour les autres)
const EVENT_SOUNDS = {
  shot: ['shot', 1],
  asteroid: ['asteroid', 1],
  ship: ['ship', 1],
  alien: ['alien', 1],
  alienCrash: ['alien', 1],
  alienShot: ['alienShot', 0.4]
}
const VOLUME_ITEM = 'game-asteroids-volume' // les bruitages : 'yes' (par défaut) ou 'no'
const MAX_SCALE = 1.5 // le jeu agrandi jusqu'à 1,5 fois (1050 × 750)
// les formes (coordonnées autour du centre, nez vers le haut)
const SHIP_SHAPE = {radius: 8, dome: 14, tip: -16, half: 8} // la coque : un triangle, et un dôme à sa base
const LIFE_SHAPE = {radius: 6, dome: 10, tip: -12, half: 6} // les vies : le même vaisseau, plus petit
const ALIEN_SHAPES = {
  miner: [[[-20, 4], [-14, 16], [14, 16], [20, 4], [-20, 4], [-12, -6], [12, -6], [20, 4]], [[-12, -6], [-6, -18], [6, -18], [12, -6]]],
  army: [[[-10, 2], [-7, 8], [7, 8], [10, 2], [-10, 2], [-6, -3], [6, -3], [10, 2]], [[-6, -3], [-3, -9], [3, -9], [6, -3]]]
}

// une seule fois pour la page : les sons (jamais attendus)
const sounds = new SoundBank(Object.fromEntries(Object.entries(SOUNDS).map(([name, file]) => [name, ASSETS + file])))

const KEYS = [
  {key: ' ', action: {event: 'asteroidsFire'}},
  {key: 'Enter', action: {event: 'asteroidsStart'}},
  {key: ['p', 'P', 'Escape'], action: {event: 'asteroidsPause'}},
  {key: 'F1', action: {event: 'gameHelp'}}
]

css(`
game-asteroids .as-body { display: grid; justify-items: center; padding: 1rem; }
game-asteroids .as-stage { position: relative; border-radius: .4rem; overflow: hidden; user-select: none; container-type: inline-size;
  width: min(100%, ${ASTEROIDS_WIDTH * MAX_SCALE}px, (100dvh - 11.5rem) * ${ASTEROIDS_WIDTH / ASTEROIDS_HEIGHT});
  background: #000 url(${ASSETS}background.jpg) center / cover no-repeat; }
game-asteroids .as-stage > canvas { display: block; }
game-asteroids .as-overlay { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: .7rem;
  padding: 1rem; text-align: center; color: #fff; cursor: pointer; }
game-asteroids .as-overlay[hidden] { display: none; }
game-asteroids .as-overlay:not([data-state="ready"]) { background: rgb(0 0 0 / .45); }
game-asteroids .as-overlay h2 { margin: 0; font: 400 clamp(2rem, 11cqw, 6rem)/1 Impact, 'Arial Narrow', sans-serif; letter-spacing: .04em;
  text-shadow: 0 .2rem .6rem rgb(0 0 0 / .7); }
game-asteroids .as-overlay p { margin: 0; font-size: clamp(.9rem, 2.4cqw, 1.3rem); text-shadow: 0 .1rem .3rem rgb(0 0 0 / .9); }
game-asteroids .as-overlay .as-score { font: 400 clamp(1.6rem, 7cqw, 4rem)/1 Impact, 'Arial Narrow', sans-serif; }
game-asteroids .as-overlay .as-buttons { display: flex; gap: .6rem; flex-wrap: wrap; justify-content: center; }
game-asteroids .as-overlay[data-state="over"] { cursor: default; }
game-asteroids .as-overlay .as-late { animation: as-late 0s ${ASTEROIDS_REPLAY_DELAY}ms both; }
@keyframes as-late { from { visibility: hidden; } to { visibility: visible; } }
game-asteroids .as-overlay rc-text-button > button { color: var(--rc-text); font-size: 1.05rem; }
#asteroids-help > dialog { width: min(44rem, calc(100vw - 2rem)); }
#asteroids-help .as-help { max-height: min(32rem, 70vh); overflow-y: auto; padding: 0 .3rem; line-height: 1.45; }
#asteroids-help .as-help h3 { margin: 1rem 0 .4rem; font-size: 1.05em; text-decoration: none; color: var(--rc-text-strong); }
#asteroids-help .as-help :is(p, ul) { margin: .4rem 0; }
#asteroids-help .as-help table { border-collapse: collapse; margin: .4rem 0; }
#asteroids-help .as-help :is(th, td) { padding: .25rem .6rem; border-bottom: 1px solid var(--rc-border); text-align: left; vertical-align: top; }
#asteroids-help .as-help code { padding: 0 .25em; border-radius: .25em; background: var(--rc-surface); }
`, {name: 'game-asteroids'})

/**
 * Le jeu « Asteroids » : un canvas de 700 × 500 pixels logiques, dessiné en traits, agrandi à la place disponible
 * (jusqu'à 1,5 fois, dans la hauteur de la fenêtre) ; les textes d'accueil, de pause et de fin en HTML par-dessus.
 *
 * - **Boucle** : à l'accueil (les astéroïdes flottent derrière le titre) et pendant une partie, la vue tient la boucle
 *   de Ricochet (`setAnimationFrame`) : `frameUpdate` lit les flèches tenues, fait avancer la partie et joue les
 *   bruitages, `frameRender` dessine. En pause et en fin de partie, la boucle est relâchée : l'image reste.
 * - **Pause automatique** : quand la vue est quittée ou que l'onglet est masqué ; la partie reprend au retour.
 * - **Commandes** : `←` `→` tourner, `↑` accélérer ; `Espace` tirer (hors partie : commencer, reprendre, rejouer) ;
 *   `Entrée` commencer, reprendre, rejouer ; `P` ou `Échap` pause ; `F1` l'aide ; un clic sur l'accueil commence.
 * - **Son** : les bruitages, coupés ou remis par le bouton de l'en-tête (item `game-asteroids-volume`) ; le premier
 *   clic ou la première touche autorise le son.
 * - **Dessin** : le contexte 2D natif, en coordonnées logiques (`setupCanvas` de Ricochet, avec la densité de l'écran
 *   multipliée par l'agrandissement maximal : les traits restent nets) ; le fond étoilé est l'arrière-plan CSS.
 * - **Téléphone** : pas de version ; la brique n'y est pas proposée.
 *
 * ```html
 * <game-asteroids></game-asteroids>
 * ```
 *
 * @listens asteroidsStateChanged - Le texte par-dessus le canvas, la boucle tenue ou relâchée.
 * @listens gameHelp - L'aide (bouton de l'en-tête ou `F1`).
 * @fires asteroidsStart - Un clic sur le texte d'accueil (en fin de partie : le bouton « Rejouer », après 1,5 s).
 * @fires asteroidsPause - L'onglet masqué, la vue quittée, l'aide ouverte.
 */
export class GameAsteroids extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="ast" label="Asteroids" actions="asteroidsSoundOff asteroidsSoundOn gameHelp"></view-title>
        <div class="as-body">
          <div class="as-stage">
            <canvas></canvas>
            <div class="as-overlay" aria-live="polite"></div>
          </div>
        </div>
      </div>`)
    this.elStage = this.element.querySelector('.as-stage')
    this.elCanvas = this.element.querySelector('canvas')
    this.elOverlay = this.element.querySelector('.as-overlay')
    this.elHelp = null
    const ratio = Math.min(3, Math.max(1, globalThis.devicePixelRatio ?? 1) * MAX_SCALE)
    this.view = setupCanvas(this.elCanvas, ASTEROIDS_WIDTH, ASTEROIDS_HEIGHT, {ratio})
    this.observeDom(this.elOverlay, 'click', 'overlayClicked')
    this.observeDom(document, 'keydown', 'unlockSound')
    this.observeDom(document, 'visibilitychange', 'pageVisibility')
    keyboard.setViewKeys(KEYS, this)
    this.listen(['asteroidsStateChanged', 'gameHelp'])
    this.observeItems([VOLUME_ITEM])
    sounds.load()
    this.#show()
  }

  // la vue quittée : la partie en cours se met en pause (elle reprendra au retour)
  detach () { asteroidsController.asteroidsPauseDispatched() }

  itemsChanged (items) { sounds.muted = items[VOLUME_ITEM] === 'no' }

  // ---------------------------------------------------------------- état

  // l'état de la partie : le texte par-dessus, la boucle, l'image
  #show () {
    const state = asteroidsController.state
    this.#overlay(state)
    if (state === 'playing' || state === 'ready') {
      this.setAnimationFrame('frameUpdate', 'frameRender')
    } else {
      this.unsetAnimationFrame()
      this.frameRender()
    }
  }

  #overlay (state) {
    const {score, time, level, destroyed, aliensDestroyed} = asteroidsController.game
    const button = (event, label) => `<rc-text-button data-event="${event}">${label}</rc-text-button>`
    const plural = (n, word) => `${formatNumber(n, {locale: 'fr-FR'})} ${word}${n > 1 ? 's' : ''}`
    const minutes = Math.floor(time / 60000)
    const seconds = String(Math.floor(time / 1000) % 60).padStart(2, '0')
    const html = {
      ready: '<h2>ASTEROIDS</h2><p>Cliquer, ou appuyer sur Espace ou Entrée pour commencer</p><p>← → pour tourner, ↑ pour accélérer, Espace pour tirer</p>',
      paused: `<h2>PAUSE</h2><div class="as-buttons">${button('asteroidsStart', 'Reprendre')}${button('asteroidsNew', 'Nouvelle partie')}</div>
        <p>Espace ou Entrée pour reprendre</p>`,
      over: `<h2>PARTIE TERMINÉE</h2>
        <div class="as-score">${formatNumber(score, {locale: 'fr-FR'})}</div>
        <p>${plural(destroyed, 'astéroïde')} et ${plural(aliensDestroyed, 'alien')}, niveau ${level}, en ${minutes} min ${seconds} s</p>
        <div class="as-buttons as-late">${button('asteroidsStart', 'Rejouer')}</div>
        <p class="as-late">Espace ou Entrée pour rejouer</p>`,
      playing: ''
    }[state]
    this.elOverlay.hidden = state === 'playing'
    this.elOverlay.dataset.state = state
    this.elOverlay.innerHTML = html
  }

  asteroidsStateChangedDispatched ({state}) {
    if (state === 'over') { sounds.play('over', {volume: 0.25}) }
    this.#show()
  }

  // un clic sur le texte d'accueil : commencer (les boutons de la pause et de la fin ont leur propre événement ; en fin
  // de partie, un clic ailleurs ne fait rien) ; ce clic autorise le son pour la page
  overlayClicked (e) {
    this.unlockSound()
    if (e.target.closest('rc-text-button') !== null || asteroidsController.state !== 'ready') { return }
    this.emit('asteroidsStart')
  }

  // le navigateur ne joue aucun son avant un geste de l'utilisateur : le premier clic ou la première touche
  unlockSound () { sounds.unlock() }

  pageVisibility () { if (document.hidden) { this.emit('asteroidsPause') } }

  // ---------------------------------------------------------------- boucle

  frameUpdate (time, dt) {
    const held = keyboard.keyboard
    asteroidsController.steer((held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0), held.has('ArrowUp'))
    for (const event of asteroidsController.update(dt)) {
      const sound = EVENT_SOUNDS[event]
      if (sound !== undefined) { sounds.play(sound[0], {volume: sound[1]}) }
    }
  }

  frameRender () {
    const {ctx} = this.view
    const game = asteroidsController.game
    const demo = asteroidsController.state === 'ready'
    this.view.reset()
    ctx.lineJoin = 'round'
    // les astéroïdes : un polygone noir bordé de blanc (de gris à l'accueil)
    ctx.lineWidth = 2
    ctx.fillStyle = 'black'
    ctx.strokeStyle = demo ? 'gray' : 'white'
    for (const asteroid of game.asteroids) {
      ctx.save()
      ctx.translate(asteroid.x, asteroid.y)
      ctx.rotate(asteroid.rotation)
      ctx.beginPath()
      asteroid.shape.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y))
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
    if (demo) { return }
    // les missiles
    ctx.fillStyle = 'white'
    for (const missile of [...game.missiles, ...(game.alienMissile === null ? [] : [game.alienMissile])]) {
      ctx.beginPath()
      ctx.arc(missile.x, missile.y, ASTEROIDS_RULES.missileRadius, 0, 2 * Math.PI)
      ctx.fill()
    }
    // le vaisseau, sa flamme, ses débris
    const ship = game.ship
    if (ship.alive) { this.#ship(ctx, ship.x, ship.y, ship.angle, SHIP_SHAPE, 2) }
    for (const p of game.flames) {
      ctx.fillStyle = `hsl(${p.hue}deg 100% 50% / ${100 * (1 - p.age / ASTEROIDS_RULES.flameTime)}%)`
      ctx.beginPath()
      ctx.arc(p.x, p.y, 2, 0, 2 * Math.PI)
      ctx.fill()
    }
    ctx.lineWidth = 2
    for (const p of game.fragments) {
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.angle)
      ctx.fillStyle = 'black'
      ctx.strokeStyle = `hsl(${p.hue}deg 100% 80% / ${100 * (1 - p.age / ASTEROIDS_RULES.fragmentTime)}%)`
      ctx.fillRect(0, 0, 6, 12)
      ctx.strokeRect(0, 0, 6, 12)
      ctx.restore()
    }
    // l'alien
    const alien = game.alien
    if (alien !== null) {
      ctx.save()
      ctx.translate(alien.x, alien.y)
      ctx.fillStyle = '#223'
      ctx.strokeStyle = 'white'
      ctx.lineWidth = 2
      ctx.beginPath()
      for (const line of ALIEN_SHAPES[alien.type]) { line.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)) }
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
    // le score et les vies, en haut à gauche
    ctx.fillStyle = 'white'
    ctx.font = '24px Impact, "Arial Narrow", sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(formatNumber(game.score, {locale: 'fr-FR'}), 50, 30)
    for (let i = 0; i < game.lives; i++) { this.#ship(ctx, 56 + 20 * i, 56, 0, LIFE_SHAPE, 1) }
  }

  // un vaisseau : un triangle, un dôme à sa base ; rempli de bleu nuit, bordé de blanc
  #ship (ctx, x, y, angle, shape, lineWidth) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.fillStyle = '#223'
    ctx.strokeStyle = 'white'
    ctx.lineWidth = lineWidth
    ctx.beginPath()
    ctx.arc(0, shape.dome, shape.radius, 0, Math.PI, true)
    ctx.moveTo(-shape.half, shape.dome)
    ctx.lineTo(0, shape.tip)
    ctx.lineTo(shape.half, shape.dome)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  // ---------------------------------------------------------------- aide

  gameHelpDispatched () {
    if (this.elHelp === null) {
      const help = document.createElement('div')
      this.elementInnerHTML(help, /* html */ `
        <rc-dialog id="asteroids-help" label="Asteroids : aide" closedby="any">
          <div class="as-help">${markdownToHtml(HELP_TEXT)}</div>
          <footer><rc-text-button data-close="ok" default>Fermer</rc-text-button></footer>
        </rc-dialog>`)
      this.elHelp = help.firstElementChild
      this.element.append(this.elHelp)
    }
    this.emit('asteroidsPause')
    this.elHelp.setAttribute('open', '')
  }
}
WComponent.define('game-asteroids', GameAsteroids)
