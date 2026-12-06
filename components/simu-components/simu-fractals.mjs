import {WComponent, WController, css, keyboard, markdownToHtml} from 'ricochet/ricochet.mjs'
import {Random, PerlinNoise, ValueNoise, formatNumber, toInteger, clamp, toNumber} from 'ricochet/ricochet-utils.mjs'
import {SimuCanvas} from '/components/simu-components/simu-kit.mjs'
import '/components/view-components/view-shared.mjs'

// Fractales (brique 'frc', mode 'fractals') : une collection de fractales, choisies par un sélecteur ; seuls les
// réglages de la fractale choisie sont montrés. Le zoom (molette, pincement, double-clic) et le déplacement (glisser)
// sont communs ; l'image s'exporte en PNG, ou en SVG pour les tracés. En quatre parties :
// 1. le cœur, sans DOM ni bus (testé sous Node) : la vue (centre, échelle), les ensembles de Mandelbrot et de Julia,
//    les attracteurs, les L-systèmes, les courbes qui remplissent le plan, le bruit ; le dessin progressif (FractalJob)
//    dans une image (pixels) ou une liste de segments ;
// 2. les réglages, lus dans les items ;
// 3. le contrôleur (simuFractalsController) : la fractale, sa vue, le travail en cours ;
// 4. la vue (<simu-fractals>) : l'image (<simu-fractals-board>) et, à sa droite, le panneau (<simu-fractals-panel>),
//    qui ne parle qu'à travers les items et les événements ; l'aide.

// ////////////////////////////////////////////
// 1. Le cœur
// ////////////////////////////////////////////

/** Les fractales du sélecteur. `type` : `escape` (temps d'échappement), `attractor`, `turtle` (L-système), `curve`, `noise`, `blob`. */
export const FRACTALS = [
  {value: 'mandelbrot', group: 'Ensembles', label: 'Mandelbrot', type: 'escape'},
  {value: 'julia', group: 'Ensembles', label: 'Julia', type: 'escape'},
  {value: 'clifford', group: 'Attracteurs', label: 'Clifford', type: 'attractor'},
  {value: 'gumowski', group: 'Attracteurs', label: 'Gumowski-Mira', type: 'attractor'},
  {value: 'henon', group: 'Attracteurs', label: 'Hénon', type: 'attractor'},
  {value: 'hopalong', group: 'Attracteurs', label: 'Hopalong', type: 'attractor'},
  {value: 'tinkerbell', group: 'Attracteurs', label: 'Tinkerbell', type: 'attractor'},
  {value: 'lsystem', group: 'L-système', label: 'L-système', type: 'turtle'},
  {value: 'hilbert', group: 'Courbes qui remplissent le plan', label: 'Hilbert', type: 'curve'},
  {value: 'moore', group: 'Courbes qui remplissent le plan', label: 'Moore', type: 'curve'},
  {value: 'peano', group: 'Courbes qui remplissent le plan', label: 'Peano', type: 'curve'},
  {value: 'lebesgue', group: 'Courbes qui remplissent le plan', label: 'Lebesgue (en Z)', type: 'curve'},
  {value: 'custom', group: 'Courbes qui remplissent le plan', label: 'Personnalisée', type: 'curve'},
  {value: 'noise', group: 'Bruit', label: 'Bruit fractal', type: 'noise'},
  {value: 'blob', group: 'Bruit', label: 'Forme molle', type: 'blob'}
]
export const fractalOf = value => FRACTALS.find(f => f.value === value) ?? FRACTALS[0]

/**
 * La vue : le point du monde au centre de l'image et l'échelle (pixels par unité). `flipY` : l'axe vertical monte
 * (nombres complexes).
 */
export class FractalView {
  constructor (cx = 0, cy = 0, scale = 1, flipY = false) {
    this.cx = cx
    this.cy = cy
    this.scale = scale
    this.flipY = flipY
    this.initial = scale // l'échelle de départ (zoom ×1)
  }

  clone () {
    const v = new FractalView(this.cx, this.cy, this.scale, this.flipY)
    v.initial = this.initial
    return v
  }

  /** Le zoom par rapport à la vue de départ. */
  get zoom () { return this.scale / this.initial }

  /** Le point de l'image (en pixels) d'un point du monde. */
  toScreen (x, y, width, height) {
    return [width / 2 + (x - this.cx) * this.scale, height / 2 + (this.flipY ? -1 : 1) * (y - this.cy) * this.scale]
  }

  /** Le point du monde d'un point de l'image. */
  toWorld (sx, sy, width, height) {
    return [this.cx + (sx - width / 2) / this.scale, this.cy + (this.flipY ? -1 : 1) * (sy - height / 2) / this.scale]
  }

  /** Cadre un rectangle du monde dans l'image, avec une marge (part de la taille). */
  fit ({minX, minY, maxX, maxY}, width, height, margin = 0.06) {
    const w = Math.max(maxX - minX, 1e-9)
    const h = Math.max(maxY - minY, 1e-9)
    this.cx = (minX + maxX) / 2
    this.cy = (minY + maxY) / 2
    this.scale = Math.min(width / w, height / h) * (1 - 2 * margin)
    this.initial = this.scale
    return this
  }

  /** Zoom autour d'un point de l'image (le point du monde sous lui ne bouge pas). */
  zoomAt (sx, sy, factor, width, height) {
    const [x, y] = this.toWorld(sx, sy, width, height)
    this.scale *= factor
    const [x2, y2] = this.toWorld(sx, sy, width, height)
    this.cx += x - x2
    this.cy += y - y2
  }

  /** Déplace l'image de (dx, dy) pixels. */
  pan (dx, dy) {
    this.cx -= dx / this.scale
    this.cy -= (this.flipY ? -1 : 1) * dy / this.scale
  }
}

// --- Mandelbrot et Julia ---

/** Les ensembles de Julia remarquables : c = re + im·i. */
export const JULIA_PRESETS = [
  {value: 'rabbit', label: 'Lapin de Douady', re: -0.12256, im: 0.74486},
  {value: 'dendrite', label: 'Dendrite', re: 0, im: 1},
  {value: 'san-marco', label: 'San Marco', re: -0.75, im: 0},
  {value: 'siegel', label: 'Disque de Siegel', re: -0.391, im: -0.587},
  {value: 'spirals', label: 'Spirales', re: 0.285, im: 0.01},
  {value: 'dust', label: 'Poussière de Fatou', re: -0.8, im: 0.156},
  {value: 'lightning', label: 'Éclairs', re: -0.7269, im: 0.1889}
]

const LOG2 = Math.log(2)

/**
 * Le temps d'échappement de z → z² + c, lissé (nombre d'itérations réel), ou -1 si le point ne s'échappe pas en
 * `max` itérations. Mandelbrot : z₀ = 0, c = le point ; Julia : z₀ = le point, c fixe.
 */
export const escapeTime = (zx, zy, cx, cy, max) => {
  let x = zx
  let y = zy
  let x2 = x * x
  let y2 = y * y
  for (let i = 0; i < max; i++) {
    y = 2 * x * y + cy
    x = x2 - y2 + cx
    x2 = x * x
    y2 = y * y
    if (x2 + y2 > 256) { return Math.max(0, i + 1 - Math.log(Math.log(x2 + y2) / 2 / LOG2) / LOG2) }
  }
  return -1
}

/** Mandelbrot, avec le test de la cardioïde et du disque principal (des points dont on sait qu'ils restent). */
export const mandelbrotTime = (cx, cy, max) => {
  const q = (cx - 0.25) ** 2 + cy * cy
  if (q * (q + (cx - 0.25)) <= 0.25 * cy * cy || (cx + 1) ** 2 + cy * cy <= 0.0625) { return -1 }
  return escapeTime(0, 0, cx, cy, max)
}

/** Le nombre d'itérations : celui des réglages, ou augmenté avec le zoom. */
export const escapeIterations = (base, zoom, auto) => auto ? Math.round(base + 60 * Math.max(0, Math.log2(zoom))) : base

/** Au-delà de ce zoom, les nombres à virgule flottante (double précision) ne distinguent plus les pixels. */
export const PRECISION_ZOOM = 1e13

// --- les attracteurs : (x, y) → (x', y') ---

export const ATTRACTORS = {
  clifford: {start: [0.1, 0.1], step: ({a, b, c, d}) => (x, y) => [Math.sin(a * y) + c * Math.cos(a * x), Math.sin(b * x) + d * Math.cos(b * y)]},
  gumowski: {
    start: [1, 1],
    step: ({a, b}) => {
      const f = x => a * x + 2 * (1 - a) * x * x / ((1 + x * x) ** 2)
      return (x, y) => {
        const x1 = b * y + f(x)
        return [x1, f(x1) - x]
      }
    }
  },
  henon: {start: [0, 0], step: ({a, b, variant}) => variant ? (x, y) => [y + 1 - a * Math.abs(x), b * x] : (x, y) => [y + 1 - a * x * x, b * x]},
  hopalong: {
    start: [0, 0],
    step: ({a, b, c, variant}) => variant
      ? (x, y) => [y - 1 - Math.sqrt(Math.abs(b * x - 1 - c)) * Math.sign(x - 1), a - x - 1]
      : (x, y) => [y - Math.sqrt(Math.abs(b * x - c)) * Math.sign(x), a - x]
  },
  tinkerbell: {start: [-0.72, -0.64], step: ({a, b, c, d}) => (x, y) => [x * x - y * y + a * x + b * y, 2 * x * y + c * x + d * y]}
}

/**
 * Les premiers points d'un attracteur (pour le cadrage et les tests).
 * @returns {Float64Array} x0, y0, x1, y1…
 */
export const attractorPoints = (kind, params, count, skip = 100) => {
  const step = ATTRACTORS[kind].step(params)
  let [x, y] = ATTRACTORS[kind].start
  const points = new Float64Array(count * 2)
  for (let i = 0; i < skip + count; i++) {
    [x, y] = step(x, y)
    if (i >= skip) {
      points[(i - skip) * 2] = x
      points[(i - skip) * 2 + 1] = y
    }
  }
  return points
}

/** Le rectangle des points (sans les points infinis ou perdus). */
export const boundsOf = points => {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i]
    const y = points[i + 1]
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 1e6 || Math.abs(y) > 1e6) { continue }
    if (x < minX) { minX = x }
    if (x > maxX) { maxX = x }
    if (y < minY) { minY = y }
    if (y > maxY) { maxY = y }
  }
  return minX === Infinity ? {minX: -1, minY: -1, maxX: 1, maxY: 1} : {minX, minY, maxX, maxY}
}

// --- les L-systèmes ---

/** Les L-systèmes prédéfinis : axiome, règles (`A=…#B=…`), ordre, angle, facteurs de longueur et d'épaisseur. */
export const LSYSTEM_PRESETS = [
  {value: 'tree', label: 'Arbre', axiom: 'F', rules: 'F=FF+[+F-F-F]-[-F+F+F]', order: 4, angle: 22.5},
  {value: 'twig', label: 'Brindille', axiom: 'F', rules: 'F=F[-F]F[+F]F', order: 4, angle: 25},
  {value: 'bush', label: 'Broussaille', axiom: 'F', rules: 'F=FF-[-F+F+F]+[+F-F-F]', order: 4, angle: 25},
  {value: 'fern', label: 'Fougère', axiom: 'X', rules: 'X=F+[[X]-X]-F[-FX]+X#F=FF', order: 6, angle: -25},
  {value: 'canopy', label: 'Canopée', axiom: 'F', rules: 'F=F[+>%F!<][->%F!<]', order: 9, angle: 14, lengthScale: 0.75, width: 6, widthScale: 0.75},
  {value: 'koch', label: 'Courbe de Koch', axiom: 'F', rules: 'F=F-F+F+F-F', order: 4, angle: 90},
  {value: 'cesaro', label: 'Courbe de Cesàro', axiom: 'F++F++F++', rules: 'F=F-F++F-F', order: 5, angle: 80},
  {value: 'snowflake', label: 'Flocon de Koch', axiom: 'F++F++F', rules: 'F=F-F++F-F', order: 5, angle: 60},
  {value: 'hilbert', label: 'Courbe de Hilbert', axiom: 'X', rules: 'X=+YF-XFX-FY+#Y=-XF+YFY+FX-', order: 5, angle: 90},
  {value: 'dragon', label: 'Courbe du dragon', axiom: 'FX', rules: 'X=X+YF+#Y=-FX-Y', order: 12, angle: 90},
  {value: 'sierpinski', label: 'Triangle de Sierpiński', axiom: 'F-G-G', rules: 'F=F-G+F+G-F#G=GG', order: 6, angle: 120},
  {value: 'levy', label: 'Courbe de Lévy', axiom: 'F', rules: 'F=-F++F-', order: 12, angle: 45},
  {value: 'htree', label: 'Arbre en H', axiom: 'F', rules: 'F=F[+>F<][->F<]', order: 10, angle: 90, lengthScale: 0.707},
  {value: 'gosper', label: 'Courbe de Gosper', axiom: 'F', rules: 'F=F-G--G+F++FF+G-#G=+F-GG--G-F++F+G', order: 4, angle: 60}
]
export const LSYSTEM_LIMIT = 2000000 // longueur maximum de la chaîne réécrite

/** Les règles `A=…#B=…` (ou séparées par des retours à la ligne). */
export const parseRules = text => new Map(String(text).split(/[#\n]/).map(rule => rule.split('=')).filter(r => r.length === 2 && r[0].trim().length === 1)
  .map(([key, value]) => [key.trim(), value.trim()]))

/**
 * La réécriture : `order` fois, chaque lettre est remplacée par sa règle (les autres restent).
 * @returns {{text: string, truncated: boolean}} La chaîne (arrêtée à `limit` caractères).
 */
export const rewrite = (axiom, rules, order, limit = LSYSTEM_LIMIT) => {
  let text = axiom
  for (let i = 0; i < order; i++) {
    const parts = []
    let length = 0
    for (const ch of text) {
      const part = rules.get(ch) ?? ch
      parts.push(part)
      length += part.length
      if (length > limit) { return {text: parts.join('').slice(0, limit), truncated: true} }
    }
    text = parts.join('')
  }
  return {text, truncated: false}
}

/**
 * La tortue : F, G avancent en traçant ; f, g avancent sans tracer ; B recule en traçant, b sans ; + et - tournent
 * de l'angle (vers la droite et vers la gauche), | fait demi-tour ; [ et ] gardent et reprennent la position, la
 * direction et l'épaisseur ; > et < multiplient et divisent la longueur ; ( et ) ajoutent et retirent l'incrément
 * d'angle ; % et ! multiplient et divisent l'épaisseur ; h revient au départ. La tortue part de (0, 0), vers le haut.
 * @returns {{segments: Float64Array, count: number, bounds: object}} Les segments (x1, y1, x2, y2, épaisseur).
 */
export const turtle = (text, {angle = 90, lengthScale = 1, angleIncrement = 0, width = 1, widthScale = 1} = {}) => {
  let capacity = 1024
  let segments = new Float64Array(capacity * 5)
  let count = 0
  let x = 0
  let y = 0
  let heading = 0
  let length = 1
  let step = angle * Math.PI / 180
  let w = width
  const stack = []
  const add = (x1, y1, x2, y2) => {
    if (count === capacity) {
      capacity *= 2
      const grown = new Float64Array(capacity * 5)
      grown.set(segments)
      segments = grown
    }
    segments.set([x1, y1, x2, y2, w], count * 5)
    count += 1
  }
  const move = (sign, draw) => {
    const x2 = x + sign * length * Math.sin(heading)
    const y2 = y - sign * length * Math.cos(heading)
    if (draw) { add(x, y, x2, y2) }
    x = x2
    y = y2
  }
  for (const ch of text) {
    switch (ch) {
      case 'F': case 'G': move(1, true); break
      case 'f': case 'g': move(1, false); break
      case 'B': move(-1, true); break
      case 'b': move(-1, false); break
      case '+': heading += step; break
      case '-': heading -= step; break
      case '|': heading += Math.PI; break
      case '[': stack.push([x, y, heading, w]); break
      case ']': if (stack.length > 0) { [x, y, heading, w] = stack.pop() } break
      case '>': length *= lengthScale; break
      case '<': length /= lengthScale; break
      case '(': step += angleIncrement * Math.PI / 180; break
      case ')': step -= angleIncrement * Math.PI / 180; break
      case '%': w *= widthScale; break
      case '!': w /= widthScale; break
      case 'h':
        x = 0
        y = 0
        heading = 0
        break
    }
  }
  const result = segments.subarray(0, count * 5)
  const corners = new Float64Array(count * 4)
  for (let i = 0; i < count; i++) { corners.set(result.subarray(i * 5, i * 5 + 4), i * 4) }
  return {segments: result, count, bounds: count === 0 ? {minX: -1, minY: -1, maxX: 1, maxY: 1} : boundsOf(corners)}
}

// --- les courbes qui remplissent le plan : les centres des cases d'une grille, dans l'ordre du tracé, dans le carré
// unité (y vers le bas) ---

const cellsToPoints = (cells, n) => {
  const points = new Float64Array(cells.length)
  for (let i = 0; i < cells.length; i += 2) {
    points[i] = (cells[i] + 0.5) / n
    points[i + 1] = (cells[i + 1] + 0.5) / n
  }
  return points
}

/** Hilbert : 4ⁿ cases ; part en bas à gauche, finit en bas à droite. */
export const hilbertCurve = order => {
  const n = 2 ** order
  const cells = new Float64Array(n * n * 2)
  for (let d = 0; d < n * n; d++) {
    let x = 0
    let y = 0
    let t = d
    for (let s = 1; s < n; s *= 2) {
      const rx = 1 & (t >> 1)
      const ry = 1 & (t ^ rx)
      if (ry === 0) {
        if (rx === 1) {
          x = s - 1 - x
          y = s - 1 - y
        }
        [x, y] = [y, x]
      }
      x += s * rx
      y += s * ry
      t >>= 2
    }
    cells[d * 2] = x
    cells[d * 2 + 1] = n - 1 - y
  }
  return cellsToPoints(cells, n)
}

/** Lebesgue (ordre en Z, de Morton) : 4ⁿ cases, des sauts entre les blocs. */
export const lebesgueCurve = order => {
  const n = 2 ** order
  const cells = new Float64Array(n * n * 2)
  for (let d = 0; d < n * n; d++) {
    let x = 0
    let y = 0
    for (let b = 0; b < order; b++) {
      y |= ((d >> (2 * b)) & 1) << b
      x |= ((d >> (2 * b + 1)) & 1) << b
    }
    cells[d * 2] = x
    cells[d * 2 + 1] = n - 1 - y
  }
  return cellsToPoints(cells, n)
}

/** Peano : 9ⁿ cases, en serpentin. */
export const peanoCurve = order => {
  const n = 3 ** order
  const cells = new Float64Array(n * n * 2)
  for (let d = 0; d < n * n; d++) {
    const digits = []
    let t = d
    for (let k = 0; k < 2 * order; k++) {
      digits.unshift(t % 3)
      t = Math.floor(t / 3)
    }
    let x = 0
    let y = 0
    let sumX = 0 // somme des chiffres de x déjà lus
    let sumY = 0
    for (let k = 0; k < order; k++) {
      const a = digits[2 * k]
      const b = digits[2 * k + 1]
      const xd = sumY % 2 === 0 ? a : 2 - a
      sumX += a
      const yd = sumX % 2 === 0 ? b : 2 - b
      sumY += b
      x = x * 3 + xd
      y = y * 3 + yd
    }
    cells[d * 2] = x
    cells[d * 2 + 1] = n - 1 - y
  }
  return cellsToPoints(cells, n)
}

// Moore : la courbe de Hilbert refermée (L-système LFL+F+LFL), 4ⁿ cases
export const mooreCurve = order => {
  const {text} = rewrite('LFL+F+LFL', parseRules('L=-RF+LFL+FR-#R=+LF-RFR-FL+'), order - 1)
  const {segments, count} = turtle(text, {angle: 90})
  const cells = new Float64Array((count + 1) * 2)
  cells[0] = segments[0]
  cells[1] = segments[1]
  for (let i = 0; i < count; i++) {
    cells[(i + 1) * 2] = segments[i * 5 + 2]
    cells[(i + 1) * 2 + 1] = segments[i * 5 + 3]
  }
  const b = boundsOf(cells)
  for (let i = 0; i < cells.length; i += 2) {
    cells[i] = Math.round(cells[i] - b.minX)
    cells[i + 1] = Math.round(cells[i + 1] - b.minY)
  }
  return cellsToPoints(cells, 2 ** order)
}

/** Les quatre motifs de départ de la courbe personnalisée (ordre 1), dans l'ordre des quarts : bas-gauche d'abord. */
export const CUSTOM_STARTS = {
  u: [[0, 1], [0, 0], [1, 0], [1, 1]], // ∩ (comme Hilbert)
  x: [[0, 1], [1, 0], [1, 1], [0, 0]], // en sablier
  z: [[0, 1], [0, 0], [1, 1], [1, 0]] // en N (comme Lebesgue)
}
export const CUSTOM_DEFAULT = {start: 'u', corners: [['p', 'h'], ['x', 'n'], ['x', 'n'], ['m', 'h']]} // = Hilbert

/**
 * La courbe personnalisée : à chaque ordre, quatre copies de la courbe d'ordre précédent sont posées dans les quatre
 * quarts, dans l'ordre du motif de départ ; chaque copie peut être tournée (`p` +90°, `m` -90°, `r` 180°, `x` non)
 * et retournée (`v` gauche-droite, `h` haut-bas, `n` non) autour du centre de son quart.
 */
export const customCurve = (order, {start = 'u', corners = CUSTOM_DEFAULT.corners} = {}) => {
  const quarters = CUSTOM_STARTS[start] ?? CUSTOM_STARTS.u
  let points = Float64Array.from(quarters.flatMap(([x, y]) => [(x + 0.5) / 2, (y + 0.5) / 2]))
  for (let k = 1; k < order; k++) {
    const next = new Float64Array(points.length * 4)
    quarters.forEach(([qx, qy], q) => {
      const [rotate, mirror] = corners[q] ?? ['x', 'n']
      for (let i = 0; i < points.length; i += 2) {
        let x = points[i] - 0.5
        let y = points[i + 1] - 0.5
        if (rotate === 'p') { [x, y] = [-y, x] } else if (rotate === 'm') { [x, y] = [y, -x] } else if (rotate === 'r') { [x, y] = [-x, -y] }
        if (mirror === 'v') { x = -x } else if (mirror === 'h') { y = -y }
        next[q * points.length + i] = (x + 0.5 + qx) / 2
        next[q * points.length + i + 1] = (y + 0.5 + qy) / 2
      }
    })
    points = next
  }
  return points
}

export const CURVES = {
  hilbert: {build: hilbertCurve, max: 9},
  moore: {build: mooreCurve, max: 9},
  peano: {build: peanoCurve, max: 6},
  lebesgue: {build: lebesgueCurve, max: 9},
  custom: {build: customCurve, max: 9}
}

// --- le bruit ---

/** Le générateur de bruit : bruit de valeur ou de Perlin, `octaves` couches, chacune `falloff` fois moins forte. */
export const makeNoise = ({algorithm, seed, octaves, falloff}) => {
  const random = new Random(seed)
  if (algorithm === 'perlin') {
    return new PerlinNoise(random, Array.from({length: octaves}, (_, k) => ({scale: 2 ** k, amplitude: falloff ** k})))
  }
  return new ValueNoise(random, {octaves, falloff})
}

// --- les couleurs ---

/** Une couleur `#rrggbb` en [r, g, b]. */
export const hexToRgb = hex => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim())
  const v = m ? Number.parseInt(m[1], 16) : 0
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}

/** Une teinte (0 à 1) en [r, g, b], saturation et luminosité fixes. */
export const hueToRgb = (h, light = 0.5) => {
  const f = n => {
    const k = (n + h * 12) % 12
    const a = Math.min(light, 1 - light)
    return Math.round(255 * (light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [f(0), f(8), f(4)]
}

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

// --- le dessin progressif ---

const BUDGET = 12 // millisecondes de calcul par image

/**
 * Un dessin en cours, fait par morceaux (`work`), image par image. Deux sortes :
 * - `raster` (Mandelbrot, Julia, attracteurs, bruit) : une image `pixels` (RGBA) de `width` × `height`, à afficher
 *   agrandie ;
 * - `vector` (L-système, courbes) : des segments dans le monde, `drawn` d'entre eux sont à tracer.
 * Le travail est découpé par le temps (budget par image) et, en tracé progressif, par la vitesse.
 */
export class FractalJob {
  /**
   * @param {object} options
   * @param {string} options.kind - La fractale.
   * @param {object} options.settings - Les réglages (voir `fractalsSettings`).
   * @param {FractalView} options.view - La vue.
   * @param {number} options.width - La largeur de l'image (pixels CSS).
   * @param {number} options.height - La hauteur.
   * @param {number} [options.resolution] - Pixels de calcul par pixel CSS (images seulement).
   * @param {object} [options.data] - Ce qui a été calculé pour la même fractale avec les mêmes réglages (segments,
   *   points d'une courbe) : repris tel quel quand seule la vue change.
   */
  constructor ({kind, settings, view, width, height, resolution = 1, data = null}) {
    this.kind = kind
    this.type = fractalOf(kind).type
    this.settings = settings
    this.params = settings.params[kind]
    this.view = view
    this.width = width
    this.height = height
    this.done = false
    this.progress = 0
    this.time = 0
    this.info = {}
    this.background = hexToRgb(settings.background)
    this.color = hexToRgb(settings.color)
    if (this.type === 'vector' || this.type === 'turtle' || this.type === 'curve') {
      this.mode = 'vector'
      this.data = data ?? this.#vectorData()
      this.drawn = 0
      this.info.segments = this.data.count
      if (this.data.truncated) { this.info.truncated = true }
    } else if (this.type === 'blob') {
      this.mode = 'blob'
      this.frame = 0
      this.noise = makeNoise({algorithm: 'value', seed: 1, octaves: 3, falloff: 0.5})
    } else {
      this.mode = 'raster'
      this.resolution = this.type === 'escape' ? 1 : resolution // l'image d'un ensemble coûte cher : un point par pixel CSS
      this.pw = Math.max(1, Math.round(width * resolution))
      this.ph = Math.max(1, Math.round(height * resolution))
      this.pixels = new Uint8ClampedArray(this.pw * this.ph * 4)
      this.#fill(this.background)
      this.row = 0
      this.pass = 0
      if (this.type === 'escape') { this.#startEscape() }
      if (this.type === 'attractor') { this.#startAttractor() }
      if (this.type === 'noise') { this.#startNoise() }
    }
  }

  #fill ([r, g, b]) {
    const p = this.pixels
    for (let i = 0; i < p.length; i += 4) {
      p[i] = r
      p[i + 1] = g
      p[i + 2] = b
      p[i + 3] = 255
    }
  }

  // la quantité de travail par image en tracé progressif : le tout en 10 s (vitesse 1) à une image (vitesse 100)
  #perFrame (total) {
    const {progressive, speed} = this.settings
    if (!progressive || speed >= 100) { return Infinity }
    const frames = Math.max(1, Math.round(60 * (10 - speed / 10)))
    return Math.max(1, Math.ceil(total / frames))
  }

  /**
   * Un morceau du travail (dans le budget de temps, et la vitesse du tracé progressif).
   * @param {boolean} [all] - Tout finir (dans le budget de temps), sans tenir compte de la vitesse.
   * @returns {boolean} Quelque chose a changé.
   */
  work (all = false) {
    if (this.done) { return false }
    const start = performance.now()
    const deadline = start + BUDGET
    if (this.mode === 'vector') { this.#workVector(all) }
    if (this.mode === 'raster') {
      if (this.type === 'escape') { this.#workEscape(deadline) }
      if (this.type === 'attractor') { this.#workAttractor(deadline, all) }
      if (this.type === 'noise') { this.#workNoise(deadline) }
    }
    if (this.mode === 'blob') { this.frame += 1 }
    this.time += performance.now() - start
    return true
  }

  // --- tracés ---

  #vectorData () {
    if (this.type === 'turtle') {
      const p = this.params
      const {text, truncated} = rewrite(p.axiom, parseRules(p.rules), p.order)
      const t = turtle(text, p)
      return {...t, truncated}
    }
    const p = this.params
    const points = this.kind === 'custom'
      ? customCurve(p.order, {start: p.start, corners: p.corners})
      : CURVES[this.kind].build(p.order)
    const count = points.length / 2 - 1
    const segments = new Float64Array(count * 5)
    for (let i = 0; i < count; i++) { segments.set([points[i * 2], points[i * 2 + 1], points[i * 2 + 2], points[i * 2 + 3], 1], i * 5) }
    return {segments, count, bounds: {minX: 0, minY: 0, maxX: 1, maxY: 1}, points}
  }

  #workVector (all) {
    const total = this.data.count
    this.drawn = all ? total : Math.min(total, this.drawn + this.#perFrame(total))
    this.progress = total === 0 ? 1 : this.drawn / total
    if (this.drawn >= total) { this.done = true }
  }

  /** La couleur d'un segment (arc-en-ciel le long du tracé, sinon la couleur du tracé), en `rgb()`. */
  segmentColor (i) {
    if (this.settings.palette === 'rainbow') {
      const [r, g, b] = hueToRgb(0.85 * i / Math.max(1, this.data.count))
      return `rgb(${r} ${g} ${b})`
    }
    return this.settings.color
  }

  // --- Mandelbrot et Julia : deux passes (blocs de 4 pixels, puis chaque pixel), ligne par ligne ---

  #startEscape () {
    const p = this.params
    this.iterations = escapeIterations(p.iterations, this.view.zoom, p.auto)
    this.info.iterations = this.iterations
    this.info.precision = this.view.zoom > PRECISION_ZOOM
    this.c = this.kind === 'julia' ? [p.re, p.im] : null
  }

  #escapeColor (t) {
    if (t < 0) { return this.settings.palette === 'rainbow' ? [0, 0, 0] : this.background }
    if (this.settings.palette === 'rainbow') { return hueToRgb((((t / 40 + 0.62) % 1) + 1) % 1) }
    const f = 0.5 - 0.5 * Math.cos(Math.PI * ((t / 20) % 2)) // va et vient entre le fond et la couleur
    return mix(this.background, this.color, f)
  }

  #workEscape (deadline) {
    const {pw, ph, pixels, view} = this
    const r = this.resolution
    const block = this.pass === 0 ? 4 : 1
    while (performance.now() < deadline && !this.done) {
      const y = this.row
      for (let x = 0; x < pw; x += block) {
        if (block === 1 && this.pass === 1 && x % 4 === 0 && y % 4 === 0) { continue } // déjà calculé
        const [wx, wy] = view.toWorld((x + block / 2) / r, (y + block / 2) / r, this.width, this.height)
        const t = this.c === null ? mandelbrotTime(wx, wy, this.iterations) : escapeTime(wx, wy, this.c[0], this.c[1], this.iterations)
        const [cr, cg, cb] = this.#escapeColor(t)
        for (let by = y; by < Math.min(ph, y + block); by++) {
          for (let bx = x; bx < Math.min(pw, x + block); bx++) {
            const k = (by * pw + bx) * 4
            pixels[k] = cr
            pixels[k + 1] = cg
            pixels[k + 2] = cb
          }
        }
      }
      this.row += block
      if (this.row >= ph) {
        this.row = 0
        this.pass += 1
        if (this.pass === 2) { this.done = true }
      }
    }
    this.progress = this.done ? 1 : (this.pass === 0 ? 0.06 * this.row / ph : 0.06 + 0.94 * this.row / ph)
  }

  // --- attracteurs : les points tombent dans une image de densité ---

  #startAttractor () {
    const p = this.params
    this.total = p.points * 1000
    this.iterated = 0
    this.step = ATTRACTORS[this.kind].step(p)
    ;[this.x, this.y] = ATTRACTORS[this.kind].start
    for (let i = 0; i < 100; i++) { [this.x, this.y] = this.step(this.x, this.y) }
    this.density = new Float32Array(this.pw * this.ph)
    this.max = 0
    this.info.points = this.total
  }

  #workAttractor (deadline, all) {
    const {pw, ph, density, view} = this
    const r = this.resolution
    const goal = Math.min(this.total, all ? this.total : this.iterated + this.#perFrame(this.total))
    const sx = view.scale * r
    const ox = pw / 2 - view.cx * sx
    const oy = ph / 2 - view.cy * sx * (view.flipY ? -1 : 1)
    const fy = view.flipY ? -sx : sx
    let {x, y, max} = this
    let i = this.iterated
    while (i < goal) {
      const end = Math.min(goal, i + 20000)
      for (; i < end; i++) {
        [x, y] = this.step(x, y)
        const px = Math.floor(ox + x * sx)
        const py = Math.floor(oy + y * fy)
        if (px >= 0 && py >= 0 && px < pw && py < ph) {
          const k = py * pw + px
          const v = density[k] + 1
          density[k] = v
          if (v > max) { max = v }
        }
      }
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        this.info.diverged = true
        i = this.total
        break
      }
      if (performance.now() > deadline) { break }
    }
    this.x = x
    this.y = y
    this.max = max
    this.iterated = i
    this.progress = this.iterated / this.total
    if (this.iterated >= this.total) { this.done = true }
    this.#paintDensity()
  }

  #paintDensity () {
    const {density, pixels, background, color} = this
    const rainbow = this.settings.palette === 'rainbow'
    const scale = 1 / Math.log(1 + Math.max(1, this.max))
    for (let k = 0; k < density.length; k++) {
      const d = density[k]
      if (d === 0) { continue }
      const t = Math.pow(Math.log(1 + d) * scale, 0.6)
      const c = rainbow ? hueToRgb(0.7 * (1 - t)) : color // arc-en-ciel : du bleu (rare) au rouge (dense)
      const p = k * 4
      pixels[p] = background[0] + (c[0] - background[0]) * t
      pixels[p + 1] = background[1] + (c[1] - background[1]) * t
      pixels[p + 2] = background[2] + (c[2] - background[2]) * t
    }
  }

  // --- bruit : une valeur par case, ligne par ligne ; l'histogramme des valeurs ---

  #startNoise () {
    const p = this.params
    this.noise = makeNoise(p)
    this.histogram = new Uint32Array(64)
    this.cell = Math.max(1, Math.round(p.cell * this.resolution))
  }

  #noiseColor (v) {
    if (this.settings.palette === 'rainbow') { return hueToRgb(0.85 * v) }
    return mix(this.background, this.color, v)
  }

  #workNoise (deadline) {
    const {pw, ph, pixels, view, cell} = this
    const r = this.resolution
    const frequency = this.params.frequency
    while (performance.now() < deadline && !this.done) {
      const y = this.row
      for (let x = 0; x < pw; x += cell) {
        const [wx, wy] = view.toWorld((x + cell / 2) / r, (y + cell / 2) / r, this.width, this.height)
        const v = Math.max(0, Math.min(1, this.noise.get(wx * frequency, wy * frequency)))
        this.histogram[Math.min(63, Math.floor(v * 64))] += 1
        const [cr, cg, cb] = this.#noiseColor(v)
        for (let by = y; by < Math.min(ph, y + cell); by++) {
          for (let bx = x; bx < Math.min(pw, x + cell); bx++) {
            const k = (by * pw + bx) * 4
            pixels[k] = cr
            pixels[k + 1] = cg
            pixels[k + 2] = cb
          }
        }
      }
      this.row += cell
      if (this.row >= ph) { this.done = true }
    }
    this.progress = this.done ? 1 : this.row / ph
  }

  // --- la forme molle : un contour qui ondule ---

  /** Les points du contour de la forme molle, à l'image `frame`, autour de (0, 0). */
  blobPoints (radius) {
    const p = this.params
    const points = []
    const amplitude = radius * p.amplitude / 100
    const t = this.frame
    for (let i = 0; i < p.points; i++) {
      const angle = i * 2 * Math.PI / p.points
      const offset = p.waves > 0
        ? amplitude * Math.sin(angle * p.waves + t * 0.05)
        : amplitude * (2 * this.noise.get(t * 0.005 + p.roughness * (1 + Math.cos(angle)), t * 0.005 + p.roughness * (1 + Math.sin(angle)), t * 0.005) - 1)
      points.push([(radius + offset) * Math.cos(angle), (radius + offset) * Math.sin(angle)])
    }
    return points
  }
}

/** La vue de départ d'une fractale, cadrée dans l'image. */
export const defaultView = (kind, settings, width, height, data = null) => {
  const type = fractalOf(kind).type
  const params = settings.params[kind]
  if (kind === 'mandelbrot') { return new FractalView(0, 0, 1, true).fit({minX: -2.4, minY: -1.25, maxX: 0.9, maxY: 1.25}, width, height, 0.02) }
  if (kind === 'julia') { return new FractalView(0, 0, 1, true).fit({minX: -1.7, minY: -1.15, maxX: 1.7, maxY: 1.15}, width, height, 0.02) }
  if (type === 'attractor') { return new FractalView().fit(boundsOf(attractorPoints(kind, params, 20000)), width, height) }
  if (type === 'curve') { return new FractalView().fit({minX: 0, minY: 0, maxX: 1, maxY: 1}, width, height, 0.04) }
  if (type === 'turtle') { return new FractalView().fit(data?.bounds ?? {minX: -1, minY: -1, maxX: 1, maxY: 1}, width, height, 0.04) }
  const v = new FractalView(width / 2, height / 2, 1)
  return v
}

/**
 * Le SVG d'un tracé (L-système, courbe), tel qu'il est affiché.
 * @returns {string} Le SVG autonome.
 */
export const vectorSvg = (job, width, height) => {
  const {segments, count} = job.data
  const view = job.view
  const ratio = view.scale / view.initial
  const round = v => Math.round(v * 10) / 10
  const paths = []
  const chunk = job.settings.palette === 'rainbow' ? 500 : Infinity
  let d = ''
  let last = null
  let first = 0
  let width0 = segments[4]
  const flush = (i) => {
    if (d === '') { return }
    const stroke = job.settings.palette === 'rainbow' ? job.segmentColor(first) : job.settings.color
    paths.push(`<path d="${d}" stroke="${stroke}" stroke-width="${round(Math.max(0.5, width0 * ratio))}"/>`)
    d = ''
    last = null
    first = i
  }
  for (let i = 0; i < count; i++) {
    const k = i * 5
    if (segments[k + 4] !== width0 || i - first >= chunk) {
      flush(i)
      width0 = segments[k + 4]
    }
    const [x1, y1] = view.toScreen(segments[k], segments[k + 1], width, height).map(round)
    const [x2, y2] = view.toScreen(segments[k + 2], segments[k + 3], width, height).map(round)
    if (last === null || last[0] !== x1 || last[1] !== y1) { d += `M${x1} ${y1}` }
    d += `L${x2} ${y2}`
    last = [x2, y2]
  }
  flush(count)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect width="100%" height="100%" fill="${job.settings.background}"/><g fill="none" stroke-linecap="round" stroke-linejoin="round">${paths.join('')}</g></svg>`
}

// ////////////////////////////////////////////
// 2. Les réglages
// ////////////////////////////////////////////

// les réglages de chaque fractale : `int` et `float` [défaut, minimum, maximum, pas], `bool`, `choice` (options),
// `text` ; item `simu-fractals-<fractale>-<clé>`
const attractor = values => [
  ...['a', 'b', 'c', 'd'].filter(k => k in values).map(k => ({key: k, label: k, type: 'float', limits: [values[k], -10, 10, 0.001]})),
  ...('variant' in values ? [{key: 'variant', label: 'Variante', type: 'bool', value: false}] : []),
  {key: 'points', label: 'Points (milliers)', type: 'int', limits: [500, 10, 5000, 10]}
]
const ROTATIONS = [{label: 'Sans rotation', value: 'x'}, {label: '+90°', value: 'p'}, {label: '-90°', value: 'm'}, {label: '180°', value: 'r'}]
const MIRRORS = [{label: 'Sans miroir', value: 'n'}, {label: 'Gauche-droite', value: 'v'}, {label: 'Haut-bas', value: 'h'}]
const CORNER_NAMES = ['Premier quart', 'Deuxième quart', 'Troisième quart', 'Quatrième quart']
const curveOrder = (value, max) => ({key: 'order', label: 'Ordre', type: 'int', limits: [value, 1, max, 1]})

export const FRACTAL_PARAMS = {
  mandelbrot: [
    {key: 'iterations', label: 'Itérations', type: 'int', limits: [200, 50, 5000, 50]},
    {key: 'auto', label: 'Plus d\'itérations avec le zoom', type: 'bool', value: true}
  ],
  julia: [
    {key: 'preset', label: 'Modèle', type: 'choice', options: JULIA_PRESETS.map(p => ({label: p.label, value: p.value})), value: 'rabbit', none: 'Personnalisé'},
    {key: 're', label: 'c, partie réelle', type: 'float', limits: [-0.12256, -2, 2, 0.0001]},
    {key: 'im', label: 'c, partie imaginaire', type: 'float', limits: [0.74486, -2, 2, 0.0001]},
    {key: 'iterations', label: 'Itérations', type: 'int', limits: [300, 50, 5000, 50]},
    {key: 'auto', label: 'Plus d\'itérations avec le zoom', type: 'bool', value: true}
  ],
  clifford: attractor({a: -1.4, b: 1.6, c: 1, d: 0.7}),
  gumowski: attractor({a: -0.31, b: 1}),
  henon: attractor({a: 1.4, b: 0.3, variant: false}),
  hopalong: attractor({a: 2, b: 1, c: 0, variant: false}),
  tinkerbell: attractor({a: 0.9, b: -0.6013, c: 2, d: 0.5}),
  lsystem: [
    {key: 'preset', label: 'Modèle', type: 'choice', options: LSYSTEM_PRESETS.map(p => ({label: p.label, value: p.value})), value: 'tree', none: 'Personnalisé'},
    {key: 'axiom', label: 'Axiome', type: 'text', value: 'F'},
    {key: 'rules', label: 'Règles', type: 'text', value: 'F=FF+[+F-F-F]-[-F+F+F]'},
    {key: 'order', label: 'Ordre', type: 'int', limits: [4, 0, 15, 1]},
    {key: 'angle', label: 'Angle (°)', type: 'float', limits: [22.5, -360, 360, 0.1]},
    {key: 'lengthScale', label: 'Facteur de longueur', type: 'float', limits: [1, 0.01, 10, 0.001]},
    {key: 'angleIncrement', label: 'Incrément d\'angle (°)', type: 'float', limits: [0, -180, 180, 0.1]},
    {key: 'width', label: 'Épaisseur', type: 'float', limits: [1, 0.1, 30, 0.1]},
    {key: 'widthScale', label: 'Facteur d\'épaisseur', type: 'float', limits: [1, 0.01, 10, 0.01]}
  ],
  hilbert: [curveOrder(5, 9)],
  moore: [curveOrder(5, 9)],
  peano: [curveOrder(3, 6)],
  lebesgue: [curveOrder(4, 9)],
  custom: [
    curveOrder(4, 9),
    {key: 'start', label: 'Motif', type: 'choice', options: [{label: 'En ∩', value: 'u'}, {label: 'En sablier', value: 'x'}, {label: 'En N', value: 'z'}], value: 'u'},
    ...CORNER_NAMES.flatMap((name, q) => [
      {key: `rotate${q + 1}`, label: `${name} : rotation`, type: 'choice', options: ROTATIONS, value: CUSTOM_DEFAULT.corners[q][0]},
      {key: `mirror${q + 1}`, label: `${name} : miroir`, type: 'choice', options: MIRRORS, value: CUSTOM_DEFAULT.corners[q][1]}
    ])
  ],
  noise: [
    {key: 'algorithm', label: 'Bruit', type: 'choice', options: [{label: 'De valeur', value: 'value'}, {label: 'De Perlin', value: 'perlin'}], value: 'value'},
    {key: 'seed', label: 'Graine', type: 'int', limits: [1, 1, 9999, 1]},
    {key: 'frequency', label: 'Fréquence', type: 'float', limits: [0.01, 0.0001, 1, 0.0001]},
    {key: 'octaves', label: 'Octaves', type: 'int', limits: [4, 1, 8, 1]},
    {key: 'falloff', label: 'Atténuation', type: 'float', limits: [0.5, 0.1, 0.9, 0.05]},
    {key: 'cell', label: 'Taille des cases', type: 'int', limits: [2, 1, 16, 1]},
    {key: 'histogram', label: 'Histogramme', type: 'bool', value: false}
  ],
  blob: [
    {key: 'points', label: 'Points', type: 'int', limits: [64, 3, 360, 1]},
    {key: 'radius', label: 'Rayon (%)', type: 'int', limits: [30, 5, 45, 1]},
    {key: 'amplitude', label: 'Amplitude (%)', type: 'int', limits: [20, 0, 80, 1]},
    {key: 'waves', label: 'Ondulations (0 : bruit)', type: 'int', limits: [0, 0, 20, 1]},
    {key: 'roughness', label: 'Rugosité', type: 'float', limits: [1.5, 0.1, 10, 0.1]},
    {key: 'filled', label: 'Remplie', type: 'bool', value: true}
  ]
}

/** Les items communs. */
export const FRACTALS_ITEMS = {
  kind: 'simu-fractals-kind',
  background: 'simu-fractals-background',
  color: 'simu-fractals-color',
  palette: 'simu-fractals-palette',
  progressive: 'simu-fractals-progressive',
  speed: 'simu-fractals-speed'
}
export const paramItem = (kind, key) => `simu-fractals-${kind}-${key}`
export const PALETTES = [{label: 'Couleur du tracé', value: 'color'}, {label: 'Arc-en-ciel', value: 'rainbow'}]

const readParam = (spec, value) => {
  switch (spec.type) {
    case 'int': {
      const [fallback, min, max] = spec.limits
      return toInteger(value, {fallback, min, max})
    }
    case 'float': {
      const [fallback, min, max] = spec.limits
      return clamp(toNumber(String(value ?? '').replace(',', '.'), fallback), min, max)
    }
    case 'bool': return value === undefined ? spec.value : value === 'yes'
    case 'choice': return spec.options.some(o => o.value === value) || (spec.none && value === '') ? value : spec.value
    default: return value === undefined || value === '' ? spec.value : String(value)
  }
}

/**
 * Les réglages, lus dans les items (défauts si absents, bornés sinon).
 * @param {object} [items] - Les items `simu-fractals-*`.
 * @returns {{kind: string, background: string, color: string, palette: string, progressive: boolean, speed: number, params: object}}
 *   Les réglages, avec ceux de chaque fractale dans `params`.
 */
export const fractalsSettings = (items = {}) => {
  const params = {}
  for (const [kind, specs] of Object.entries(FRACTAL_PARAMS)) {
    params[kind] = Object.fromEntries(specs.map(spec => [spec.key, readParam(spec, items[paramItem(kind, spec.key)])]))
  }
  const custom = params.custom
  custom.corners = [1, 2, 3, 4].map(q => [custom[`rotate${q}`], custom[`mirror${q}`]])
  const color = value => /^#[0-9a-f]{6}$/i.test(value ?? '') ? value : null
  const speed = Number.parseInt(items[FRACTALS_ITEMS.speed], 10)
  return {
    kind: fractalOf(items[FRACTALS_ITEMS.kind]).value,
    background: color(items[FRACTALS_ITEMS.background]) ?? '#0b1020',
    color: color(items[FRACTALS_ITEMS.color]) ?? '#ffd27a',
    palette: items[FRACTALS_ITEMS.palette] === 'color' ? 'color' : 'rainbow',
    progressive: items[FRACTALS_ITEMS.progressive] !== 'no',
    speed: Number.isNaN(speed) ? 70 : Math.min(100, Math.max(1, speed)),
    params
  }
}

/** Les items d'un modèle (L-système, Julia) : ses valeurs, à écrire d'un coup. */
export const presetItems = (kind, value) => {
  if (kind === 'lsystem') {
    const p = LSYSTEM_PRESETS.find(x => x.value === value)
    if (!p) { return [] }
    const values = {lengthScale: 1, angleIncrement: 0, width: 1, widthScale: 1, ...p}
    return ['axiom', 'rules', 'order', 'angle', 'lengthScale', 'angleIncrement', 'width', 'widthScale']
      .map(key => ({item: paramItem(kind, key), value: String(values[key])}))
  }
  if (kind === 'julia') {
    const p = JULIA_PRESETS.find(x => x.value === value)
    return p ? [{item: paramItem(kind, 're'), value: String(p.re)}, {item: paramItem(kind, 'im'), value: String(p.im)}] : []
  }
  return []
}

// ////////////////////////////////////////////
// 3. Le contrôleur
// ////////////////////////////////////////////

const RESTART_DELAY = 150 // ms sans zoom ni déplacement avant de recalculer l'image
const ANNOUNCE_DELAY = 200

/**
 * Le contrôleur : la fractale choisie, sa vue (une par fractale, gardée quand on en change), le dessin en cours. Créé
 * à l'import du module. Le travail est fait image par image (`tick`, appelé par l'image).
 *
 * | Événement reçu | Effet |
 * | --- | --- |
 * | `simuFractalsRedraw` | recommence le dessin (le tracé progressif rejoue) |
 * | `simuFractalsFinish` | finit le dessin tout de suite |
 * | `simuFractalsReset` | revient à la vue de départ |
 * | `simuFractalsZoom {x, y, factor}` | zoom autour d'un point de l'image |
 * | `simuFractalsPan {dx, dy}` | déplace l'image |
 * | `simuFractalsJulia` | l'ensemble de Julia du point au centre de Mandelbrot |
 *
 * @fires simuFractalsJob - Un nouveau dessin commence (`{mode}` : `raster`, `vector`, `blob`).
 * @fires simuFractalsMoved - La vue a changé (`{zoom: {x, y, factor}}` ou `{pan: {dx, dy}}`) : l'image s'en sert
 *   d'aperçu en attendant le nouveau calcul.
 * @fires simuFractalsState - L'état (avancement, zoom, centre, mesures), au plus cinq fois par seconde.
 * @item {in/out} simu-fractals-* - Les réglages (`FRACTALS_ITEMS`).
 */
export class SimuFractalsController extends WController {
  constructor () {
    super()
    this.settings = fractalsSettings()
    this.views = new Map()
    this.cache = new Map() // tracés déjà calculés : clé → données
    this.job = null
    this.width = 0
    this.height = 0
    this.resolution = 1
    this.dirty = 0 // l'instant du dernier zoom ou déplacement (0 : rien en attente)
    this.signature = ''
    this.announced = 0
    const items = [...Object.values(FRACTALS_ITEMS)]
    for (const [kind, specs] of Object.entries(FRACTAL_PARAMS)) { for (const spec of specs) { items.push(paramItem(kind, spec.key)) } }
    this.listen(['simuFractalsRedraw', 'simuFractalsFinish', 'simuFractalsReset', 'simuFractalsZoom', 'simuFractalsPan', 'simuFractalsJulia'])
    this.observeItems(items)
  }

  get kind () { return this.settings.kind }
  get type () { return fractalOf(this.kind).type }

  itemsChanged (items) {
    const old = this.settings
    const s = fractalsSettings(items)
    this.settings = s
    // un modèle choisi : ses valeurs ; une valeur changée à la main : plus de modèle
    for (const kind of ['lsystem', 'julia']) {
      const preset = s.params[kind].preset
      if (preset !== '' && preset !== old.params[kind].preset && this.signature !== '') {
        this.setItems(presetItems(kind, preset))
      } else if (preset !== '' && !this.#presetMatches(kind, s.params[kind])) {
        this.setItem(paramItem(kind, 'preset'), '')
      }
    }
    const signature = JSON.stringify([s.kind, s.params[s.kind], s.background, s.color, s.palette, s.progressive, s.speed])
    if (signature === this.signature) { return }
    const refit = this.signature !== '' && old.kind === s.kind && ['attractor', 'turtle'].includes(this.type) &&
      JSON.stringify(old.params[s.kind]) !== JSON.stringify(s.params[s.kind]) && !this.#onlyColors(old, s)
    this.signature = signature
    if (refit) { this.views.delete(s.kind) }
    this.restart()
  }

  #onlyColors (a, b) { return a.kind === b.kind && JSON.stringify(a.params[a.kind]) === JSON.stringify(b.params[b.kind]) }

  #presetMatches (kind, params) {
    const values = Object.fromEntries(presetItems(kind, params.preset).map(({item, value}) => [item.slice(paramItem(kind, '').length), value]))
    return Object.entries(values).every(([key, value]) => {
      const spec = FRACTAL_PARAMS[kind].find(p => p.key === key)
      return readParam(spec, value) === params[key]
    })
  }

  /** La taille de l'image (pixels CSS) et la densité de l'écran. */
  resize (width, height, ratio) {
    if (width === this.width && height === this.height) { return }
    const first = this.width === 0
    if (!first) {
      // la vue garde son centre et son échelle ; les vues de départ sont recadrées
      for (const [kind, view] of this.views) { if (view.scale === view.initial) { this.views.delete(kind) } }
    }
    this.width = width
    this.height = height
    this.resolution = Math.min(2, Math.max(1, ratio))
    this.restart()
  }

  #data (kind) {
    const key = JSON.stringify([kind, this.settings.params[kind]])
    return {key, data: this.cache.get(key) ?? null}
  }

  /** La vue de la fractale choisie (celle de départ si elle n'a pas encore servi). */
  view (data = null) {
    const kind = this.kind
    if (!this.views.has(kind)) { this.views.set(kind, defaultView(kind, this.settings, this.width, this.height, data)) }
    return this.views.get(kind)
  }

  /** Recommence le dessin. */
  restart () {
    if (this.width === 0) { return }
    const kind = this.kind
    const {key, data} = this.#data(kind)
    this.job = new FractalJob({kind, settings: this.settings, view: this.view(data) ?? null, width: this.width, height: this.height, resolution: this.resolution, data})
    if (this.job.mode === 'vector') {
      if (data === null) {
        this.cache.clear()
        this.cache.set(key, this.job.data)
      }
      if (!this.views.has(kind) || data === null) {
        if (this.views.get(kind)?.scale === this.views.get(kind)?.initial) { this.views.delete(kind) }
        this.job.view = this.view(this.job.data)
      }
    }
    this.dirty = 0
    this.emit('simuFractalsJob', {mode: this.job.mode})
    this.announce(true)
  }

  /**
   * Le travail d'une image.
   * @returns {boolean} L'image a changé.
   */
  tick () {
    if (this.job === null) { return false }
    if (this.dirty > 0) {
      if (performance.now() - this.dirty < RESTART_DELAY) { return false }
      this.restart()
    }
    const changed = this.job.work()
    this.announce()
    return changed
  }

  /** Le dessin tourne encore (ou la forme molle, qui bouge toujours). */
  get busy () { return this.job !== null && (!this.job.done || this.dirty > 0) }

  simuFractalsRedrawDispatched () { this.restart() }

  simuFractalsFinishDispatched () {
    if (this.job === null) { return }
    for (let i = 0; i < 1000 && !this.job.done; i++) { this.job.work(true) }
    this.emit('simuFractalsJob', {mode: this.job.mode, finished: true})
    this.announce(true)
  }

  simuFractalsResetDispatched () {
    this.views.delete(this.kind)
    this.restart()
  }

  #moved (payload) {
    if (this.job?.mode === 'vector') {
      this.emit('simuFractalsMoved', payload)
      this.announce(true)
      return
    }
    this.dirty = performance.now()
    this.emit('simuFractalsMoved', payload)
    this.announce(true)
  }

  simuFractalsZoomDispatched ({x, y, factor}) {
    if (this.type === 'blob' || this.job === null) { return }
    this.view().zoomAt(x, y, factor, this.width, this.height)
    this.#moved({zoom: {x, y, factor}})
  }

  simuFractalsPanDispatched ({dx, dy}) {
    if (this.type === 'blob' || this.job === null) { return }
    this.view().pan(dx, dy)
    this.#moved({pan: {dx, dy}})
  }

  simuFractalsJuliaDispatched () {
    const view = this.views.get('mandelbrot')
    if (!view) { return }
    const round = v => String(Math.round(v * 1e6) / 1e6)
    this.views.delete('julia')
    this.setItems([
      {item: paramItem('julia', 'preset'), value: ''},
      {item: paramItem('julia', 're'), value: round(view.cx)},
      {item: paramItem('julia', 'im'), value: round(view.cy)},
      {item: FRACTALS_ITEMS.kind, value: 'julia'}
    ])
  }

  /** Annonce l'état, au plus cinq fois par seconde (toujours avec `force`). */
  announce (force = false) {
    const now = performance.now()
    if ((!force && now - this.announced < ANNOUNCE_DELAY) || this.job === null) { return }
    this.announced = now
    const job = this.job
    const view = job.view
    this.emit('simuFractalsState', {
      kind: this.kind,
      type: this.type,
      progress: job.progress,
      done: job.done && this.dirty === 0,
      time: job.time,
      zoom: view?.zoom ?? 1,
      cx: view?.cx ?? 0,
      cy: view?.cy ?? 0,
      scale: view?.scale ?? 1,
      ...job.info
    })
  }
}
export const simuFractalsController = new SimuFractalsController()

// ////////////////////////////////////////////
// 4. La vue
// ////////////////////////////////////////////

css(/* css */ `
simu-fractals { display: block; }
simu-fractals-board { display: block; min-width: 0; }
simu-fractals-board .sfr-stage { position: relative; height: max(22rem, calc(100dvh - 10.5rem)); border-radius: .3rem;
  overflow: hidden; box-shadow: var(--rc-elevation-1); background: #0b1020; }
[display-mode="phone"] simu-fractals-board .sfr-stage { height: min(70dvh, 100vw); }
simu-fractals-board canvas { display: block; touch-action: none; cursor: grab; }
simu-fractals-board canvas.sfr-dragging { cursor: grabbing; }
simu-fractals-panel .sfr-colors { display: grid; grid-template-columns: auto 3rem auto 3rem; align-items: center; gap: .4rem .6rem; }
simu-fractals-panel .sfr-colors span { color: var(--rc-text-muted); font-size: .9rem; }
simu-fractals-panel input[type="color"] { width: 3rem; height: 1.8rem; padding: 0; border: 1px solid var(--rc-border);
  border-radius: .3rem; background: none; cursor: pointer; }
simu-fractals-panel .sfr-field { display: flex; flex-direction: column; gap: .2rem; }
simu-fractals-panel .sfr-field > span { color: var(--rc-text-muted); font-size: .9rem; }
simu-fractals-panel .sfr-warning { color: var(--rc-warning); }
simu-fractals-panel rc-textarea textarea, simu-fractals-panel .sfr-mono input { font-family: ui-monospace, monospace; }
`, {name: 'simu-fractals'})

/**
 * L'image : un canvas à la taille de la place disponible. Elle fait avancer le dessin image par image, l'affiche
 * (image agrandie, segments, forme molle, histogramme du bruit) et traduit les gestes : molette ou pincement (zoom),
 * glisser (déplacer), double-clic (zoom ×2, ÷2 avec Maj). En attendant le nouveau calcul, l'ancienne image, décalée ou
 * agrandie, sert d'aperçu. Elle fait aussi l'export (PNG, ou SVG pour les tracés).
 * @fires simuFractalsZoom - Zoom autour d'un point de l'image.
 * @fires simuFractalsPan - Déplace l'image.
 * @listens simuFractalsJob - Un nouveau dessin commence.
 * @listens simuFractalsMoved - La vue a changé : l'ancienne image, décalée ou agrandie, sert d'aperçu.
 * @listens fractalsExport - Exporte l'image (action de l'en-tête de la vue) : PNG, ou SVG pour les tracés.
 */
export class SimuFractalsBoard extends WComponent {
  attach () {
    this.innerHTML(/* html */ '<div class="sfr-stage"><canvas></canvas></div>')
    this.elStage = this.element.querySelector('.sfr-stage')
    this.elCanvas = this.element.querySelector('canvas')
    this.canvas = new SimuCanvas(this.elCanvas)
    this.image = document.createElement('canvas') // l'image calculée (pixels)
    this.preview = document.createElement('canvas') // l'aperçu pendant un zoom ou un déplacement
    this.hasPreview = false
    this.shown = 0 // segments déjà tracés
    this.fresh = true // tout redessiner
    this.pointers = new Map()
    this.animated = false
    this.resizeObserver = new ResizeObserver(() => this.#fit())
    this.resizeObserver.observe(this.elStage)
    this.observeDom(this.elCanvas, 'wheel', 'wheel', {passive: false})
    this.observeDom(this.elCanvas, 'pointerdown', 'pointerDown')
    this.observeDom(this.elCanvas, 'pointermove', 'pointerMove')
    this.observeDom(this.elCanvas, 'pointerup', 'pointerUp')
    this.observeDom(this.elCanvas, 'pointercancel', 'pointerUp')
    this.observeDom(this.elCanvas, 'dblclick', 'doubleClick')
    this.listen(['simuFractalsJob', 'simuFractalsMoved', 'fractalsExport'])
    this.#fit()
    this.#animate()
  }

  detach () { this.resizeObserver.disconnect() }

  #fit () {
    const width = Math.floor(this.elStage.clientWidth)
    const height = Math.floor(this.elStage.clientHeight)
    if (width === 0 || height === 0 || (width === this.canvas.width && height === this.canvas.height)) { return }
    this.canvas.resize(width, height)
    this.fresh = true
    simuFractalsController.resize(width, height, globalThis.devicePixelRatio ?? 1)
    this.#animate()
  }

  #animate () {
    if (!this.animated) {
      this.animated = true
      this.setAnimationFrame('frameUpdate', 'frameRender')
    }
  }

  simuFractalsJobDispatched ({finished}) {
    if (!finished) { this.fresh = true }
    this.#animate()
  }

  // l'aperçu : l'image affichée, décalée ou agrandie
  simuFractalsMovedDispatched ({zoom, pan}) {
    this.fresh = true
    const job = simuFractalsController.job
    if (job?.mode === 'raster') {
      const {width} = this.canvas
      const p = this.preview
      if (p.width !== this.elCanvas.width || p.height !== this.elCanvas.height) {
        p.width = this.elCanvas.width
        p.height = this.elCanvas.height
      }
      const ctx = p.getContext('2d')
      const r = this.elCanvas.width / width
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.fillStyle = simuFractalsController.settings.background
      ctx.fillRect(0, 0, p.width, p.height)
      if (zoom) {
        ctx.setTransform(zoom.factor, 0, 0, zoom.factor, zoom.x * r * (1 - zoom.factor), zoom.y * r * (1 - zoom.factor))
      } else {
        ctx.setTransform(1, 0, 0, 1, pan.dx * r, pan.dy * r)
      }
      ctx.drawImage(this.elCanvas, 0, 0)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      this.hasPreview = true
    }
    this.#animate()
  }

  frameUpdate () { if (simuFractalsController.tick()) { this.changed = true } }

  frameRender () {
    const controller = simuFractalsController
    const job = controller.job
    if (job !== null && (this.changed || this.fresh || job.mode === 'blob')) {
      this.changed = false
      this.#draw(job)
    }
    if (!controller.busy && job?.mode !== 'blob' && !this.fresh) {
      this.animated = false
      this.unsetAnimationFrame()
      controller.announce(true)
    }
  }

  #draw (job) {
    const {ctx, width, height} = this.canvas
    ctx.imageSmoothingEnabled = true
    if (job.mode === 'raster') { this.#drawRaster(job) }
    if (job.mode === 'vector') { this.#drawVector(job) }
    if (job.mode === 'blob') { this.#drawBlob(job) }
    if (job.type === 'noise' && job.params.histogram) { this.#drawHistogram(job, ctx, width, height) }
  }

  #drawRaster (job) {
    const {ctx, width, height} = this.canvas
    const waiting = simuFractalsController.dirty > 0
    if (waiting && this.hasPreview) {
      ctx.drawImage(this.preview, 0, 0, width, height)
      this.fresh = false
      return
    }
    if (this.image.width !== job.pw || this.image.height !== job.ph) {
      this.image.width = job.pw
      this.image.height = job.ph
    }
    this.image.getContext('2d').putImageData(new ImageData(job.pixels, job.pw, job.ph), 0, 0)
    // calcul ligne par ligne : l'aperçu sous les lignes pas encore calculées
    const rows = job.type === 'attractor' || job.done || (job.type === 'escape' && job.pass > 0) ? job.ph : job.row
    if (rows < job.ph && this.hasPreview) {
      ctx.drawImage(this.preview, 0, 0, width, height)
    } else if (rows < job.ph) {
      this.canvas.clear(job.settings.background)
    }
    if (rows > 0) { ctx.drawImage(this.image, 0, 0, job.pw, rows, 0, 0, width, rows * height / job.ph) }
    if (job.done) { this.hasPreview = false }
    this.fresh = false
  }

  #drawVector (job) {
    const {ctx, width, height} = this.canvas
    const {segments} = job.data
    if (this.fresh) {
      this.canvas.clear(job.settings.background)
      this.shown = 0
      this.fresh = false
    }
    const view = job.view
    const ratio = job.type === 'turtle' ? view.scale / view.initial : 1
    const sx = view.scale
    const ox = width / 2 - view.cx * sx
    const oy = height / 2 - view.cy * sx
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    let i = this.shown
    while (i < job.drawn) {
      const end = Math.min(job.drawn, i + 256)
      ctx.beginPath()
      const w = segments[i * 5 + 4]
      ctx.lineWidth = job.type === 'turtle' ? Math.max(0.5, w * ratio) : Math.max(1, Math.min(3, 0.35 * width / Math.sqrt(job.data.count + 1)))
      ctx.strokeStyle = job.segmentColor(i)
      let px = NaN
      let py = NaN
      for (; i < end; i++) {
        const k = i * 5
        if (segments[k + 4] !== w) { break }
        if (segments[k] !== px || segments[k + 1] !== py) { ctx.moveTo(ox + segments[k] * sx, oy + segments[k + 1] * sx) }
        px = segments[k + 2]
        py = segments[k + 3]
        ctx.lineTo(ox + px * sx, oy + py * sx)
      }
      ctx.stroke()
    }
    this.shown = job.drawn
  }

  #drawBlob (job) {
    const {ctx, width, height} = this.canvas
    this.canvas.clear(job.settings.background)
    const radius = Math.min(width, height) * job.params.radius / 100
    const points = job.blobPoints(radius)
    ctx.beginPath()
    points.forEach(([x, y], i) => i === 0 ? ctx.moveTo(width / 2 + x, height / 2 + y) : ctx.lineTo(width / 2 + x, height / 2 + y))
    ctx.closePath()
    ctx.lineWidth = 2
    ctx.strokeStyle = job.settings.color
    ctx.fillStyle = job.settings.color
    if (job.params.filled) { ctx.fill() } else { ctx.stroke() }
    this.fresh = false
  }

  // l'histogramme des valeurs du bruit, en bas à gauche
  #drawHistogram (job, ctx, width, height) {
    const h = job.histogram
    const max = Math.max(1, ...h)
    const W = Math.min(260, width - 20)
    const H = 90
    const x0 = 10
    const y0 = height - 10
    ctx.fillStyle = 'rgb(0 0 0 / .55)'
    ctx.fillRect(x0 - 4, y0 - H - 6, W + 8, H + 10)
    for (let i = 0; i < 64; i++) {
      const [r, g, b] = job.settings.palette === 'rainbow' ? hueToRgb(0.85 * (i + 0.5) / 64) : [230, 230, 230]
      ctx.fillStyle = `rgb(${r} ${g} ${b})`
      const bar = H * h[i] / max
      ctx.fillRect(x0 + i * W / 64, y0 - bar, W / 64 - 0.5, bar)
    }
  }

  // --- les gestes ---

  #point (e) {
    const rect = this.elCanvas.getBoundingClientRect()
    return [e.clientX - rect.left, e.clientY - rect.top]
  }

  wheel (e) {
    e.preventDefault()
    const [x, y] = this.#point(e)
    const factor = Math.pow(1.0015, -Math.max(-300, Math.min(300, e.deltaY * (e.deltaMode === 1 ? 33 : 1))))
    this.emit('simuFractalsZoom', {x, y, factor})
  }

  doubleClick (e) {
    const [x, y] = this.#point(e)
    this.emit('simuFractalsZoom', {x, y, factor: e.shiftKey ? 0.5 : 2})
  }

  pointerDown (e) {
    if (e.button > 0) { return }
    try { this.elCanvas.setPointerCapture(e.pointerId) } catch { /* déjà relâché */ }
    this.pointers.set(e.pointerId, this.#point(e))
    this.elCanvas.classList.add('sfr-dragging')
  }

  pointerMove (e) {
    if (!this.pointers.has(e.pointerId)) { return }
    const [x, y] = this.#point(e)
    const [px, py] = this.pointers.get(e.pointerId)
    if (this.pointers.size === 1) {
      if (x !== px || y !== py) { this.emit('simuFractalsPan', {dx: x - px, dy: y - py}) }
    } else if (this.pointers.size === 2) {
      // pincement : le rapport des écarts entre les deux doigts, autour de leur milieu
      const [other] = [...this.pointers.entries()].filter(([id]) => id !== e.pointerId).map(([, p]) => p)
      const before = Math.hypot(px - other[0], py - other[1])
      const after = Math.hypot(x - other[0], y - other[1])
      if (before > 10 && after > 10) { this.emit('simuFractalsZoom', {x: (x + other[0]) / 2, y: (y + other[1]) / 2, factor: after / before}) }
    }
    this.pointers.set(e.pointerId, [x, y])
  }

  pointerUp (e) {
    this.pointers.delete(e.pointerId)
    if (this.pointers.size === 0) { this.elCanvas.classList.remove('sfr-dragging') }
  }

  // --- l'export ---

  fractalsExportDispatched () {
    const controller = simuFractalsController
    const job = controller.job
    if (job === null) { return }
    const name = `fractale-${controller.kind}`
    if (job.mode === 'vector') {
      for (let i = 0; i < 1000 && !job.done; i++) { job.work(true) }
      const svg = vectorSvg(job, this.canvas.width, this.canvas.height)
      this.#download(new Blob([svg], {type: 'image/svg+xml'}), `${name}.svg`)
      return
    }
    this.elCanvas.toBlob(blob => { if (blob) { this.#download(blob, `${name}.png`) } }, 'image/png')
  }

  #download (blob, filename) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}
WComponent.define('simu-fractals-board', SimuFractalsBoard)

// une phrase par fractale, sous le sélecteur
const DESCRIPTIONS = {
  mandelbrot: 'Les points c pour lesquels z → z² + c reste borné, en partant de z = 0. Zoomer sur le bord.',
  julia: 'Les points z pour lesquels z → z² + c reste borné, c fixé. Chaque point de Mandelbrot a son ensemble de Julia.',
  clifford: 'x′ = sin(a·y) + c·cos(a·x), y′ = sin(b·x) + d·cos(b·y).',
  gumowski: 'x′ = b·y + f(x), y′ = f(x′) − x, avec f(x) = a·x + 2(1 − a)·x² / (1 + x²)².',
  henon: 'x′ = y + 1 − a·x², y′ = b·x (variante : |x| au lieu de x²).',
  hopalong: 'x′ = y − signe(x)·√|b·x − c|, y′ = a − x.',
  tinkerbell: 'x′ = x² − y² + a·x + b·y, y′ = 2·x·y + c·x + d·y.',
  lsystem: 'Une chaîne réécrite plusieurs fois, puis lue par une tortue qui trace (voir l\'aide).',
  hilbert: '4ⁿ cases, chacune voisine de la suivante.',
  moore: 'La courbe de Hilbert refermée sur elle-même.',
  peano: 'La première courbe qui remplit le plan (1890) : 9ⁿ cases, en serpentin.',
  lebesgue: 'L\'ordre en Z : des sauts entre les blocs, mais une formule très simple (bits entrelacés).',
  custom: 'Quatre copies de la courbe d\'ordre précédent, tournées ou retournées à votre guise (au départ : Hilbert).',
  noise: 'Des couches de bruit de plus en plus fines et de moins en moins fortes (octaves).',
  blob: 'Un contour qui ondule, au rythme d\'une sinusoïde ou d\'un bruit.'
}
const FLOAT_PATTERN = '\\s*-?[0-9]*[.,]?[0-9]+([eE]-?[0-9]+)?\\s*'

// le champ d'un réglage
const fieldHtml = (kind, spec) => {
  const item = paramItem(kind, spec.key)
  switch (spec.type) {
    case 'int': {
      const [value, min, max, step] = spec.limits
      return `<label class="simu-row"><span>${spec.label}</span><rc-slider data-item="${item}" min="${min}" max="${max}" step="${step}" value="${value}" label="${spec.label}"></rc-slider></label>`
    }
    case 'float':
      return `<label class="simu-row"><span>${spec.label}</span><rc-input class="sfr-mono" data-item="${item}" pattern="${FLOAT_PATTERN}" commit="change" placeholder="${spec.limits[0]}" label="${spec.label}"></rc-input></label>`
    case 'bool':
      return `<rc-checkbox data-item="${item}"${spec.value ? ' checked' : ''}>${spec.label}</rc-checkbox>`
    case 'choice':
      return `<label class="simu-row"><span>${spec.label}</span><rc-select data-item="${item}" value="${spec.value}" options="${spec.options.map(o => `${o.label}#${o.value}`).join('|')}"${spec.none ? ` none="${spec.none}"` : ''} label="${spec.label}"></rc-select></label>`
    default:
      return spec.key === 'rules'
        ? `<label class="sfr-field"><span>${spec.label}</span><rc-textarea class="sfr-mono" data-item="${item}" commit="change" rows="2" max-rows="6" placeholder="A=…#B=…" label="${spec.label}"></rc-textarea></label>`
        : `<label class="simu-row"><span>${spec.label}</span><rc-input class="sfr-mono" data-item="${item}" commit="change" label="${spec.label}"></rc-input></label>`
  }
}

/**
 * Le panneau, à droite de l'image (dessous sur téléphone) : le choix de la fractale, les commandes, les mesures, les
 * réglages de la fractale choisie (les autres sont cachés), les couleurs et le tracé. Il ne connaît le dessin que par
 * les items et les événements.
 * @fires simuFractalsRedraw - Recommence le dessin (le tracé progressif rejoue).
 * @fires simuFractalsFinish - Finit le dessin tout de suite.
 * @fires simuFractalsReset - Revient à la vue de départ.
 * @fires simuFractalsJulia - L'ensemble de Julia du point au centre de Mandelbrot.
 * @listens simuFractalsState - L'état (avancement, zoom, centre, mesures).
 * @item {in/out} simu-fractals-* - Les réglages (`FRACTALS_ITEMS`).
 */
export class SimuFractalsPanel extends WComponent {
  attach () {
    const sections = Object.entries(FRACTAL_PARAMS).map(([kind, specs]) => /* html */ `
      <section data-kind="${kind}" hidden>
        <h3>Réglages</h3>
        ${specs.map(spec => fieldHtml(kind, spec)).join('')}
        ${kind === 'mandelbrot' ? '<div class="simu-buttons"><rc-text-button data-event="simuFractalsJulia" title="L\'ensemble de Julia du point au centre de l\'image"><rc-icon icon="fractale"></rc-icon>Julia du centre</rc-text-button></div>' : ''}
      </section>`).join('')
    this.innerHTML(/* html */ `
      <section>
        <h3>Fractale</h3>
        <rc-select name="kind" data-item="${FRACTALS_ITEMS.kind}" value="mandelbrot" label="La fractale"></rc-select>
        <p class="simu-note" name="description"></p>
      </section>
      <section>
        <h3>Commandes</h3>
        <div class="simu-buttons">
          <rc-text-button data-event="simuFractalsRedraw" title="Recommence le dessin"><rc-icon icon="redo"></rc-icon>Redessiner</rc-text-button>
          <rc-text-button name="finish" data-event="simuFractalsFinish" title="Finit le dessin tout de suite"><rc-icon icon="remoteforward"></rc-icon>Finir</rc-text-button>
          <rc-text-button name="reset" data-event="simuFractalsReset" title="Revient à la vue de départ"><rc-icon icon="crosshaircircle"></rc-icon>Recentrer</rc-text-button>
        </div>
        <p class="simu-note" name="gestures">Molette ou pincement : zoom ; glisser : déplacer ; double-clic : zoom ×2 (Maj : ÷2).</p>
      </section>
      <section>
        <h3>Mesures</h3>
        <div class="simu-line"><span>Avancement</span><span name="progress"></span></div>
        <div class="simu-line" name="zoom-line"><span>Zoom</span><span name="zoom"></span></div>
        <div class="simu-line" name="center-line"><span>Centre</span><span name="center"></span></div>
        <div class="simu-line" name="iterations-line"><span>Itérations</span><span name="iterations"></span></div>
        <div class="simu-line" name="count-line"><span name="count-label">Segments</span><span name="count"></span></div>
        <div class="simu-line"><span>Temps de calcul</span><span name="time"></span></div>
        <p class="simu-note sfr-warning" name="warning" hidden></p>
      </section>
      ${sections}
      <section>
        <h3>Couleurs et tracé</h3>
        <div class="sfr-colors">
          <span>Fond</span><input type="color" name="background" aria-label="Couleur du fond">
          <span>Tracé</span><input type="color" name="color" aria-label="Couleur du tracé">
        </div>
        <label class="simu-row" name="palette"><span>Couleurs</span><rc-select data-item="${FRACTALS_ITEMS.palette}" value="rainbow" options="${PALETTES.map(p => `${p.label}#${p.value}`).join('|')}" label="Couleurs"></rc-select></label>
        <rc-checkbox name="progressive" data-item="${FRACTALS_ITEMS.progressive}" checked title="Le tracé se fait sous vos yeux">Tracé progressif</rc-checkbox>
        <label class="simu-row" name="speed"><span>Vitesse</span><rc-slider data-item="${FRACTALS_ITEMS.speed}" min="1" max="100" value="70" label="Vitesse du tracé"></rc-slider></label>
      </section>`)
    const q = selector => this.element.querySelector(selector)
    q('rc-select[name="kind"]')._component.options = FRACTALS.map(f => ({label: f.label, value: f.value, group: f.group}))
    this.elDescription = q('[name="description"]')
    this.elSections = [...this.element.querySelectorAll('section[data-kind]')]
    this.elBackground = q('input[name="background"]')
    this.elColor = q('input[name="color"]')
    this.elPalette = q('[name="palette"]')
    this.elProgressive = q('[name="progressive"]')
    this.elSpeed = q('[name="speed"]')
    this.elFinish = q('[name="finish"]')
    this.elReset = q('[name="reset"]')
    this.elGestures = q('[name="gestures"]')
    this.elWarning = q('[name="warning"]')
    this.fields = Object.fromEntries(['progress', 'zoom', 'center', 'iterations', 'count', 'count-label', 'time', 'zoom-line',
      'center-line', 'iterations-line', 'count-line'].map(name => [name, q(`[name="${name}"]`)]))
    this.observeDom(this.elBackground, 'input', 'colorInput')
    this.observeDom(this.elColor, 'input', 'colorInput')
    this.observeItems([FRACTALS_ITEMS.kind, FRACTALS_ITEMS.background, FRACTALS_ITEMS.color, FRACTALS_ITEMS.progressive])
    this.listen('simuFractalsState')
    simuFractalsController.announce(true)
  }

  itemsChanged (items) {
    const s = fractalsSettings(items)
    const type = fractalOf(s.kind).type
    this.elDescription.textContent = DESCRIPTIONS[s.kind]
    for (const el of this.elSections) { el.hidden = el.dataset.kind !== s.kind }
    const traced = ['attractor', 'turtle', 'curve'].includes(type)
    this.elProgressive.hidden = !traced
    this.elSpeed.hidden = !traced || !s.progressive
    this.elPalette.hidden = type === 'blob'
    this.elFinish.hidden = !traced
    this.elReset.hidden = type === 'blob'
    this.elGestures.hidden = type === 'blob'
    if (this.elBackground.value !== s.background) { this.elBackground.value = s.background }
    if (this.elColor.value !== s.color) { this.elColor.value = s.color }
  }

  colorInput (e) { this.setItem(e.target.name === 'background' ? FRACTALS_ITEMS.background : FRACTALS_ITEMS.color, e.target.value) }

  simuFractalsStateDispatched (s) {
    const f = this.fields
    f.progress.textContent = s.type === 'blob' ? 'animée' : s.done ? 'terminé' : `${formatNumber(Math.floor(s.progress * 100), {locale: 'fr-FR', decimals: 0})} %`
    const located = s.type !== 'blob'
    f['zoom-line'].hidden = !located
    f['center-line'].hidden = !located
    f.zoom.textContent = s.zoom >= 1e4 ? `× ${s.zoom.toExponential(2).replace('.', ',').replace('e+', ' × 10^')}` : `× ${formatNumber(s.zoom, {locale: 'fr-FR', decimals: s.zoom < 10 ? 2 : 0})}`
    const digits = Math.max(2, Math.min(15, Math.ceil(Math.log10(Math.max(1, s.scale))) + 1))
    f.center.textContent = `${s.cx.toFixed(digits).replace('.', ',')} ; ${s.cy.toFixed(digits).replace('.', ',')}`
    f['iterations-line'].hidden = s.iterations === undefined
    f.iterations.textContent = formatNumber(s.iterations ?? 0, {locale: 'fr-FR', decimals: 0})
    const count = s.segments ?? s.points
    f['count-line'].hidden = count === undefined
    f['count-label'].textContent = s.segments !== undefined ? 'Segments' : 'Points'
    f.count.textContent = formatNumber(count ?? 0, {locale: 'fr-FR', decimals: 0})
    f.time.textContent = `${formatNumber(Math.round(s.time), {locale: 'fr-FR', decimals: 0})} ms`
    const warning = s.precision
      ? 'Limite de précision atteinte : au-delà de ce zoom, les pixels ne se distinguent plus (nombres en double précision).'
      : s.truncated
        ? 'Chaîne trop longue : tronquée à 2 millions de caractères (baisser l\'ordre).'
        : s.diverged ? 'Le point part à l\'infini : avec ces paramètres, il n\'y a pas d\'attracteur.' : ''
    this.elWarning.hidden = warning === ''
    this.elWarning.textContent = warning
  }
}
WComponent.define('simu-fractals-panel', SimuFractalsPanel)

// l'aide : deux onglets (principe, mode d'emploi)
const HELP_PRINCIPLE = `
### Des figures auto-similaires

Une fractale montre des détails à toutes les échelles : en zoomant, on retrouve des motifs semblables au tout. Benoît
Mandelbrot a forgé le mot en 1975 (du latin *fractus*, brisé). Les fractales se construisent de plusieurs façons ; en
voici cinq familles.

### Les ensembles de Mandelbrot et de Julia

On répète z → z² + c sur des nombres complexes. **Mandelbrot** : pour chaque point c de l'image, en partant de z = 0 ;
**Julia** : pour chaque point z de l'image, avec un c fixé. Les points dont la suite reste bornée sont dans l'ensemble
(couleur du fond, ou noir) ; les autres sont colorés selon la vitesse à laquelle ils s'échappent. Le bord est
infiniment détaillé : on peut zoomer sans fin, jusqu'à la limite de précision des nombres de l'ordinateur (un zoom
d'environ 10¹³). Chaque point de Mandelbrot a son ensemble de Julia, d'un seul tenant si le point est dans l'ensemble,
en poussière sinon : **Julia du centre** montre celui du point au centre de l'image.

### Les attracteurs étranges

Un point du plan, transformé par une formule simple, des millions de fois : il ne s'arrête jamais, ne repasse jamais
au même endroit, et pourtant dessine une figure précise. La couleur montre la densité de ses passages.

### Les L-systèmes

Aristid Lindenmayer, biologiste, les a inventés en 1968 pour décrire la croissance des plantes. On part d'une chaîne
(l'**axiome**) et on remplace chaque lettre par sa **règle**, plusieurs fois (l'**ordre**). Puis une **tortue** lit la
chaîne et trace :

| Symbole | Effet |
| --- | --- |
| **F**, **G** | avancer d'un pas en traçant |
| **f**, **g** | avancer sans tracer |
| **B**, **b** | reculer, en traçant ou non |
| **+**, **-** | tourner de l'angle, vers la droite ou vers la gauche |
| **\\|** | faire demi-tour |
| **[**, **]** | garder la position (et l'épaisseur), puis y revenir : les branches |
| **>**, **<** | multiplier, diviser le pas par le facteur de longueur |
| **(**, **)** | ajouter, retirer l'incrément d'angle |
| **%**, **!** | multiplier, diviser l'épaisseur par son facteur |
| **h** | revenir au départ |

Les autres lettres (X, Y…) ne tracent rien : elles servent aux règles. Les règles s'écrivent \`F=FF+[+F-F-F]\`,
séparées par \`#\` ou par un retour à la ligne.

### Les courbes qui remplissent le plan

Une ligne continue qui passe par toutes les cases d'une grille ; à la limite, elle remplit tout le carré (Peano,
1890 ; Hilbert, 1891). Elles servent à ranger des données à deux dimensions sur une ligne en gardant les voisins
proches (index spatiaux, images). La courbe **personnalisée** pose quatre copies de la courbe d'ordre précédent dans les
quatre quarts, chacune tournée ou retournée : avec les bons choix, on retrouve Hilbert (le réglage de départ) ; avec
d'autres, des courbes inédites, continues ou non.

### Le bruit fractal

Des couches de bruit (des valeurs au hasard, lissées) de plus en plus fines et de moins en moins fortes : c'est la
base des terrains, nuages et textures des jeux. Le **bruit de valeur** lisse des valeurs posées sur une grille ; le
**bruit de Perlin** (Ken Perlin, 1983) lisse des directions, plus régulier. L'**histogramme** montre la répartition des
valeurs. La **forme molle** fait onduler un contour avec ce bruit.
`

const HELP_GUIDE = `
### Choisir et dessiner

Le sélecteur, en haut du panneau, choisit la fractale ; seuls ses réglages sont montrés. Chaque changement de réglage
relance le dessin. **Redessiner** le recommence (le tracé progressif rejoue), **Finir** le termine tout de suite.

### Zoomer et se déplacer

- **Molette** (ou **pincement** à deux doigts) : zoom autour du pointeur.
- **Glisser** : déplacer l'image.
- **Double-clic** : zoom ×2 ; avec **Maj**, ÷2.
- **Recentrer** : revient à la vue de départ.

Chaque fractale garde sa vue quand on passe à une autre. Pendant un zoom ou un déplacement, l'ancienne image sert
d'aperçu ; le calcul reprend dès qu'on s'arrête.

### Les mesures

L'avancement du dessin, le zoom (par rapport à la vue de départ), le point au centre de l'image, le nombre
d'itérations (Mandelbrot et Julia : augmenté avec le zoom si la case est cochée, pour garder les détails), le nombre
de segments ou de points, le temps de calcul.

### Couleurs et tracé

- **Fond** et **Tracé** : les deux couleurs.
- **Couleurs** : *couleur du tracé* (un dégradé du fond vers le tracé) ou *arc-en-ciel* (selon la vitesse d'échappement,
  la densité des points, l'ordre du tracé ou la valeur du bruit).
- **Tracé progressif** et **Vitesse** (attracteurs, L-système, courbes) : le dessin se fait sous vos yeux, en 10
  secondes environ à la vitesse 1, d'un coup à 100.

### Exporter

L'icône de téléchargement, dans l'en-tête, enregistre l'image affichée : en **SVG** pour le L-système et les courbes
(des tracés, nets à toutes les tailles), en **PNG** pour les autres.

### Quelques idées

- Mandelbrot : zoomer sur la « vallée des hippocampes », vers -0,745 ; 0,1.
- Julia : partir d'un point du bord de Mandelbrot avec **Julia du centre**.
- L-système : changer l'angle d'un modèle de quelques degrés, ou l'ordre.
- Courbe personnalisée : changer une seule rotation de la courbe de Hilbert.
`

const KEYS = [{key: 'F1', action: {event: 'gameHelp'}}]

/**
 * Fractales (chemin `#…/frc`, mode `fractals`) : l'en-tête (export, aide), l'image et, à sa droite (dessous sur
 * téléphone), le panneau. L'aide (action `gameHelp` de l'en-tête, ou `F1`) : deux onglets, le principe et le mode
 * d'emploi.
 * @listens gameHelp - Ouvre l'aide.
 */
export class SimuFractals extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="frc" label="Fractales" actions="fractalsExport gameHelp"></view-title>
        <div class="simu-body">
          <simu-fractals-board></simu-fractals-board>
          <simu-fractals-panel class="simu-panel"></simu-fractals-panel>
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
        <rc-dialog class="simu-help-dialog" label="Fractales : aide" closedby="any">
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
WComponent.define('simu-fractals', SimuFractals)
