/* global GPUMapMode, GPUBufferUsage */
import {WComponent, WController, css, displayMode, keyboard, markdownToHtml} from 'ricochet/ricochet.mjs'
import {Random, SpatialGrid, requestGpu, gpuBuffer, configureCanvas, formatNumber, clamp, toNumber} from 'ricochet/ricochet-utils.mjs'
import {STRIDE, ParticleSet, Area, FrameMeter, SimuCanvas, GpuDiscs, commandsHtml} from '/components/simu-components/simu-kit.mjs'
import '/components/view-components/view-shared.mjs'

// La vie des particules (brique 'plf', mode 'particles') : des particules de couleurs différentes s'attirent ou se
// repoussent selon leurs couleurs ; des formes qui semblent vivantes en naissent. En quatre parties, sur le socle
// simu-kit :
// 1. le cœur, sans DOM ni bus (testé sous Node) : les réglages lus dans les items, la matrice des forces
//    (ForceMatrix), les particules et leurs règles (ParticleLife), les simulations mémorisées ;
// 2. les deux moteurs, de même interface : le processeur (CpuParticlesEngine, canvas 2D) et la carte graphique (GpuParticlesEngine,
//    WebGPU, calcul et dessin) ; sur téléphone, toujours le processeur ;
// 3. le contrôleur (simuParticlesController) : les particules, la lecture, les mesures, la mémorisation ;
// 4. la vue (<simu-particles>) : la zone (<simu-particles-board>), qui prend la place disponible, et, à sa droite, le
//    panneau (<simu-particles-panel>), qui ne parle qu'à travers les items et les événements ; la saisie des forces ;
//    l'aide.

// ////////////////////////////////////////////
// 1. Le cœur
// ////////////////////////////////////////////

export const RADIUS = 3 // le rayon d'une particule
export const DIAMETER = 2 * RADIUS // en deçà, deux particules se chevauchent
export const MAX_SPEED = RADIUS // la vitesse maximale, par passe
const OVERLAP = Math.sqrt(DIAMETER * DIAMETER - 4) // la distance qui compte comme un chevauchement (mesure)

/** Les couleurs des espèces : leur nom et leur teinte. */
export const PARTICLE_COLORS = [
  {name: 'Bleu', color: '#4f8cff'},
  {name: 'Vert', color: '#3ddc84'},
  {name: 'Jaune', color: '#ffd43b'},
  {name: 'Rouge', color: '#ff5c5c'},
  {name: 'Violet', color: '#c77dff'},
  {name: 'Gris', color: '#cfd8dc'},
  {name: 'Orange', color: '#ff9f43'},
  {name: 'Cyan', color: '#2ee6d6'}
]
const HUES = PARTICLE_COLORS.map(c => c.color)

/** Les items des réglages. */
export const PARTICLES_ITEMS = {
  population: 'simu-particles-population', // le nombre de particules
  colors: 'simu-particles-colors', // le nombre d'espèces (de couleurs)
  edges: 'simu-particles-edges', // 'walls' ou 'torus'
  acceleration: 'simu-particles-acceleration', // la part de la vitesse gardée à chaque passe (0,01 à 1)
  range: 'simu-particles-range', // la portée des forces
  steps: 'simu-particles-steps', // les passes par image
  forces: 'simu-particles-forces', // la matrice des forces (ForceMatrix.toString)
  inversionRate: 'simu-particles-inversion-rate', // la part des cases tirées avec une distance d'inversion (%) ; 0 : ignorées
  engine: 'simu-particles-engine' // 'gpu' ou 'cpu' (sur PC ; toujours 'cpu' sur téléphone)
}

/** Les emplacements des simulations mémorisées. */
export const SLOT_COUNT = 12
export const slotItem = slot => `simu-particles-slot-${slot}`

/** Pour chaque réglage numérique : la valeur par défaut, le minimum, le maximum, le pas. */
export const PARTICLES_LIMITS = {
  population: [800, 1, 20000, 1],
  colors: [4, 1, PARTICLE_COLORS.length, 1],
  acceleration: [0.8, 0.01, 1, 0.01],
  range: [100, DIAMETER, 200, 1],
  steps: [1, 1, 10, 1],
  inversionRate: [10, 0, 100, 5]
}

/**
 * La population maximale d'une zone : les particules occupent au plus 69 % de la surface (un peu moins que le
 * rangement le plus serré de disques).
 * @param {number} width - La largeur.
 * @param {number} height - La hauteur.
 * @returns {number} Le nombre maximal de particules.
 */
export const maxPopulation = (width, height) => Math.max(1, Math.floor(0.69 * width * height / (DIAMETER * DIAMETER) + 1e-9))

/**
 * Les réglages, lus dans les valeurs des items ; une valeur absente ou invalide prend la valeur par défaut, une valeur
 * hors limites est ramenée dedans.
 * @param {Object<string, string>} items - Les valeurs des items `PARTICLES_ITEMS`.
 * @returns {object} Les réglages : les nombres de `PARTICLES_LIMITS`, `edges`, `engine` et `forces` (le texte).
 */
export const particlesSettings = (items = {}) => {
  const settings = {}
  for (const [key, [fallback, min, max]] of Object.entries(PARTICLES_LIMITS)) {
    settings[key] = clamp(toNumber(items[PARTICLES_ITEMS[key]], fallback), min, max)
  }
  settings.population = Math.round(settings.population)
  settings.colors = Math.round(settings.colors)
  settings.steps = Math.round(settings.steps)
  settings.edges = items[PARTICLES_ITEMS.edges] === 'torus' ? 'torus' : 'walls'
  settings.engine = items[PARTICLES_ITEMS.engine] === 'cpu' ? 'cpu' : 'gpu'
  settings.forces = items[PARTICLES_ITEMS.forces] ?? ''
  return settings
}

/**
 * La matrice des forces entre espèces : pour la particule d'espèce `i` et sa voisine d'espèce `j`, la force
 * `attraction[i × n + j]` (de -1 : attirée, à 1 : repoussée) et la distance d'inversion `inversion[i × n + j]`
 * (plus près, la force change de sens ; 0 : aucune). La matrice n'est pas symétrique.
 *
 * Écrite en texte (l'item `simu-particles-forces`) : `n|forces…|inversions…`, ligne par ligne.
 */
export class ForceMatrix {
  /**
   * @param {number} colors - Le nombre d'espèces.
   */
  constructor (colors) {
    this.colors = colors
    this.attraction = new Float32Array(colors * colors)
    this.inversion = new Float32Array(colors * colors)
  }

  /**
   * Des forces tirées au hasard : de -1 à 1 (4 décimales), et une distance d'inversion de 5 à 50 pour une part des
   * cases (les autres : 0).
   * @param {Random} random - Le générateur.
   * @param {number} [rate] - La part des cases avec une distance d'inversion, en % (10 par défaut).
   * @returns {ForceMatrix} La matrice.
   */
  randomize (random, rate = 10) {
    for (let k = 0; k < this.attraction.length; k++) {
      this.attraction[k] = Math.round(random.float(-1, 1) * 10000) / 10000
      this.inversion[k] = random.int(1, 100) <= rate ? random.int(5, 50) : 0
    }
    return this
  }

  /** Le texte de la matrice. */
  toString () {
    const round = v => String(Math.round(v * 10000) / 10000)
    return [this.colors, ...Array.from(this.attraction, round), ...Array.from(this.inversion, round)].join('|')
  }

  /**
   * Lit une matrice.
   * @param {string} text - Le texte (`n|forces…|inversions…`).
   * @param {number} [colors] - Le nombre d'espèces attendu.
   * @returns {ForceMatrix|null} La matrice, ou `null` si le texte n'est pas une matrice (de `colors` espèces).
   */
  static parse (text, colors) {
    const parts = String(text ?? '').split('|')
    const n = Number.parseInt(parts[0], 10)
    if (!(n >= 1 && n <= PARTICLE_COLORS.length) || (colors !== undefined && n !== colors) || parts.length !== 1 + 2 * n * n) { return null }
    const values = parts.slice(1).map(Number)
    if (values.some(v => Number.isNaN(v))) { return null }
    const matrix = new ForceMatrix(n)
    matrix.attraction.set(values.slice(0, n * n).map(v => Math.min(1, Math.max(-1, v))))
    matrix.inversion.set(values.slice(n * n).map(v => Math.min(50, Math.max(0, v))))
    return matrix
  }
}

/**
 * Les particules et leurs règles. Une passe :
 * 1. **les forces** : chaque particule reçoit de chaque voisine, à une distance comprise entre le diamètre et la portée,
 *    une force de la matrice (moitié de sa valeur, dans l'axe des deux particules) ; plus près que la distance
 *    d'inversion, la force change de sens ;
 * 2. **le mouvement** : `v = (v + f) × accélération`, bornée à `MAX_SPEED`, puis la position avance de `v / passes`
 *    (plusieurs passes par image : des pas plus fins) ; les murs renvoient les particules, le tore les fait passer de
 *    l'autre côté ;
 * 3. **les chevauchements** : deux particules qui se recouvrent sont écartées, et échangent leur vitesse dans l'axe
 *    (choc élastique).
 *
 * Les voisines sont cherchées par une grille (`SpatialGrid`) : le calcul croît à peu près comme le nombre de
 * particules. Sur le tore, l'écart entre deux particules passe par le bord quand c'est plus court.
 */
export class ParticleLife {
  /**
   * @param {Area} area - La zone.
   */
  constructor (area) {
    this.area = area
    this.set = new ParticleSet(0)
    this.next = new Float32Array(0) // les particules après le mouvement, avant les chevauchements
    this.forces = new Float32Array(0)
    this.matrix = new ForceMatrix(1)
    this.inversion = true // les distances d'inversion comptent
    this.iterations = 0
    this.grids = {} // les grilles : forces (portée), chevauchements (diamètre)
  }

  /**
   * Une nouvelle population, tirée au hasard : positions dans la zone, vitesses nulles, espèces au hasard.
   * @param {number} count - Le nombre de particules.
   * @param {number} colors - Le nombre d'espèces.
   * @param {Random} random - Le générateur.
   */
  populate (count, colors, random) {
    const set = new ParticleSet(count)
    const {width, height} = this.area
    for (let i = 0; i < count; i++) {
      set.data[i * STRIDE] = random.float(RADIUS, Math.max(RADIUS + 1, width - RADIUS))
      set.data[i * STRIDE + 1] = random.float(RADIUS, Math.max(RADIUS + 1, height - RADIUS))
      set.kinds[i] = random.int(colors - 1)
    }
    this.set = set
    this.next = new Float32Array(count * STRIDE)
    this.forces = new Float32Array(count * 2)
    this.iterations = 0
  }

  // une grille de la zone, refaite si la zone ou la taille des cases a changé
  #grid (name, cellSize, data) {
    const {width, height, torus} = this.area
    let grid = this.grids[name]
    if (!grid || grid.width !== width || grid.height !== height || grid.wrap !== torus || grid.cellSize !== cellSize) {
      grid = new SpatialGrid({width, height, cellSize, wrap: torus})
      this.grids[name] = grid
    }
    grid.build(data, {count: this.set.count, stride: STRIDE})
    return grid
  }

  /**
   * Une passe (voir la classe).
   * @param {{acceleration: number, range: number, steps: number}} s - Les réglages.
   */
  step (s) {
    this.#forces(s.range)
    this.#move(s.acceleration, s.steps)
    this.#collide()
    this.iterations += 1
  }

  #forces (range) {
    const {set, matrix, forces} = this
    const d = set.data
    const n = matrix.colors
    const grid = this.#grid('forces', Math.max(range, DIAMETER), d)
    for (let i = 0; i < set.count; i++) {
      const row = (set.kinds[i] % n) * n
      let fx = 0
      let fy = 0
      grid.forEachNear(d[i * STRIDE], d[i * STRIDE + 1], range, (j, dx, dy, d2) => {
        const distance = Math.sqrt(d2)
        if (distance <= DIAMETER || distance >= range) { return }
        const k = row + (set.kinds[j] % n)
        let ux = -dx // de la voisine vers la particule
        let uy = -dy
        const inversion = this.inversion ? matrix.inversion[k] : 0
        if (inversion > 0) {
          ux -= ux * inversion / distance
          uy -= uy * inversion / distance
        }
        const f = matrix.attraction[k] * 0.5 / distance
        fx += f * ux
        fy += f * uy
      }, {exclude: i})
      forces[2 * i] = fx
      forces[2 * i + 1] = fy
    }
  }

  #move (acceleration, steps) {
    const {set, next, forces, area} = this
    const d = set.data
    for (let i = 0; i < set.count; i++) {
      const k = i * STRIDE
      let vx = (d[k + 2] + forces[2 * i]) * acceleration
      let vy = (d[k + 3] + forces[2 * i + 1]) * acceleration
      const speed = Math.hypot(vx, vy)
      if (speed > MAX_SPEED) {
        vx *= MAX_SPEED / speed
        vy *= MAX_SPEED / speed
      }
      next[k] = d[k] + vx / steps
      next[k + 1] = d[k + 1] + vy / steps
      next[k + 2] = vx
      next[k + 3] = vy
      area.confine(next, i, RADIUS)
    }
  }

  #collide () {
    const {set, next, area} = this
    const d = set.data
    const grid = this.#grid('collisions', DIAMETER, next)
    for (let i = 0; i < set.count; i++) {
      const k = i * STRIDE
      let x = next[k]
      let y = next[k + 1]
      let vx = next[k + 2]
      let vy = next[k + 3]
      grid.forEachNear(next[k], next[k + 1], DIAMETER, (j, dx, dy, d2) => {
        const distance = Math.sqrt(d2)
        if (distance >= DIAMETER || distance <= 0.00001) { return }
        const nx = -dx / distance // de la voisine vers la particule
        const ny = -dy / distance
        const push = (DIAMETER - distance) / 2 + 0.00001
        x += nx * push
        y += ny * push
        const a = vx * nx + vy * ny
        const b = next[j * STRIDE + 2] * nx + next[j * STRIDE + 3] * ny
        vx += nx * (b - a)
        vy += ny * (b - a)
      }, {exclude: i})
      d[k] = x
      d[k + 1] = y
      d[k + 2] = vx
      d[k + 3] = vy
      area.confine(d, i, RADIUS)
    }
  }

  /** Le nombre de particules qui en recouvrent une autre. */
  overlaps () {
    const d = this.set.data
    const grid = this.#grid('overlaps', DIAMETER, d)
    let count = 0
    for (let i = 0; i < this.set.count; i++) {
      let found = false
      grid.forEachNear(d[i * STRIDE], d[i * STRIDE + 1], OVERLAP, () => { found = true }, {exclude: i})
      if (found) { count += 1 }
    }
    return count
  }
}

/** Les réglages mémorisés avec une simulation (le moteur n'en fait pas partie : il dépend de l'appareil). */
export const SLOT_KEYS = ['population', 'colors', 'edges', 'acceleration', 'range', 'steps', 'forces']

/**
 * Le texte d'une simulation mémorisée : son nom et ses réglages, en JSON.
 * @param {string} name - Le nom.
 * @param {object} settings - Les réglages (`particlesSettings`).
 * @returns {string} Le texte de l'item.
 */
export const slotText = (name, settings) => JSON.stringify({name, ...Object.fromEntries(SLOT_KEYS.map(key => [key, settings[key]]))})

/**
 * Lit une simulation mémorisée.
 * @param {string} text - Le texte de l'item.
 * @returns {{name: string, items: {item: string, value: string}[]}|null} Son nom et les valeurs de ses items, ou
 *   `null` (emplacement vide ou illisible).
 */
export const readSlot = text => {
  if (!text) { return null }
  let slot
  try {
    slot = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof slot?.name !== 'string' || slot.name === '' || ForceMatrix.parse(slot.forces, slot.colors) === null) { return null }
  return {name: slot.name, items: SLOT_KEYS.filter(key => slot[key] !== undefined).map(key => ({item: PARTICLES_ITEMS[key], value: String(slot[key])}))}
}

// ////////////////////////////////////////////
// 2. Les moteurs
// ////////////////////////////////////////////

const BACKGROUND = '#0e1628'

/**
 * Le moteur du processeur : les passes par `ParticleLife`, le dessin des disques sur un canvas 2D net.
 *
 * L'interface des deux moteurs : `load(life)`, `setMatrix(matrix)`, `configure(settings)`, `step(count, settings)`,
 * `resize(width, height)`, `draw()`, `read()`, `overlaps()`, `release()`.
 */
export class CpuParticlesEngine {
  /**
   * @param {HTMLCanvasElement} canvas - Le canvas (neuf : un canvas ne change pas de type de contexte).
   */
  constructor (canvas) {
    this.kind = 'cpu'
    this.canvas = new SimuCanvas(canvas)
    this.life = null
  }

  load (life) { this.life = life }

  setMatrix () {}

  configure () {}

  resize (width, height) { this.canvas.resize(width, height) }

  step (count, settings) { for (let k = 0; k < count; k++) { this.life.step(settings) } }

  draw () {
    if (this.canvas.view === null || this.life === null) { return }
    this.canvas.clear(BACKGROUND)
    this.canvas.discs(this.life.set, {colors: HUES, radius: RADIUS})
  }

  async read () {}

  async overlaps () { return this.life.overlaps() }

  release () { this.life = null }
}

const CONFIG_STRUCT = /* wgsl */ `struct Config {
  size: vec2f, population: u32, colors: u32, acceleration: f32, range: f32, torus: u32, steps: u32,
}
@group(0) @binding(0) var<uniform> config: Config;

// l'écart le plus court, à travers le bord sur le tore
fn gap (d: vec2f) -> vec2f {
  if (config.torus == 1u) { return d - config.size * round(d / config.size); }
  return d;
}

// garde la particule dans la zone : de l'autre côté sur le tore, renvoyée par un mur (à son rayon du bord)
fn confine (p: ptr<function, vec2f>, v: ptr<function, vec2f>) {
  if (config.torus == 1u) {
    *p = *p - config.size * floor(*p / config.size);
    return;
  }
  let low = ${RADIUS}.0;
  let high = config.size - vec2f(low);
  if ((*p).x < low) { (*p).x = 2.0 * low - (*p).x; (*v).x = abs((*v).x); }
  else if ((*p).x > high.x) { (*p).x = 2.0 * high.x - (*p).x; (*v).x = -abs((*v).x); }
  if ((*p).y < low) { (*p).y = 2.0 * low - (*p).y; (*v).y = abs((*v).y); }
  else if ((*p).y > high.y) { (*p).y = 2.0 * high.y - (*p).y; (*v).y = -abs((*v).y); }
}`

// passes 1 et 2 : les forces de toutes les autres particules, puis le mouvement (posA → posB)
const MOVE_SHADER = /* wgsl */ `${CONFIG_STRUCT}
@group(0) @binding(1) var<storage, read> attraction: array<f32>;
@group(0) @binding(2) var<storage, read> inversion: array<f32>;
@group(0) @binding(3) var<storage, read> kinds: array<u32>;
@group(0) @binding(4) var<storage, read> posA: array<vec4f>;
@group(0) @binding(5) var<storage, read_write> posB: array<vec4f>;

@compute @workgroup_size(64)
fn main (@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= config.population) { return; }
  var p = posA[i].xy;
  let row = (kinds[i] % config.colors) * config.colors;
  var f = vec2f(0.0);
  for (var j = 0u; j < config.population; j++) {
    if (j == i) { continue; }
    var u = gap(p - posA[j].xy);
    let distance = length(u);
    if (distance > ${DIAMETER}.0 && distance < config.range) {
      let k = row + kinds[j] % config.colors;
      let inv = inversion[k];
      if (inv > 0.0) { u -= u * (inv / distance); }
      f += u * (attraction[k] * 0.5 / distance);
    }
  }
  var v = (posA[i].zw + f) * config.acceleration;
  let speed = length(v);
  if (speed > ${MAX_SPEED}.0) { v *= ${MAX_SPEED}.0 / speed; }
  p += v / f32(config.steps);
  confine(&p, &v);
  posB[i] = vec4f(p, v);
}`

// passe 3 : les chevauchements (posB → posA)
const COLLIDE_SHADER = /* wgsl */ `${CONFIG_STRUCT}
@group(0) @binding(1) var<storage, read> posB: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> posA: array<vec4f>;

@compute @workgroup_size(64)
fn main (@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= config.population) { return; }
  let origin = posB[i].xy;
  var p = origin;
  var v = posB[i].zw;
  for (var j = 0u; j < config.population; j++) {
    if (j == i) { continue; }
    let u = gap(origin - posB[j].xy);
    let distance = length(u);
    if (distance < ${DIAMETER}.0 && distance > 0.00001) {
      let n = u / distance;
      p += n * ((${DIAMETER}.0 - distance) / 2.0 + 0.00001);
      let a = dot(v, n);
      let b = dot(posB[j].zw, n);
      v += n * (b - a);
    }
  }
  confine(&p, &v);
  posA[i] = vec4f(p, v);
}`

// la mesure : les particules qui en recouvrent une autre
const OVERLAP_SHADER = /* wgsl */ `${CONFIG_STRUCT}
@group(0) @binding(1) var<storage, read> posA: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> total: atomic<u32>;

@compute @workgroup_size(64)
fn main (@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= config.population) { return; }
  for (var j = 0u; j < config.population; j++) {
    if (j != i && length(gap(posA[i].xy - posA[j].xy)) < ${OVERLAP}) {
      atomicAdd(&total, 1u);
      return;
    }
  }
}`

/**
 * Le moteur de la carte graphique (WebGPU) : les trois passes par des shaders (chaque particule regarde toutes les
 * autres : simple, et rapide sur une carte graphique), le dessin des disques sans relire les positions. Les positions
 * ne sont relues qu'à la demande (`read()` : changement de moteur, de taille, sortie de la vue).
 */
export class GpuParticlesEngine {
  /**
   * @param {HTMLCanvasElement} canvas - Le canvas (neuf).
   * @param {{device: object}} gpu - La réponse de `requestGpu()`.
   */
  constructor (canvas, {device}) {
    this.kind = 'gpu'
    this.canvas = canvas
    this.device = device
    const configured = configureCanvas(canvas, device)
    if (configured === null) { throw new Error('WebGPU : pas de contexte pour le canvas') }
    this.context = configured.context
    this.discs = new GpuDiscs(device, configured.format)
    const pipeline = (code, label) => device.createComputePipeline({
      label,
      layout: 'auto',
      compute: {module: device.createShaderModule({label, code}), entryPoint: 'main'}
    })
    this.movePipeline = pipeline(MOVE_SHADER, 'Particules : forces et mouvement')
    this.collidePipeline = pipeline(COLLIDE_SHADER, 'Particules : chevauchements')
    this.overlapPipeline = pipeline(OVERLAP_SHADER, 'Particules : mesure')
    this.config = gpuBuffer(device, {label: 'Particules : réglages', usage: ['uniform', 'copy-dst'], size: 32})
    this.counter = gpuBuffer(device, {label: 'Particules : compteur', usage: ['storage', 'copy-src', 'copy-dst'], size: 4})
    this.counterRead = gpuBuffer(device, {label: 'Particules : compteur lu', usage: ['map-read', 'copy-dst'], size: 4})
    this.buffers = null
    this.counting = false
    this.life = null
    this.width = 1
    this.height = 1
  }

  #bind (pipeline, buffers) {
    return this.device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: buffers.map((buffer, binding) => ({binding, resource: {buffer}}))
    })
  }

  #destroyBuffers () {
    if (this.buffers === null) { return }
    for (const buffer of Object.values(this.buffers)) { buffer.destroy() }
    this.buffers = null
  }

  /** Copie les particules et la matrice dans la carte graphique. */
  load (life) {
    this.life = life
    const {set, matrix} = life
    this.#destroyBuffers()
    const usage = ['storage', 'copy-src', 'copy-dst']
    this.buffers = {
      posA: gpuBuffer(this.device, {label: 'Particules A', usage, data: set.data}),
      posB: gpuBuffer(this.device, {label: 'Particules B', usage, size: set.data.byteLength}),
      kinds: gpuBuffer(this.device, {label: 'Particules : espèces', usage: ['storage'], data: set.kinds}),
      attraction: gpuBuffer(this.device, {label: 'Particules : forces', usage: ['storage', 'copy-dst'], size: 64 * 4}),
      inversion: gpuBuffer(this.device, {label: 'Particules : inversions', usage: ['storage', 'copy-dst'], size: 64 * 4})
    }
    const b = this.buffers
    this.moveGroup = this.#bind(this.movePipeline, [this.config, b.attraction, b.inversion, b.kinds, b.posA, b.posB])
    this.collideGroup = this.#bind(this.collidePipeline, [this.config, b.posB, b.posA])
    this.overlapGroup = this.#bind(this.overlapPipeline, [this.config, b.posA, this.counter])
    this.setMatrix(matrix)
  }

  setMatrix (matrix) {
    if (this.buffers === null) { return }
    this.device.queue.writeBuffer(this.buffers.attraction, 0, matrix.attraction)
    this.device.queue.writeBuffer(this.buffers.inversion, 0, this.life.inversion ? matrix.inversion : new Float32Array(matrix.inversion.length))
    this.colors = matrix.colors
  }

  /** Les réglages en direct, la taille de la zone. */
  configure (s) {
    if (this.life === null) { return }
    const data = new ArrayBuffer(32)
    const f = new Float32Array(data)
    const u = new Uint32Array(data)
    f[0] = this.life.area.width
    f[1] = this.life.area.height
    u[2] = this.life.set.count
    u[3] = this.colors ?? this.life.matrix.colors
    f[4] = s.acceleration
    f[5] = s.range
    u[6] = this.life.area.torus ? 1 : 0
    u[7] = s.steps
    this.device.queue.writeBuffer(this.config, 0, data)
    this.discs.configure(this.life.area.width, this.life.area.height, RADIUS, HUES)
  }

  resize (width, height) {
    const ratio = Math.min(3, Math.max(1, globalThis.devicePixelRatio ?? 1))
    this.canvas.width = Math.max(1, Math.round(width * ratio))
    this.canvas.height = Math.max(1, Math.round(height * ratio))
    this.canvas.style.width = '100%'
    this.canvas.style.height = '100%'
  }

  step (count) {
    if (this.buffers === null || this.life.set.count === 0) { return }
    const groups = Math.ceil(this.life.set.count / 64)
    const encoder = this.device.createCommandEncoder()
    for (let k = 0; k < count; k++) {
      for (const [pipeline, group] of [[this.movePipeline, this.moveGroup], [this.collidePipeline, this.collideGroup]]) {
        const pass = encoder.beginComputePass()
        pass.setPipeline(pipeline)
        pass.setBindGroup(0, group)
        pass.dispatchWorkgroups(groups)
        pass.end()
      }
    }
    this.device.queue.submit([encoder.finish()])
    this.life.iterations += count
  }

  draw () {
    if (this.buffers === null) { return }
    const n = Number.parseInt(BACKGROUND.slice(1), 16)
    const encoder = this.device.createCommandEncoder()
    const pass = encoder.beginRenderPass({
      colorAttachments: [{
        view: this.context.getCurrentTexture().createView(),
        loadOp: 'clear',
        clearValue: {r: (n >> 16 & 255) / 255, g: (n >> 8 & 255) / 255, b: (n & 255) / 255, a: 1},
        storeOp: 'store'
      }]
    })
    this.discs.draw(pass, this.buffers.posA, this.buffers.kinds, this.life.set.count)
    pass.end()
    this.device.queue.submit([encoder.finish()])
  }

  /** Relit les positions et les vitesses dans les particules du cœur. */
  async read () {
    if (this.buffers === null) { return }
    const data = this.life.set.data
    const staging = this.device.createBuffer({label: 'Particules : lecture', size: data.byteLength, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST})
    const encoder = this.device.createCommandEncoder()
    encoder.copyBufferToBuffer(this.buffers.posA, 0, staging, 0, data.byteLength)
    this.device.queue.submit([encoder.finish()])
    await staging.mapAsync(GPUMapMode.READ)
    data.set(new Float32Array(staging.getMappedRange()))
    staging.unmap()
    staging.destroy()
  }

  /** Le nombre de chevauchements (`null` : une mesure est déjà en cours, ou le moteur est libéré). */
  async overlaps () {
    if (this.counting || this.buffers === null || this.life.set.count === 0) { return null }
    this.counting = true
    try {
      this.device.queue.writeBuffer(this.counter, 0, new Uint32Array(1))
      const encoder = this.device.createCommandEncoder()
      const pass = encoder.beginComputePass()
      pass.setPipeline(this.overlapPipeline)
      pass.setBindGroup(0, this.overlapGroup)
      pass.dispatchWorkgroups(Math.ceil(this.life.set.count / 64))
      pass.end()
      encoder.copyBufferToBuffer(this.counter, 0, this.counterRead, 0, 4)
      this.device.queue.submit([encoder.finish()])
      await this.counterRead.mapAsync(GPUMapMode.READ)
      const total = new Uint32Array(this.counterRead.getMappedRange())[0]
      this.counterRead.unmap()
      return total
    } catch {
      return null
    } finally {
      this.counting = false
    }
  }

  /** Libère les tampons (le device est partagé : il n'est pas détruit). */
  release () {
    this.#destroyBuffers()
    for (const buffer of [this.config, this.counter, this.counterRead]) { buffer.destroy() }
    this.discs.release()
    this.context.unconfigure?.()
    this.life = null
  }
}

// ////////////////////////////////////////////
// 3. Le contrôleur
// ////////////////////////////////////////////

const MEASURE_DELAY = 1000 // l'intervalle entre deux mesures des chevauchements (ms)

/**
 * Le contrôleur de la vie des particules : les particules (`life`), les réglages (`settings`, lus dans les items), la
 * lecture ; le moteur, fourni par la zone (`attachEngine`). Créé à l'import du module : la simulation survit quand on
 * quitte la vue (la lecture s'arrête).
 *
 * Les réglages en direct (accélération, portée, passes, bords, forces) s'appliquent à la simulation en cours ; la
 * population et le nombre d'espèces la relancent. Un nouveau nombre d'espèces tire une nouvelle matrice.
 *
 * | Événement reçu | Effet |
 * | --- | --- |
 * | `simuParticlesPlay`, `simuParticlesPause` | lance, arrête la simulation |
 * | `simuParticlesStep` | une image (et arrête la simulation) |
 * | `simuParticlesNew` | de nouvelles positions de départ, mêmes réglages |
 * | `simuParticlesRandomForces` | une nouvelle matrice des forces, tirée au hasard |
 * | `simuParticlesLoad {value}` | charge la simulation mémorisée de l'emplacement `value` |
 * | `simuParticlesSave {slot, name}` | mémorise les réglages dans l'emplacement `slot`, sous le nom `name` |
 * | `simuParticlesClear {slot}` | vide l'emplacement `slot` |
 *
 * @fires simuParticlesState - `{playing, count, max, iterations, overlaps, fps, compute, draw, engine, gpuError}`.
 * @fires simuParticlesDraw - Les particules ont changé sans pas de simulation : à redessiner.
 * @fires simuParticlesRebuild - Le moteur a changé : la zone refait son moteur.
 */
export class SimuParticlesController extends WController {
  constructor () {
    super()
    this.random = new Random()
    this.items = {}
    this.settings = particlesSettings()
    this.area = new Area(800, 500, this.settings.edges)
    this.life = new ParticleLife(this.area)
    this.engine = null
    this.gpuError = null
    this.playing = false
    this.started = false
    this.overlapCount = null
    this.meter = new FrameMeter()
    this.listen(['simuParticlesPlay', 'simuParticlesPause', 'simuParticlesStep', 'simuParticlesNew', 'simuParticlesRandomForces',
      'simuParticlesLoad', 'simuParticlesSave', 'simuParticlesClear'])
    this.observeItems([...Object.values(PARTICLES_ITEMS), ...Array.from({length: SLOT_COUNT}, (_, k) => slotItem(k + 1))])
  }

  itemsChanged (items) {
    this.items = {...items}
    const old = this.settings
    const s = particlesSettings(items)
    this.settings = s
    this.area.edges = s.edges
    this.life.inversion = s.inversionRate > 0
    if (old.engine !== s.engine && this.started) { this.emit('simuParticlesRebuild', {}) }
    if (!this.started) { return }
    if (old.population !== s.population || old.colors !== s.colors) {
      this.#populate()
      return
    }
    if (old.forces !== s.forces) {
      this.#matrix()
    } else if ((old.inversionRate > 0) !== (s.inversionRate > 0)) {
      this.engine?.setMatrix(this.life.matrix)
    }
    this.engine?.configure(this.settings)
    this.announce()
  }

  // la matrice de l'item ; une nouvelle, tirée au hasard, si elle manque ou n'a pas le bon nombre d'espèces
  #matrix () {
    const matrix = ForceMatrix.parse(this.settings.forces, this.settings.colors)
    if (matrix === null) {
      this.#randomForces()
      return
    }
    this.life.matrix = matrix
    this.engine?.setMatrix(matrix)
    this.engine?.configure(this.settings)
  }

  #randomForces () {
    const matrix = new ForceMatrix(this.settings.colors).randomize(this.random, this.settings.inversionRate)
    this.life.matrix = matrix
    this.engine?.setMatrix(matrix)
    this.engine?.configure(this.settings)
    this.settings.forces = matrix.toString()
    this.setItem(PARTICLES_ITEMS.forces, this.settings.forces)
  }

  /** La population retenue : celle des réglages, bornée par la taille de la zone. */
  get count () { return Math.min(this.settings.population, maxPopulation(this.area.width, this.area.height)) }

  #populate () {
    this.life.populate(this.count, this.settings.colors, this.random)
    this.#matrix()
    this.started = true
    this.overlapCount = null
    this.engine?.load(this.life)
    this.engine?.configure(this.settings)
    this.emit('simuParticlesDraw', {})
    this.announce()
  }

  /** Le moteurs choisi : toujours le processeur sur téléphone. */
  wantedEngine () { return displayMode === 'phone' ? 'cpu' : this.settings.engine }

  /**
   * La taille de la zone (celle du canvas) : les particules gardent leurs positions, en proportion ; la première fois,
   * une population est tirée et la simulation lancée.
   */
  resize (width, height) {
    const {area, life} = this
    if (this.started) { life.set.scale(width / area.width, height / area.height) }
    area.width = width
    area.height = height
    if (!this.started) {
      this.#populate()
      this.playing = true
    } else if (this.engine !== null) {
      this.engine.load(life)
      this.engine.configure(this.settings)
    }
  }

  /** Le moteur de la zone, et la raison de ne pas utiliser la carte graphique. */
  attachEngine (engine, gpuError) {
    this.engine = engine
    this.gpuError = gpuError
    if (this.started) {
      engine.load(this.life)
      engine.configure(this.settings)
    }
    this.announce()
  }

  detachEngine () {
    this.engine = null
    this.stop()
  }

  stop () {
    this.playing = false
    this.meter.reset()
  }

  simuParticlesPlayDispatched () {
    this.playing = true
    this.meter.reset()
    this.announce()
  }

  simuParticlesPauseDispatched () {
    this.stop()
    this.announce()
  }

  simuParticlesStepDispatched () {
    this.stop()
    this.engine?.step(this.settings.steps, this.settings)
    this.emit('simuParticlesDraw', {})
    this.announce()
  }

  simuParticlesNewDispatched () { this.#populate() }

  simuParticlesRandomForcesDispatched () {
    this.#randomForces()
    this.announce()
  }

  simuParticlesLoadDispatched ({value}) {
    const slot = readSlot(this.items[slotItem(value)])
    if (slot === null) { return }
    const merged = {...this.items}
    for (const {item, value} of slot.items) { merged[item] = value }
    this.setItems(slot.items)
    this.itemsChanged(merged) // tout de suite, sans attendre l'annonce des items
    this.#populate() // un nouveau départ, même si les réglages n'ont pas changé
  }

  simuParticlesSaveDispatched ({slot, name}) {
    const n = Number(slot)
    const label = String(name ?? '').trim()
    if (!(n >= 1 && n <= SLOT_COUNT) || label === '') { return }
    this.setItem(slotItem(n), slotText(label, this.settings))
  }

  simuParticlesClearDispatched ({slot}) {
    const n = Number(slot)
    if (n >= 1 && n <= SLOT_COUNT) { this.setItem(slotItem(n), '') }
  }

  /** Les chevauchements mesurés. */
  measured (count) {
    this.overlapCount = count
    this.announce()
  }

  /** Annonce l'état. */
  announce () {
    const {fps, compute, draw} = this.meter.result
    this.emit('simuParticlesState', {
      playing: this.playing,
      count: this.life.set.count,
      max: maxPopulation(this.area.width, this.area.height),
      iterations: this.life.iterations,
      overlaps: this.overlapCount,
      fps: this.playing ? fps : null,
      compute: this.playing ? compute : null,
      draw: this.playing ? draw : null,
      engine: this.engine?.kind ?? null,
      gpuError: this.gpuError
    })
  }
}
export const simuParticlesController = new SimuParticlesController()

// ////////////////////////////////////////////
// 4. La vue
// ////////////////////////////////////////////

const GPU_REASONS = {
  unsupported: 'navigateur sans WebGPU',
  adapter: 'aucune carte graphique accessible au navigateur',
  device: 'carte graphique refusée par le navigateur'
}

css(/* css */ `
simu-particles { display: block; }
simu-particles-board { display: block; min-width: 0; }
simu-particles-board .sp-stage { height: max(22rem, calc(100dvh - 10.5rem)); border-radius: .3rem; overflow: hidden;
  box-shadow: var(--rc-elevation-1); background: ${BACKGROUND}; }
[display-mode="phone"] simu-particles-board .sp-stage { height: min(70dvh, 110vw); }
simu-particles-board canvas { display: block; }

/* la matrice des forces : une case par couple d'espèces, rouge pour l'attraction, bleu pour la répulsion */
simu-particles-panel .sp-matrix, #simu-particles-forces .sp-matrix { border-collapse: separate; border-spacing: 2px; margin: 0 auto; }
simu-particles-panel .sp-matrix td { width: 1.85rem; height: 1.6rem; padding: 0; border-radius: .25rem; text-align: center;
  font-size: .68rem; font-variant-numeric: tabular-nums; color: var(--rc-text-strong); line-height: 1; }
simu-particles-panel .sp-matrix td small { display: block; font-size: .58rem; color: var(--rc-text-muted); }
.sp-matrix th { padding: 0; }
.sp-dot { display: inline-block; width: .8rem; height: .8rem; border-radius: 50%; vertical-align: middle; }
simu-particles-panel [name="engine-note"] { color: var(--rc-warning); }
.sp-save { display: flex; flex-direction: column; gap: .5rem; padding: .6rem .8rem; width: 17rem; }
.sp-save .simu-buttons { display: flex; flex-wrap: wrap; gap: .4rem; }
.sp-save .simu-note { margin: 0; font-size: .85rem; color: var(--rc-warning); }
.sp-save .simu-field { display: flex; flex-direction: column; gap: .2rem; }
.sp-save .simu-field > span { color: var(--rc-text-muted); }

/* la saisie des forces */
#simu-particles-forces > dialog { width: min(52rem, calc(100vw - 2rem)); }
#simu-particles-forces .sp-forces { max-height: min(34rem, 70vh); overflow: auto; }
#simu-particles-forces .sp-matrix td { padding: .15rem; }
#simu-particles-forces .sp-cell { display: flex; flex-direction: column; gap: .15rem; width: 5.6rem; }
#simu-particles-forces .sp-cell rc-input { width: 100%; }
#simu-particles-forces .simu-note { margin: .5rem 0 0; font-size: .85rem; color: var(--rc-text-muted); }
`, {name: 'simu-particles'})

/**
 * La zone : le canvas, à la taille de la place disponible (net : autant de points que l'écran), le moteur (carte
 * graphique si demandée et disponible, processeur sinon), l'animation, la mesure des chevauchements.
 * @listens simuParticlesRebuild - Refaire le moteur.
 * @listens simuParticlesDraw - Redessiner.
 * @listens simuParticlesState - La lecture : l'animation tourne.
 */
export class SimuParticlesBoard extends WComponent {
  attach () {
    this.innerHTML(/* html */ '<div class="sp-stage"></div>')
    this.elStage = this.element.querySelector('.sp-stage')
    this.engine = null
    this.token = 0 // la dernière construction : une construction dépassée s'arrête
    this.animated = false
    this.measuredAt = 0
    this.computeTime = 0
    this.width = 0
    this.height = 0
    this.resizeObserver = new ResizeObserver(() => this.#fit())
    this.resizeObserver.observe(this.elStage)
    this.listen(['simuParticlesRebuild', 'simuParticlesDraw', 'simuParticlesState'])
    this.#build()
  }

  detach () {
    this.token += 1
    this.resizeObserver.disconnect()
    const engine = this.engine
    this.engine = null
    simuParticlesController.detachEngine()
    simuParticlesController.announce()
    if (engine !== null) { this.#release(engine) }
    this.elStage = null
  }

  // relit les particules de la carte graphique, puis libère le moteur
  async #release (engine) {
    try {
      await engine.read()
    } catch (error) {
      console.error('Particules : lecture de la carte graphique', error)
    }
    engine.release()
  }

  async #build () {
    const token = ++this.token
    const controller = simuParticlesController
    const old = this.engine
    this.engine = null
    if (old !== null) {
      const playing = controller.playing
      controller.detachEngine()
      controller.playing = playing
      await this.#release(old)
    }
    let kind = controller.wantedEngine()
    let gpu = null
    let error = null
    if (kind === 'gpu') {
      gpu = await requestGpu()
      if (gpu.error !== null) {
        error = gpu.error
        kind = 'cpu'
      }
    }
    if (token !== this.token || this.elStage === null) { return }
    const fresh = () => {
      const canvas = document.createElement('canvas') // un canvas ne change pas de type de contexte
      this.elStage.replaceChildren(canvas)
      return canvas
    }
    let engine
    try {
      engine = kind === 'gpu' ? new GpuParticlesEngine(fresh(), gpu) : new CpuParticlesEngine(fresh())
    } catch (failure) {
      console.error('Particules : moteur de la carte graphique', failure)
      error = 'device'
      engine = new CpuParticlesEngine(fresh())
    }
    this.engine = engine
    this.width = 0
    this.#fit()
    controller.attachEngine(engine, error)
    this.#animate()
  }

  // le canvas, et la zone des particules, prennent la taille de la place disponible
  async #fit () {
    const engine = this.engine
    if (engine === null || this.elStage === null) { return }
    const width = Math.floor(this.elStage.clientWidth)
    const height = Math.floor(this.elStage.clientHeight)
    if (width === 0 || height === 0 || (width === this.width && height === this.height)) { return }
    this.width = width
    this.height = height
    const controller = simuParticlesController
    if (engine.kind === 'gpu' && controller.started) { await engine.read() }
    if (this.engine !== engine) { return }
    engine.resize(width, height)
    controller.resize(width, height)
    this.#animate()
  }

  #animate () {
    if (!this.animated && this.engine !== null) {
      this.animated = true
      this.setAnimationFrame('frameUpdate', 'frameRender')
    }
  }

  simuParticlesRebuildDispatched () { this.#build() }

  simuParticlesDrawDispatched () {
    this.measuredAt = 0
    this.#animate()
  }

  simuParticlesStateDispatched ({playing}) { if (playing) { this.#animate() } }

  frameUpdate () {
    const controller = simuParticlesController
    if (!controller.playing || this.engine === null || !controller.started) { return }
    const start = performance.now()
    this.engine.step(controller.settings.steps, controller.settings)
    this.computeTime = performance.now() - start
  }

  frameRender (time) {
    const controller = simuParticlesController
    const engine = this.engine
    if (engine === null) { return }
    const start = performance.now()
    engine.draw()
    const drawTime = performance.now() - start
    if (time - this.measuredAt >= MEASURE_DELAY) {
      this.measuredAt = time
      engine.overlaps().then(count => { if (count !== null && this.engine === engine) { controller.measured(count) } })
    }
    if (controller.playing && controller.meter.frame(time, this.computeTime, drawTime)) { controller.announce() }
    if (!controller.playing) {
      this.animated = false
      this.unsetAnimationFrame()
    }
  }
}
WComponent.define('simu-particles-board', SimuParticlesBoard)

// la matrice en damier : une case colorée par couple d'espèces, la force et l'inversion
const matrixHtml = (matrix, inversion) => {
  const n = matrix.colors
  const dot = k => `<span class="sp-dot" style="background: ${HUES[k]}" title="${PARTICLE_COLORS[k].name}"></span>`
  let html = `<thead><tr><th></th>${Array.from({length: n}, (_, j) => `<th>${dot(j)}</th>`).join('')}</tr></thead><tbody>`
  for (let i = 0; i < n; i++) {
    html += `<tr><th>${dot(i)}</th>`
    for (let j = 0; j < n; j++) {
      const v = Math.round(matrix.attraction[i * n + j] * 100) / 100 || 0 // pas de « -0 »
      const inv = inversion ? matrix.inversion[i * n + j] : 0
      const color = v < 0 ? '255, 92, 92' : '79, 140, 255'
      const title = `${PARTICLE_COLORS[i].name} ${v < 0 ? 'attiré par' : 'repoussé par'} ${PARTICLE_COLORS[j].name} : ${formatNumber(v, {locale: 'fr-FR', decimals: 2})}${inv > 0 ? `, inversion à ${inv}` : ''}`
      html += `<td style="background: rgba(${color}, ${(0.15 + 0.75 * Math.abs(v)).toFixed(2)})" title="${title}">${formatNumber(Math.round(v * 10) / 10 || 0, {locale: 'fr-FR', decimals: 1})}${inv > 0 ? `<small>/${inv}</small>` : ''}</td>`
    }
    html += '</tr>'
  }
  return html + '</tbody>'
}

/**
 * Le panneau, à droite de la zone (dessous sur téléphone) : les commandes, les simulations mémorisées, les réglages en
 * direct, la matrice des forces (et sa saisie), le monde, les mesures. Il ne connaît la simulation que par les items et
 * les événements.
 * @fires simuParticlesPlay - Lance la simulation.
 * @fires simuParticlesPause - Arrête la simulation.
 * @fires simuParticlesStep - Une image (et arrête la simulation).
 * @fires simuParticlesNew - De nouvelles positions de départ, mêmes réglages.
 * @fires simuParticlesRandomForces - Une nouvelle matrice des forces, tirée au hasard.
 * @fires simuParticlesLoad - `{value}` : l'emplacement choisi.
 * @fires simuParticlesSave - `{slot, name}`.
 * @fires simuParticlesClear - `{slot}`.
 * @listens simuParticlesState - Les mesures, la lecture, le moteur.
 * @item {in/out} simu-particles-* - Les réglages (`PARTICLES_ITEMS`) et les emplacements mémorisés (`simu-particles-slot-1` à `-12`).
 */
export class SimuParticlesPanel extends WComponent {
  attach () {
    const slider = (key, label, unit = '') => {
      const [initial, min, max, step] = PARTICLES_LIMITS[key]
      return `<label class="simu-row"><span>${label}</span><rc-slider data-item="${PARTICLES_ITEMS[key]}" min="${min}" max="${max}" step="${step}" value="${initial}" unit="${unit}" label="${label}"></rc-slider></label>`
    }
    this.innerHTML(/* html */ `
      ${commandsHtml('simuParticles', '<rc-text-button data-event="simuParticlesRandomForces" title="Une nouvelle matrice des forces, tirée au hasard (mêmes particules)"><rc-icon icon="cog"></rc-icon>Forces au hasard</rc-text-button>')}
      <section>
        <h3>Simulations mémorisées</h3>
        <rc-select name="load" data-event="simuParticlesLoad" none="Charger une simulation…"></rc-select>
        <rc-dropdown name="save" label="Mémoriser…" title="Mémorise les réglages actuels sous un nom">
          <div class="sp-save">
            <label class="simu-field"><span>Emplacement</span><rc-select name="save-slot" data-event="simuParticlesSlotPicked"></rc-select></label>
            <label class="simu-field"><span>Nom</span><rc-input name="save-name" placeholder="Nom de la simulation" maxlength="40"></rc-input></label>
            <p class="simu-note" name="save-warning"></p>
            <div class="simu-buttons">
              <rc-text-button data-event="simuParticlesSaveAsk" data-close>Enregistrer</rc-text-button>
              <rc-text-button name="clear-slot" data-event="simuParticlesClearAsk" data-close>Vider l'emplacement</rc-text-button>
            </div>
          </div>
        </rc-dropdown>
      </section>
      <section>
        <h3>Réglages</h3>
        ${slider('acceleration', 'Accélération')}
        ${slider('range', 'Portée')}
        ${slider('steps', 'Passes / image')}
      </section>
      <section>
        <h3>Forces</h3>
        <table class="sp-matrix" name="matrix"></table>
        ${slider('inversionRate', 'Inversions', ' %')}
        <rc-text-button data-event="simuParticlesEditForces" title="Saisir les forces et les distances d'inversion"><rc-icon icon="pencil"></rc-icon>Modifier…</rc-text-button>
      </section>
      <section>
        <h3>Monde</h3>
        ${slider('population', 'Population')}
        ${slider('colors', 'Couleurs')}
        <label class="simu-row"><span>Bords</span>
          <rc-select data-item="${PARTICLES_ITEMS.edges}" value="walls" options="Murs#walls|Tore#torus"></rc-select></label>
        <label class="simu-row" name="engine-field"><span>Calcul</span>
          <rc-select data-item="${PARTICLES_ITEMS.engine}" value="gpu" options="GPU#gpu|CPU#cpu" title="Le calcul : sur la carte graphique (GPU) ou sur le processeur (CPU)"></rc-select></label>
      </section>
      <section>
        <h3>Mesures</h3>
        <div class="simu-line"><span>Particules</span><span name="count"></span></div>
        <div class="simu-line"><span>Images par seconde</span><span name="fps"></span></div>
        <div class="simu-line"><span>Itérations</span><span name="iterations"></span></div>
        <div class="simu-line"><span>Chevauchements</span><span name="overlaps"></span></div>
        <div class="simu-line" name="time-line"><span>Calcul · dessin (ms)</span><span name="time"></span></div>
        <div class="simu-line"><span>Moteur</span><span name="engine"></span></div>
        <p class="simu-note" name="engine-note" hidden></p>
      </section>`)
    const element = this.element
    const q = selector => element.querySelector(selector)
    this.elPlay = q('[name="play"]')
    this.elPause = q('[name="pause"]')
    this.elLoad = q('[name="load"]')
    this.elSaveSlot = q('[name="save-slot"]')
    this.elSaveName = q('[name="save-name"]')
    this.elSaveWarning = q('[name="save-warning"]')
    this.elClearSlot = q('[name="clear-slot"]')
    this.elMatrix = q('[name="matrix"]')
    this.elEngineField = q('[name="engine-field"]')
    this.elEngineNote = q('[name="engine-note"]')
    this.elTimeLine = q('[name="time-line"]')
    this.fields = Object.fromEntries(['count', 'fps', 'iterations', 'overlaps', 'time', 'engine'].map(name => [name, q(`.simu-line [name="${name}"]`)]))
    this.elEngineField.hidden = displayMode === 'phone'
    this.slots = new Array(SLOT_COUNT).fill(null)
    this.forces = ''
    this.elDialog = null
    this.observeItems([PARTICLES_ITEMS.forces, PARTICLES_ITEMS.inversionRate, ...Array.from({length: SLOT_COUNT}, (_, k) => slotItem(k + 1))])
    this.listen(['simuParticlesState', 'simuParticlesLoad', 'simuParticlesSlotPicked', 'simuParticlesSaveAsk', 'simuParticlesClearAsk',
      'simuParticlesEditForces', 'simuParticlesApplyForces'])
    simuParticlesController.announce()
  }

  itemsChanged (items) {
    this.forces = items[PARTICLES_ITEMS.forces] ?? ''
    const matrix = ForceMatrix.parse(this.forces)
    this.elementInnerHTML(this.elMatrix, matrix === null ? '' : matrixHtml(matrix, particlesSettings(items).inversionRate > 0))
    this.slots = Array.from({length: SLOT_COUNT}, (_, k) => readSlot(items[slotItem(k + 1)]))
    this.elLoad._component.options = this.slots.flatMap((slot, k) => slot === null ? [] : [{label: slot.name, value: String(k + 1)}])
    this.elSaveSlot._component.options = this.slots.map((slot, k) => ({label: `${k + 1}. ${slot === null ? '(vide)' : slot.name}`, value: String(k + 1)}))
    if (this.elSaveSlot._component.value === '' || this.elSaveSlot._component.value === undefined) {
      const empty = this.slots.findIndex(slot => slot === null)
      this.elSaveSlot._component.value = String(empty < 0 ? 1 : empty + 1)
    }
    this.simuParticlesSlotPickedDispatched()
  }

  // le choix dans la liste est une action, pas un état : la liste revient à « Charger une simulation… »
  simuParticlesLoadDispatched () { queueMicrotask(() => { this.elLoad._component.value = '' }) }

  // l'emplacement choisi : son nom, et l'avertissement s'il est occupé
  simuParticlesSlotPickedDispatched () {
    const slot = this.slots[Number(this.elSaveSlot._component.value) - 1] ?? null
    this.elSaveWarning.textContent = slot === null ? '' : `Remplacera « ${slot.name} ».`
    this.elSaveWarning.hidden = slot === null
    this.elClearSlot.toggleAttribute('disabled', slot === null)
    if (slot !== null && this.elSaveName._component.value === '') { this.elSaveName._component.value = slot.name }
  }

  simuParticlesSaveAskDispatched () {
    const name = String(this.elSaveName._component.value ?? '').trim()
    if (name === '') { return }
    this.emit('simuParticlesSave', {slot: this.elSaveSlot._component.value, name})
    this.elSaveName._component.value = ''
  }

  simuParticlesClearAskDispatched () {
    this.emit('simuParticlesClear', {slot: this.elSaveSlot._component.value})
    this.elSaveName._component.value = ''
  }

  // la saisie des forces : une case par couple d'espèces, la force (de -1 à 1) et la distance d'inversion (0 à 50)
  simuParticlesEditForcesDispatched () {
    const matrix = ForceMatrix.parse(this.forces)
    if (matrix === null) { return }
    if (this.elDialog === null) {
      const holder = document.createElement('div')
      this.elementInnerHTML(holder, /* html */ `
        <rc-dialog id="simu-particles-forces" label="Forces entre les espèces" closedby="any">
          <div class="sp-forces"><table class="sp-matrix"></table></div>
          <p class="simu-note">Ligne : la particule qui subit la force ; colonne : sa voisine. En haut, la force : négative, la particule est attirée ; positive, repoussée. En bas, la distance d'inversion : plus près, la force change de sens (0 : aucune).</p>
          <footer>
            <rc-text-button data-close="cancel">Annuler</rc-text-button>
            <rc-text-button data-event="simuParticlesApplyForces" data-close="ok" default>Appliquer</rc-text-button>
          </footer>
        </rc-dialog>`)
      this.elDialog = holder.firstElementChild
      this.element.append(this.elDialog)
    }
    const n = matrix.colors
    const dot = k => `<span class="sp-dot" style="background: ${HUES[k]}" title="${PARTICLE_COLORS[k].name}"></span>`
    let html = `<thead><tr><th></th>${Array.from({length: n}, (_, j) => `<th>${dot(j)}</th>`).join('')}</tr></thead><tbody>`
    for (let i = 0; i < n; i++) {
      html += `<tr><th>${dot(i)}</th>`
      for (let j = 0; j < n; j++) {
        const k = i * n + j
        html += `<td><div class="sp-cell"><rc-input type="number" name="f${k}" min="-1" max="1" step="0.01" value="${Math.round(matrix.attraction[k] * 10000) / 10000}"></rc-input>` +
          `<rc-input type="number" name="i${k}" min="0" max="50" step="1" value="${matrix.inversion[k]}"></rc-input></div></td>`
      }
      html += '</tr>'
    }
    this.elementInnerHTML(this.elDialog.querySelector('.sp-matrix'), html + '</tbody>')
    this.dialogColors = n
    this.elDialog.setAttribute('open', '')
  }

  simuParticlesApplyForcesDispatched () {
    const n = this.dialogColors
    const matrix = new ForceMatrix(n)
    for (let k = 0; k < n * n; k++) {
      const force = Number.parseFloat(this.elDialog.querySelector(`[name="f${k}"]`)._component.value)
      const inversion = Number.parseFloat(this.elDialog.querySelector(`[name="i${k}"]`)._component.value)
      matrix.attraction[k] = Number.isNaN(force) ? 0 : Math.min(1, Math.max(-1, force))
      matrix.inversion[k] = Number.isNaN(inversion) ? 0 : Math.min(50, Math.max(0, Math.round(inversion)))
    }
    this.setItem(PARTICLES_ITEMS.forces, matrix.toString())
  }

  simuParticlesStateDispatched ({playing, count, max, iterations, overlaps, fps, compute, draw, engine, gpuError}) {
    this.elPlay.hidden = playing
    this.elPause.hidden = !playing
    const f = this.fields
    f.count.textContent = formatNumber(count, {locale: 'fr-FR', decimals: 0}) + (count >= max ? ' (maximum pour cette taille)' : '')
    f.fps.textContent = fps === null || fps === 0 ? '—' : formatNumber(fps, {locale: 'fr-FR', decimals: 0})
    f.iterations.textContent = formatNumber(iterations, {locale: 'fr-FR', decimals: 0})
    f.overlaps.textContent = overlaps === null ? '—' : formatNumber(overlaps, {locale: 'fr-FR', decimals: 0})
    this.elTimeLine.hidden = engine !== 'cpu'
    f.time.textContent = compute === null ? '—' : `${formatNumber(compute, {locale: 'fr-FR', decimals: 1})} · ${formatNumber(draw, {locale: 'fr-FR', decimals: 1})}`
    f.engine.textContent = engine === null ? '—' : engine === 'gpu' ? 'carte graphique' : 'processeur'
    const note = engine === 'cpu' && gpuError !== null && displayMode !== 'phone'
      ? `Carte graphique non utilisée : ${GPU_REASONS[gpuError] ?? gpuError}.`
      : ''
    this.elEngineNote.textContent = note
    this.elEngineNote.hidden = note === ''
  }
}
WComponent.define('simu-particles-panel', SimuParticlesPanel)

// l'aide : deux onglets (principe, mode d'emploi)
const HELP_PRINCIPLE = `
### Des particules qui semblent vivantes

Chaque particule a une **espèce**, montrée par sa couleur. Entre deux espèces, une **force** dit si la première est
attirée (force négative) ou repoussée (force positive) par la seconde, et avec quelle intensité. Ces forces ne sont
**pas réciproques** : un bleu peut être attiré par un vert pendant que le vert fuit le bleu. Le bleu poursuit alors le
vert, et le couple avance tout seul : un mouvement qu'aucune loi de la physique ordinaire ne permet, puisque l'action
n'y est plus égale à la réaction.

Avec quelques espèces et quelques centaines de particules, des formes apparaissent : des membranes, des noyaux, des
cellules qui se déplacent, se divisent ou se dévorent, des chaînes, des tourbillons. Rien de tout cela n'est écrit
dans les règles : c'est un **comportement émergent**.

### Les règles

À chaque passe, chaque particule :

1. reçoit la force de chacune de ses voisines, à une distance comprise entre le diamètre d'une particule et la
   **portée** ; si ce couple d'espèces a une **distance d'inversion**, la force change de sens plus près que cette
   distance (une attraction devient une répulsion, ce qui crée des distances préférées) ;
2. ajoute cette force à sa vitesse, que l'**accélération** multiplie ensuite (en dessous de 1, elle freine), sans
   dépasser 3 pixels par passe ;
3. ne recouvre pas ses voisines : deux particules qui se chevauchent sont écartées, comme deux billes qui se heurtent.

### Les origines

L'artiste et chercheur **Jeffrey Ventrella** a montré vers 2016 ses *Clusters* : des particules d'espèces différentes,
reliées par des forces asymétriques, d'où naissent des entités ambiguës. Il y voit l'inspiration de *Particle Life*,
commencée par **Tom Mohr** en 2018, qui en simplifie les règles. Depuis, de nombreuses versions, dont celle-ci,
reprennent ce principe d'une matrice d'attractions entre couleurs.
`

const HELP_GUIDE = `
### Les commandes

- **Lecture** / **Pause** : lance ou arrête la simulation.
- **Pas** : une seule image (la simulation s'arrête).
- **Nouvelle** : de nouvelles positions de départ, tirées au hasard, **avec les mêmes réglages** : les mêmes formes
  finissent en général par réapparaître.
- **Forces au hasard** : une nouvelle matrice des forces, tirée au hasard, **avec les mêmes particules** : un autre
  monde.

### Les simulations mémorisées

Douze emplacements gardent des réglages sous un nom : la population, les couleurs, les bords, l'accélération, la
portée, les passes et la matrice des forces (pas le moteur, qui dépend de l'appareil, ni la part des
inversions).

- **Charger une simulation…** : la liste des simulations mémorisées. Un choix reprend ses réglages et tire de
  nouvelles positions de départ.
- **Mémoriser…** : choisissez un emplacement, donnez un nom, puis **Enregistrer**. Un emplacement occupé est
  signalé : l'enregistrement le remplace. **Vider l'emplacement** l'efface.

### Les réglages

Ils s'appliquent à la simulation en cours.

- **Accélération** : la part de la vitesse gardée à chaque passe. Près de 1, les particules filent et les formes
  bougent beaucoup ; plus bas, elles freinent et les formes se figent.
- **Portée** : au-delà, deux particules s'ignorent. Une grande portée donne de grandes formes, mais un calcul plus
  long.
- **Passes / image** : plusieurs passes par image, chacune d'un pas plus fin : une simulation plus fidèle, et des
  chevauchements moins nombreux, au prix du calcul.

### Les forces

Le damier montre la matrice : la **ligne** est la particule qui subit la force, la **colonne** sa voisine. En rouge,
une attraction ; en bleu, une répulsion ; plus la couleur est franche, plus la force est grande. Un petit nombre sous
la valeur est la distance d'inversion. **Forces au hasard** tire les forces (de -1 à 1) de toutes les cases, et une
distance d'inversion (de 5 à 50) pour une part des cases : **Inversions**, de 0 à 100 %. À 0 %, les distances
d'inversion sont ignorées, sans être effacées : on compare les deux mondes d'un geste. **Modifier…** ouvre la saisie :
la force et la distance d'inversion (de 0, aucune, à 50) de chaque case.

### Le monde

- **Population** et **Couleurs** : une nouvelle population est tirée quand elles changent ; un nouveau nombre de
  couleurs tire aussi une nouvelle matrice. La population est bornée par la taille de la zone (les particules n'en
  couvrent pas plus de 69 %).
- **Bords** : avec des **murs**, les particules rebondissent ; sur le **tore**, elles sortent d'un côté et rentrent
  de l'autre.
- **Calcul** (sur PC) : la **carte graphique** calcule toutes les particules en même temps et les dessine sans les
  relire ; le **processeur** cherche les voisines par une grille. Sur téléphone, le calcul se fait toujours sur le
  processeur ; sur PC, quand la carte graphique n'est pas disponible, le panneau dit pourquoi.

### Les mesures

- **Itérations** : les passes depuis le départ.
- **Chevauchements** : les particules qui en recouvrent une autre, mesurées chaque seconde ; elles diminuent avec
  plus de passes par image.
- **Calcul · dessin** : le temps de chaque image sur le processeur, en millisecondes.
`

const KEYS = [{key: 'F1', action: {event: 'gameHelp'}}]

/**
 * La vie des particules (chemin `#…/plf`, mode `particles`) : l'en-tête, la zone et, à sa droite (dessous sur
 * téléphone), le panneau. L'aide (action `gameHelp` de l'en-tête, ou `F1`) : deux onglets, le principe et le mode
 * d'emploi.
 * @listens gameHelp - Ouvre l'aide.
 */
export class SimuParticles extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="plf" label="Vie des particules" actions="gameHelp"></view-title>
        <div class="simu-body">
          <simu-particles-board></simu-particles-board>
          <simu-particles-panel class="simu-panel"></simu-particles-panel>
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
        <rc-dialog class="simu-help-dialog" label="Vie des particules : aide" closedby="any">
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
WComponent.define('simu-particles', SimuParticles)
