import {WComponent, WController, css, keyboard, markdownToHtml} from 'ricochet/ricochet.mjs'
import {Random, canvasPoint, formatNumber, clamp, toNumber} from 'ricochet/ricochet-utils.mjs'
import {STRIDE, ParticleSet, Area, FrameMeter, SimuCanvas, commandsHtml} from '/components/simu-components/simu-kit.mjs'
import '/components/view-components/view-shared.mjs'

// La physique (brique 'phy', mode 'physics') : trois simulations de particules au choix, sur le socle simu-kit.
// - Neige : des flocons qui tombent, d'autant plus vite qu'ils sont gros (la parallaxe), poussés par le vent ;
// - Rebonds : des billes qui se heurtent (chocs élastiques ou non, frottement, pesanteur) ;
// - Planètes : des astres qui s'attirent (la gravitation de Newton).
// En trois parties :
// 1. le cœur, sans DOM ni bus (testé sous Node) : les réglages lus dans les items, la zone et ses cinq géométries
//    (PhysicsArea), les particules et leurs lois (Physics) ;
// 2. le contrôleur (simuPhysicsController) : les particules, la lecture, la particule suivie, les mesures ;
// 3. la vue (<simu-physics>) : la zone (<simu-physics-board>), qui prend la place disponible, et, à sa droite, le
//    panneau (<simu-physics-panel>), qui ne parle qu'à travers les items et les événements ; l'aide.

// ////////////////////////////////////////////
// 1. Le cœur
// ////////////////////////////////////////////

/** Les simulations, dans l'ordre du sélecteur. */
export const PHYSICS_MODES = ['snow', 'bounce', 'planets']

/** Le nom de chaque simulation. */
export const PHYSICS_LABELS = {snow: 'Neige', bounce: 'Rebonds', planets: 'Planètes'}

/** Les géométries de la zone, dans l'ordre du sélecteur, et leur nom. */
export const GEOMETRIES = {
  walls: 'Murs',
  torus: 'Tore',
  wrapX: 'Cylindre gauche ↔ droite',
  wrapY: 'Cylindre haut ↔ bas',
  ground: 'Sol'
}

/** L'item de la simulation choisie. */
export const PHYSICS_MODE_ITEM = 'simu-physics-mode'

/**
 * Pour chaque simulation, chaque réglage numérique : la valeur par défaut, le minimum, le maximum, le pas. Chaque
 * simulation a ses propres items (`simu-physics-<simulation>-<réglage>`) : elle garde ses réglages quand on en change.
 */
export const PHYSICS_LIMITS = {
  snow: {
    population: [400, 10, 3000, 10], // le nombre de flocons
    colors: [4, 1, 4, 1], // le nombre de couleurs
    size: [10, 2, 30, 1], // le rayon des plus gros flocons
    speed: [3, 0.5, 10, 0.5], // la vitesse des plus gros (les autres, en proportion de leur taille)
    gravity: [0.05, 0, 0.5, 0.01], // la pesanteur (par image)
    wind: [0, -3, 3, 0.1] // le vent (vers la droite s'il est positif)
  },
  bounce: {
    population: [600, 2, 3000, 1],
    colors: [1, 1, 4, 1],
    size: [4, 1, 30, 1], // le rayon (moyen, avec des tailles variées)
    speed: [4, 0.5, 10, 0.5], // la vitesse de départ maximale (bornée ensuite au triple)
    gravity: [0, 0, 0.5, 0.01],
    elasticity: [100, 0, 100, 1], // la part de la vitesse gardée lors d'un choc, en %
    friction: [0, 0, 100, 1] // la part de la vitesse tangentielle perdue lors d'un choc, en %
  },
  planets: {
    population: [12, 2, 200, 1],
    colors: [2, 1, 4, 1], // avec au moins 2 couleurs, la première est celle des étoiles
    size: [10, 2, 30, 1], // le rayon des étoiles (les planètes : de la moitié aux trois quarts)
    speed: [1.5, 0.2, 5, 0.1],
    attraction: [100, 0, 300, 5], // la force de la gravitation, en %
    force: [0.5, 0.05, 3, 0.05], // l'accélération maximale (par image)
    distance: [300, 40, 1000, 10], // la portée de la gravitation
    friction: [0.2, 0, 10, 0.1] // la part de la vitesse perdue à chaque image, en %
  }
}

/** La géométrie par défaut de chaque simulation. */
export const PHYSICS_GEOMETRY = {snow: 'wrapY', bounce: 'walls', planets: 'torus'}

/** Les réglages oui / non (des cases à cocher), et leur valeur par défaut. */
export const PHYSICS_FLAGS = {bounce: {variety: false}, planets: {trails: true}}

/** L'item d'un réglage. */
export const physicsItem = (mode, key) => `simu-physics-${mode}-${key}`

/** Tous les items des réglages : celui de la simulation choisie, puis ceux de chaque simulation. */
export const PHYSICS_ITEMS = [
  PHYSICS_MODE_ITEM,
  ...PHYSICS_MODES.flatMap(mode => [...Object.keys(PHYSICS_LIMITS[mode]), 'geometry', ...Object.keys(PHYSICS_FLAGS[mode] ?? {})]
    .map(key => physicsItem(mode, key)))
]

/**
 * Les réglages de la simulation choisie, lus dans les valeurs des items ; une valeur absente ou invalide prend la
 * valeur par défaut, une valeur hors limites est ramenée dedans.
 * @param {Object<string, string>} items - Les valeurs des items `PHYSICS_ITEMS`.
 * @param {string} [mode] - La simulation (par défaut : celle de l'item `simu-physics-mode`, sinon la neige).
 * @returns {object} `mode`, `geometry`, les nombres de `PHYSICS_LIMITS[mode]` et les cases de `PHYSICS_FLAGS[mode]`.
 */
export const physicsSettings = (items = {}, mode = items[PHYSICS_MODE_ITEM]) => {
  if (!PHYSICS_MODES.includes(mode)) { mode = 'snow' }
  const settings = {mode}
  for (const [key, [fallback, min, max]] of Object.entries(PHYSICS_LIMITS[mode])) {
    settings[key] = clamp(toNumber(items[physicsItem(mode, key)], fallback), min, max)
  }
  settings.population = Math.round(settings.population)
  settings.colors = Math.round(settings.colors)
  const geometry = items[physicsItem(mode, 'geometry')]
  settings.geometry = Object.hasOwn(GEOMETRIES, geometry) ? geometry : PHYSICS_GEOMETRY[mode]
  for (const [key, initial] of Object.entries(PHYSICS_FLAGS[mode] ?? {})) {
    const value = items[physicsItem(mode, key)]
    settings[key] = value === 'yes' ? true : value === 'no' ? false : initial
  }
  return settings
}

/**
 * Les valeurs par défaut des items d'une simulation (le bouton « Par défaut »).
 * @param {string} mode - La simulation.
 * @returns {{item: string, value: string}[]} Les items et leurs valeurs.
 */
export const physicsDefaults = mode => [
  ...Object.entries(PHYSICS_LIMITS[mode]).map(([key, [initial]]) => ({item: physicsItem(mode, key), value: String(initial)})),
  {item: physicsItem(mode, 'geometry'), value: PHYSICS_GEOMETRY[mode]},
  ...Object.entries(PHYSICS_FLAGS[mode] ?? {}).map(([key, initial]) => ({item: physicsItem(mode, key), value: initial ? 'yes' : 'no'}))
]

/** Les réglages dont le changement demande une nouvelle population. */
export const STARTING_KEYS = ['mode', 'population', 'colors', 'size', 'variety']

/**
 * La zone et ses cinq géométries :
 * - `walls` : quatre murs ;
 * - `torus` : le tore (sortie d'un côté, entrée de l'autre, dans les deux sens) ;
 * - `wrapX` : un cylindre, la gauche touche la droite ; des murs en haut et en bas ;
 * - `wrapY` : un cylindre, le haut touche le bas ; des murs à gauche et à droite ;
 * - `ground` : un sol, en bas ; la gauche touche la droite ; rien en haut (la pesanteur ramène les particules).
 *
 * Elle garde l'interface du socle (`gapX`, `gapY`, `neighbours`) : la grille des voisins est enroulée dès qu'un
 * bord l'est, et les écarts sont recalculés selon la géométrie.
 */
export class PhysicsArea extends Area {
  /**
   * @param {number} width - La largeur.
   * @param {number} height - La hauteur.
   * @param {string} [geometry] - La géométrie (`walls` par défaut).
   */
  constructor (width, height, geometry = 'walls') {
    super(width, height, geometry)
  }

  get geometry () { return this.edges }

  set geometry (value) { this.edges = value }

  /** Le bord gauche touche le droit. */
  get wrapX () { return this.edges === 'torus' || this.edges === 'wrapX' || this.edges === 'ground' }

  /** Le bord du haut touche celui du bas. */
  get wrapY () { return this.edges === 'torus' || this.edges === 'wrapY' }

  // la grille des voisins est enroulée dès qu'un bord l'est (les écarts sont ensuite recalculés)
  get torus () { return this.wrapX || this.wrapY }

  gapX (dx) { return this.wrapX ? dx - this.width * Math.round(dx / this.width) : dx }

  gapY (dy) { return this.wrapY ? dy - this.height * Math.round(dy / this.height) : dy }

  /**
   * Garde la particule `i` dans la zone : de l'autre côté sur un bord enroulé, renvoyée par un mur (sa vitesse
   * inversée, réduite par l'élasticité).
   * @param {Float32Array} d - Les nombres des particules.
   * @param {number} i - L'indice.
   * @param {number} [margin] - Son rayon : la distance aux murs où elle rebondit.
   * @param {number} [elasticity] - La part de la vitesse gardée (1 par défaut).
   */
  confine (d, i, margin = 0, elasticity = 1) {
    const k = i * STRIDE
    const {width, height} = this
    if (this.wrapX) {
      d[k] = ((d[k] % width) + width) % width
    } else if (d[k] < margin) {
      d[k] = Math.min(width / 2, 2 * margin - d[k])
      d[k + 2] = Math.abs(d[k + 2]) * elasticity
    } else if (d[k] > width - margin) {
      d[k] = Math.max(width / 2, 2 * (width - margin) - d[k])
      d[k + 2] = -Math.abs(d[k + 2]) * elasticity
    }
    if (this.wrapY) {
      d[k + 1] = ((d[k + 1] % height) + height) % height
      return
    }
    if (d[k + 1] < margin && this.edges !== 'ground') {
      d[k + 1] = Math.min(height / 2, 2 * margin - d[k + 1])
      d[k + 3] = Math.abs(d[k + 3]) * elasticity
    } else if (d[k + 1] > height - margin) {
      d[k + 1] = Math.max(this.edges === 'ground' ? -Infinity : height / 2, 2 * (height - margin) - d[k + 1])
      d[k + 3] = -Math.abs(d[k + 3]) * elasticity
    }
  }
}

/**
 * Les particules et leurs lois : les positions et vitesses (`set`, sur le socle `ParticleSet`), le rayon de chacune
 * (`radius` ; sa masse est le carré de son rayon), dans une zone (`area`).
 *
 * À chaque pas, selon la simulation :
 * - **neige** : la pesanteur, le vent et un léger balancement ; chaque flocon a une vitesse maximale proportionnelle
 *   à sa taille (les petits, plus loin, tombent plus lentement : la parallaxe) ;
 * - **rebonds** : la pesanteur, puis les chocs entre billes qui se touchent (trouvées par la grille des voisins),
 *   calculés deux à deux le long de la ligne des centres : la quantité de mouvement est conservée, l'énergie aussi
 *   quand l'élasticité est de 100 % ; le frottement réduit la vitesse tangentielle ; les billes qui se chevauchent
 *   sont écartées ;
 * - **planètes** : chaque astre est attiré par tous ceux qui sont à portée, en raison de leur masse et de l'inverse du
 *   carré de la distance (Newton) ; l'accélération est bornée (deux astres qui se frôlent ne s'envolent pas), une
 *   légère friction ralentit tout.
 *
 * La vitesse est ensuite bornée, la particule déplacée et gardée dans la zone.
 */
export class Physics {
  /**
   * @param {PhysicsArea} area - La zone.
   */
  constructor (area) {
    this.area = area
    this.set = new ParticleSet(0)
    this.radius = new Float32Array(0)
    this.acceleration = new Float32Array(0)
    this.maxRadius = 1
    this.time = 0
    this.followed = -1 // la particule suivie
    this.seen = [] // ses voisines au dernier pas : touchées (rebonds), à portée (planètes)
  }

  /**
   * Une nouvelle population, tirée au hasard selon les réglages.
   * @param {object} s - Les réglages (`physicsSettings`).
   * @param {Random} random - Le générateur.
   */
  populate (s, random) {
    const n = s.population
    const set = new ParticleSet(n)
    const radius = new Float32Array(n)
    const d = set.data
    const {width, height} = this.area
    const stars = s.mode === 'planets' && s.colors > 1 ? Math.max(1, Math.round(n / 5)) : 0
    for (let i = 0; i < n; i++) {
      let r = s.size
      let kind = s.colors > 1 ? random.int(s.colors - 1) : 0
      if (s.mode === 'snow') {
        const u = random.next()
        r = Math.max(1, s.size / 6) + (s.size - Math.max(1, s.size / 6)) * u * u // plus de petits flocons
      } else if (s.mode === 'bounce' && s.variety) {
        r = s.size * random.float(0.5, 1.5)
      } else if (s.mode === 'planets') {
        if (i < stars) {
          kind = 0
        } else {
          r = s.size * random.float(0.5, 0.75)
          if (s.colors > 1) { kind = 1 + random.int(s.colors - 2) }
        }
      }
      radius[i] = r
      set.kinds[i] = kind
      const angle = random.float(0, 2 * Math.PI)
      const speed = s.mode === 'snow' ? 0 : random.float(s.speed / 3, s.speed)
      d[i * STRIDE] = random.float(Math.min(r, width / 2), Math.max(width / 2, width - r))
      d[i * STRIDE + 1] = random.float(Math.min(r, height / 2), Math.max(height / 2, height - r))
      d[i * STRIDE + 2] = Math.cos(angle) * speed
      d[i * STRIDE + 3] = Math.sin(angle) * speed
    }
    this.set = set
    this.radius = radius
    this.acceleration = new Float32Array(2 * n)
    this.maxRadius = n === 0 ? 1 : Math.max(...radius)
    this.time = 0
    this.followed = -1
    this.seen = []
  }

  /** La masse de la particule `i` : le carré de son rayon. */
  mass (i) { return this.radius[i] * this.radius[i] }

  /**
   * La vitesse maximale de la particule `i` : pour la neige, celle de la chute, proportionnelle à la taille ; pour les
   * rebonds, trois fois la vitesse de départ (une borne de sûreté : l'énergie se conserve en deçà).
   * @param {object} s - Les réglages.
   * @param {number} i - L'indice.
   */
  maxSpeed (s, i) {
    if (s.mode === 'snow') { return s.speed * this.radius[i] / this.maxRadius }
    return s.mode === 'bounce' ? 3 * s.speed : s.speed
  }

  /**
   * Un pas.
   * @param {object} s - Les réglages (`physicsSettings`).
   */
  step (s) {
    this.time += 1
    if (this.followed >= this.set.count) { this.followed = -1 }
    this.seen = []
    if (s.mode === 'snow') { this.#snow(s) }
    if (s.mode === 'bounce') { this.#bounce(s) }
    if (s.mode === 'planets') { this.#planets(s) }
    this.#move(s)
  }

  // la neige : la pesanteur, et une vitesse horizontale qui tend vers le vent (proportionnel à la taille : les
  // flocons lointains semblent moins poussés) et un léger balancement
  #snow (s) {
    const d = this.set.data
    for (let i = 0; i < this.set.count; i++) {
      const scale = this.radius[i] / this.maxRadius
      const sway = 0.4 * scale * Math.sin(this.time * 0.02 + i * 1.7)
      this.acceleration[2 * i] = (s.wind * scale + sway - d[i * STRIDE + 2]) * 0.05
      this.acceleration[2 * i + 1] = s.gravity
    }
  }

  // les rebonds : la pesanteur, puis les chocs deux à deux (chaque paire une seule fois : j > i)
  #bounce (s) {
    const {set, area, radius} = this
    const d = set.data
    for (let i = 0; i < set.count; i++) {
      this.acceleration[2 * i] = 0
      this.acceleration[2 * i + 1] = s.gravity
    }
    const grid = area.neighbours(set, 2 * this.maxRadius)
    const e = s.elasticity / 100
    const keep = 1 - s.friction / 100
    for (let i = 0; i < set.count; i++) {
      grid.forEachNear(d[i * STRIDE], d[i * STRIDE + 1], radius[i] + this.maxRadius, j => {
        const touching = this.collide(i, j, e, keep)
        if (touching && this.followed >= 0 && (i === this.followed || j === this.followed)) {
          this.seen.push(i === this.followed ? j : i)
        }
      }, {exclude: i})
    }
  }

  /**
   * Le choc de deux particules, si elles se touchent (une seule fois par paire : seulement si `j > i`) : le long de la
   * ligne des centres, les vitesses d'un choc entre deux masses (avec l'élasticité `e`) si elles se rapprochent ; la
   * vitesse tangentielle réduite ; les particules écartées si elles se chevauchent, en raison inverse de leur masse.
   * @param {number} i - La première.
   * @param {number} j - La seconde.
   * @param {number} e - L'élasticité (de 0 à 1).
   * @param {number} keep - La part de la vitesse tangentielle gardée (de 0 à 1).
   * @returns {boolean} Elles se touchent.
   */
  collide (i, j, e, keep) {
    if (j <= i) { return false }
    const d = this.set.data
    const a = i * STRIDE
    const b = j * STRIDE
    const dx = this.area.gapX(d[b] - d[a])
    const dy = this.area.gapY(d[b + 1] - d[a + 1])
    const reach = this.radius[i] + this.radius[j]
    const d2 = dx * dx + dy * dy
    if (d2 >= reach * reach) { return false }
    const dist = Math.sqrt(d2)
    const nx = dist > 0 ? dx / dist : 1 // la normale, de i vers j
    const ny = dist > 0 ? dy / dist : 0
    const m1 = this.mass(i)
    const m2 = this.mass(j)
    const v1n = d[a + 2] * nx + d[a + 3] * ny
    const v2n = d[b + 2] * nx + d[b + 3] * ny
    if (v1n - v2n > 0) { // elles se rapprochent
      const total = m1 + m2
      const momentum = m1 * v1n + m2 * v2n
      const w1n = (momentum - m2 * e * (v1n - v2n)) / total
      const w2n = (momentum + m1 * e * (v1n - v2n)) / total
      const t1 = (-d[a + 2] * ny + d[a + 3] * nx) * keep // les vitesses tangentielles
      const t2 = (-d[b + 2] * ny + d[b + 3] * nx) * keep
      d[a + 2] = w1n * nx - t1 * ny
      d[a + 3] = w1n * ny + t1 * nx
      d[b + 2] = w2n * nx - t2 * ny
      d[b + 3] = w2n * ny + t2 * nx
    }
    const overlap = reach - dist
    if (overlap > 0) { // écartées, la plus légère davantage
      const share1 = m2 / (m1 + m2)
      d[a] -= nx * overlap * share1
      d[a + 1] -= ny * overlap * share1
      d[b] += nx * overlap * (1 - share1)
      d[b + 1] += ny * overlap * (1 - share1)
    }
    return true
  }

  // les planètes : l'attraction de chaque astre à portée (au-delà du contact), bornée ; peu d'astres : toutes les
  // paires sont essayées
  #planets (s) {
    const {set, area, radius} = this
    const d = set.data
    const g = 2 * s.attraction / 100
    const range2 = s.distance * s.distance
    for (let i = 0; i < set.count; i++) {
      let ax = 0
      let ay = 0
      for (let j = 0; j < set.count; j++) {
        if (j === i) { continue }
        const dx = area.gapX(d[j * STRIDE] - d[i * STRIDE])
        const dy = area.gapY(d[j * STRIDE + 1] - d[i * STRIDE + 1])
        const d2 = dx * dx + dy * dy
        const contact = radius[i] + radius[j]
        if (d2 > range2 || d2 <= contact * contact) { continue }
        const dist = Math.sqrt(d2)
        const a = g * this.mass(j) / d2
        ax += a * dx / dist
        ay += a * dy / dist
        if (i === this.followed) { this.seen.push(j) }
      }
      const a = Math.hypot(ax, ay)
      if (a > s.force) {
        ax *= s.force / a
        ay *= s.force / a
      }
      this.acceleration[2 * i] = ax
      this.acceleration[2 * i + 1] = ay
    }
  }

  // le déplacement : la vitesse (frottement, borne), puis la position, gardée dans la zone
  #move (s) {
    const d = this.set.data
    const slow = s.mode === 'planets' ? 1 - s.friction / 100 : 1
    const elasticity = s.mode === 'bounce' ? s.elasticity / 100 : 1
    for (let i = 0; i < this.set.count; i++) {
      const k = i * STRIDE
      let vx = (d[k + 2] + this.acceleration[2 * i]) * slow
      let vy = (d[k + 3] + this.acceleration[2 * i + 1]) * slow
      const max = this.maxSpeed(s, i)
      if (s.mode === 'snow') { // la chute seule est bornée (le vent pousse librement)
        vy = Math.min(vy, max)
      } else {
        const speed = Math.hypot(vx, vy)
        if (speed > max) {
          vx *= max / speed
          vy *= max / speed
        }
      }
      d[k + 2] = vx
      d[k + 3] = vy
      d[k] += vx
      d[k + 1] += vy
      this.area.confine(d, i, s.mode === 'bounce' ? this.radius[i] : 0, elasticity)
    }
  }

  /** L'énergie cinétique totale (la moitié de la masse fois le carré de la vitesse, sommée). */
  energy () {
    const d = this.set.data
    let total = 0
    for (let i = 0; i < this.set.count; i++) {
      total += this.mass(i) * (d[i * STRIDE + 2] ** 2 + d[i * STRIDE + 3] ** 2) / 2
    }
    return total
  }

  /** La quantité de mouvement totale `[px, py]`. */
  momentum () {
    const d = this.set.data
    let px = 0
    let py = 0
    for (let i = 0; i < this.set.count; i++) {
      px += this.mass(i) * d[i * STRIDE + 2]
      py += this.mass(i) * d[i * STRIDE + 3]
    }
    return [px, py]
  }
}

// ////////////////////////////////////////////
// 2. Le contrôleur
// ////////////////////////////////////////////

/**
 * Le contrôleur de la physique : les particules (`physics`), les réglages de la simulation choisie (`settings`, lus
 * dans les items), la lecture. Créé à l'import du module : les particules survivent quand on quitte la vue (la
 * lecture s'arrête). Changer de simulation, de population, de nombre de couleurs ou de taille tire une nouvelle
 * population.
 *
 * | Événement reçu | Effet |
 * | --- | --- |
 * | `simuPhysicsPlay`, `simuPhysicsPause` | lance, arrête la simulation |
 * | `simuPhysicsStep` | un seul pas (et arrête la simulation) |
 * | `simuPhysicsNew` | une nouvelle population |
 * | `simuPhysicsDefaults` | les réglages de la simulation choisie à leur valeur par défaut |
 * | `simuPhysicsFollow {x, y}` | suit la particule la plus proche du point (aucune : n'en suit plus) |
 *
 * @fires simuPhysicsState - `{playing, mode, particles, energy, followed, fps, compute, draw}` : l'état, à chaque
 *   mesure ou changement (`followed` : `null`, ou `{index, radius, speed, seen}`).
 * @fires simuPhysicsDraw - `{clear}` : les particules ont changé sans pas : à redessiner (`clear` : effacer les
 *   traînées).
 */
export class SimuPhysicsController extends WController {
  constructor () {
    super()
    this.random = new Random()
    this.settings = physicsSettings()
    this.area = new PhysicsArea(800, 500, this.settings.geometry)
    this.physics = new Physics(this.area)
    this.playing = false
    this.meter = new FrameMeter()
    this.started = false
    this.listen(['simuPhysicsPlay', 'simuPhysicsPause', 'simuPhysicsStep', 'simuPhysicsNew', 'simuPhysicsDefaults', 'simuPhysicsFollow'])
    this.observeItems(PHYSICS_ITEMS)
  }

  itemsChanged (items) {
    const old = this.settings
    this.settings = physicsSettings(items)
    this.area.geometry = this.settings.geometry
    if (this.started && STARTING_KEYS.some(key => old[key] !== this.settings[key])) { this.#populate() }
    this.announce()
  }

  #populate () {
    this.physics.populate(this.settings, this.random)
    this.started = true
    this.emit('simuPhysicsDraw', {clear: true})
  }

  /**
   * La taille de la zone (celle du canvas) : les particules gardent leurs positions, en proportion ; la première
   * fois, une population est tirée.
   */
  resize (width, height) {
    const {area, physics} = this
    if (this.started) { physics.set.scale(width / area.width, height / area.height) }
    area.width = width
    area.height = height
    if (!this.started) {
      this.#populate()
      this.playing = true
    }
  }

  stop () {
    this.playing = false
    this.meter.reset()
  }

  simuPhysicsPlayDispatched () {
    this.playing = true
    this.meter.reset()
    this.announce()
  }

  simuPhysicsPauseDispatched () {
    this.stop()
    this.announce()
  }

  simuPhysicsStepDispatched () {
    this.stop()
    this.physics.step(this.settings)
    this.emit('simuPhysicsDraw', {clear: false})
    this.announce()
  }

  simuPhysicsNewDispatched () {
    this.#populate()
    this.announce()
  }

  simuPhysicsDefaultsDispatched () { this.setItems(physicsDefaults(this.settings.mode)) }

  simuPhysicsFollowDispatched ({x, y}) {
    const physics = this.physics
    physics.followed = physics.set.closest(this.area, Number(x), Number(y), Math.max(20, physics.maxRadius + 6))
    physics.seen = []
    this.emit('simuPhysicsDraw', {clear: true})
    this.announce()
  }

  /** Annonce l'état. */
  announce () {
    const {fps, compute, draw} = this.meter.result
    const physics = this.physics
    const i = physics.followed
    let followed = null
    if (i >= 0 && i < physics.set.count) {
      const k = i * STRIDE
      followed = {index: i, radius: physics.radius[i], speed: Math.hypot(physics.set.data[k + 2], physics.set.data[k + 3]), seen: physics.seen.length}
    }
    this.emit('simuPhysicsState', {
      playing: this.playing,
      mode: this.settings.mode,
      particles: physics.set.count,
      energy: physics.energy(),
      followed,
      fps: this.playing ? fps : null,
      compute: this.playing ? compute : null,
      draw: this.playing ? draw : null
    })
  }
}
export const simuPhysicsController = new SimuPhysicsController()

// ////////////////////////////////////////////
// 3. La vue
// ////////////////////////////////////////////

// les couleurs de chaque simulation (celles de l'ancienne version) : le fond, les espèces, la particule suivie
const PALETTES = {
  snow: {background: [25, 25, 112], colors: ['#f0f8ff', '#f5f5f5', '#dcdcdc', '#b0c4de'], accent: '#ffd166'},
  bounce: {background: [100, 149, 237], colors: ['#228b22', '#ffd700', '#b22222', '#f5f5f5'], accent: '#ffffff'},
  planets: {background: [0, 0, 64], colors: ['#ff8c00', '#dc143c', '#7fffd4', '#f0e68c'], accent: '#ffffff'}
}

const TRAIL = 120 // la longueur des traînées des planètes, en images

css(/* css */ `
simu-physics { display: block; }
simu-physics-board { display: block; min-width: 0; }
simu-physics-board .sp-stage { height: max(22rem, calc(100dvh - 10.5rem)); border-radius: .3rem; overflow: hidden;
  box-shadow: var(--rc-elevation-1); background: #191970; }
[display-mode="phone"] simu-physics-board .sp-stage { height: min(70dvh, 110vw); }
simu-physics-board canvas { display: block; cursor: pointer; touch-action: manipulation; }
`, {name: 'simu-physics'})

/**
 * La zone : le canvas, à la taille de la place disponible (net : autant de points que l'écran), l'animation, la
 * particule suivie (un clic).
 * @fires simuPhysicsFollow - `{x, y}` : le point cliqué.
 * @listens simuPhysicsState - La lecture : l'animation tourne.
 * @listens simuPhysicsDraw - Redessiner.
 */
export class SimuPhysicsBoard extends WComponent {
  attach () {
    this.innerHTML(/* html */ '<div class="sp-stage"><canvas></canvas></div>')
    this.elStage = this.element.querySelector('.sp-stage')
    this.elCanvas = this.element.querySelector('canvas')
    this.canvas = new SimuCanvas(this.elCanvas)
    this.animated = false
    this.resizeObserver = new ResizeObserver(() => this.#fit())
    this.resizeObserver.observe(this.elStage)
    this.#fit()
    this.observeDom(this.elCanvas, 'pointerdown', 'pointerDown')
    this.listen(['simuPhysicsState', 'simuPhysicsDraw'])
    this.#animate()
  }

  detach () {
    this.resizeObserver.disconnect()
    simuPhysicsController.stop()
    simuPhysicsController.announce()
  }

  // le canvas prend la taille de la zone
  #fit () {
    const width = Math.floor(this.elStage.clientWidth)
    const height = Math.floor(this.elStage.clientHeight)
    if (width === 0 || height === 0 || (width === this.canvas.width && height === this.canvas.height)) { return }
    this.canvas.resize(width, height)
    simuPhysicsController.resize(width, height)
    this.#draw(true)
    this.#animate()
  }

  #animate () {
    if (!this.animated && simuPhysicsController.playing) {
      this.animated = true
      this.setAnimationFrame('frameUpdate', 'frameRender')
    }
  }

  simuPhysicsStateDispatched ({playing}) { if (playing) { this.#animate() } }

  simuPhysicsDrawDispatched ({clear}) { this.#draw(clear) }

  pointerDown (e) {
    if (e.button > 0) { return }
    const {x, y} = canvasPoint(this.elCanvas, e, this.canvas.width, this.canvas.height)
    this.emit('simuPhysicsFollow', {x, y})
  }

  frameUpdate () {
    const controller = simuPhysicsController
    if (!controller.playing) { return }
    const start = performance.now()
    controller.physics.step(controller.settings)
    this.computeTime = performance.now() - start
  }

  frameRender (time) {
    const controller = simuPhysicsController
    const start = performance.now()
    this.#draw(false)
    if (controller.playing && controller.meter.frame(time, this.computeTime ?? 0, performance.now() - start)) {
      controller.announce()
    }
    if (!controller.playing) {
      this.animated = false
      this.unsetAnimationFrame()
    }
  }

  // le dessin : le fond (à demi effacé pour les traînées des planètes), les particules, la particule suivie
  #draw (clear) {
    const {physics, settings} = simuPhysicsController
    const canvas = this.canvas
    if (canvas.view === null) { return }
    const palette = PALETTES[settings.mode]
    const [r, g, b] = palette.background
    this.elStage.style.background = `rgb(${r} ${g} ${b})`
    canvas.clear(`rgb(${r} ${g} ${b})`)
    if (settings.mode === 'planets' && settings.trails) {
      this.#trails(physics, palette.colors.slice(0, settings.colors), clear)
    } else {
      this.trail = null
    }
    this.#discs(physics, palette.colors.slice(0, settings.colors))
    if (physics.followed >= 0 && physics.followed < physics.set.count) { this.#drawFollowed(physics, settings, palette) }
  }

  // les traînées des planètes : les TRAIL dernières positions de chaque astre (gardées ici, à chaque image), en
  // segments de plus en plus opaques ; un saut à travers un bord enroulé coupe la traînée
  #trails (physics, colors, clear) {
    const n = physics.set.count
    const d = physics.set.data
    if (clear || this.trail?.count !== n) { this.trail = {count: n, points: new Float32Array(n * TRAIL * 2), length: 0, next: 0} }
    const trail = this.trail
    for (let i = 0; i < n; i++) {
      trail.points[(i * TRAIL + trail.next) * 2] = d[i * STRIDE]
      trail.points[(i * TRAIL + trail.next) * 2 + 1] = d[i * STRIDE + 1]
    }
    trail.next = (trail.next + 1) % TRAIL
    trail.length = Math.min(TRAIL, trail.length + 1)
    const ctx = this.canvas.ctx
    const {width, height} = physics.area
    const pieces = 6
    ctx.lineCap = 'round'
    colors.forEach((color, kind) => {
      ctx.strokeStyle = color
      ctx.lineWidth = kind === 0 && colors.length > 1 ? 3 : 2
      for (let piece = 0; piece < pieces; piece++) { // des plus anciens points (transparents) aux plus récents
        ctx.globalAlpha = 0.75 * (piece + 1) / pieces
        ctx.beginPath()
        for (let i = 0; i < n; i++) {
          if (physics.set.kinds[i] !== kind) { continue }
          const from = Math.floor(piece * trail.length / pieces)
          const to = Math.min(trail.length - 1, Math.floor((piece + 1) * trail.length / pieces))
          for (let t = from; t < to; t++) {
            const a = (i * TRAIL + (trail.next - trail.length + t + TRAIL) % TRAIL) * 2
            const b = (i * TRAIL + (trail.next - trail.length + t + 1 + TRAIL) % TRAIL) * 2
            const x0 = trail.points[a]
            const y0 = trail.points[a + 1]
            const x1 = trail.points[b]
            const y1 = trail.points[b + 1]
            if (Math.abs(x1 - x0) > width / 2 || Math.abs(y1 - y0) > height / 2) { continue }
            ctx.moveTo(x0, y0)
            ctx.lineTo(x1, y1)
          }
        }
        ctx.stroke()
      }
    })
    ctx.globalAlpha = 1
  }

  // les disques : un chemin par couleur
  #discs (physics, colors) {
    const ctx = this.canvas.ctx
    const d = physics.set.data
    colors.forEach((color, kind) => {
      ctx.fillStyle = color
      ctx.beginPath()
      for (let i = 0; i < physics.set.count; i++) {
        if (physics.set.kinds[i] !== kind) { continue }
        const x = d[i * STRIDE]
        const y = d[i * STRIDE + 1]
        const radius = physics.radius[i]
        ctx.moveTo(x + radius, y)
        ctx.arc(x, y, radius, 0, 2 * Math.PI)
      }
      ctx.fill()
    })
  }

  // la particule suivie : un anneau, sa vitesse (une flèche, 10 images de déplacement) ; ses voisines (touchées ou
  // attirantes) cerclées, et pour les planètes la portée de la gravitation
  #drawFollowed (physics, s, palette) {
    const ctx = this.canvas.ctx
    const d = physics.set.data
    const k = physics.followed * STRIDE
    const x = d[k]
    const y = d[k + 1]
    const radius = physics.radius[physics.followed]
    ctx.strokeStyle = palette.accent
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(x, y, radius + 4, 0, 2 * Math.PI)
    ctx.stroke()
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + d[k + 2] * 10, y + d[k + 3] * 10)
    ctx.stroke()
    if (s.mode === 'planets') {
      ctx.setLineDash([4, 4])
      ctx.beginPath()
      ctx.arc(x, y, s.distance, 0, 2 * Math.PI)
      ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.lineWidth = 1
    ctx.beginPath()
    for (const j of physics.seen) {
      const m = j * STRIDE
      const rj = physics.radius[j] + 3
      ctx.moveTo(d[m] + rj, d[m + 1])
      ctx.arc(d[m], d[m + 1], rj, 0, 2 * Math.PI)
    }
    ctx.stroke()
  }
}
WComponent.define('simu-physics-board', SimuPhysicsBoard)

// ce que fait chaque simulation, sous le sélecteur
const NOTES = {
  snow: 'Des flocons qui tombent : les plus gros, plus proches, tombent plus vite.',
  bounce: 'Des billes qui se heurtent : la quantité de mouvement se conserve à chaque choc.',
  planets: 'Des astres qui s\'attirent selon la loi de Newton ; la première couleur est celle des étoiles.'
}

// les réglages propres à chaque simulation, sous « Mouvement » : la clé, le libellé, l'unité
const MOTIONS = {
  snow: [['speed', 'Vitesse max.'], ['gravity', 'Pesanteur'], ['wind', 'Vent']],
  bounce: [['speed', 'Vitesse'], ['gravity', 'Pesanteur'], ['elasticity', 'Élasticité', ' %'], ['friction', 'Frottement', ' %']],
  planets: [['speed', 'Vitesse max.'], ['attraction', 'Attraction', ' %'], ['force', 'Force max.'], ['distance', 'Portée'], ['friction', 'Friction', ' %']]
}

/**
 * Le panneau, à droite de la zone (dessous sur téléphone) : les commandes, le choix de la simulation, ses réglages
 * (seuls ceux de la simulation choisie sont visibles), les mesures. Il ne connaît les particules que par les items
 * et les événements.
 * @fires simuPhysicsPlay - Lance la simulation.
 * @fires simuPhysicsPause - Arrête la simulation.
 * @fires simuPhysicsStep - Un seul pas (et arrête la simulation).
 * @fires simuPhysicsNew - Une nouvelle population.
 * @fires simuPhysicsDefaults - Les réglages de la simulation choisie à leur valeur par défaut.
 * @listens simuPhysicsState - Les mesures, la lecture, la particule suivie.
 * @item {in/out} simu-physics-* - Les réglages (`PHYSICS_ITEMS`).
 */
export class SimuPhysicsPanel extends WComponent {
  attach () {
    const slider = (mode, key, label, unit = '') => {
      const [initial, min, max, step] = PHYSICS_LIMITS[mode][key]
      return `<label class="simu-row"><span>${label}</span><rc-slider data-item="${physicsItem(mode, key)}" min="${min}" max="${max}" step="${step}" value="${initial}" unit="${unit}" label="${label}"></rc-slider></label>`
    }
    const checkbox = (mode, key, label) => `<rc-checkbox data-item="${physicsItem(mode, key)}"${PHYSICS_FLAGS[mode][key] ? ' checked' : ''}>${label}</rc-checkbox>`
    const geometries = Object.entries(GEOMETRIES).map(([value, label]) => `${label}#${value}`).join('|')
    const group = (mode, html) => `<div class="simu-group" data-mode="${mode}">${html}</div>`
    const modes = PHYSICS_MODES.map(mode => `${PHYSICS_LABELS[mode]}#${mode}`).join('|')
    this.innerHTML(/* html */ `
      ${commandsHtml('simuPhysics', '<rc-text-button data-event="simuPhysicsDefaults" title="Les réglages de cette simulation à leur valeur par défaut"><rc-icon icon="reset"></rc-icon>Par défaut</rc-text-button>')}
      <section>
        <h3>Simulation</h3>
        <rc-select data-item="${PHYSICS_MODE_ITEM}" value="snow" options="${modes}" label="Simulation"></rc-select>
        ${PHYSICS_MODES.map(mode => group(mode, `<p class="simu-note">${NOTES[mode]}</p>`)).join('')}
      </section>
      <section>
        <h3>Départ</h3>
        ${PHYSICS_MODES.map(mode => group(mode, `
          ${slider(mode, 'population', 'Population')}
          ${slider(mode, 'colors', 'Couleurs')}
          ${slider(mode, 'size', 'Taille')}
          ${mode === 'bounce' ? checkbox(mode, 'variety', 'Tailles variées') : ''}`)).join('')}
      </section>
      <section>
        <h3>Mouvement</h3>
        ${PHYSICS_MODES.map(mode => group(mode, `
          ${MOTIONS[mode].map(([key, label, unit]) => slider(mode, key, label, unit)).join('')}
          <label class="simu-row"><span>Géométrie</span>
            <rc-select data-item="${physicsItem(mode, 'geometry')}" value="${PHYSICS_GEOMETRY[mode]}" options="${geometries}"></rc-select></label>
          ${mode === 'planets' ? checkbox(mode, 'trails', 'Traînées') : ''}`)).join('')}
      </section>
      <section>
        <h3>Mesures</h3>
        <div class="simu-line"><span>Particules</span><span name="particles"></span></div>
        <div class="simu-line" name="energy-line"><span>Énergie cinétique</span><span name="energy"></span></div>
        <div class="simu-line"><span>Images par seconde</span><span name="fps"></span></div>
        <div class="simu-line"><span>Calcul · dessin (ms)</span><span name="time"></span></div>
        <div class="simu-line"><span>Particule suivie</span><span name="followed"></span></div>
        <p class="simu-note">Un clic sur une particule la suit : sa vitesse (une flèche) et ses voisines cerclées (touchées ou attirantes). Un clic dans le vide la libère.</p>
      </section>`)
    const element = this.element
    this.elPlay = element.querySelector('[name="play"]')
    this.elPause = element.querySelector('[name="pause"]')
    this.elEnergy = element.querySelector('[name="energy-line"]')
    this.groups = [...element.querySelectorAll('.simu-group[data-mode]')]
    this.fields = Object.fromEntries(['particles', 'energy', 'fps', 'time', 'followed'].map(name => [name, element.querySelector(`.simu-line [name="${name}"]`)]))
    this.observeItems([PHYSICS_MODE_ITEM])
    this.listen('simuPhysicsState')
    simuPhysicsController.announce()
  }

  itemsChanged (items) {
    const {mode} = physicsSettings(items)
    for (const group of this.groups) { group.hidden = group.dataset.mode !== mode }
    this.elEnergy.hidden = mode === 'snow'
  }

  simuPhysicsStateDispatched ({playing, particles, energy, followed, fps, compute, draw}) {
    this.elPlay.hidden = playing
    this.elPause.hidden = !playing
    const f = this.fields
    f.particles.textContent = formatNumber(particles, {locale: 'fr-FR', decimals: 0})
    f.energy.textContent = formatNumber(energy, {locale: 'fr-FR', decimals: 0})
    f.fps.textContent = fps === null || fps === 0 ? '—' : formatNumber(fps, {locale: 'fr-FR', decimals: 0})
    f.time.textContent = compute === null ? '—' : `${formatNumber(compute, {locale: 'fr-FR', decimals: 1})} · ${formatNumber(draw, {locale: 'fr-FR', decimals: 1})}`
    f.followed.textContent = followed === null ? '—' : `n° ${followed.index + 1}, r ${formatNumber(followed.radius, {locale: 'fr-FR', decimals: 1})}, v ${formatNumber(followed.speed, {locale: 'fr-FR', decimals: 2})}`
  }
}
WComponent.define('simu-physics-panel', SimuPhysicsPanel)

// l'aide : deux onglets (principe, mode d'emploi)
const HELP_PRINCIPLE = `
### Des particules et des lois

Chaque simulation anime des particules (des disques) : à chaque image, une **accélération** modifie la vitesse de
chacune, puis la vitesse modifie sa position. Seules les lois changent d'une simulation à l'autre. La masse d'une
particule est le carré de son rayon (sa surface, à une constante près).

### Neige

Les flocons tombent sous l'effet de la **pesanteur**, jusqu'à une vitesse maximale proportionnelle à leur taille : les
petits flocons, que l'œil situe plus loin, tombent plus lentement que les gros. Ce décalage, la **parallaxe**, suffit à
donner de la profondeur à une image plate. Le vent les pousse, d'autant moins qu'ils sont petits, et un léger
balancement les fait onduler.

### Rebonds

Deux billes qui se touchent se heurtent. Le choc se calcule le long de la ligne qui joint leurs centres :

- la **quantité de mouvement** (la masse fois la vitesse) totale est toujours conservée ;
- avec une **élasticité** de 100 %, l'énergie cinétique l'est aussi : le choc est parfaitement élastique, comme
  celui de deux boules de billard ; à 0 %, les deux billes repartent ensemble le long de cette ligne ;
- le **frottement** réduit la vitesse le long de la tangente (le glissement d'une bille sur l'autre).

Deux billes de même masse qui se heurtent de face échangent leurs vitesses ; une bille légère rebondit sur une lourde,
qui bouge à peine. L'élasticité vaut aussi pour les murs. Avec la pesanteur et un sol, les billes s'empilent.

### Planètes

Chaque astre est attiré par tous les autres, selon la **loi de la gravitation universelle** d'Isaac Newton (1687) :
la force est proportionnelle aux masses et inversement proportionnelle au carré de la distance. Deux corps suffisent
à des orbites (des ellipses, découvertes par Kepler) ; à trois, le mouvement devient en général imprévisible (le
**problème à trois corps**).

La simulation borne l'accélération (deux astres qui se frôlent ne sont pas projetés à l'infini) et la portée de la
gravitation ; deux astres qui se touchent ne s'attirent plus et se traversent. Une légère friction finit par
regrouper les astres.

### Les géométries

- **Murs** : la zone est une boîte.
- **Tore** : une particule qui sort d'un côté rentre du côté opposé, dans les deux sens (comme dans les jeux vidéo
  anciens) ; les particules se voient aussi à travers les bords.
- **Cylindres** : seuls deux côtés opposés se touchent (gauche et droite, ou haut et bas) ; les deux autres sont des
  murs.
- **Sol** : un sol en bas, la gauche touche la droite, et rien en haut : une particule qui monte trop haut sort de la
  zone et n'y revient que par la pesanteur.
`

const HELP_GUIDE = `
### Les commandes

- **Lecture** / **Pause** : lance ou arrête la simulation.
- **Pas** : un seul pas (la simulation s'arrête).
- **Nouvelle** : une nouvelle population, tirée au hasard.
- **Par défaut** : les réglages de la simulation choisie reviennent à leur valeur par défaut.

### La simulation

Le sélecteur choisit **Neige**, **Rebonds** ou **Planètes**. Chaque simulation a ses propres réglages, gardés quand
on passe à une autre ; seuls ceux de la simulation choisie sont affichés.

### Le départ

Changer l'un de ces réglages tire une nouvelle population.

- **Population** : le nombre de particules.
- **Couleurs** : de 1 à 4. Pour les planètes, la première couleur est celle des étoiles (un astre sur cinq), plus
  grosses et donc plus lourdes.
- **Taille** : le rayon. Neige : celui des plus gros flocons (les plus petits en font le sixième). Rebonds : celui de
  toutes les billes, ou leur rayon moyen avec **Tailles variées** (de la moitié à une fois et demie). Planètes : celui
  des étoiles (les planètes en font de la moitié aux trois quarts).

### Le mouvement

Ces réglages agissent tout de suite, sans nouvelle population.

- **Vitesse max.** : en pixels par image (pour la neige, la vitesse de chute des plus gros flocons).
- **Vitesse** (rebonds) : la vitesse de départ la plus forte ; les chocs la redistribuent (une borne de sûreté, au
  triple, évite qu'une bille en traverse une autre).
- **Pesanteur** : l'accélération vers le bas, en pixels par image et par image.
- **Vent** : vers la droite s'il est positif, vers la gauche s'il est négatif.
- **Élasticité**, **Frottement** : voir le principe.
- **Attraction** : la force de la gravitation ; **Force max.** : l'accélération la plus forte ; **Portée** : au-delà,
  un astre n'en attire plus un autre ; **Friction** : la part de la vitesse perdue à chaque image.
- **Géométrie** : voir le principe.
- **Traînées** : chaque astre laisse une trace de son trajet (les deux dernières secondes).

### La particule suivie

Un clic sur une particule la suit : elle est cerclée, sa vitesse est une flèche (le chemin de dix images). Ses
voisines sont cerclées : celles qu'elle touche (rebonds), celles qui l'attirent, avec la portée en pointillés
(planètes). Un clic dans le vide la libère.

### Les mesures

- **Énergie cinétique** : la somme, sur toutes les particules, de la moitié de la masse fois le carré de la vitesse.
  Sans pesanteur et avec une élasticité de 100 %, elle reste constante ; elle baisse à chaque choc sinon.
- **Images par seconde**, **Calcul, dessin** : la fluidité, et le temps de chaque image en millisecondes. Pour les
  rebonds, la recherche des billes qui se touchent passe par une grille : le calcul croît à peu près comme le nombre
  de billes, et non comme son carré.
`

const KEYS = [{key: 'F1', action: {event: 'gameHelp'}}]

/**
 * La physique (chemin `#…/phy`, mode `physics`) : l'en-tête, la zone et, à sa droite (dessous sur téléphone), le
 * panneau. L'aide (action `gameHelp` de l'en-tête, ou `F1`) : deux onglets, le principe et le mode d'emploi.
 * @listens gameHelp - Ouvre l'aide.
 */
export class SimuPhysics extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="phy" label="Physique" actions="gameHelp"></view-title>
        <div class="simu-body">
          <simu-physics-board></simu-physics-board>
          <simu-physics-panel class="simu-panel"></simu-physics-panel>
        </div>
      </div>`)
    this.elHelp = null
    this.listen('gameHelp')
    keyboard.setViewKeys(KEYS, this)
  }

  gameHelpDispatched () {
    if (this.elHelp === null) {
      const tab = (value, label, icon, text) => `<rc-tab value="${value}" label="${label}" icon="${icon}"><div class="simu-help">${markdownToHtml(text)}</div></rc-tab>`
      const help = document.createElement('div')
      this.elementInnerHTML(help, /* html */ `
        <rc-dialog class="simu-help-dialog" label="Physique : aide" closedby="any">
          <rc-tabs>
            ${tab('principle', 'Principe', 'graduationcap', HELP_PRINCIPLE)}
            ${tab('guide', "Mode d'emploi", 'bookopen', HELP_GUIDE)}
          </rc-tabs>
          <footer><rc-text-button data-close="ok" default>Fermer</rc-text-button></footer>
        </rc-dialog>`)
      this.elHelp = help.firstElementChild
      this.element.append(this.elHelp)
    }
    this.elHelp.setAttribute('open', '')
  }
}
WComponent.define('simu-physics', SimuPhysics)
