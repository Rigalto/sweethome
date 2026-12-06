/* global GPUBufferUsage, GPUMapMode */
import {WComponent, WController, css, displayMode, keyboard, markdownToHtml} from 'ricochet/ricochet.mjs'
import {Random, requestGpu, gpuBuffer, configureCanvas, formatNumber, toInteger} from 'ricochet/ricochet-utils.mjs'
import '/components/view-components/view-shared.mjs'

// Le jeu de la vie de Conway (brique 'gol', mode 'conway'). En quatre parties :
// 1. le cœur, sans DOM ni bus (testé sous Node) : la grille torique (LifeGrid), les motifs (format RLE), les tailles,
//    les réglages lus dans les items ;
// 2. les deux moteurs, de même interface : le processeur (CpuConwayEngine, canvas 2D) et la carte graphique (GpuConwayEngine,
//    WebGPU) ; sur téléphone, toujours le processeur ;
// 3. le contrôleur (simuConwayController) : la grille de référence, les commandes, les mesures ;
// 4. la vue (<simu-conway>) : la zone de jeu (<simu-conway-board>) et, à sa droite, le panneau
//    (<simu-conway-panel>), qui ne parle qu'à travers les items et les événements ; l'aide.

// ////////////////////////////////////////////
// 1. Le cœur
// ////////////////////////////////////////////

/**
 * La grille du jeu de la vie : `width` × `height` cellules (1 vivante, 0 morte), torique (le bord droit touche le
 * bord gauche, le haut touche le bas). Règle B3/S23 : une cellule morte à exactement 3 voisines vivantes naît ; une
 * cellule vivante à 2 ou 3 voisines vivantes survit ; les autres meurent ou restent mortes.
 *
 * ```javascript
 * const grid = new LifeGrid(64, 64)
 * grid.place(PATTERNS.glider, 10, 10)
 * grid.step(4)
 * grid.population // 5
 * ```
 */
export class LifeGrid {
  /**
   * @param {number} width - Le nombre de colonnes.
   * @param {number} height - Le nombre de lignes.
   */
  constructor (width, height) {
    this.width = width
    this.height = height
    this.cells = new Uint8Array(width * height) // ligne par ligne
    this.next = new Uint8Array(width * height)
    this.population = 0
  }

  /** L'indice d'une cellule ; les coordonnées hors de la grille sont ramenées dedans (tore). */
  index (x, y) {
    const w = this.width
    const h = this.height
    return (((y % h) + h) % h) * w + (((x % w) + w) % w)
  }

  /** L'état d'une cellule (0 ou 1). */
  get (x, y) { return this.cells[this.index(x, y)] }

  /** Fixe l'état d'une cellule. */
  set (x, y, alive) { this.setIndex(this.index(x, y), alive ? 1 : 0) }

  /** Fixe l'état de la cellule d'indice `index` (2 : l'inverse). */
  setIndex (index, value) {
    const old = this.cells[index]
    const now = value === 2 ? 1 - old : value
    this.cells[index] = now
    this.population += now - old
  }

  /** Inverse une cellule. */
  toggle (x, y) { this.setIndex(this.index(x, y), 2) }

  /** Toutes les cellules mortes. */
  clear () {
    this.cells.fill(0)
    this.population = 0
  }

  /**
   * Une population tirée au hasard.
   * @param {number} rate - La part des cellules vivantes, de 0 à 1.
   * @param {Random} random - Le générateur.
   */
  randomize (rate, random) {
    let population = 0
    for (let i = 0; i < this.cells.length; i++) {
      const alive = random.float() < rate ? 1 : 0
      this.cells[i] = alive
      population += alive
    }
    this.population = population
  }

  /** Recompte les cellules vivantes (après un chargement). */
  count () {
    let population = 0
    for (const cell of this.cells) { population += cell }
    this.population = population
    return population
  }

  /**
   * Les cellules d'un motif, centré par défaut (les cellules déjà vivantes le restent).
   * @param {{width: number, height: number, cells: number[][]}} pattern - Le motif.
   * @param {number} [x] - La colonne de son coin haut gauche.
   * @param {number} [y] - Sa ligne.
   * @returns {number[]} Les indices des cellules du motif.
   */
  patternIndexes (pattern, x = Math.floor((this.width - pattern.width) / 2), y = Math.floor((this.height - pattern.height) / 2)) {
    return pattern.cells.map(([dx, dy]) => this.index(x + dx, y + dy))
  }

  /** Pose un motif (voir `patternIndexes`). */
  place (pattern, x, y) {
    for (const index of this.patternIndexes(pattern, x, y)) { this.setIndex(index, 1) }
  }

  /**
   * Avance de `count` générations.
   * @param {number} [count] - Le nombre de générations.
   */
  step (count = 1) {
    const w = this.width
    const h = this.height
    for (let s = 0; s < count; s++) {
      const a = this.cells
      const b = this.next
      let population = 0
      for (let y = 0; y < h; y++) {
        const up = (y === 0 ? h - 1 : y - 1) * w
        const row = y * w
        const down = (y === h - 1 ? 0 : y + 1) * w
        for (let x = 0; x < w; x++) {
          const l = x === 0 ? w - 1 : x - 1
          const r = x === w - 1 ? 0 : x + 1
          const n = a[up + l] + a[up + x] + a[up + r] + a[row + l] + a[row + r] + a[down + l] + a[down + x] + a[down + r]
          const alive = n === 3 || (n === 2 && a[row + x] === 1) ? 1 : 0
          b[row + x] = alive
          population += alive
        }
      }
      this.cells = b
      this.next = a
      this.population = population
    }
  }
}

/**
 * Lit un motif au format RLE (celui des collections de motifs : `b` cellule morte, `o` vivante, `$` fin de ligne,
 * un nombre devant répète, `!` termine).
 * @param {string} rle - Le motif, sans l'en-tête `x = …, y = …`.
 * @returns {{width: number, height: number, cells: number[][]}} Sa taille et ses cellules vivantes `[x, y]`.
 */
export const parseRle = rle => {
  const cells = []
  let x = 0
  let y = 0
  let count = ''
  for (const ch of rle.replace(/\s/g, '')) {
    if (ch >= '0' && ch <= '9') {
      count += ch
      continue
    }
    const n = count === '' ? 1 : Number(count)
    count = ''
    if (ch === '!') { break }
    if (ch === '$') {
      y += n
      x = 0
    } else if (ch === 'o') {
      for (let k = 0; k < n; k++) { cells.push([x + k, y]) }
      x += n
    } else {
      x += n // 'b', ou tout autre état : mort
    }
  }
  const width = cells.reduce((max, [cx]) => Math.max(max, cx + 1), 0)
  const height = cells.reduce((max, [, cy]) => Math.max(max, cy + 1), 0)
  return {width, height, cells}
}

const PATTERN_LIST = [
  ['block', 'Structures stables', 'Bloc', '2o$2o!'],
  ['beehive', 'Structures stables', 'Ruche', 'b2o$o2bo$b2o!'],
  ['loaf', 'Structures stables', 'Pain', 'b2o$o2bo$bobo$2bo!'],
  ['blinker', 'Oscillateurs', 'Clignotant (période 2)', '3o!'],
  ['toad', 'Oscillateurs', 'Crapaud (période 2)', 'b3o$3o!'],
  ['beacon', 'Oscillateurs', 'Phare (période 2)', '2o$2o$2b2o$2b2o!'],
  ['pulsar', 'Oscillateurs', 'Pulsar (période 3)', '2b3o3b3o2$o4bobo4bo$o4bobo4bo$o4bobo4bo$2b3o3b3o2$2b3o3b3o$o4bobo4bo$o4bobo4bo$o4bobo4bo2$2b3o3b3o!'],
  ['pentadecathlon', 'Oscillateurs', 'Pentadécathlon (période 15)', '2bo4bo$2ob4ob2o$2bo4bo!'],
  ['glider', 'Vaisseaux', 'Planeur', 'bo$2bo$3o!'],
  ['lwss', 'Vaisseaux', 'Vaisseau léger', 'bo2bo$o$o3bo$4o!'],
  ['gosper', 'Canons', 'Canon à planeurs de Gosper', '24bo$22bobo$12b2o6b2o12b2o$11bo3bo4b2o12b2o$2o8bo5bo3b2o$2o8bo3bob2o4bobo$10bo5bo7bo$11bo3bo$12b2o!'],
  ['rpentomino', 'Mathusalems', 'R-pentomino', 'b2o$2o$bo!'],
  ['acorn', 'Mathusalems', 'Gland', 'bo$3bo$2o2b3o!'],
  ['diehard', 'Mathusalems', 'Diehard (meurt en 130 générations)', '6bo$2o$bo3b3o!']
]

/** Les motifs : pour chacun, son nom, son groupe, sa taille et ses cellules. */
export const PATTERNS = Object.fromEntries(PATTERN_LIST.map(([key, group, label, rle]) => [key, {key, group, label, ...parseRle(rle)}]))

/** Les tailles : `rows x columns` ; les deux dernières sur la carte graphique seulement. */
export const CONWAY_SIZES = [
  {value: '16x16', width: 16, height: 16},
  {value: '32x32', width: 32, height: 32},
  {value: '64x64', width: 64, height: 64},
  {value: '128x128', width: 128, height: 128},
  {value: '256x256', width: 256, height: 256},
  {value: '64x128', width: 128, height: 64},
  {value: '128x256', width: 256, height: 128},
  {value: '256x512', width: 512, height: 256, gpu: true},
  {value: '512x512', width: 512, height: 512, gpu: true}
]

/** Les vitesses, en générations par seconde. */
export const CONWAY_SPEEDS = [1, 2, 5, 10, 30, 60, 120, 300, 600]

/** Les items des réglages. */
export const CONWAY_ITEMS = {
  size: 'simu-conway-size', // la taille (CONWAY_SIZES)
  rate: 'simu-conway-rate', // le remplissage d'une nouvelle population, en %
  speed: 'simu-conway-speed', // les générations par seconde
  engine: 'simu-conway-engine', // 'gpu' ou 'cpu' (sur PC ; toujours 'cpu' sur téléphone)
  pattern: 'simu-conway-pattern' // le motif choisi
}

export const RATE_LIMITS = [35, 5, 95] // défaut, minimum, maximum

/**
 * Les réglages, lus dans les valeurs des items ; une valeur absente ou inconnue prend la valeur par défaut.
 * @param {Object<string, string>} items - Les valeurs des items `CONWAY_ITEMS`.
 * @returns {{size: object, rate: number, speed: number, engine: string, pattern: object}} Les réglages (`rate` : de
 *   0 à 1).
 */
export const conwaySettings = (items = {}) => {
  const size = CONWAY_SIZES.find(s => s.value === items[CONWAY_ITEMS.size]) ?? CONWAY_SIZES[2]
  const [fallback, min, max] = RATE_LIMITS
  const speed = Number(items[CONWAY_ITEMS.speed])
  return {
    size,
    rate: toInteger(items[CONWAY_ITEMS.rate], {fallback, min, max}) / 100,
    speed: CONWAY_SPEEDS.includes(speed) ? speed : 30,
    engine: items[CONWAY_ITEMS.engine] === 'cpu' ? 'cpu' : 'gpu',
    pattern: PATTERNS[items[CONWAY_ITEMS.pattern]] ?? PATTERNS.glider
  }
}

/**
 * La taille retenue pour un moteur : celle des réglages, ou 64 × 64 quand elle est réservée à la carte graphique.
 * @param {object} size - La taille des réglages.
 * @param {string} engine - Le moteur : 'cpu' ou 'gpu'.
 * @returns {object} La taille.
 */
export const sizeForEngine = (size, engine) => size.gpu && engine !== 'gpu' ? CONWAY_SIZES[2] : size

// les couleurs : cellules claires sur un fond sombre, dans les deux thèmes
const ALIVE = [125, 220, 255]
const DEAD = [14, 22, 40]

// la taille d'une cellule dans l'image (en pixels de l'image, au plus 1024 de côté) ; un pixel d'écart dès 4 pixels
const cellPixels = (width, height) => Math.max(1, Math.floor(1024 / Math.max(width, height)))

// ////////////////////////////////////////////
// 2. Les moteurs
// ////////////////////////////////////////////

// une couleur en entier 32 bits d'ImageData (octets R, G, B, A en mémoire : petit-boutiste)
const rgba32 = ([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0

/**
 * Le moteur du processeur : le calcul par la grille de référence (`LifeGrid`), le dessin dans un canvas 2D (une
 * image de cellules de `k` pixels, agrandie par le CSS sans lissage).
 *
 * L'interface des deux moteurs : `load(grid)`, `step(n)`, `edit(edits)`, `draw()`, `count()`, `read()`, `release()`.
 */
export class CpuConwayEngine {
  /**
   * @param {HTMLCanvasElement} canvas - Le canvas (neuf : un canvas ne change pas de type de contexte).
   */
  constructor (canvas) {
    this.kind = 'cpu'
    this.canvas = canvas
    this.ctx = canvas.getContext('2d', {alpha: false})
    this.grid = null
  }

  /** Travaille directement sur la grille de référence. */
  load (grid) {
    this.grid = grid
    const k = cellPixels(grid.width, grid.height)
    this.k = k
    this.canvas.width = grid.width * k
    this.canvas.height = grid.height * k
    this.image = this.ctx.createImageData(this.canvas.width, this.canvas.height)
    this.pixels = new Uint32Array(this.image.data.buffer)
  }

  step (count) { this.grid.step(count) }

  /** Des modifications `[indice, valeur]` (valeur 2 : l'inverse). */
  edit (edits) { for (const [index, value] of edits) { this.grid.setIndex(index, value) } }

  draw () {
    const {grid, k, pixels} = this
    const w = grid.width
    const lineWidth = w * k
    const side = k >= 4 ? k - 1 : k
    const cells = grid.cells
    const alive = rgba32(ALIVE)
    pixels.fill(rgba32(DEAD))
    for (let y = 0; y < grid.height; y++) {
      const row = y * w
      for (let x = 0; x < w; x++) {
        if (cells[row + x] === 1) {
          const start = y * k * lineWidth + x * k
          for (let dy = 0; dy < side; dy++) {
            const line = start + dy * lineWidth
            pixels.fill(alive, line, line + side)
          }
        }
      }
    }
    this.ctx.putImageData(this.image, 0, 0)
  }

  async count () { return this.grid.population }

  async read () { return this.grid.cells }

  release () { this.grid = null }
}

const rgb = color => color.map(v => (v / 255).toFixed(4)).join(', ')
const WORKGROUP = 8

const GRID_STRUCT = /* wgsl */ `struct Grid { size: vec2u, scale: f32, }
@group(0) @binding(0) var<uniform> grid: Grid;`

// une génération : chaque cellule compte ses huit voisines (le tore : + taille avant le modulo, en entiers positifs)
const COMPUTE_SHADER = /* wgsl */ `${GRID_STRUCT}
@group(0) @binding(1) var<storage, read> cellsIn: array<u32>;
@group(0) @binding(2) var<storage, read_write> cellsOut: array<u32>;

fn cell (x: u32, y: u32) -> u32 {
  return cellsIn[(y % grid.size.y) * grid.size.x + (x % grid.size.x)];
}

@compute @workgroup_size(${WORKGROUP}, ${WORKGROUP})
fn main (@builtin(global_invocation_id) id: vec3u) {
  let w = grid.size.x;
  let h = grid.size.y;
  if (id.x >= w || id.y >= h) { return; }
  let l = id.x + w - 1u;
  let r = id.x + 1u;
  let u = id.y + h - 1u;
  let d = id.y + 1u;
  let n = cell(l, u) + cell(id.x, u) + cell(r, u) + cell(l, id.y) + cell(r, id.y) + cell(l, d) + cell(id.x, d) + cell(r, d);
  let i = id.y * w + id.x;
  var next = 0u;
  if (n == 3u || (n == 2u && cellsIn[i] == 1u)) { next = 1u; }
  cellsOut[i] = next;
}`

// le dessin : un carré par cellule (instance), réduit à rien pour une cellule morte ; ligne 0 en haut
const RENDER_SHADER = /* wgsl */ `${GRID_STRUCT}
@group(0) @binding(1) var<storage, read> cells: array<u32>;

@vertex
fn vertexMain (@location(0) corner: vec2f, @builtin(instance_index) i: u32) -> @builtin(position) vec4f {
  let size = vec2f(grid.size);
  let c = vec2f(f32(i % grid.size.x), f32(i / grid.size.x));
  let p = (c + 0.5 + corner * 0.5 * grid.scale * f32(cells[i])) / size;
  return vec4f(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
}

@fragment
fn fragmentMain () -> @location(0) vec4f {
  return vec4f(${rgb(ALIVE)}, 1.0);
}`

// des modifications [indice, valeur] (valeur 2 : l'inverse), dans l'ordre de la file du GPU
const EDIT_SHADER = /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> cells: array<u32>;
@group(0) @binding(1) var<storage, read> edits: array<vec2u>;

@compute @workgroup_size(64)
fn main (@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= arrayLength(&edits)) { return; }
  let e = edits[id.x];
  if (e.y == 2u) { cells[e.x] = 1u - cells[e.x]; } else { cells[e.x] = e.y; }
}`

// la population : un compteur atomique
const COUNT_SHADER = /* wgsl */ `
@group(0) @binding(0) var<storage, read> cells: array<u32>;
@group(0) @binding(1) var<storage, read_write> total: atomic<u32>;

@compute @workgroup_size(64)
fn main (@builtin(global_invocation_id) id: vec3u) {
  if (id.x < arrayLength(&cells) && cells[id.x] == 1u) { atomicAdd(&total, 1u); }
}`

/**
 * Le moteur de la carte graphique (WebGPU) : deux tampons de cellules, l'un lu, l'autre écrit, échangés à chaque
 * génération ; le dessin, les modifications et le comptage de la population par des shaders. La grille de référence
 * n'est mise à jour qu'à la demande (`read()`).
 */
export class GpuConwayEngine {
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
    const pipeline = (code, label) => device.createComputePipeline({
      label,
      layout: 'auto',
      compute: {module: device.createShaderModule({label, code}), entryPoint: 'main'}
    })
    this.computePipeline = pipeline(COMPUTE_SHADER, 'Conway : génération')
    this.editPipeline = pipeline(EDIT_SHADER, 'Conway : modifications')
    this.countPipeline = pipeline(COUNT_SHADER, 'Conway : population')
    const renderModule = device.createShaderModule({label: 'Conway : dessin', code: RENDER_SHADER})
    this.renderPipeline = device.createRenderPipeline({
      label: 'Conway : dessin',
      layout: 'auto',
      vertex: {
        module: renderModule,
        entryPoint: 'vertexMain',
        buffers: [{arrayStride: 8, attributes: [{format: 'float32x2', offset: 0, shaderLocation: 0}]}]
      },
      fragment: {module: renderModule, entryPoint: 'fragmentMain', targets: [{format: configured.format}]}
    })
    this.vertices = gpuBuffer(device, {
      label: 'Conway : carré',
      usage: ['vertex'],
      data: new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1])
    })
    this.uniform = gpuBuffer(device, {label: 'Conway : grille', usage: ['uniform', 'copy-dst'], size: 16})
    this.counter = gpuBuffer(device, {label: 'Conway : compteur', usage: ['storage', 'copy-src', 'copy-dst'], size: 4})
    this.counterRead = gpuBuffer(device, {label: 'Conway : compteur lu', usage: ['map-read', 'copy-dst'], size: 4})
    this.cells = []
    this.width = 0
    this.height = 0
    this.current = 0 // le tampon qui porte la génération en cours
    this.counting = false
  }

  #bind (pipeline, buffers) {
    return this.device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: buffers.map((buffer, binding) => ({binding, resource: {buffer}}))
    })
  }

  // les tampons et les groupes d'une taille
  #resize (width, height) {
    for (const buffer of this.cells) { buffer.destroy() }
    this.width = width
    this.height = height
    const size = width * height * 4
    this.cells = [0, 1].map(k => gpuBuffer(this.device, {label: `Conway : cellules ${k}`, usage: ['storage', 'copy-src', 'copy-dst'], size}))
    const [a, b] = this.cells
    this.computeGroups = [this.#bind(this.computePipeline, [this.uniform, a, b]), this.#bind(this.computePipeline, [this.uniform, b, a])]
    this.renderGroups = [this.#bind(this.renderPipeline, [this.uniform, a]), this.#bind(this.renderPipeline, [this.uniform, b])]
    this.countGroups = [this.#bind(this.countPipeline, [a, this.counter]), this.#bind(this.countPipeline, [b, this.counter])]
    const k = cellPixels(width, height)
    this.canvas.width = width * k
    this.canvas.height = height * k
    const uniform = new ArrayBuffer(16)
    new Uint32Array(uniform, 0, 2).set([width, height])
    new Float32Array(uniform, 8, 1)[0] = k >= 4 ? (k - 1) / k : 1
    this.device.queue.writeBuffer(this.uniform, 0, uniform)
  }

  /** Copie la grille dans la carte graphique. */
  load (grid) {
    if (grid.width !== this.width || grid.height !== this.height) { this.#resize(grid.width, grid.height) }
    this.current = 0
    this.device.queue.writeBuffer(this.cells[0], 0, Uint32Array.from(grid.cells))
  }

  step (count) {
    const encoder = this.device.createCommandEncoder()
    const x = Math.ceil(this.width / WORKGROUP)
    const y = Math.ceil(this.height / WORKGROUP)
    for (let k = 0; k < count; k++) {
      const pass = encoder.beginComputePass()
      pass.setPipeline(this.computePipeline)
      pass.setBindGroup(0, this.computeGroups[this.current])
      pass.dispatchWorkgroups(x, y)
      pass.end()
      this.current = 1 - this.current
    }
    this.device.queue.submit([encoder.finish()])
  }

  edit (edits) {
    if (edits.length === 0) { return }
    const list = gpuBuffer(this.device, {label: 'Conway : modifications', usage: ['storage'], data: Uint32Array.from(edits.flat())})
    const encoder = this.device.createCommandEncoder()
    const pass = encoder.beginComputePass()
    pass.setPipeline(this.editPipeline)
    pass.setBindGroup(0, this.#bind(this.editPipeline, [this.cells[this.current], list]))
    pass.dispatchWorkgroups(Math.ceil(edits.length / 64))
    pass.end()
    this.device.queue.submit([encoder.finish()])
    this.device.queue.onSubmittedWorkDone().then(() => list.destroy())
  }

  draw () {
    const encoder = this.device.createCommandEncoder()
    const [r, g, b] = DEAD.map(v => v / 255)
    const pass = encoder.beginRenderPass({
      colorAttachments: [{
        view: this.context.getCurrentTexture().createView(),
        loadOp: 'clear',
        clearValue: {r, g, b, a: 1},
        storeOp: 'store'
      }]
    })
    pass.setPipeline(this.renderPipeline)
    pass.setVertexBuffer(0, this.vertices)
    pass.setBindGroup(0, this.renderGroups[this.current])
    pass.draw(6, this.width * this.height)
    pass.end()
    this.device.queue.submit([encoder.finish()])
  }

  /** La population (`null` : un comptage est déjà en cours, ou le moteur est libéré). */
  async count () {
    if (this.counting || this.cells.length === 0) { return null }
    this.counting = true
    try {
      this.device.queue.writeBuffer(this.counter, 0, new Uint32Array(1))
      const encoder = this.device.createCommandEncoder()
      const pass = encoder.beginComputePass()
      pass.setPipeline(this.countPipeline)
      pass.setBindGroup(0, this.countGroups[this.current])
      pass.dispatchWorkgroups(Math.ceil(this.width * this.height / 64))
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

  /** Les cellules de la génération en cours (pour la grille de référence). */
  async read () {
    const size = this.width * this.height * 4
    const staging = this.device.createBuffer({label: 'Conway : lecture', size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST})
    const encoder = this.device.createCommandEncoder()
    encoder.copyBufferToBuffer(this.cells[this.current], 0, staging, 0, size)
    this.device.queue.submit([encoder.finish()])
    await staging.mapAsync(GPUMapMode.READ)
    const cells = Uint8Array.from(new Uint32Array(staging.getMappedRange()))
    staging.unmap()
    staging.destroy()
    return cells
  }

  /** Libère les tampons (le device est partagé : il n'est pas détruit). */
  release () {
    for (const buffer of [...this.cells, this.vertices, this.uniform, this.counter, this.counterRead]) { buffer.destroy() }
    this.cells = []
    this.context.unconfigure?.()
  }
}

// ////////////////////////////////////////////
// 3. Le contrôleur
// ////////////////////////////////////////////

const ANNOUNCE_DELAY = 200 // l'intervalle minimum entre deux annonces de l'état, en millisecondes

/**
 * Le contrôleur du jeu de la vie : la grille de référence (`grid`), les réglages (`settings`, lus dans les items),
 * la génération, la lecture ; le moteur, fourni par la zone de jeu (`attachEngine`). Créé à l'import du module : la
 * grille survit quand on quitte la vue (la lecture s'arrête).
 *
 * | Événement reçu | Effet |
 * | --- | --- |
 * | `simuConwayPlay`, `simuConwayPause` | lance, arrête la lecture |
 * | `simuConwayStep` | une génération (et arrête la lecture) |
 * | `simuConwayNew` | une nouvelle population, tirée au hasard (item `simu-conway-rate`) |
 * | `simuConwayClear` | toutes les cellules mortes |
 * | `simuConwayPlace` | pose le motif choisi (item `simu-conway-pattern`) au centre |
 * | `simuConwayToggle {x, y}` | inverse une cellule |
 *
 * @fires simuConwayState - `{playing, generation, population, speed, time, engine, gpuError, width, height}` :
 *   l'état, au plus cinq fois par seconde (`speed` : générations par seconde mesurées ; `time` : millisecondes de
 *   calcul par image, sur le processeur ; `gpuError` : pourquoi la carte graphique n'est pas utilisée).
 * @fires simuConwayDraw - La grille a changé : à redessiner.
 * @fires simuConwayRebuild - La taille ou le moteur a changé : la zone de jeu refait son moteur.
 */
export class SimuConwayController extends WController {
  constructor () {
    super()
    this.random = new Random()
    this.settings = conwaySettings()
    this.grid = null
    this.engine = null
    this.engineKind = 'cpu'
    this.gpuError = null
    this.gpuPopulation = 0
    this.playing = false
    this.generation = 0
    this.time = null
    this.speed = 0
    this.measure = {start: 0, generation: 0}
    this.announced = 0
    this.ready = false
    this.listen(['simuConwayPlay', 'simuConwayPause', 'simuConwayStep', 'simuConwayNew', 'simuConwayClear',
      'simuConwayPlace', 'simuConwayToggle'])
    this.observeItems(Object.values(CONWAY_ITEMS))
  }

  itemsChanged (items) {
    const old = this.settings
    this.settings = conwaySettings(items)
    if (this.ready && (old.size !== this.settings.size || old.engine !== this.settings.engine)) {
      this.emit('simuConwayRebuild', {})
    }
    this.ready = true
  }

  /** Le moteur demandé : toujours le processeur sur téléphone. */
  wantedEngine () { return displayMode === 'phone' ? 'cpu' : this.settings.engine }

  /** La grille pour un moteur : celle en cours, ou une nouvelle (tirée au hasard) si la taille change. */
  gridFor (kind) {
    const size = sizeForEngine(this.settings.size, kind)
    if (this.grid === null || this.grid.width !== size.width || this.grid.height !== size.height) {
      this.grid = new LifeGrid(size.width, size.height)
      this.grid.randomize(this.settings.rate, this.random)
      this.generation = 0
    }
    return this.grid
  }

  /** Le moteur de la zone de jeu, et la raison de ne pas utiliser la carte graphique. */
  attachEngine (engine, gpuError) {
    this.engine = engine
    this.engineKind = engine.kind
    this.gpuError = gpuError
    this.gpuPopulation = this.grid.population
    this.announce(true)
  }

  detachEngine () {
    this.engine = null
    this.playing = false
  }

  /** La population : celle de la grille, ou le dernier comptage de la carte graphique. */
  get population () { return this.engine?.kind === 'gpu' ? this.gpuPopulation : this.grid?.population ?? 0 }

  /**
   * Avance de `count` générations.
   * @param {number} count - Le nombre de générations.
   * @param {number|null} [time] - Le temps de calcul, en millisecondes (processeur).
   */
  advance (count, time = null) {
    if (count <= 0) { return }
    if (this.engine === null) { this.grid.step(count) } else { this.engine.step(count) }
    this.generation += count
    if (time !== null) { this.time = time }
  }

  #changed () {
    this.emit('simuConwayDraw', {})
    this.announce(true)
  }

  #edit (edits) {
    if (this.engine === null) {
      for (const [index, value] of edits) { this.grid.setIndex(index, value) }
    } else {
      this.engine.edit(edits)
    }
    this.#changed()
  }

  #reload () {
    this.generation = 0
    this.engine?.load(this.grid)
    this.gpuPopulation = this.grid.population
    this.#changed()
  }

  simuConwayPlayDispatched () {
    if (this.engine === null) { return }
    this.playing = true
    this.measure = {start: performance.now(), generation: this.generation}
    this.announce(true)
  }

  simuConwayPauseDispatched () {
    this.playing = false
    this.speed = 0
    this.announce(true)
  }

  simuConwayStepDispatched () {
    if (this.grid === null) { return }
    this.playing = false
    this.speed = 0
    this.advance(1)
    this.#changed()
  }

  simuConwayNewDispatched () {
    if (this.grid === null) { return }
    this.grid.randomize(this.settings.rate, this.random)
    this.#reload()
  }

  simuConwayClearDispatched () {
    if (this.grid === null) { return }
    this.grid.clear()
    this.#reload()
  }

  simuConwayPlaceDispatched () {
    if (this.grid === null) { return }
    this.#edit(this.grid.patternIndexes(this.settings.pattern).map(index => [index, 1]))
  }

  simuConwayToggleDispatched ({x, y}) {
    if (this.grid === null) { return }
    this.#edit([[this.grid.index(Number(x), Number(y)), 2]])
  }

  /** La population comptée par la carte graphique. */
  gpuCounted (population) {
    this.gpuPopulation = population
    this.announce()
  }

  /**
   * Annonce l'état, au plus cinq fois par seconde (toujours avec `force`).
   * @param {boolean} [force] - Sans attendre.
   */
  announce (force = false) {
    const now = performance.now()
    if (!force && now - this.announced < ANNOUNCE_DELAY) { return }
    this.announced = now
    if (this.playing && now - this.measure.start >= 1000) {
      this.speed = (this.generation - this.measure.generation) * 1000 / (now - this.measure.start)
      this.measure = {start: now, generation: this.generation}
    }
    this.emit('simuConwayState', {
      playing: this.playing,
      generation: this.generation,
      population: this.population,
      speed: this.speed,
      time: this.engine?.kind === 'cpu' ? this.time : null,
      engine: this.engine?.kind ?? null,
      gpuError: this.gpuError,
      width: this.grid?.width ?? 0,
      height: this.grid?.height ?? 0
    })
  }
}
export const simuConwayController = new SimuConwayController()

// ////////////////////////////////////////////
// 4. La vue
// ////////////////////////////////////////////

const CPU_BUDGET = 8 // le temps de calcul maximum par image, en millisecondes (processeur)
const GPU_MAX_STEPS = 64 // les générations maximum par image (carte graphique)
const COUNT_DELAY = 400 // l'intervalle entre deux comptages de la population par la carte graphique (ms)

const GPU_REASONS = {
  unsupported: 'navigateur sans WebGPU',
  adapter: 'aucune carte graphique accessible au navigateur',
  device: 'carte graphique refusée par le navigateur'
}

const sizeLabel = size => `${size.height} × ${size.width}`

css(/* css */ `
simu-conway { display: block; }
simu-conway [hidden] { display: none !important; }
simu-conway .sc-body { display: grid; grid-template-columns: minmax(0, 1fr) 19rem; align-items: start; gap: .8rem;
  padding: .8rem;
  background: light-dark(oklch(99.5% .006 var(--rc-hue)), oklch(17% .02 var(--rc-hue))); } /* plus clair que les panneaux (plus sombre la nuit) */
[display-mode="phone"] simu-conway .sc-body { grid-template-columns: minmax(0, 1fr); padding: .5rem .3rem; gap: .6rem; }

/* la zone de jeu : l'image garde ses proportions, dans la largeur et la hauteur disponibles */
simu-conway-board { display: flex; justify-content: center; min-width: 0; }
simu-conway-board .sc-stage { display: flex; justify-content: center; max-width: 100%; }
simu-conway-board canvas { display: block; width: auto; height: auto; max-width: 100%; max-height: calc(100dvh - 11rem);
  image-rendering: pixelated; border-radius: .3rem; box-shadow: var(--rc-elevation-1); cursor: crosshair;
  touch-action: manipulation; }
[display-mode="phone"] simu-conway-board canvas { max-height: none; }

/* le panneau */
simu-conway-panel { display: flex; flex-direction: column; gap: .8rem; min-width: 0; }
[display-mode="phone"] simu-conway-panel { gap: .6rem; }
simu-conway-panel section { display: flex; flex-direction: column; gap: .5rem; padding: .6rem .8rem; border-radius: .6rem;
  border: 1px solid var(--rc-border); background: var(--rc-surface); box-shadow: var(--rc-elevation-1); }
simu-conway-panel h3 { margin: 0; font-size: 1rem; font-weight: 600; color: var(--rc-text-strong); }
simu-conway-panel .sc-buttons { display: flex; flex-wrap: wrap; gap: .4rem; }
simu-conway-panel .sc-buttons rc-icon { margin-right: .3rem; }
simu-conway-panel .sc-line { display: flex; align-items: baseline; justify-content: space-between; gap: .5rem; }
simu-conway-panel .sc-line > :first-child, simu-conway-panel .sc-field > span, simu-conway-panel .sc-note { color: var(--rc-text-muted); }
simu-conway-panel .sc-line > :last-child { font-variant-numeric: tabular-nums; text-align: right; }
simu-conway-panel .sc-field { display: flex; flex-direction: column; gap: .2rem; }
simu-conway-panel .sc-note { margin: 0; font-size: .85rem; }
simu-conway-panel [name="engine-note"] { color: var(--rc-warning); }

/* l'aide */
#simu-conway-help > dialog { width: min(48rem, calc(100vw - 2rem)); }
#simu-conway-help .sc-help { max-height: min(32rem, 70vh); overflow-y: auto; padding: 0 .3rem; line-height: 1.45; }
#simu-conway-help .sc-help h3 { margin: 1rem 0 .4rem; font-size: 1.05em; text-decoration: none; color: var(--rc-text-strong); }
#simu-conway-help .sc-help :is(p, ul, ol) { margin: .4rem 0; }
`, {name: 'simu-conway'})

/**
 * La zone de jeu : le canvas et le moteur (carte graphique si demandée et disponible, processeur sinon), l'animation
 * (à la vitesse de l'item `simu-conway-speed`), un clic qui inverse une cellule.
 *
 * Le moteur est refait quand la taille ou le moteur change ; la grille de la carte graphique est relue dans la
 * grille de référence avant (et quand on quitte la vue).
 * @fires simuConwayToggle - `{x, y}` : la cellule cliquée.
 * @listens simuConwayRebuild - Refaire le moteur.
 * @listens simuConwayDraw - Redessiner.
 * @listens simuConwayState - La lecture : l'animation tourne.
 */
export class SimuConwayBoard extends WComponent {
  attach () {
    this.innerHTML(/* html */ '<div class="sc-stage"><canvas></canvas></div>')
    this.elStage = this.element.querySelector('.sc-stage')
    this.engine = null
    this.token = 0 // le numéro de la dernière construction : une construction dépassée s'arrête
    this.animated = false
    this.pending = 0 // les générations à faire, en fraction
    this.redraw = true
    this.counted = 0
    this.observeDom(this.elStage, 'pointerdown', 'pointerDown')
    this.listen(['simuConwayRebuild', 'simuConwayDraw', 'simuConwayState'])
    this.#build()
  }

  detach () {
    this.token += 1
    const engine = this.engine
    this.engine = null
    simuConwayController.detachEngine()
    if (engine !== null) { this.#release(engine) }
    this.elStage = null
  }

  // relit la grille de la carte graphique, puis libère le moteur
  async #release (engine) {
    if (engine.kind === 'gpu') {
      const grid = simuConwayController.grid
      try {
        const cells = await engine.read()
        if (grid !== null && cells.length === grid.cells.length) {
          grid.cells.set(cells)
          grid.count()
        }
      } catch (error) {
        console.error('Conway : lecture de la carte graphique', error)
      }
    }
    engine.release()
  }

  async #build () {
    const token = ++this.token
    const controller = simuConwayController
    const old = this.engine
    this.engine = null
    if (old !== null) {
      controller.detachEngine()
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
      engine = kind === 'gpu' ? new GpuConwayEngine(fresh(), gpu) : new CpuConwayEngine(fresh())
    } catch (failure) {
      console.error('Conway : moteur de la carte graphique', failure)
      error = 'device'
      engine = new CpuConwayEngine(fresh())
    }
    engine.load(controller.gridFor(engine.kind))
    this.engine = engine
    controller.attachEngine(engine, error)
    this.redraw = true
    this.#animate()
  }

  #animate () {
    if (!this.animated && this.engine !== null) {
      this.animated = true
      this.pending = 0
      this.setAnimationFrame('frameUpdate', 'frameRender')
    }
  }

  simuConwayRebuildDispatched () { this.#build() }

  simuConwayDrawDispatched () {
    this.redraw = true
    this.counted = 0 // la population, tout de suite
    this.#animate()
  }

  simuConwayStateDispatched ({playing}) { if (playing) { this.#animate() } }

  // la cellule sous le pointeur
  pointerDown (e) {
    const canvas = this.elStage?.querySelector('canvas')
    const grid = simuConwayController.grid
    if (!canvas || grid === null || e.button > 0) { return }
    const rect = canvas.getBoundingClientRect()
    const x = Math.floor((e.clientX - rect.left) / rect.width * grid.width)
    const y = Math.floor((e.clientY - rect.top) / rect.height * grid.height)
    if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) { return }
    this.emit('simuConwayToggle', {x, y})
  }

  frameUpdate (time, dt) {
    const controller = simuConwayController
    if (!controller.playing || this.engine === null) { return }
    this.pending += controller.settings.speed * dt / 1000
    let count = Math.floor(this.pending)
    this.pending -= count
    if (count === 0) { return }
    if (this.engine.kind === 'gpu') {
      controller.advance(Math.min(count, GPU_MAX_STEPS))
    } else {
      const start = performance.now()
      let done = 0
      while (done < count) {
        controller.advance(1)
        done += 1
        if (performance.now() - start > CPU_BUDGET) { break }
      }
      if (done < count) { this.pending = 0 } // trop lent : la vitesse demandée n'est pas tenue
      count = done
      controller.time = performance.now() - start
    }
    this.redraw = true
  }

  frameRender (time) {
    const controller = simuConwayController
    const engine = this.engine
    if (engine === null) { return }
    if (this.redraw) {
      engine.draw()
      this.redraw = false
    }
    if (engine.kind === 'gpu' && time - this.counted >= COUNT_DELAY) {
      this.counted = time
      engine.count().then(total => { if (total !== null && this.engine === engine) { controller.gpuCounted(total) } })
    }
    controller.announce()
    if (!controller.playing) {
      this.animated = false
      this.unsetAnimationFrame()
    }
  }
}
WComponent.define('simu-conway-board', SimuConwayBoard)

/**
 * Le panneau, à droite de la zone de jeu (dessous sur téléphone) : les commandes, les mesures, les motifs, les
 * paramètres. Il ne connaît la simulation que par les items et les événements.
 * @fires simuConwayPlay - Lance la lecture.
 * @fires simuConwayPause - Arrête la lecture.
 * @fires simuConwayStep - Une génération (et arrête la lecture).
 * @fires simuConwayNew - Une nouvelle population, tirée au hasard (item `simu-conway-rate`).
 * @fires simuConwayClear - Toutes les cellules mortes.
 * @fires simuConwayPlace - Pose le motif choisi (item `simu-conway-pattern`) au centre.
 * @listens simuConwayState - Les mesures, la lecture, le moteur.
 * @item {in/out} simu-conway-* - Les réglages : `size`, `rate`, `speed`, `engine`, `pattern`.
 */
export class SimuConwayPanel extends WComponent {
  attach () {
    const [initial, min, max] = RATE_LIMITS
    this.innerHTML(/* html */ `
      <section>
        <h3>Commandes</h3>
        <div class="sc-buttons">
          <rc-text-button name="play" data-event="simuConwayPlay" title="Lance la simulation"><rc-icon icon="remoteplay"></rc-icon>Lecture</rc-text-button>
          <rc-text-button name="pause" data-event="simuConwayPause" title="Arrête la simulation" hidden><rc-icon icon="remotepause"></rc-icon>Pause</rc-text-button>
          <rc-text-button data-event="simuConwayStep" title="Une seule génération"><rc-icon icon="remotestepforward"></rc-icon>Pas</rc-text-button>
          <rc-text-button data-event="simuConwayNew" title="Une nouvelle population, tirée au hasard"><rc-icon icon="dices"></rc-icon>Nouvelle</rc-text-button>
          <rc-text-button data-event="simuConwayClear" title="Toutes les cellules mortes"><rc-icon icon="eraser"></rc-icon>Effacer</rc-text-button>
        </div>
        <p class="sc-note">Un clic sur la grille inverse une cellule.</p>
      </section>
      <section>
        <h3>Mesures</h3>
        <div class="sc-line"><span>Génération</span><span name="generation"></span></div>
        <div class="sc-line"><span>Population</span><span name="population"></span></div>
        <div class="sc-line"><span>Générations par seconde</span><span name="speed"></span></div>
        <div class="sc-line" name="time-line"><span>Calcul par image</span><span name="time"></span></div>
        <div class="sc-line"><span>Grille</span><span name="grid"></span></div>
        <div class="sc-line"><span>Moteur</span><span name="engine"></span></div>
        <p class="sc-note" name="engine-note" hidden></p>
      </section>
      <section>
        <h3>Motifs</h3>
        <rc-select data-item="${CONWAY_ITEMS.pattern}" value="glider"></rc-select>
        <rc-text-button data-event="simuConwayPlace" title="Pose le motif au centre de la grille"><rc-icon icon="crosshaircircle"></rc-icon>Placer au centre</rc-text-button>
      </section>
      <section>
        <h3>Paramètres</h3>
        <label class="sc-field"><span>Taille (lignes × colonnes)</span>
          <rc-select name="size" data-item="${CONWAY_ITEMS.size}" value="64x64"></rc-select></label>
        <label class="sc-field"><span>Remplissage d'une nouvelle population (%)</span>
          <rc-input type="number" data-item="${CONWAY_ITEMS.rate}" min="${min}" max="${max}" placeholder="${initial} (de ${min} à ${max})"></rc-input></label>
        <label class="sc-field"><span>Vitesse (générations par seconde)</span>
          <rc-select data-item="${CONWAY_ITEMS.speed}" value="30" options="${CONWAY_SPEEDS.join('|')}"></rc-select></label>
        <label class="sc-field" name="engine-field"><span>Calcul</span>
          <rc-select data-item="${CONWAY_ITEMS.engine}" value="gpu" options="Carte graphique (GPU)#gpu|Processeur (CPU)#cpu"></rc-select></label>
      </section>`)
    const element = this.element
    const select = element.querySelector(`[data-item="${CONWAY_ITEMS.pattern}"]`)
    select._component.options = Object.values(PATTERNS).map(p => ({label: p.label, value: p.key, group: p.group}))
    this.elPlay = element.querySelector('[name="play"]')
    this.elPause = element.querySelector('[name="pause"]')
    this.elSize = element.querySelector('[name="size"]')
    this.elEngineField = element.querySelector('[name="engine-field"]')
    this.elEngineNote = element.querySelector('[name="engine-note"]')
    this.elTimeLine = element.querySelector('[name="time-line"]')
    this.fields = Object.fromEntries(['generation', 'population', 'speed', 'time', 'grid', 'engine']
      .map(name => [name, element.querySelector(`.sc-line [name="${name}"]`)]))
    this.engine = undefined
    this.elEngineField.hidden = displayMode === 'phone'
    this.#sizes('cpu')
    this.listen('simuConwayState')
    simuConwayController.announce(true)
  }

  // les tailles proposées : celles du moteur
  #sizes (engine) {
    if (this.engine === engine) { return }
    this.engine = engine
    this.elSize._component.options = CONWAY_SIZES.filter(size => engine === 'gpu' || !size.gpu)
      .map(size => ({label: sizeLabel(size), value: size.value}))
  }

  simuConwayStateDispatched ({playing, generation, population, speed, time, engine, gpuError, width, height}) {
    this.elPlay.hidden = playing
    this.elPause.hidden = !playing
    const f = this.fields
    f.generation.textContent = formatNumber(generation, {locale: 'fr-FR', decimals: 0})
    f.population.textContent = formatNumber(population, {locale: 'fr-FR', decimals: 0})
    f.speed.textContent = playing ? formatNumber(Math.round(speed), {locale: 'fr-FR', decimals: 0}) : '—'
    this.elTimeLine.hidden = engine !== 'cpu'
    f.time.textContent = time === null ? '—' : `${time.toLocaleString('fr-FR', {minimumFractionDigits: 1, maximumFractionDigits: 1})} ms`
    f.grid.textContent = width === 0 ? '—' : `${height} × ${width}`
    f.engine.textContent = engine === null ? '—' : engine === 'gpu' ? 'carte graphique' : 'processeur'
    const note = engine === 'cpu' && gpuError !== null && displayMode !== 'phone'
      ? `Carte graphique non utilisée : ${GPU_REASONS[gpuError] ?? gpuError}.`
      : ''
    this.elEngineNote.textContent = note
    this.elEngineNote.hidden = note === ''
    if (engine !== null) { this.#sizes(engine) }
  }
}
WComponent.define('simu-conway-panel', SimuConwayPanel)

// l'aide : deux onglets (principe, mode d'emploi)
const HELP_PRINCIPLE = `
### Un automate cellulaire

Le jeu de la vie a été inventé en 1970 par le mathématicien britannique **John Horton Conway** (1937-2020), à
l'université de Cambridge. Il a été rendu célèbre par la rubrique « Mathematical Games » de **Martin Gardner**, dans
*Scientific American* (octobre 1970).

C'est un « jeu à zéro joueur » : on choisit l'état de départ, puis on regarde. Chaque case d'une grille est une
cellule, vivante ou morte. À chaque **génération**, toutes les cellules changent en même temps, d'après leurs huit
voisines :

- une cellule morte entourée d'exactement **3** cellules vivantes **naît** ;
- une cellule vivante entourée de **2 ou 3** cellules vivantes **survit** ;
- toutes les autres meurent (d'isolement ou de surpopulation) ou restent mortes.

On note cette règle B3/S23 (*birth* 3, *survival* 2 et 3). Ici, la grille est un tore : le bord droit touche le bord
gauche, le haut touche le bas.

### Des règles simples, une complexité immense

- **Les structures stables** ne bougent plus : le bloc, la ruche, le pain.
- **Les oscillateurs** reviennent à leur forme après quelques générations : le clignotant, le crapaud et le phare
  (période 2), le pulsar (3), le pentadécathlon (15).
- **Les vaisseaux** se déplacent en gardant leur forme. Le **planeur**, découvert par Richard Guy en 1970, avance
  d'une case en diagonale toutes les quatre générations ; le vaisseau léger avance de deux cases à l'horizontale.
- **Les canons** fabriquent des vaisseaux sans fin. Conway pensait qu'aucune population ne pouvait grandir
  indéfiniment, et promit 50 dollars à qui prouverait le contraire : en novembre 1970, l'équipe de **Bill Gosper**,
  au MIT, gagna avec un canon qui lance un planeur toutes les 30 générations.
- **Les mathusalems** sont de petits motifs qui évoluent longtemps avant de se calmer : le R-pentomino (5 cellules,
  1 103 générations), le gland (5 206 générations), le diehard (il disparaît après 130 générations).
- **Les jardins d'Éden** sont des configurations qui ne peuvent avoir aucun passé : aucune grille ne les produit.

### Une machine universelle

Les planeurs se comportent comme des signaux, et leurs collisions comme des portes logiques. Conway et ses co-auteurs
ont montré (*Winning Ways*, 1982) que le jeu de la vie est **Turing-complet** : avec une grille assez grande, il peut
calculer tout ce qu'un ordinateur sait calculer. Paul Rendell y a construit une **machine de Turing** en 2000, puis
une **machine de Turing universelle** en 2010.

Une conséquence : il n'existe aucune méthode générale pour prédire si une configuration finira par mourir, se figer
ou grandir sans fin ; il faut la laisser évoluer.

### Quelques résultats remarquables

- Le **primer** (Dean Hickerson, 1991) lance des planeurs qui s'arrêtent aux nombres premiers : il les calcule.
- L'**OTCA metapixel** (Brice Due, 2006) est une cellule géante, faite de motifs, qui suit elle-même les règles du jeu
  de la vie : la vie simulée dans la vie.
- **Gemini** (Andrew Wade, 2010) est le premier vaisseau qui se reproduit : il construit une copie de lui-même plus
  loin, puis détruit l'original.
`

const HELP_GUIDE = `
### La lecture

- **Lecture** / **Pause** : lance ou arrête la simulation, à la vitesse choisie dans les paramètres.
- **Pas** : une seule génération (la lecture s'arrête) ; pour suivre un motif de près.

### Modifier la grille

- **Un clic** sur une cellule l'inverse (vivante ou morte), même pendant la lecture.
- **Nouvelle** : une population tirée au hasard, d'après le remplissage choisi.
- **Effacer** : toutes les cellules meurent.
- **Motifs** : choisissez un motif, puis **Placer au centre**. Le motif s'ajoute aux cellules déjà vivantes :
  **Effacer** d'abord, pour l'observer seul. Un motif plus grand que la grille déborde de l'autre côté.

Un essai : Effacer, placer le canon de Gosper, Lecture. Les planeurs traversent la grille, reviennent par l'autre
bord (le tore) et finissent par percuter le canon.

### Les mesures

- **Génération** : le nombre de générations depuis la dernière nouvelle population (ou Effacer).
- **Population** : les cellules vivantes. Sur la carte graphique, elle est comptée quelques fois par seconde.
- **Générations par seconde** : la vitesse réelle. Elle reste sous la vitesse demandée quand le calcul est trop long.
- **Calcul par image** : le temps de calcul sur le processeur, par image affichée.
- **Grille** et **Moteur** : la taille et le moteur réellement utilisés.

### Les paramètres

- **Taille** : en lignes × colonnes. Une nouvelle taille donne une nouvelle population. Les tailles 256 × 512 et
  512 × 512 sont réservées à la carte graphique.
- **Remplissage** : la part des cellules vivantes d'une nouvelle population. Vers 30 à 40 %, l'activité est riche ;
  plus bas, les cellules sont trop isolées ; plus haut, la surpopulation tue presque tout dès la première génération.
- **Vitesse** : les générations par seconde. À 60, une génération par image ; au-delà, plusieurs générations par
  image.
- **Calcul** (sur PC) : le moteur.

### Processeur ou carte graphique

- **Le processeur (CPU)** calcule les cellules l'une après l'autre, en JavaScript.
- **La carte graphique (GPU)** calcule toutes les cellules en même temps (WebGPU) : bien plus rapide sur les grandes
  grilles.

La carte graphique demande un navigateur qui offre WebGPU. Sur téléphone, le calcul se fait toujours sur le
processeur. Sur PC, quand la carte graphique n'est pas disponible, le panneau dit pourquoi, et le processeur prend le
relais. Changer de moteur garde la grille en cours (sauf une taille réservée à la carte graphique).
`

// la touche de la vue : l'aide (l'action 'gameHelp' de l'en-tête fait de même)
const KEYS = [{key: 'F1', action: {event: 'gameHelp'}}]

/**
 * Le jeu de la vie (chemin `#…/gol`, mode `conway`) : l'en-tête, la zone de jeu et, à sa droite (dessous sur
 * téléphone), le panneau.
 *
 * L'aide (action `gameHelp` de l'en-tête, ou `F1`) : une fenêtre modale (`rc-dialog`) à deux onglets, le principe et
 * le mode d'emploi, remplie à sa première ouverture.
 * @listens gameHelp - Ouvre l'aide.
 */
export class SimuConway extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="gol" label="Jeu de la vie" actions="gameHelp"></view-title>
        <div class="sc-body">
          <simu-conway-board></simu-conway-board>
          <simu-conway-panel></simu-conway-panel>
        </div>
      </div>`)
    this.elHelp = null
    this.listen('gameHelp')
    keyboard.setViewKeys(KEYS, this)
  }

  gameHelpDispatched () {
    if (this.elHelp === null) {
      const tab = (value, label, icon, text) => `<rc-tab value="${value}" label="${label}" icon="${icon}"><div class="sc-help">${markdownToHtml(text)}</div></rc-tab>`
      const help = document.createElement('div')
      this.elementInnerHTML(help, /* html */ `
        <rc-dialog id="simu-conway-help" label="Jeu de la vie : aide" closedby="any">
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
WComponent.define('simu-conway', SimuConway)
