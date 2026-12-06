import {WComponent, WController, css, keyboard, markdownToHtml} from 'ricochet/ricochet.mjs'
import {Random, canvasPoint, formatNumber, clamp, toNumber} from 'ricochet/ricochet-utils.mjs'
import {STRIDE, ParticleSet, Area, FrameMeter, SimuCanvas, commandsHtml} from '/components/simu-components/simu-kit.mjs'
import '/components/view-components/view-shared.mjs'

// La murmuration (brique 'flk', mode 'flock') : une nuée d'oiseaux (les « boids » de Craig Reynolds) qui suivent trois
// règles locales, d'où naît le vol d'ensemble. En trois parties, sur le socle simu-kit :
// 1. le cœur, sans DOM ni bus (testé sous Node) : les réglages lus dans les items, la nuée (Flock) et ses règles ;
// 2. le contrôleur (simuFlockController) : la nuée, la lecture, l'oiseau suivi, les mesures ;
// 3. la vue (<simu-flock>) : la zone de vol (<simu-flock-board>), qui prend la place disponible, et, à sa droite, le
//    panneau (<simu-flock-panel>), qui ne parle qu'à travers les items et les événements ; l'aide.

// ////////////////////////////////////////////
// 1. Le cœur
// ////////////////////////////////////////////

/** Les items des réglages. */
export const FLOCK_ITEMS = {
  population: 'simu-flock-population', // le nombre d'oiseaux
  neighbours: 'simu-flock-neighbours', // 'radius' (dans un rayon) ou 'nearest' (les 7 plus proches)
  alignment: 'simu-flock-alignment', // le poids de chaque règle, en %
  cohesion: 'simu-flock-cohesion',
  separation: 'simu-flock-separation',
  alignmentRadius: 'simu-flock-alignment-radius', // la distance de chaque règle
  cohesionRadius: 'simu-flock-cohesion-radius',
  separationRadius: 'simu-flock-separation-radius',
  speed: 'simu-flock-speed', // la vitesse maximale (par image)
  force: 'simu-flock-force', // la force maximale d'une règle (le virage par image)
  vision: 'simu-flock-vision', // le champ de vision, en degrés
  edges: 'simu-flock-edges' // 'torus' ou 'walls'
}

/** Pour chaque réglage numérique : la valeur par défaut, le minimum, le maximum, le pas. */
export const FLOCK_LIMITS = {
  population: [600, 10, 3000, 10],
  alignment: [94, 0, 200, 1],
  cohesion: [42, 0, 200, 1],
  separation: [100, 0, 200, 1],
  alignmentRadius: [25, 5, 200, 1],
  cohesionRadius: [114, 5, 200, 1],
  separationRadius: [18, 5, 200, 1],
  speed: [4, 1, 10, 0.5],
  force: [0.2, 0, 2, 0.05],
  vision: [360, 60, 360, 10]
}

/** Le nombre de voisins suivis par un oiseau en mode « plus proches » (les étourneaux : 6 ou 7). */
export const TOPOLOGICAL = 7

const WALL_MARGIN = 40 // la distance aux murs où l'oiseau commence à virer

/**
 * Les réglages, lus dans les valeurs des items ; une valeur absente ou invalide prend la valeur par défaut, une valeur
 * hors limites est ramenée dedans.
 * @param {Object<string, string>} items - Les valeurs des items `FLOCK_ITEMS`.
 * @returns {object} Les réglages : les nombres de `FLOCK_LIMITS`, `neighbours` et `edges`.
 */
export const flockSettings = (items = {}) => {
  const settings = {}
  for (const [key, [fallback, min, max]] of Object.entries(FLOCK_LIMITS)) {
    settings[key] = clamp(toNumber(items[FLOCK_ITEMS[key]], fallback), min, max)
  }
  settings.population = Math.round(settings.population)
  settings.neighbours = items[FLOCK_ITEMS.neighbours] === 'nearest' ? 'nearest' : 'radius'
  settings.edges = items[FLOCK_ITEMS.edges] === 'torus' ? 'torus' : 'walls'
  return settings
}

/** Les valeurs par défaut de tous les items (le bouton « Par défaut »). */
export const FLOCK_DEFAULTS = [
  ...Object.entries(FLOCK_LIMITS).map(([key, [initial]]) => ({item: FLOCK_ITEMS[key], value: String(initial)})),
  {item: FLOCK_ITEMS.neighbours, value: 'radius'},
  {item: FLOCK_ITEMS.edges, value: 'walls'}
]

/**
 * La nuée : les oiseaux (`set`, sur le socle `ParticleSet`) dans une zone (`area`), et un pas de leur vol.
 *
 * À chaque pas, chaque oiseau regarde ses voisins (ceux qu'il voit : dans son champ de vision) et calcule trois
 * virages (« steering » de Reynolds : la vitesse voulue moins la vitesse actuelle, bornée par la force maximale) :
 * - **alignement** : vers la direction moyenne de ses voisins ;
 * - **cohésion** : vers la position moyenne de ses voisins ;
 * - **séparation** : à l'opposé des voisins trop proches, d'autant plus qu'ils sont près.
 *
 * Les voisins sont, au choix, ceux qui sont à moins de la distance de chaque règle (`radius`), ou les 7 plus proches,
 * quelle que soit leur distance (`nearest` ; la séparation garde sa distance). Tous les virages sont calculés avant
 * de déplacer un oiseau : l'ordre des oiseaux ne compte pas.
 */
export class Flock {
  /**
   * @param {Area} area - La zone.
   */
  constructor (area) {
    this.area = area
    this.set = new ParticleSet(0)
    this.acceleration = new Float32Array(0)
    this.followed = -1 // l'oiseau suivi
    this.seen = [] // les voisins de l'oiseau suivi, au dernier pas
  }

  /**
   * Une nouvelle population, tirée au hasard.
   * @param {number} count - Le nombre d'oiseaux.
   * @param {number} speed - La vitesse maximale.
   * @param {Random} random - Le générateur.
   */
  populate (count, speed, random) {
    this.set = new ParticleSet(count)
    this.set.randomize(this.area, speed / 2, speed, random)
    this.acceleration = new Float32Array(count * 2)
    this.followed = -1
    this.seen = []
  }

  /**
   * Un pas : les virages de tous les oiseaux, puis leur déplacement.
   * @param {object} s - Les réglages (`flockSettings`).
   */
  step (s) {
    const {set, area, acceleration} = this
    const weights = [s.alignment, s.cohesion, s.separation]
    const radii = [s.alignmentRadius, s.cohesionRadius, s.separationRadius].filter((r, k) => weights[k] > 0)
    const grid = area.neighbours(set, Math.max(5, ...radii))
    const reach = Math.max(5, ...radii)
    for (let i = 0; i < set.count; i++) { this.#steer(i, grid, reach, s) }
    this.#move(s)
  }

  // les trois virages de l'oiseau i, dans acceleration
  #steer (i, grid, reach, s) {
    const d = this.set.data
    const k = i * STRIDE
    const x = d[k]
    const y = d[k + 1]
    const vx = d[k + 2]
    const vy = d[k + 3]
    const speed = Math.hypot(vx, vy) || 1
    const hx = vx / speed
    const hy = vy / speed
    const cosHalf = s.vision >= 360 ? -2 : Math.cos(s.vision * Math.PI / 360)
    const rA = s.alignmentRadius
    const rC = s.cohesionRadius
    const rS = s.separationRadius
    let aX = 0
    let aY = 0
    let nA = 0
    let cX = 0
    let cY = 0
    let nC = 0
    let sX = 0
    let sY = 0
    let nS = 0
    const followed = i === this.followed
    if (followed) { this.seen = [] }
    const visible = (dx, dy, dist) => cosHalf <= -1 || dist === 0 || (dx * hx + dy * hy) / dist >= cosHalf
    const consider = (j, dx, dy, d2, topological) => {
      const dist = Math.sqrt(d2)
      if (!visible(dx, dy, dist)) { return false }
      const m = j * STRIDE
      if (topological || dist < rA) {
        aX += d[m + 2]
        aY += d[m + 3]
        nA += 1
      }
      if (topological || dist < rC) {
        cX += dx
        cY += dy
        nC += 1
      }
      if (dist < rS && dist > 0) {
        sX -= dx / d2
        sY -= dy / d2
        nS += 1
      }
      if (followed) { this.seen.push(j) }
      return true
    }
    if (s.neighbours === 'nearest') {
      let taken = 0
      for (const n of grid.nearest(x, y, TOPOLOGICAL * 3, {exclude: i})) {
        if (consider(n.index, n.dx, n.dy, n.d2, true)) { taken += 1 }
        if (taken === TOPOLOGICAL) { break }
      }
    } else {
      grid.forEachNear(x, y, reach, (j, dx, dy, d2) => consider(j, dx, dy, d2, false), {exclude: i})
    }
    // un virage : vers la direction (tx, ty), à la vitesse maximale, borné par la force maximale
    let ax = 0
    let ay = 0
    const turn = (tx, ty, weight) => {
      const length = Math.hypot(tx, ty)
      if (length === 0 || weight === 0) { return }
      let fx = tx / length * s.speed - vx
      let fy = ty / length * s.speed - vy
      const force = Math.hypot(fx, fy)
      if (force > s.force) {
        fx *= s.force / force
        fy *= s.force / force
      }
      ax += fx * weight / 100
      ay += fy * weight / 100
    }
    if (nA > 0) { turn(aX / nA, aY / nA, s.alignment) }
    if (nC > 0) { turn(cX / nC, cY / nC, s.cohesion) }
    if (nS > 0) { turn(sX, sY, s.separation) }
    if (!this.area.torus) {
      const {width, height} = this.area
      const push = gap => gap < WALL_MARGIN ? s.force * (1 - gap / WALL_MARGIN) * 2 : 0
      ax += push(x) - push(width - x)
      ay += push(y) - push(height - y)
    }
    this.acceleration[2 * i] = ax
    this.acceleration[2 * i + 1] = ay
  }

  // le déplacement : la vitesse, entre la moitié et le maximum, puis la position, gardée dans la zone
  #move (s) {
    const d = this.set.data
    const minSpeed = s.speed / 2
    for (let i = 0; i < this.set.count; i++) {
      const k = i * STRIDE
      let vx = d[k + 2] + this.acceleration[2 * i]
      let vy = d[k + 3] + this.acceleration[2 * i + 1]
      const speed = Math.hypot(vx, vy)
      if (speed > s.speed) {
        vx *= s.speed / speed
        vy *= s.speed / speed
      } else if (speed < minSpeed) {
        const scale = speed === 0 ? 0 : minSpeed / speed
        vx = speed === 0 ? minSpeed : vx * scale
        vy *= scale
      }
      d[k + 2] = vx
      d[k + 3] = vy
      d[k] += vx
      d[k + 1] += vy
      this.area.confine(d, i)
    }
  }
}

// ////////////////////////////////////////////
// 2. Le contrôleur
// ////////////////////////////////////////////

/**
 * Le contrôleur de la murmuration : la nuée (`flock`), les réglages (`settings`, lus dans les items), la lecture.
 * Créé à l'import du module : la nuée survit quand on quitte la vue (la lecture s'arrête).
 *
 * | Événement reçu | Effet |
 * | --- | --- |
 * | `simuFlockPlay`, `simuFlockPause` | lance, arrête le vol |
 * | `simuFlockStep` | un seul pas (et arrête le vol) |
 * | `simuFlockNew` | une nouvelle population |
 * | `simuFlockDefaults` | tous les réglages à leur valeur par défaut |
 * | `simuFlockFollow {x, y}` | suit l'oiseau le plus proche du point (aucun : n'en suit plus) |
 *
 * @fires simuFlockState - `{playing, birds, followed, seen, fps, compute, draw}` : l'état, à chaque mesure ou
 *   changement.
 * @fires simuFlockDraw - La nuée a changé sans pas de vol : à redessiner.
 */
export class SimuFlockController extends WController {
  constructor () {
    super()
    this.random = new Random()
    this.settings = flockSettings()
    this.area = new Area(800, 500, this.settings.edges)
    this.flock = new Flock(this.area)
    this.playing = false
    this.meter = new FrameMeter()
    this.started = false
    this.listen(['simuFlockPlay', 'simuFlockPause', 'simuFlockStep', 'simuFlockNew', 'simuFlockDefaults', 'simuFlockFollow'])
    this.observeItems(Object.values(FLOCK_ITEMS))
  }

  itemsChanged (items) {
    const old = this.settings
    this.settings = flockSettings(items)
    this.area.edges = this.settings.edges
    if (this.started && old.population !== this.settings.population) { this.#populate() }
    this.announce()
  }

  #populate () {
    this.flock.populate(this.settings.population, this.settings.speed, this.random)
    this.started = true
    this.emit('simuFlockDraw', {})
  }

  /**
   * La taille de la zone de vol (celle du canvas) : la nuée garde ses positions, en proportion ; la première fois,
   * une population est tirée.
   */
  resize (width, height) {
    const {area, flock} = this
    if (this.started) { flock.set.scale(width / area.width, height / area.height) }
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

  simuFlockPlayDispatched () {
    this.playing = true
    this.meter.reset()
    this.announce()
  }

  simuFlockPauseDispatched () {
    this.stop()
    this.announce()
  }

  simuFlockStepDispatched () {
    this.stop()
    this.flock.step(this.settings)
    this.emit('simuFlockDraw', {})
    this.announce()
  }

  simuFlockNewDispatched () {
    this.#populate()
    this.announce()
  }

  simuFlockDefaultsDispatched () { this.setItems(FLOCK_DEFAULTS) }

  simuFlockFollowDispatched ({x, y}) {
    const flock = this.flock
    flock.followed = flock.set.closest(this.area, Number(x), Number(y), 20)
    flock.seen = []
    if (!this.playing) { flock.step(this.settings) } // les voisins, tout de suite
    this.emit('simuFlockDraw', {})
    this.announce()
  }

  /** Annonce l'état. */
  announce () {
    const {fps, compute, draw} = this.meter.result
    this.emit('simuFlockState', {
      playing: this.playing,
      birds: this.flock.set.count,
      followed: this.flock.followed,
      seen: this.flock.seen.length,
      fps: this.playing ? fps : null,
      compute: this.playing ? compute : null,
      draw: this.playing ? draw : null
    })
  }
}
export const simuFlockController = new SimuFlockController()

// ////////////////////////////////////////////
// 3. La vue
// ////////////////////////////////////////////

// les couleurs : des oiseaux clairs sur un ciel sombre, dans les deux thèmes ; l'oiseau suivi et ses voisins
const SKY = '#0e1628'
const BIRD = '#9be7ff'
const FOLLOWED = '#ff6b6b'
const SEEN = '#ffd166'
const RULE_COLORS = ['#7ee787', '#79c0ff', '#ff9e64'] // alignement, cohésion, séparation

css(/* css */ `
simu-flock { display: block; }
simu-flock-board { display: block; min-width: 0; }
simu-flock-board .sf-stage { height: max(22rem, calc(100dvh - 10.5rem)); border-radius: .3rem; overflow: hidden;
  box-shadow: var(--rc-elevation-1); background: ${SKY}; }
[display-mode="phone"] simu-flock-board .sf-stage { height: min(70dvh, 110vw); }
simu-flock-board canvas { display: block; cursor: pointer; touch-action: manipulation; }
`, {name: 'simu-flock'})

/**
 * La zone de vol : le canvas, à la taille de la place disponible (net : autant de points que l'écran), l'animation,
 * l'oiseau suivi (un clic).
 * @fires simuFlockFollow - `{x, y}` : le point cliqué.
 * @listens simuFlockState - La lecture : l'animation tourne.
 * @listens simuFlockDraw - Redessiner.
 */
export class SimuFlockBoard extends WComponent {
  attach () {
    this.innerHTML(/* html */ '<div class="sf-stage"><canvas></canvas></div>')
    this.elStage = this.element.querySelector('.sf-stage')
    this.elCanvas = this.element.querySelector('canvas')
    this.canvas = new SimuCanvas(this.elCanvas)
    this.animated = false
    this.drawTime = 0
    this.resizeObserver = new ResizeObserver(() => this.#fit())
    this.resizeObserver.observe(this.elStage)
    this.#fit()
    this.observeDom(this.elCanvas, 'pointerdown', 'pointerDown')
    this.listen(['simuFlockState', 'simuFlockDraw'])
    this.#animate()
  }

  detach () {
    this.resizeObserver.disconnect()
    simuFlockController.stop()
    simuFlockController.announce()
  }

  // le canvas prend la taille de la zone
  #fit () {
    const width = Math.floor(this.elStage.clientWidth)
    const height = Math.floor(this.elStage.clientHeight)
    if (width === 0 || height === 0 || (width === this.canvas.width && height === this.canvas.height)) { return }
    this.canvas.resize(width, height)
    simuFlockController.resize(width, height)
    this.#draw()
    this.#animate()
  }

  #animate () {
    if (!this.animated && simuFlockController.playing) {
      this.animated = true
      this.setAnimationFrame('frameUpdate', 'frameRender')
    }
  }

  simuFlockStateDispatched ({playing}) { if (playing) { this.#animate() } }

  simuFlockDrawDispatched () { this.#draw() }

  pointerDown (e) {
    if (e.button > 0) { return }
    const {x, y} = canvasPoint(this.elCanvas, e, this.canvas.width, this.canvas.height)
    this.emit('simuFlockFollow', {x, y})
  }

  frameUpdate () {
    const controller = simuFlockController
    if (!controller.playing) { return }
    const start = performance.now()
    controller.flock.step(controller.settings)
    this.computeTime = performance.now() - start
  }

  frameRender (time) {
    const controller = simuFlockController
    const start = performance.now()
    this.#draw()
    if (controller.playing && controller.meter.frame(time, this.computeTime ?? 0, performance.now() - start)) {
      controller.announce()
    }
    if (!controller.playing) {
      this.animated = false
      this.unsetAnimationFrame()
    }
  }

  #draw () {
    const {flock, settings} = simuFlockController
    const canvas = this.canvas
    if (canvas.view === null) { return }
    canvas.clear(SKY)
    canvas.triangles(flock.set, {color: BIRD, size: 8})
    if (flock.followed >= 0 && flock.followed < flock.set.count) { this.#drawFollowed(flock, settings) }
  }

  // l'oiseau suivi : ses distances (et son champ de vision), ses voisins
  #drawFollowed (flock, s) {
    const ctx = this.canvas.ctx
    const d = flock.set.data
    const k = flock.followed * STRIDE
    const x = d[k]
    const y = d[k + 1]
    const heading = Math.atan2(d[k + 3], d[k + 2])
    const half = s.vision >= 360 ? Math.PI : s.vision * Math.PI / 360
    ctx.lineWidth = 1.5
    const radii = s.neighbours === 'nearest' ? [null, null, s.separationRadius] : [s.alignmentRadius, s.cohesionRadius, s.separationRadius]
    radii.forEach((radius, index) => {
      if (radius === null) { return }
      ctx.strokeStyle = RULE_COLORS[index]
      ctx.beginPath()
      if (half < Math.PI) { ctx.moveTo(x, y) }
      ctx.arc(x, y, radius, heading - half, heading + half)
      if (half < Math.PI) { ctx.closePath() }
      ctx.stroke()
    })
    ctx.strokeStyle = SEEN
    ctx.beginPath()
    for (const j of flock.seen) { // un anneau autour de chaque voisin vu
      const m = j * STRIDE
      ctx.moveTo(d[m] + 7, d[m + 1])
      ctx.arc(d[m], d[m + 1], 7, 0, 2 * Math.PI)
    }
    ctx.stroke()
    const one = {data: d.subarray(k, k + STRIDE), count: 1}
    this.canvas.triangles(one, {color: FOLLOWED, size: 12})
  }
}
WComponent.define('simu-flock-board', SimuFlockBoard)

/**
 * Le panneau, à droite de la zone de vol (dessous sur téléphone) : les commandes, les mesures, les règles, les
 * voisins, le vol, le monde. Il ne connaît la nuée que par les items et les événements.
 * @fires simuFlockPlay - Lance le vol.
 * @fires simuFlockPause - Arrête le vol.
 * @fires simuFlockStep - Un seul pas (et arrête le vol).
 * @fires simuFlockNew - Une nouvelle population.
 * @fires simuFlockDefaults - Tous les réglages à leur valeur par défaut.
 * @listens simuFlockState - Les mesures, la lecture, l'oiseau suivi.
 * @item {in/out} simu-flock-* - Les réglages (`FLOCK_ITEMS`).
 */
export class SimuFlockPanel extends WComponent {
  attach () {
    // une ligne compacte : le libellé, puis le curseur (et sa valeur) sur la même ligne
    const slider = (key, label, unit = '') => {
      const [initial, min, max, step] = FLOCK_LIMITS[key]
      return `<label class="simu-row"><span>${label}</span><rc-slider data-item="${FLOCK_ITEMS[key]}" min="${min}" max="${max}" step="${step}" value="${initial}" unit="${unit}" label="${label}"></rc-slider></label>`
    }
    this.innerHTML(/* html */ `
      ${commandsHtml('simuFlock', '<rc-text-button data-event="simuFlockDefaults" title="Tous les réglages à leur valeur par défaut"><rc-icon icon="reset"></rc-icon>Par défaut</rc-text-button>')}
      <section>
        <h3>Règles</h3>
        ${slider('alignment', 'Alignement', ' %')}
        ${slider('cohesion', 'Cohésion', ' %')}
        ${slider('separation', 'Séparation', ' %')}
        <div class="simu-group" name="radius-fields">
          ${slider('alignmentRadius', 'Dist. alignement')}
          ${slider('cohesionRadius', 'Dist. cohésion')}
        </div>
        ${slider('separationRadius', 'Dist. séparation')}
      </section>
      <section>
        <h3>Voisins et vol</h3>
        <label class="simu-row"><span>Voisins</span>
          <rc-select data-item="${FLOCK_ITEMS.neighbours}" value="radius" options="Dans un rayon#radius|Les ${TOPOLOGICAL} plus proches#nearest"></rc-select></label>
        ${slider('vision', 'Vision', ' °')}
        ${slider('speed', 'Vitesse max.')}
        ${slider('force', 'Force max.')}
      </section>
      <section>
        <h3>Monde</h3>
        ${slider('population', 'Population')}
        <label class="simu-row"><span>Bords</span>
          <rc-select data-item="${FLOCK_ITEMS.edges}" value="walls" options="Murs#walls|Tore#torus"></rc-select></label>
      </section>
      <section>
        <h3>Mesures</h3>
        <div class="simu-line"><span>Oiseaux</span><span name="birds"></span></div>
        <div class="simu-line"><span>Images par seconde</span><span name="fps"></span></div>
        <div class="simu-line"><span>Calcul · dessin (ms)</span><span name="time"></span></div>
        <div class="simu-line"><span>Oiseau suivi</span><span name="followed"></span></div>
        <p class="simu-note">Un clic sur un oiseau le suit (en rouge) : ses distances, son champ de vision et ses voisins (cerclés de jaune). Un clic dans le vide le libère.</p>
      </section>`)
    const element = this.element
    this.elPlay = element.querySelector('[name="play"]')
    this.elPause = element.querySelector('[name="pause"]')
    this.elRadiusFields = element.querySelector('[name="radius-fields"]')
    this.fields = Object.fromEntries(['birds', 'fps', 'time', 'followed'].map(name => [name, element.querySelector(`.simu-line [name="${name}"]`)]))
    this.observeItems([FLOCK_ITEMS.neighbours])
    this.listen('simuFlockState')
    simuFlockController.announce()
  }

  itemsChanged (items) { this.elRadiusFields.hidden = flockSettings(items).neighbours === 'nearest' }

  simuFlockStateDispatched ({playing, birds, followed, seen, fps, compute, draw}) {
    this.elPlay.hidden = playing
    this.elPause.hidden = !playing
    const f = this.fields
    f.birds.textContent = formatNumber(birds, {locale: 'fr-FR', decimals: 0})
    f.fps.textContent = fps === null || fps === 0 ? '—' : formatNumber(fps, {locale: 'fr-FR', decimals: 0})
    f.time.textContent = compute === null ? '—' : `${formatNumber(compute, {locale: 'fr-FR', decimals: 1})} · ${formatNumber(draw, {locale: 'fr-FR', decimals: 1})}`
    f.followed.textContent = followed < 0 ? '—' : `n° ${followed + 1}, ${seen} voisin${seen > 1 ? 's' : ''} vu${seen > 1 ? 's' : ''}`
  }
}
WComponent.define('simu-flock-panel', SimuFlockPanel)

// l'aide : deux onglets (principe, mode d'emploi)
const HELP_PRINCIPLE = `
### Les boids de Craig Reynolds

En 1986, l'informaticien **Craig Reynolds** imagine les **boids** (de *bird-oid*, « qui ressemble à un oiseau »),
présentés en 1987 au congrès SIGGRAPH (*Flocks, Herds, and Schools: A Distributed Behavioral Model*). Aucun oiseau ne
connaît la forme de la nuée ni ne suit de chef : chacun ne regarde que ses voisins, et applique trois règles.

- **Alignement** : prendre la direction moyenne de ses voisins.
- **Cohésion** : se rapprocher de la position moyenne de ses voisins.
- **Séparation** : s'écarter des voisins trop proches, d'autant plus qu'ils sont près.

Chaque règle donne un virage, borné par la force maximale (l'oiseau ne fait pas demi-tour d'un coup) ; la vitesse
reste entre la moitié et le maximum. Le vol d'ensemble, ses vagues, ses scissions et ses retrouvailles ne sont écrits
nulle part : c'est un **comportement émergent**.

Le modèle a servi au cinéma (les chauves-souris et les manchots de *Batman, le défi*, 1992) et a valu à Reynolds un
prix scientifique et technique de l'Académie des Oscars en 1998.

### Les murmurations d'étourneaux

En hiver, au crépuscule, des dizaines de milliers d'étourneaux dessinent dans le ciel des formes mouvantes : les
**murmurations**. En les filmant en trois dimensions à Rome, l'équipe du projet STARFLAG (Ballerini et coll., 2008) a
montré qu'un étourneau ne suit pas les oiseaux à moins d'une certaine distance, mais ses **6 ou 7 plus proches
voisins**, quelle que soit leur distance : une règle « topologique », qui garde la nuée soudée quand elle se dilate ou
se contracte. Le mode « Les 7 plus proches » de la simulation suit cette règle.

### Le champ de vision

Un oiseau ne voit pas derrière lui. Avec un champ de vision de 270°, il ignore les voisins placés dans l'angle mort
de 90° derrière lui : la nuée s'étire en files et en fronts, plus proches des vols réels. À 360°, il voit tout autour.
`

const HELP_GUIDE = `
### Les commandes

- **Lecture** / **Pause** : lance ou arrête le vol.
- **Pas** : un seul pas (le vol s'arrête) ; pour suivre un oiseau de près.
- **Nouvelle** : une nouvelle population, tirée au hasard.
- **Par défaut** : tous les réglages reviennent à leur valeur par défaut.

### L'oiseau suivi

Un clic sur un oiseau le suit : il est dessiné en rouge, avec ses distances (alignement en vert, cohésion en bleu,
séparation en orange), limitées à son champ de vision, et ses voisins vus cerclés de jaune. Un clic dans le vide le libère.
Avec **Pas**, on voit l'effet des règles d'un pas à l'autre.

### Les mesures

- **Images par seconde** : la fluidité (60 sur la plupart des écrans).
- **Calcul, dessin** : le temps de chaque image, en millisecondes. La recherche des voisins passe par une grille : le
  calcul croît à peu près comme le nombre d'oiseaux, et non comme son carré.

### Les règles

Le poids de chaque règle, de 0 à 200 %. À 0, la règle est ignorée. Quelques essais :

- **Alignement seul** : tous finissent par voler dans la même direction, sans se regrouper.
- **Cohésion seule** : des boules d'oiseaux qui s'effondrent sur elles-mêmes.
- **Sans séparation** : les oiseaux se superposent.
- **Séparation forte** : un nuage régulier, sans nuée.

### Les voisins

- **Dans un rayon** : un voisin compte pour une règle s'il est plus proche que la distance de cette règle.
- **Les 7 plus proches** : alignement et cohésion suivent les 7 voisins les plus proches (dans le champ de vision),
  quelle que soit leur distance ; la séparation garde sa distance.
- **Champ de vision** : de 60° à 360°.

### Le vol et le monde

- **Vitesse maximale** : en pixels par image ; la vitesse minimale en est la moitié.
- **Force maximale** : le virage le plus fort par image. Faible : de grandes courbes lentes ; forte : des oiseaux
  nerveux.
- **Population** : une nouvelle population est tirée quand elle change.
- **Bords** : sur le **tore**, un oiseau qui sort d'un côté rentre de l'autre ; avec des **murs**, il vire avant le
  bord. La zone de vol prend toute la place disponible.
`

const KEYS = [{key: 'F1', action: {event: 'gameHelp'}}]

/**
 * La murmuration (chemin `#…/flk`, mode `flock`) : l'en-tête, la zone de vol et, à sa droite (dessous sur
 * téléphone), le panneau. L'aide (action `gameHelp` de l'en-tête, ou `F1`) : deux onglets, le principe et le mode
 * d'emploi.
 * @listens gameHelp - Ouvre l'aide.
 */
export class SimuFlock extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="flk" label="Murmuration" actions="gameHelp"></view-title>
        <div class="simu-body">
          <simu-flock-board></simu-flock-board>
          <simu-flock-panel class="simu-panel"></simu-flock-panel>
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
        <rc-dialog class="simu-help-dialog" label="Murmuration : aide" closedby="any">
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
WComponent.define('simu-flock', SimuFlock)
