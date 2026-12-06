import {css} from 'ricochet/ricochet.mjs'
import {SpatialGrid, setupCanvas, gpuBuffer} from 'ricochet/ricochet-utils.mjs'

// Le socle des simulations de particules (murmuration ; plus tard, particules) : des points qui suivent des règles
// simples, d'où naît un comportement d'ensemble.
// 1. les particules (ParticleSet) : position et vitesse dans un seul tableau, au format des tampons de la carte
//    graphique ;
// 2. la zone (Area) : la taille, les bords (tore ou murs), la grille de recherche des voisins ;
// 3. la mesure du temps (FrameMeter) : images par seconde, temps de calcul et de dessin ;
// 4. le dessin net sur un canvas qui prend la place disponible (SimuCanvas), et des disques par la carte graphique
//    (GpuDiscs) ;
// 5. le panneau : les sections communes (commandes) et le style partagé des vues.
// Les règles, propres à chaque simulation, restent dans son fichier : elles lisent les particules et leurs voisins et
// écrivent des forces.

// ////////////////////////////////////////////
// 1. Les particules
// ////////////////////////////////////////////

/** Les nombres de chaque particule : x, y, vx, vy. */
export const STRIDE = 4

/**
 * Des particules : `data` porte x, y, vx, vy de chacune, à la suite (`STRIDE` nombres), `kinds` son espèce (couleur,
 * famille…). Le même format que les tampons de la carte graphique (`vec4f`), sans conversion.
 *
 * ```javascript
 * const set = new ParticleSet(300)
 * set.randomize(area, 2, 4, random)
 * const i = 7
 * set.data[i * STRIDE] // x de la particule 7
 * ```
 */
export class ParticleSet {
  /**
   * @param {number} count - Le nombre de particules.
   */
  constructor (count) {
    this.count = count
    this.data = new Float32Array(count * STRIDE)
    this.kinds = new Uint32Array(count)
  }

  /**
   * Des positions tirées au hasard dans la zone, des vitesses de direction quelconque.
   * @param {Area} area - La zone.
   * @param {number} minSpeed - La vitesse minimale.
   * @param {number} maxSpeed - La vitesse maximale.
   * @param {Random} random - Le générateur.
   * @param {number} [kinds] - Le nombre d'espèces, tirées au hasard (1 par défaut : toutes de l'espèce 0).
   */
  randomize (area, minSpeed, maxSpeed, random, kinds = 1) {
    const d = this.data
    for (let i = 0; i < this.count; i++) {
      const angle = random.float(0, 2 * Math.PI)
      const speed = random.float(minSpeed, maxSpeed)
      d[i * STRIDE] = random.float(0, area.width)
      d[i * STRIDE + 1] = random.float(0, area.height)
      d[i * STRIDE + 2] = Math.cos(angle) * speed
      d[i * STRIDE + 3] = Math.sin(angle) * speed
      this.kinds[i] = kinds > 1 ? random.int(kinds - 1) : 0
    }
  }

  /**
   * Ramène les positions à une nouvelle taille de zone, en proportion.
   * @param {number} sx - Le rapport des largeurs.
   * @param {number} sy - Le rapport des hauteurs.
   */
  scale (sx, sy) {
    for (let i = 0; i < this.count; i++) {
      this.data[i * STRIDE] *= sx
      this.data[i * STRIDE + 1] *= sy
    }
  }

  /**
   * La particule la plus proche d'un point, dans un rayon.
   * @param {Area} area - La zone (pour le tore).
   * @param {number} x - L'abscisse du point.
   * @param {number} y - Son ordonnée.
   * @param {number} radius - Le rayon.
   * @returns {number} Son indice, -1 s'il n'y en a pas.
   */
  closest (area, x, y, radius) {
    let best = -1
    let bestD2 = radius * radius
    for (let i = 0; i < this.count; i++) {
      const dx = area.gapX(this.data[i * STRIDE] - x)
      const dy = area.gapY(this.data[i * STRIDE + 1] - y)
      const d2 = dx * dx + dy * dy
      if (d2 <= bestD2) {
        best = i
        bestD2 = d2
      }
    }
    return best
  }
}

// ////////////////////////////////////////////
// 2. La zone
// ////////////////////////////////////////////

/**
 * La zone des particules : `width` × `height`, de bords `torus` (le bord droit touche le bord gauche, le haut touche
 * le bas) ou `walls` (les particules rebondissent).
 */
export class Area {
  /**
   * @param {number} width - La largeur.
   * @param {number} height - La hauteur.
   * @param {string} [edges] - `torus` (défaut) ou `walls`.
   */
  constructor (width, height, edges = 'torus') {
    this.width = width
    this.height = height
    this.edges = edges
    this.grid = null
  }

  get torus () { return this.edges === 'torus' }

  /** L'écart horizontal le plus court (à travers le bord, sur le tore). */
  gapX (dx) { return this.torus ? dx - this.width * Math.round(dx / this.width) : dx }

  /** L'écart vertical le plus court. */
  gapY (dy) { return this.torus ? dy - this.height * Math.round(dy / this.height) : dy }

  /**
   * Garde la particule `i` dans la zone : de l'autre côté sur le tore, renvoyée (et sa vitesse inversée) par un mur.
   * @param {Float32Array} d - Les nombres des particules.
   * @param {number} i - L'indice.
   * @param {number} [margin] - La distance aux murs où la particule rebondit (son rayon ; 0 par défaut).
   */
  confine (d, i, margin = 0) {
    const k = i * STRIDE
    if (this.torus) {
      d[k] = ((d[k] % this.width) + this.width) % this.width
      d[k + 1] = ((d[k + 1] % this.height) + this.height) % this.height
      return
    }
    const right = this.width - margin
    const bottom = this.height - margin
    if (d[k] < margin) {
      d[k] = 2 * margin - d[k]
      d[k + 2] = Math.abs(d[k + 2])
    } else if (d[k] > right) {
      d[k] = 2 * right - d[k]
      d[k + 2] = -Math.abs(d[k + 2])
    }
    if (d[k + 1] < margin) {
      d[k + 1] = 2 * margin - d[k + 1]
      d[k + 3] = Math.abs(d[k + 3])
    } else if (d[k + 1] > bottom) {
      d[k + 1] = 2 * bottom - d[k + 1]
      d[k + 3] = -Math.abs(d[k + 3])
    }
  }

  /**
   * La grille de recherche des voisins, rangée pour les particules (refaite si la zone ou la taille des cases a
   * changé).
   * @param {ParticleSet} set - Les particules.
   * @param {number} cellSize - La taille minimale des cases : la plus grande distance de recherche.
   * @param {Float32Array} [data] - Les nombres à ranger, s'ils ne sont pas ceux de `set` (un second tampon).
   * @returns {SpatialGrid} La grille.
   */
  neighbours (set, cellSize, data = set.data) {
    const size = Math.max(1, cellSize)
    const g = this.grid
    if (g === null || g.width !== this.width || g.height !== this.height || g.wrap !== this.torus || g.cellSize !== size) {
      this.grid = new SpatialGrid({width: this.width, height: this.height, cellSize: size, wrap: this.torus})
    }
    this.grid.build(data, {count: set.count, stride: STRIDE})
    return this.grid
  }
}

// ////////////////////////////////////////////
// 3. La mesure du temps
// ////////////////////////////////////////////

/**
 * Les images par seconde et les temps moyens de calcul et de dessin, sur la dernière seconde.
 */
export class FrameMeter {
  constructor () { this.reset() }

  reset () {
    this.start = null
    this.frames = 0
    this.compute = 0
    this.draw = 0
    this.result = {fps: 0, compute: null, draw: null}
  }

  /**
   * Compte une image.
   * @param {number} now - L'heure (millisecondes).
   * @param {number} compute - Son temps de calcul.
   * @param {number} draw - Son temps de dessin.
   * @returns {boolean} Une nouvelle mesure est prête (`result`).
   */
  frame (now, compute, draw) {
    if (this.start === null) { this.start = now }
    this.frames += 1
    this.compute += compute
    this.draw += draw
    const elapsed = now - this.start
    if (elapsed < 1000) { return false }
    this.result = {fps: this.frames * 1000 / elapsed, compute: this.compute / this.frames, draw: this.draw / this.frames}
    this.start = now
    this.frames = 0
    this.compute = 0
    this.draw = 0
    return true
  }
}

// ////////////////////////////////////////////
// 4. Le dessin
// ////////////////////////////////////////////

/**
 * Un canvas net qui prend la taille de son conteneur : une unité de la zone vaut un pixel CSS, l'image a autant de
 * points que l'écran (densité jusqu'à 3), refaite quand le conteneur change de taille.
 */
export class SimuCanvas {
  /**
   * @param {HTMLCanvasElement} canvas - Le canvas.
   */
  constructor (canvas) {
    this.canvas = canvas
    this.view = null
    this.width = 0
    this.height = 0
  }

  /**
   * Adapte l'image à une taille (en pixels CSS).
   * @param {number} width - La largeur.
   * @param {number} height - La hauteur.
   */
  resize (width, height) {
    this.width = Math.max(1, Math.floor(width))
    this.height = Math.max(1, Math.floor(height))
    const ratio = Math.min(3, Math.max(1, globalThis.devicePixelRatio ?? 1))
    this.view = setupCanvas(this.canvas, this.width, this.height, {ratio, alpha: false})
  }

  get ctx () { return this.view.ctx }

  /** Efface, de la couleur `fill`. */
  clear (fill) { this.view.reset(fill) }

  /**
   * Dessine les particules en triangles orientés selon leur vitesse.
   * @param {ParticleSet} set - Les particules.
   * @param {object} options
   * @param {string} options.color - La couleur.
   * @param {number} [options.size] - La longueur d'un triangle (8 par défaut).
   */
  triangles (set, {color, size = 8}) {
    const ctx = this.ctx
    const d = set.data
    const back = size / 2
    const half = size / 3.2
    ctx.fillStyle = color
    ctx.beginPath()
    for (let i = 0; i < set.count; i++) {
      const k = i * STRIDE
      const x = d[k]
      const y = d[k + 1]
      const speed = Math.hypot(d[k + 2], d[k + 3]) || 1
      const ux = d[k + 2] / speed
      const uy = d[k + 3] / speed
      ctx.moveTo(x + ux * back, y + uy * back)
      ctx.lineTo(x - ux * back - uy * half, y - uy * back + ux * half)
      ctx.lineTo(x - ux * back + uy * half, y - uy * back - ux * half)
      ctx.closePath()
    }
    ctx.fill()
  }

  /**
   * Dessine les particules en disques, d'une couleur par espèce.
   * @param {ParticleSet} set - Les particules.
   * @param {object} options
   * @param {string[]} options.colors - Les couleurs des espèces.
   * @param {number} [options.radius] - Le rayon (3 par défaut).
   * @param {Float32Array} [options.data] - Les nombres à dessiner, s'ils ne sont pas ceux de `set`.
   */
  discs (set, {colors, radius = 3, data = set.data}) {
    const ctx = this.ctx
    colors.forEach((color, kind) => { // un chemin par espèce : un seul remplissage par couleur
      ctx.fillStyle = color
      ctx.beginPath()
      for (let i = 0; i < set.count; i++) {
        if (set.kinds[i] !== kind) { continue }
        const x = data[i * STRIDE]
        const y = data[i * STRIDE + 1]
        ctx.moveTo(x + radius, y)
        ctx.arc(x, y, radius, 0, 2 * Math.PI)
      }
      ctx.fill()
    })
  }
}

// le dessin des disques par la carte graphique : un carré par particule (instance), arrondi par le fragment
const DISCS_SHADER = /* wgsl */ `
struct View { size: vec2f, radius: f32, pad: f32, colors: array<vec4f, 8>, }
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> particles: array<vec4f>;
@group(0) @binding(2) var<storage, read> kinds: array<u32>;

struct Out { @builtin(position) position: vec4f, @location(0) local: vec2f, @location(1) color: vec4f, }

@vertex
fn vertexMain (@location(0) corner: vec2f, @builtin(instance_index) i: u32) -> Out {
  let p = particles[i].xy + corner * (view.radius + 0.5);
  var out: Out;
  out.position = vec4f(p.x / view.size.x * 2.0 - 1.0, 1.0 - p.y / view.size.y * 2.0, 0.0, 1.0);
  out.local = corner * (view.radius + 0.5) / view.radius;
  out.color = view.colors[kinds[i] % 8u];
  return out;
}

@fragment
fn fragmentMain (in: Out) -> @location(0) vec4f {
  let d = length(in.local);
  if (d > 1.15) { discard; }
  return vec4f(in.color.rgb, 1.0 - smoothstep(0.85, 1.15, d));
}`

/**
 * Le dessin des particules en disques par la carte graphique, sans relire leurs positions : un carré par particule
 * (instance), arrondi par le shader, de la couleur de son espèce (8 au plus).
 */
export class GpuDiscs {
  /**
   * @param {object} device - Le device (`GPUDevice`).
   * @param {string} format - Le format du canvas.
   */
  constructor (device, format) {
    this.device = device
    const module = device.createShaderModule({label: 'Disques', code: DISCS_SHADER})
    this.pipeline = device.createRenderPipeline({
      label: 'Disques',
      layout: 'auto',
      vertex: {module, entryPoint: 'vertexMain', buffers: [{arrayStride: 8, attributes: [{format: 'float32x2', offset: 0, shaderLocation: 0}]}]},
      fragment: {
        module,
        entryPoint: 'fragmentMain',
        targets: [{
          format,
          blend: {color: {srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha'}, alpha: {srcFactor: 'one', dstFactor: 'one-minus-src-alpha'}}
        }]
      }
    })
    this.corners = gpuBuffer(device, {label: 'Disques : carré', usage: ['vertex'], data: new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1])})
    this.view = gpuBuffer(device, {label: 'Disques : vue', usage: ['uniform', 'copy-dst'], size: 144})
    this.groups = new Map() // le groupe de chaque tampon de positions
  }

  /**
   * Fixe la taille de la zone, le rayon et les couleurs.
   * @param {number} width - La largeur de la zone.
   * @param {number} height - Sa hauteur.
   * @param {number} radius - Le rayon des disques.
   * @param {string[]} colors - Les couleurs des espèces, en `#rrggbb`.
   */
  configure (width, height, radius, colors) {
    const data = new Float32Array(36)
    data.set([width, height, radius, 0])
    colors.slice(0, 8).forEach((color, k) => {
      const n = Number.parseInt(color.slice(1), 16)
      data.set([(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, 1], 4 + 4 * k)
    })
    this.device.queue.writeBuffer(this.view, 0, data)
  }

  /**
   * Dessine les disques dans une passe de rendu.
   * @param {object} pass - La passe (`GPURenderPassEncoder`).
   * @param {object} particles - Le tampon des positions (`vec4f` : x, y, vx, vy).
   * @param {object} kinds - Le tampon des espèces (`u32`).
   * @param {number} count - Le nombre de particules.
   */
  draw (pass, particles, kinds, count) {
    let group = this.groups.get(particles)
    if (group === undefined || group.kinds !== kinds) {
      group = {
        kinds,
        bind: this.device.createBindGroup({
          layout: this.pipeline.getBindGroupLayout(0),
          entries: [
            {binding: 0, resource: {buffer: this.view}}, {binding: 1, resource: {buffer: particles}}, {binding: 2, resource: {buffer: kinds}}]
        })
      }
      this.groups.set(particles, group)
    }
    pass.setPipeline(this.pipeline)
    pass.setVertexBuffer(0, this.corners)
    pass.setBindGroup(0, group.bind)
    pass.draw(6, count)
  }

  /** Libère les tampons (le device est partagé). */
  release () {
    this.corners.destroy()
    this.view.destroy()
    this.groups.clear()
  }
}

// ////////////////////////////////////////////
// 5. Le panneau et le style des vues
// ////////////////////////////////////////////

/**
 * Les boutons communs du panneau : Lecture / Pause, Pas, Nouvelle (et d'autres), émettant `<prefix>Play`,
 * `<prefix>Pause`, `<prefix>Step`, `<prefix>New`.
 * @param {string} prefix - Le préfixe des événements (`simuFlock`).
 * @param {string} [more] - Des boutons en plus, à la suite.
 * @returns {string} Le HTML de la section.
 */
export const commandsHtml = (prefix, more = '') => /* html */ `
  <section>
    <h3>Commandes</h3>
    <div class="simu-buttons">
      <rc-text-button name="play" data-event="${prefix}Play" title="Lance la simulation"><rc-icon icon="remoteplay"></rc-icon>Lecture</rc-text-button>
      <rc-text-button name="pause" data-event="${prefix}Pause" title="Arrête la simulation" hidden><rc-icon icon="remotepause"></rc-icon>Pause</rc-text-button>
      <rc-text-button name="step" data-event="${prefix}Step" title="Un seul pas"><rc-icon icon="remotestepforward"></rc-icon>Pas</rc-text-button>
      <rc-text-button data-event="${prefix}New" title="Une nouvelle population, tirée au hasard"><rc-icon icon="dices"></rc-icon>Nouvelle</rc-text-button>
      ${more}
    </div>
  </section>`

// le style partagé : la vue (.simu-body : zone de simulation et panneau), le panneau (.simu-panel), l'aide (.simu-help)
css(/* css */ `
.simu-body { display: grid; grid-template-columns: minmax(0, 1fr) 19rem; align-items: start; gap: .8rem; padding: .8rem;
  background: light-dark(oklch(99.5% .006 var(--rc-hue)), oklch(17% .02 var(--rc-hue))); }
[display-mode="phone"] .simu-body { grid-template-columns: minmax(0, 1fr); padding: .5rem .3rem; gap: .6rem; }
.simu-body [hidden] { display: none !important; }

.simu-panel { display: flex; flex-direction: column; gap: .8rem; min-width: 0; }
[display-mode="phone"] .simu-panel { gap: .6rem; }
.simu-panel section { display: flex; flex-direction: column; gap: .5rem; padding: .6rem .8rem; border-radius: .6rem;
  border: 1px solid var(--rc-border); background: var(--rc-surface); box-shadow: var(--rc-elevation-1); }
.simu-panel h3 { margin: 0; font-size: 1rem; font-weight: 600; color: var(--rc-text-strong); }
.simu-panel .simu-buttons { display: flex; flex-wrap: wrap; gap: .4rem; }
.simu-panel .simu-buttons rc-icon { margin-right: .3rem; }
.simu-panel .simu-line { display: flex; align-items: baseline; justify-content: space-between; gap: .5rem; }
.simu-panel .simu-line > :first-child, .simu-panel .simu-field > span, .simu-panel .simu-note { color: var(--rc-text-muted); }
.simu-panel .simu-line > :last-child { font-variant-numeric: tabular-nums; text-align: right; }
.simu-panel .simu-field { display: flex; flex-direction: column; gap: .2rem; }
.simu-panel .simu-note { margin: 0; font-size: .85rem; }
.simu-panel rc-slider { width: 100%; }
.simu-panel .simu-row { display: grid; grid-template-columns: 7.6rem minmax(0, 1fr); align-items: center; gap: .4rem; }
.simu-panel .simu-row > span { color: var(--rc-text-muted); font-size: .9rem; }
.simu-panel .simu-group { display: contents; }

.simu-help-dialog > dialog { width: min(48rem, calc(100vw - 2rem)); }
.simu-help { max-height: min(32rem, 70vh); overflow-y: auto; padding: 0 .3rem; line-height: 1.45; }
.simu-help h3 { margin: 1rem 0 .4rem; font-size: 1.05em; text-decoration: none; color: var(--rc-text-strong); }
.simu-help :is(p, ul, ol) { margin: .4rem 0; }
`, {name: 'simu-kit'})
