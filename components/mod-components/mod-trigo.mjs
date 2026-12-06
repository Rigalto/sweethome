import {WComponent, css, escapeHtml} from 'ricochet/ricochet.mjs'
import {parsePath, serializePath, insetPath} from 'ricochet/ricochet-utils.mjs'

// ////////////////////////////////////////////
// Réglages : un item chacun
// ////////////////////////////////////////////

const ITEMS = {
  topic: 'modtrigo-item',
  deltax: 'modtrigo-deltax',
  deltay: 'modtrigo-deltay',
  radius: 'modtrigo-radius',
  radius2: 'modtrigo-radius2',
  rotation: 'modtrigo-rotation', // 1 à 4 : quarts de tour vers la droite
  sense: 'modtrigo-sense', // yes : sens horaire
  slope: 'modtrigo-slope', // plus, minus
  square: 'modtrigo-square', // square : extrémités perpendiculaires ; trap : trapézoïdales
  arcMode: 'modtrigo-arc-mode', // cut, tgt, ver, hor
  // coin arrondi : les points A, B (le sommet) et C
  xa: 'modtrigo-xa',
  ya: 'modtrigo-ya',
  xb: 'modtrigo-xb',
  yb: 'modtrigo-yb',
  xc: 'modtrigo-xc',
  yc: 'modtrigo-yc',
  // creusement : le chemin de la forme et l'épaisseur du trait qui reste
  path: 'modtrigo-path',
  width: 'modtrigo-width',
  // intersection : droite/droite ou droite/cercle ; les points P1, P2 (première droite), P3, P4 (seconde), le centre du
  // cercle (son rayon : `radius`)
  intMode: 'modtrigo-int-mode', // ll : deux droites ; lc : une droite et un cercle
  x1: 'modtrigo-x1',
  y1: 'modtrigo-y1',
  x2: 'modtrigo-x2',
  y2: 'modtrigo-y2',
  x3: 'modtrigo-x3',
  y3: 'modtrigo-y3',
  x4: 'modtrigo-x4',
  y4: 'modtrigo-y4',
  xo: 'modtrigo-xo',
  yo: 'modtrigo-yo'
}
const DEFAULTS = {
  topic: 'lin',
  deltax: '1',
  deltay: '1',
  radius: '2',
  radius2: '2',
  rotation: '1',
  sense: 'yes',
  slope: 'plus',
  square: 'square',
  arcMode: 'cut',
  xa: '4',
  ya: '20',
  xb: '12',
  yb: '4',
  xc: '20',
  yc: '20',
  path: 'M2 2h20v20h-20z',
  width: '2',
  intMode: 'll',
  x1: '4',
  y1: '6',
  x2: '20',
  y2: '18',
  x3: '4',
  y3: '20',
  x4: '20',
  y4: '4',
  xo: '12',
  yo: '12'
}

const TOPICS = {
  lin: 'Trait oblique',
  rct: 'Rectangle',
  qrt: 'Quart de cercle',
  arc: 'Arc de cercle',
  sig: 'Sigmoïde',
  cor: 'Coin arrondi',
  hol: 'Creusement',
  int: 'Intersection'
}
const POINTS = ['a', 'b', 'c'] // les trois points du coin arrondi
// les points de l'intersection : leur ligne, ses items x et y, et quand elle est montrée
const INT_POINTS = [
  {name: 'p1', label: 'P1 (x, y)', x: 'x1', y: 'y1', modes: ['ll', 'lc']},
  {name: 'p2', label: 'P2 (x, y)', x: 'x2', y: 'y2', modes: ['ll', 'lc']},
  {name: 'p3', label: 'P3 (x, y)', x: 'x3', y: 'y3', modes: ['ll']},
  {name: 'p4', label: 'P4 (x, y)', x: 'x4', y: 'y4', modes: ['ll']},
  {name: 'po', label: 'Centre', x: 'xo', y: 'yo', modes: ['lc']}
]

// les boutons à plusieurs états : pour chaque valeur, l'icône, la valeur suivante et le titre (l'action du clic)
const TOGGLES = {
  square: {
    square: {icon: 'linesquare', next: 'trap', title: 'Rendre les extrémités trapézoïdales'},
    trap: {icon: 'linetrapezoid', next: 'square', title: 'Rendre les extrémités perpendiculaires'}
  },
  slope: {
    plus: {icon: 'drawlineup', next: 'minus', title: 'Rendre la pente négative'},
    minus: {icon: 'drawlinedown', next: 'plus', title: 'Rendre la pente positive'}
  },
  arcMode: {
    cut: {icon: 'circlecut', next: 'tgt', title: 'Ligne oblique coupant le cercle ; passer à : ligne tangente au cercle'},
    tgt: {icon: 'circletangent', next: 'ver', title: 'Ligne tangente au cercle ; passer à : ligne verticale'},
    ver: {icon: 'circlecutver', next: 'hor', title: 'Ligne verticale coupant le cercle ; passer à : ligne horizontale'},
    hor: {icon: 'circlecuthor', next: 'cut', title: 'Ligne horizontale coupant le cercle ; passer à : ligne oblique'}
  },
  intMode: {
    ll: {icon: 'intersect', next: 'lc', title: 'Intersection de deux droites ; passer à : une droite et un cercle'},
    lc: {icon: 'circlecut', next: 'll', title: 'Intersection d\'une droite et d\'un cercle ; passer à : deux droites'}
  }
}

// ////////////////////////////////////////////
// Calculs
// ////////////////////////////////////////////

const round2 = v => Math.round(Number(v) * 100) / 100

const computeSigmoid = (r1, r2, ratio) => {
  const root = Math.sqrt(1 + ratio * ratio)
  const x1 = r1 * ratio / root
  const y1 = r1 - r1 / root
  const x2 = r2 * ratio / root
  const y2 = r2 - r2 / root
  return {x1, x2, dx: x1 + x2, y1, y2, dy: y1 + y2}
}

// la sigmoïde de deux arcs de rayons r1 et r2 dont l'écart vaut delta (recherche par dichotomie) ; null si impossible
const searchSigmoid = (r1, r2, delta) => {
  let ratioMin = 0.05
  let ratioMax = 50
  if (delta < computeSigmoid(r1, r2, ratioMin).dy || delta > computeSigmoid(r1, r2, ratioMax).dy) { return null }
  let v = null
  for (let i = 0; i < 100; i++) {
    const ratio = (ratioMin + ratioMax) / 2
    v = computeSigmoid(r1, r2, ratio)
    if (Math.abs(v.dy - delta) < 0.001) { break }
    if (v.dy > delta) { ratioMax = ratio } else { ratioMin = ratio }
  }
  return v
}

// sin(atan(θ)) = θ / √(1 + θ²) ; cos(atan(θ)) = 1 / √(1 + θ²) ; cos(asin(θ)) = √(1 − θ²)
const searchArc = (mode, deltax, deltay, radius) => {
  let x, y
  if (mode === 'ver') {
    if (deltax > radius) { return null }
    const ratio = deltax / radius
    x = deltax
    y = radius * Math.sqrt(1 - ratio * ratio)
  } else if (mode === 'hor') {
    if (deltay > radius) { return null }
    const ratio = deltay / radius
    x = radius * Math.sqrt(1 - ratio * ratio)
    y = deltay
  } else {
    const ratio = mode === 'cut' ? deltax / deltay : deltay / deltax
    const root = Math.sqrt(1 + ratio * ratio)
    y = radius / root
    x = y * ratio
  }
  const root = Math.hypot(x, y)
  const ratio1 = y / x
  const ratio2 = x / y
  return {
    x0: round2(x),
    x1: round2(radius - x),
    y0: round2(radius - y),
    y1: round2(y),
    dx: round2(2 * x / root),
    dy: round2(2 * y / root),
    h1: round2(2 * Math.sqrt(1 + ratio1 * ratio1) / ratio1),
    h2: round2(2 * Math.sqrt(1 + ratio2 * ratio2) / ratio2)
  }
}

const r = round2
const pt = (x, y) => `${r(x)} ${r(y)}`

// Chaque forme renvoie le dessin (tracés du schéma, lettres et leurs positions) et les résultats :
// {line, filled, construct, contour, polygon, letters: [groupe, positions], results: [[libellé, valeur] | [titre]],
//  code (le chemin affiché et copié), paste (copié sans être affiché), error}
const SHAPES = {
  // trait oblique de largeur 2
  lin: v => {
    const deltax = Number(v.deltax)
    const deltay = Number(v.deltay)
    const root = Math.hypot(deltax, deltay)
    const x = 2 * deltax / root
    let y = 2 * deltay / root
    const ratio = deltay > deltax ? deltay / deltax : deltax / deltay
    const h = 2 * Math.sqrt(1 + ratio * ratio) / ratio
    const results = v.square === 'square'
      ? [['X', r(y)], ['Y', r(x)]]
      : [['H', `${r(h)} (⊥ ${r(2 * Math.sqrt(1 + 1 / (ratio * ratio)) * ratio)})`]]
    const paste = v.square === 'square' ? `${r(y)} ${r(x)}` : `${r(h)}`
    if (v.slope !== 'plus') { y = -y }
    const x0 = 12 - 5 * x - 1.5 * y
    const y0 = 12 + 5 * y - 1.5 * x
    const x1 = x0 + 10 * x
    const y1 = y0 - 10 * y
    const x2 = x1 + 3 * y
    const y2 = y1 + 3 * x
    const x3 = x2 - 10 * x
    const y3 = y2 + 10 * y
    const draw = {results, paste}
    if (v.square === 'square') {
      draw.polygon = `${pt(x0, y0)} ${pt(x1, y1)} ${pt(x2, y2)} ${pt(x3, y3)}`
      if (v.slope === 'plus') {
        draw.line = `M${pt(x0, y0)}V24M${pt(x0, y0)}H0M${pt(x1, y1)}V0M${pt(x1, y1)}H24` +
          `M${pt(x2, y2)}V0M${pt(x2, y2)}H24M${pt(x3, y3)}V24M${pt(x3, y3)}H0`
        draw.letters = ['xy', {upx: [x1 - 2.5, 1.2], downx: [x3 + 2.5, 22.8], lefty: [1.2, y0 - 2.5], righty: [22.8, y2 + 2.5]}]
      } else {
        draw.line = `M${pt(x0, y0)}V0M${pt(x0, y0)}H0M${pt(x1, y1)}V24M${pt(x1, y1)}H24` +
          `M${pt(x2, y2)}V24M${pt(x2, y2)}H24M${pt(x3, y3)}V0M${pt(x3, y3)}H0`
        draw.letters = ['xy', {upx: [x0 + 2.5, 1.2], downx: [x2 - 2.5, 22.8], lefty: [1.2, y3 + 2.5], righty: [22.8, y1 - 2.5]}]
      }
    } else if (v.slope === 'plus' && deltay > deltax) {
      draw.polygon = `${pt(x0, y0)} ${pt(x2 - 3 * h, y2)} ${pt(x2, y2)} ${pt(x0 + 3 * h, y0)}`
      draw.line = `M${pt(x0, y0)}V24M${pt(x2 - 3 * h, y2)}V0M${pt(x2, y2)}V0M${pt(x0 + 3 * h, y0)}V24`
      draw.letters = ['h', {h1: [x2 - 3 * h - 2.5, 1.2], h2: [x0 + 3 * h + 2.5, 22.8]}]
    } else if (v.slope === 'plus') {
      draw.polygon = `${pt(x3, y3 - 3 * h)} ${pt(x1, y1)} ${pt(x1, y1 + 3 * h)} ${pt(x3, y3)}`
      draw.line = `M${pt(x3, y3 - 3 * h)}H0M${pt(x1, y1)}H24M${pt(x1, y1 + 3 * h)}H24M${pt(x3, y3)}H0`
      draw.letters = ['h', {h1: [22.8, y1 + 3 * h + 2.5], h2: [1.2, y3 - 3 * h - 2.5]}]
    } else if (deltay > deltax) {
      draw.polygon = `${pt(x3 + 3 * h, y3)} ${pt(x1, y1)} ${pt(x1 - 3 * h, y1)} ${pt(x3, y3)}`
      draw.line = `M${pt(x3 + 3 * h, y3)}V0M${pt(x1, y1)}V24M${pt(x1 - 3 * h, y1)}V24M${pt(x3, y3)}V0`
      draw.letters = ['h', {h1: [x3 + 3 * h + 2.5, 1.2], h2: [x1 - 3 * h - 2.5, 22.8]}]
    } else {
      draw.polygon = `${pt(x0, y0)} ${pt(x2, y2 - 3 * h)} ${pt(x2, y2)} ${pt(x0, y0 + 3 * h)}`
      draw.line = `M${pt(x0, y0)}H0M${pt(x2, y2 - 3 * h)}H24M${pt(x2, y2)}H24M${pt(x0, y0 + 3 * h)}H0`
      draw.letters = ['h', {h1: [1.2, y0 + 3 * h + 2.5], h2: [22.8, y2 - 3 * h - 2.5]}]
    }
    return draw
  },

  // rectangle aux coins arrondis (cercle, ou demi-cercles aux extrémités)
  rct: v => {
    const radius = Number(v.radius)
    const deltax = Number(v.deltax)
    const deltay = Number(v.deltay)
    const dx = r(deltax - 2 * radius)
    const dy = r(deltay - 2 * radius)
    if (dx < 0 || dy < 0) { return {error: 'Le rayon est trop grand pour la largeur ou la hauteur'} }
    const a = `a${radius} ${radius} 0 0 1`
    let path
    if (dx === 0 && dy === 0) {
      path = `${a} ${2 * radius} 0${a}-${2 * radius} 0z` // cercle
    } else if (dx === 0) {
      path = `${a} ${2 * radius} 0v${dy}${a}-${2 * radius} 0z` // demi-cercles en haut et en bas
    } else if (dy === 0) {
      path = `h${dx}${a} 0 ${2 * radius}h-${dx}${a} 0-${2 * radius}z` // demi-cercles à gauche et à droite
    } else {
      path = `${a} ${radius}-${radius}h${dx}${a} ${radius} ${radius}v${dy}${a}-${radius} ${radius}h-${dx}${a}-${radius}-${radius}z`
    }
    const d = `M${pt((24 - deltax) / 2, (24 - deltay) / 2 + radius)}${path}`
    return {filled: d, contour: d, results: [], code: path}
  },

  // quart de cercle : le schéma a toujours un rayon de 12
  qrt: v => {
    const rotation = Number(v.rotation)
    const sense = v.sense === 'yes' ? '1' : '0'
    let dx = rotation === 1 || rotation === 4 ? 1 : -1
    let dy = rotation === 1 || rotation === 2 ? 1 : -1
    if (sense === '0') {
      dx = -dx
      dy = -dy
    }
    const x0 = 12 - 6 * dx
    const y0 = 12 - 6 * dy
    const arc = `a12 12 0 0 ${sense} ${12 * dx} ${12 * dy}`
    const close = rotation === 2 || rotation === 4 ? `v${12 * dx}` : `h${-12 * dx}`
    const radius = Number(v.radius)
    return {
      filled: `M${pt(x0, y0)}${arc}${close}`,
      contour: `M${pt(x0, y0)}${arc}`,
      letters: ['df', {d: [x0 - dx * 2.5, y0 - dy * 2.5], f: [x0 + 12 * dx + dx * 2.5, y0 + 12 * dy + dy * 2.5]}],
      results: [],
      code: `a${radius} ${radius} 0 0 ${sense} ${radius * dx} ${radius * dy}`
    }
  },

  // arc de cercle coupé par une ligne (oblique, tangente, verticale, horizontale), et la ligne radiale de largeur 2
  arc: v => {
    const deltax = Number(v.deltax)
    const deltay = Number(v.deltay)
    const radius = Number(v.radius)
    const a = searchArc(v.arcMode, deltax, deltay, radius)
    if (a === null) { return {error: 'Pas de solution : la ligne ne coupe pas le cercle'} }
    // le schéma a toujours un rayon de 16
    const x0 = r(a.x0 / radius * 16)
    const x1 = r(a.x1 / radius * 16)
    const y0 = r(a.y0 / radius * 16)
    const y1 = r(a.y1 / radius * 16)
    let construct = 'M3.6 20a0.4 0.4 0 0 1 0.8 0 0.4 0.4 0 0 1-0.8 0' // le centre du cercle
    if (v.arcMode === 'ver') {
      construct += `M${x0 + 4} 0v24`
    } else if (v.arcMode === 'hor') {
      construct += `M0 ${y0 + 4}h24`
    } else if (v.arcMode === 'cut') {
      const [x, y] = deltay > deltax ? [deltax * 20 / deltay, 20] : [20, deltay * 20 / deltax]
      construct += `M4 20l${r(x)}-${r(y)}`
    } else {
      const x = x0 + 4
      const y = y0 + 4
      const ratio = deltax / deltay
      const top = x - y * ratio
      const [px0, py0] = top > 0 ? [top, 0] : [0, y - x / ratio]
      const bottom = x + (24 - y) * ratio
      const [px1, py1] = bottom < 24 ? [bottom, 24] : [24, y + (24 - x) / ratio]
      construct += `M${pt(px0, py0)}L${pt(px1, py1)}`
    }
    return {
      filled: 'M4 4a16 16 0 0 1 16 16h-4a12 12 0 0 0-12-12z',
      contour: `M4 4a16 16 0 0 1 ${x0} ${y0}l-${r(2 * a.dx)} ${r(2 * a.dy)}`,
      line: `M4 4V0M${pt(4 + x0, 4 + y0)}V0M20 20 V0M4 4H24M${pt(4 + x0, 4 + y0)}H24M20 20H24`,
      construct,
      letters: ['arc', {ax0: [3 + x0 / 2, 1.2], ax1: [3 + x0 + x1 / 2, 1.2], ay0: [21.3, 4 + y0 / 2], ay1: [21.3, 4 + y0 + y1 / 2]}],
      results: [['X0', a.x0], ['X1', a.x1], ['Y0', a.y0], ['Y1', a.y1], ['Ligne radiale (largeur 2)'], ['X', a.dx], ['Y', a.dy],
        ['H', `${Math.min(a.h1, a.h2)} (${Math.max(a.h1, a.h2)})`]]
    }
  },

  // coin arrondi : l'angle A-B-C arrondi par un arc de rayon donné
  cor: v => {
    const c = roundedCorner(v)
    const [ax, ay, bx, by, cx, cy] = ['xa', 'ya', 'xb', 'yb', 'xc', 'yc'].map(key => Number(v[key]))
    const line = `M${pt(ax, ay)}L${pt(bx, by)}L${pt(cx, cy)}`
    if (c.error !== undefined) { return {line, error: c.error} }
    const dot = ({x, y}, size) => `M${pt(x - size, y)}a${size} ${size} 0 0 1 ${2 * size} 0a${size} ${size} 0 0 1-${2 * size} 0`
    const radius = Number(v.radius)
    return {
      line,
      contour: `M${pt(ax, ay)}${c.code}`,
      construct: radius === 0 ? dot({x: bx, y: by}, 0.4) : dot(c.start, 0.4) + dot(c.end, 0.4) + dot(c.center, 0.25),
      results: [['Angle', `${r(c.angle)}°`], ['Distance', r(c.distance)], ['Début arc', pt(c.start.x, c.start.y)],
        ['Fin arc', pt(c.end.x, c.end.y)], ['Centre', pt(c.center.x, c.center.y)]],
      code: c.code
    }
  },

  // creusement : le trou qui laisse un trait de l'épaisseur donnée dans une forme fermée (insetPath de Ricochet)
  hol: v => {
    const {segments, errors} = parsePath(String(v.path ?? '').trim())
    if (errors.length > 0 || segments.length === 0) { return {error: 'Le chemin de la forme est illisible'} }
    const width = Number(v.width)
    if (!(width > 0)) { return {error: 'L\'épaisseur doit être positive'} }
    const shape = serializePath(segments)
    const result = insetPath(segments, width)
    if (result.error !== undefined) { return {filled: shape, error: HOLE_ERRORS[result.error] ?? result.error} }
    const hole = serializePath(result.segments)
    return {
      filled: shape + hole, // la forme creusée (le trou tourne dans l'autre sens)
      contour: hole,
      results: result.warnings.map(({segment, width}) => [`Épaisseur minimale (ellipse n° ${segment + 1})`, width]),
      code: hole
    }
  },

  // intersection de deux droites, ou d'une droite et d'un cercle
  int: v => {
    const n = keys => keys.map(key => Number(v[key]))
    const line1 = n(['x1', 'y1', 'x2', 'y2'])
    const circle = v.intMode === 'lc'
    const other = circle ? n(['xo', 'yo', 'radius']) : n(['x3', 'y3', 'x4', 'y4'])
    const result = circle ? lineCircle(line1, other) : lineLine(line1, other)
    const dot = ({x, y}, size) => `M${pt(x - size, y)}a${size} ${size} 0 0 1 ${2 * size} 0a${size} ${size} 0 0 1-${2 * size} 0`
    // les droites (dans le repère), le cercle ; les points donnés, petits ; les points d'intersection, en rouge
    const drawn = [clipLine(...line1), circle ? null : clipLine(...other)].filter(Boolean).join('')
    const shape = circle && other[2] > 0 ? dot({x: other[0], y: other[1]}, other[2]) : ''
    const given = (circle
      ? [[line1[0], line1[1]], [line1[2], line1[3]], [other[0], other[1]]]
      : [[line1[0], line1[1]], [line1[2], line1[3]], [other[0], other[1]], [other[2], other[3]]]).map(([x, y]) => dot({x, y}, 0.5)).join('')
    if (result.error !== undefined) { return {line: given, contour: drawn + shape || null, error: result.error} }
    const {points} = result
    const label = points.length === 1 ? ['Point'] : ['Point 1', 'Point 2']
    const results = points.length === 0
      ? [[result.same ? 'Droites confondues : une infinité de points' : result.parallel ? 'Droites parallèles : aucun point' : 'Aucun point : la droite ne coupe pas le cercle']]
      : [...points.map((point, index) => [label[index], pt(point.x, point.y)]), ...(result.tangent ? [['Droite tangente au cercle']] : [])]
    return {
      line: given,
      contour: drawn + shape,
      construct: points.map(point => dot(point, 0.8)).join('') || null,
      results,
      paste: points.length === 0 ? undefined : points.map(point => pt(point.x, point.y)).join(' ')
    }
  },

  // sigmoïde : deux arcs tangents de rayons différents
  sig: v => {
    const r1 = Number(v.radius)
    const r2 = Number(v.radius2)
    const s = searchSigmoid(r1, r2, Number(v.deltax))
    if (s === null) { return {error: 'Pas de sigmoïde pour ce delta et ces rayons'} }
    // pour chaque rotation : le sens des axes, et si x et y sont échangés
    const [sx, sy, swap] = {1: [1, 1, false], 2: [-1, 1, true], 3: [-1, -1, false], 4: [1, -1, true]}[v.rotation] ?? [1, 1, false]
    const vec = (a, b) => swap ? [sx * b, sy * a] : [sx * a, sy * b]
    const [ax1, ay1] = vec(s.x1, s.y1)
    const [ax2, ay2] = vec(s.x2, s.y2)
    const [tx, ty] = vec(s.dx, s.dy)
    const [mx, my] = vec(s.x1, s.y1)
    const x0 = r(12 - tx / 2)
    const y0 = r(12 - ty / 2)
    const path = `a${r1} ${r1} 0 0 1 ${pt(ax1, ay1)}a${r2} ${r2} 0 0 0 ${pt(ax2, ay2)}`
    // les lignes de repère : départ, arrivée, point de raccord
    const edge = (x, y, h, w) => `M${pt(x, y)}V${h}M${pt(x, y)}H${w}`
    const line = edge(x0, y0, ty > 0 ? 0 : 24, tx > 0 ? 0 : 24) + edge(x0 + tx, y0 + ty, ty > 0 ? 24 : 0, tx > 0 ? 24 : 0) +
      `M${r(x0 + mx)} 0V24M0 ${r(y0 + my)}H24`
    // les lettres : X0 et X1 de part et d'autre du raccord, en haut ou en bas ; Y0 et Y1 à gauche ou à droite
    const jx = x0 + mx
    const jy = y0 + my
    const top = ty > 0
    const left = tx > 0
    const letters = {
      x0: [left ? jx + 2.5 : jx - 3.5, top ? 1.2 : 22.8],
      x1: [left ? jx - 3.5 : jx + 2.5, top ? 22.8 : 1.2],
      y0: [left ? 1.2 : 20.8, top ? jy + 2.5 : jy - 3.5],
      y1: [left ? 21.8 : 1.2, top ? jy - 2.5 : jy + 2.5]
    }
    if (left && !top) { letters.y0 = [1.2, jy - 2.5]; letters.y1 = [20.8, jy + 2.5] }
    if (!left && top) { letters.y0 = [20.8, jy + 2.5]; letters.y1 = [1.2, jy - 2.5] }
    const [rx1, ry1] = swap ? [s.y1, s.x1] : [s.x1, s.y1]
    const [rx2, ry2] = swap ? [s.y2, s.x2] : [s.x2, s.y2]
    const [rdx, rdy] = swap ? [s.dy, s.dx] : [s.dx, s.dy]
    return {
      contour: `M${pt(x0, y0)}${path}`,
      line,
      letters: ['xy01', letters],
      results: [['X0', r(rx1)], ['X1', r(rx2)], ['Y0', r(ry1)], ['Y1', r(ry2)], ['ΔX', r(rdx)], ['ΔY', r(rdy)]],
      code: path
    }
  }
}

/**
 * Le coin arrondi : les droites A-B et B-C forment un angle en B, arrondi par un arc de cercle de rayon donné, tangent
 * aux deux droites. Le chemin part de A : une ligne jusqu'au début de l'arc, l'arc, une ligne jusqu'à C ; un rayon nul
 * donne les deux lignes. Exporté pour les tests.
 * @param {{xa, ya, xb, yb, xc, yc, radius}} v - Les coordonnées et le rayon (nombres ou chaînes).
 * @returns {{error: string} | {start, end, center, distance, angle, sweep, code}} Les points de tangence, le centre, la
 *   distance de B aux points de tangence, l'angle en B (degrés), le sens de l'arc et le chemin (commandes relatives).
 */
export const roundedCorner = v => {
  const [ax, ay, bx, by, cx, cy, radius] = ['xa', 'ya', 'xb', 'yb', 'xc', 'yc', 'radius'].map(key => Number(v[key]))
  if ([ax, ay, bx, by, cx, cy, radius].some(n => !Number.isFinite(n)) || radius < 0) { return {error: 'Valeurs incorrectes'} }
  const lengthBA = Math.hypot(ax - bx, ay - by)
  const lengthBC = Math.hypot(cx - bx, cy - by)
  if (lengthBA < 1e-9 || lengthBC < 1e-9) { return {error: 'A et C doivent être différents de B'} }
  const [ux, uy] = [(ax - bx) / lengthBA, (ay - by) / lengthBA] // de B vers A
  const [wx, wy] = [(cx - bx) / lengthBC, (cy - by) / lengthBC] // de B vers C
  const angle = Math.acos(Math.max(-1, Math.min(1, ux * wx + uy * wy))) // l'angle en B
  if (angle < 1e-6 || Math.PI - angle < 1e-6) { return {error: 'A, B et C sont alignés : pas d\'angle à arrondir'} }
  const distance = radius / Math.tan(angle / 2) // de B aux points de tangence
  if (distance > lengthBA + 1e-9 || distance > lengthBC + 1e-9) { return {error: 'Le rayon est trop grand pour ces segments'} }
  const start = {x: bx + ux * distance, y: by + uy * distance}
  const end = {x: bx + wx * distance, y: by + wy * distance}
  // le centre, sur la bissectrice ; le sens : 1 si le tracé tourne vers la droite (sens horaire à l'écran)
  const [mx, my] = [ux + wx, uy + wy]
  const bisector = Math.hypot(mx, my)
  const toCenter = radius / Math.sin(angle / 2)
  const center = {x: bx + mx / bisector * toCenter, y: by + my / bisector * toCenter}
  const sweep = (bx - ax) * (cy - by) - (by - ay) * (cx - bx) > 0 ? 1 : 0
  const line = (x0, y0, x1, y1) => `l${pt(x1 - x0, y1 - y0)}`.replace(' -', '-')
  const code = radius === 0
    ? line(ax, ay, bx, by) + line(bx, by, cx, cy)
    : line(ax, ay, start.x, start.y) + `a${r(radius)} ${r(radius)} 0 0 ${sweep} ${pt(end.x - start.x, end.y - start.y)}`.replace(/ -/g, '-') +
      line(end.x, end.y, cx, cy)
  return {start, end, center, distance, angle: angle * 180 / Math.PI, sweep, code}
}

/**
 * L'intersection de deux droites, chacune donnée par deux points. Exporté pour les tests.
 * @param {number[]} line1 - x1, y1, x2, y2 : la première droite.
 * @param {number[]} line2 - x3, y3, x4, y4 : la seconde.
 * @returns {{error: string} | {points: {x: number, y: number}[], parallel?: boolean, same?: boolean}} Aucun point
 *   (parallèles, ou confondues : `same`), ou un.
 */
export const lineLine = ([x1, y1, x2, y2], [x3, y3, x4, y4]) => {
  if ([x1, y1, x2, y2, x3, y3, x4, y4].some(n => !Number.isFinite(n))) { return {error: 'Valeurs incorrectes'} }
  if (Math.hypot(x2 - x1, y2 - y1) < 1e-9) { return {error: 'P1 et P2 doivent être différents'} }
  if (Math.hypot(x4 - x3, y4 - y3) < 1e-9) { return {error: 'P3 et P4 doivent être différents'} }
  const d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
  if (Math.abs(d) < 1e-9) {
    const same = Math.abs((x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1)) < 1e-9
    return {points: [], parallel: true, same}
  }
  const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d
  return {points: [{x: x1 + t * (x2 - x1), y: y1 + t * (y2 - y1)}]}
}

/**
 * L'intersection d'une droite (deux points) et d'un cercle (centre, rayon). Exporté pour les tests.
 * @param {number[]} line - x1, y1, x2, y2.
 * @param {number[]} circle - xo, yo, rayon.
 * @returns {{error: string} | {points: {x: number, y: number}[], tangent?: boolean}} Aucun point, un (la droite est
 *   tangente) ou deux, dans le sens de P1 vers P2.
 */
export const lineCircle = ([x1, y1, x2, y2], [xo, yo, radius]) => {
  if ([x1, y1, x2, y2, xo, yo, radius].some(n => !Number.isFinite(n))) { return {error: 'Valeurs incorrectes'} }
  if (Math.hypot(x2 - x1, y2 - y1) < 1e-9) { return {error: 'P1 et P2 doivent être différents'} }
  if (!(radius > 0)) { return {error: 'Le rayon doit être positif'} }
  const [dx, dy] = [x2 - x1, y2 - y1]
  const [fx, fy] = [x1 - xo, y1 - yo]
  const a = dx * dx + dy * dy
  const b = 2 * (fx * dx + fy * dy)
  const c = fx * fx + fy * fy - radius * radius
  const disc = b * b - 4 * a * c
  const at = t => ({x: x1 + t * dx, y: y1 + t * dy})
  if (disc < -1e-9 * a) { return {points: []} }
  if (Math.abs(disc) <= 1e-9 * a) { return {points: [at(-b / (2 * a))], tangent: true} }
  const root = Math.sqrt(disc)
  return {points: [at((-b - root) / (2 * a)), at((-b + root) / (2 * a))]}
}

// la partie d'une droite (deux points) dans le repère 0-24 (Liang-Barsky) : null si elle n'y passe pas
const clipLine = (x1, y1, x2, y2) => {
  const [dx, dy] = [x2 - x1, y2 - y1]
  let [t0, t1] = [-Infinity, Infinity]
  for (const [p, q] of [[-dx, x1], [dx, 24 - x1], [-dy, y1], [dy, 24 - y1]]) {
    if (Math.abs(p) < 1e-12) {
      if (q < 0) { return null }
    } else if (p < 0) {
      t0 = Math.max(t0, q / p)
    } else {
      t1 = Math.min(t1, q / p)
    }
  }
  return t0 > t1 ? null : `M${pt(x1 + t0 * dx, y1 + t0 * dy)}L${pt(x1 + t1 * dx, y1 + t1 * dy)}`
}

/**
 * Les points de la première droite de l'intersection transformés dans le repère 24 × 24 : miroir par l'axe horizontal
 * (`h` : y devient 24 - y), par l'axe vertical (`v` : x devient 24 - x), ou un quart de tour vers la droite autour du
 * centre (`r`). Exporté pour les tests.
 * @param {string} how - `h`, `v` ou `r`.
 * @param {number[]} points - x1, y1, x2, y2.
 * @returns {number[]}
 */
export const transformLine = (how, [x1, y1, x2, y2]) => {
  const one = (x, y) => how === 'h' ? [x, 24 - y] : how === 'v' ? [24 - x, y] : [24 - y, x]
  return [...one(x1, y1), ...one(x2, y2)].map(r)
}

// les erreurs du creusement (insetPath), en français
const HOLE_ERRORS = {
  shapes: 'Le chemin doit être une seule forme M…z',
  command: 'Seules les droites et les arcs sont traités (pas de courbes C, S, Q, T)',
  small: 'La forme est trop petite pour cette épaisseur : il ne reste rien à l\'intérieur',
  join: 'Deux côtés décalés ne se rejoignent pas',
  narrow: 'La forme est trop étroite par endroits : le trou se croiserait'
}

// les libellés des champs, par forme ; null : champ masqué
const SIGMOID_LABELS = {
  1: ['Delta Y', 'Rayon gauche', 'Rayon droite'],
  2: ['Delta X', 'Rayon haut', 'Rayon bas'],
  3: ['Delta Y', 'Rayon droite', 'Rayon gauche'],
  4: ['Delta X', 'Rayon bas', 'Rayon haut']
}
const fieldsOf = v => {
  switch (v.topic) {
    case 'lin': return {deltax: 'Delta X', deltay: 'Delta Y', radius: null, radius2: null}
    case 'rct': return {deltax: 'Largeur (X)', deltay: 'Hauteur (Y)', radius: 'Rayon', radius2: null}
    case 'qrt': return {deltax: null, deltay: null, radius: 'Rayon', radius2: null}
    // ligne oblique ou tangente : X et Y ne donnent que sa direction (2, 2 et 5, 5 : la même, 45°)
    case 'arc': return v.arcMode === 'cut' || v.arcMode === 'tgt'
      ? {deltax: 'Direction X', deltay: 'Direction Y', radius: 'Rayon', radius2: null}
      : {deltax: v.arcMode === 'hor' ? null : 'Delta X', deltay: v.arcMode === 'ver' ? null : 'Delta Y', radius: 'Rayon', radius2: null}
    case 'cor': return {deltax: null, deltay: null, radius: 'Rayon', radius2: null}
    case 'hol': return {deltax: null, deltay: null, radius: null, radius2: null}
    case 'int': return {deltax: null, deltay: null, radius: v.intMode === 'lc' ? 'Rayon' : null, radius2: null}
    default: {
      const [delta, radius, radius2] = SIGMOID_LABELS[v.rotation] ?? SIGMOID_LABELS[1]
      return {deltax: delta, deltay: null, radius, radius2}
    }
  }
}
// les boutons de chaque forme
const BUTTONS = {
  lin: ['square', 'slope', 'deltaSwap'],
  rct: ['deltaSwap'],
  qrt: ['rotation', 'sense'],
  arc: ['arcMode', 'deltaSwap'],
  sig: ['rotation', 'radiusSwap'],
  cor: [],
  hol: [],
  int: ['intMode', 'lineSwap', 'lineFlipH', 'lineFlipV', 'lineRotate']
}
const showsButton = (v, name) => BUTTONS[v.topic].includes(name) && !(name === 'deltaSwap' && v.topic === 'arc' && (v.arcMode === 'ver' || v.arcMode === 'hor'))

// ////////////////////////////////////////////
// Le schéma : les éléments sont tous présents, masqués ou modifiés
// ////////////////////////////////////////////

// les lettres sont reprises par <use> : le CSS de la page n'atteint pas leurs copies (arbre fantôme), d'où les attributs
// de présentation sur le tracé, la couleur venant du groupe (color, hérité)
const glyph = (id, d) => `<g id="mod-trigo-${id}"><path d="${d}" fill="none" stroke="currentColor" stroke-width=".3" stroke-linecap="round" stroke-linejoin="round"></path></g>`
const SVG = /* html */ `
  <svg viewBox="0 0 24 24" preserveAspectRatio="xMidYMid meet" focusable="false">
    <defs>
      ${glyph('d', 'M-1 1v-2h1a0.5 0.5 0 0 1 0.5 0.5v1a0.5 0.5 0 0 1 -0.5 0.5h-1')}
      ${glyph('f', 'M-1 1v-2h2M-1 0h1')}
      ${glyph('h', 'M-1-1v2M1-1v2M-1 0h2')}
      ${glyph('x', 'M-1-1l2 2M-1 1l2-2')}
      ${glyph('x0', 'M-1-1l2 2M-1 1l2-2M1.5 0a0.5 1 0 0 1 1 0 .5 1 0 0 1-1 0')}
      ${glyph('x1', 'M-1-1l2 2M-1 1l2-2M2 -1v2')}
      ${glyph('y', 'M-1-1l1 1 1 -1M0 0v1')}
      ${glyph('y0', 'M-1-1l1 1 1 -1M0 0v1M1.5 0a0.5 1 0 0 1 1 0 .5 1 0 0 1-1 0')}
      ${glyph('y1', 'M-1-1l1 1 1 -1M0 0v1M2 -1v2')}
    </defs>
    <path name="line" class="t-guide"></path>
    <path name="filled" class="t-shape"></path>
    <path name="construct" class="t-construct"></path>
    <path name="contour" class="t-contour"></path>
    <polygon class="t-shape t-contour"></polygon>
    <g name="xy"><use name="upx" href="#mod-trigo-x"></use><use name="downx" href="#mod-trigo-x"></use><use name="lefty" href="#mod-trigo-y"></use><use name="righty" href="#mod-trigo-y"></use></g>
    <g name="h"><use name="h1" href="#mod-trigo-h"></use><use name="h2" href="#mod-trigo-h"></use></g>
    <g name="df"><use name="d" href="#mod-trigo-d"></use><use name="f" href="#mod-trigo-f"></use></g>
    <g name="xy01"><use name="x0" href="#mod-trigo-x0"></use><use name="y0" href="#mod-trigo-y0"></use><use name="x1" href="#mod-trigo-x1"></use><use name="y1" href="#mod-trigo-y1"></use></g>
    <g name="arc"><use name="ax0" href="#mod-trigo-x0"></use><use name="ax1" href="#mod-trigo-x1"></use><use name="ay0" href="#mod-trigo-y0"></use><use name="ay1" href="#mod-trigo-y1"></use></g>
  </svg>`
const LETTER_GROUPS = ['xy', 'h', 'df', 'xy01', 'arc']

const setAttr = (el, name, value) => {
  if (value === null) {
    if (el.hasAttribute(name)) { el.removeAttribute(name) }
  } else if (el.getAttribute(name) !== value) {
    el.setAttribute(name, value)
  }
}

const resultsHtml = ({results = [], code, error}) => {
  if (error !== undefined) { return `<div class="t-error">${escapeHtml(error)}</div>` }
  const cells = results.map(([label, value]) => value === undefined
    ? `<div class="t-subtitle">${escapeHtml(label)}</div>`
    : `<div${String(value).length > 7 ? ' class="t-wide"' : ''}><span>${escapeHtml(label)} =</span> ${escapeHtml(String(value))}</div>`).join('')
  return cells + (code === undefined ? '' : `<code class="t-code">${escapeHtml(code)}</code>`)
}

css(`
mod-trigo { display: grid; gap: .5rem; }
mod-trigo .t-row { display: grid; grid-template-columns: 6.5rem 1fr; align-items: center; gap: .5rem; }
mod-trigo .t-row[hidden] { display: none; }
mod-trigo .t-pair { display: grid; grid-template-columns: 1fr 1fr; gap: .3rem; }
/* le chemin d'une forme : sur toute la largeur, sous son libellé */
mod-trigo .t-row.t-path { grid-template-columns: 1fr; gap: .2rem; }
mod-trigo .t-path rc-textarea { font-family: var(--rc-font-mono, monospace); font-size: .9em; }
/* les points : un libellé court, plus de place pour les coordonnées */
mod-trigo .t-row:has(> .t-pair) { grid-template-columns: 3.6rem 1fr; }
mod-trigo .t-row > span { color: var(--rc-text-muted); font-size: .85em; }
mod-trigo .t-buttons { display: flex; gap: .3rem; }
mod-trigo .t-buttons rc-icon { transition: rotate .15s, scale .15s; }
mod-trigo .t-board { justify-self: center; width: 160px; height: 160px; padding: 4px; border-radius: .4rem;
  background: var(--rc-surface-raised); border: 1px solid var(--rc-border); }
mod-trigo svg { display: block; width: 100%; height: 100%; overflow: visible; }
mod-trigo svg [hidden] { display: none; }
mod-trigo .t-guide { fill: none; stroke: var(--rc-info); stroke-width: .2; }
mod-trigo svg > g[name] { color: var(--rc-info); }
mod-trigo .t-shape { fill: color-mix(in oklch, var(--rc-text) 22%, transparent); stroke: none; }
mod-trigo .t-contour { fill: none; stroke: var(--rc-text-strong); stroke-width: .5; }
mod-trigo polygon.t-shape { fill: color-mix(in oklch, var(--rc-text) 22%, transparent); }
mod-trigo .t-construct { fill: var(--rc-danger); stroke: var(--rc-danger); stroke-width: .2; }
mod-trigo .t-output { display: grid; grid-template-columns: 1fr 1fr auto; gap: .2rem .5rem; align-items: start;
  padding: .4rem .5rem; border-radius: .4rem; background: var(--rc-surface-raised); font-size: .9em; }
mod-trigo .t-results { display: grid; grid-template-columns: 1fr 1fr; gap: .15rem .5rem; grid-column: 1 / 3; }
mod-trigo .t-results span { color: var(--rc-text-muted); }
mod-trigo .t-subtitle, mod-trigo .t-code, mod-trigo .t-error, mod-trigo .t-wide { grid-column: 1 / -1; }
mod-trigo .t-subtitle { margin-top: .2rem; font-weight: 600; color: var(--rc-text-strong); }
mod-trigo .t-code { overflow-wrap: anywhere; font-size: .9em; color: var(--rc-text-strong); background: none; }
mod-trigo .t-error { color: var(--rc-danger); }
`, {name: 'mod-trigo'})

/**
 * Le module « Trigonométrie » : les calculs utiles à l'écriture des icônes SVG (repère 24 × 24, traits de largeur 2),
 * pour huit formes : trait oblique, rectangle aux coins arrondis, quart de cercle, arc de cercle coupé par une ligne,
 * sigmoïde (deux arcs tangents), coin arrondi (l'angle de trois points A, B, C arrondi par un arc de rayon donné :
 * `roundedCorner`), creusement (le trou qui laisse un trait d'épaisseur donnée dans une forme fermée de droites et
 * d'arcs : `insetPath` de Ricochet ; le résultat est le seul trou, à coller à la fin du chemin de l'icône),
 * intersection (de deux droites, `lineLine` : aucun point ou un ; d'une droite et d'un cercle, `lineCircle` : aucun,
 * un ou deux ; chaque droite donnée par deux points, le cercle par son centre et son rayon ; les boutons font un miroir
 * horizontal ou vertical de la première droite, ou la tournent de 90° autour du centre du repère, `transformLine`, ou
 * échangent les deux droites (la seconde est gardée en mode droite/cercle) ;
 * l'icône de l'en-tête copie les coordonnées des points trouvés).
 *
 * - **Forme** : une liste (item `modtrigo-item`).
 * - **Réglages** : les champs (deltas, rayons) et les boutons utiles à la forme ; les autres sont masqués. Chaque réglage
 *   est un item `modtrigo-*`. Les boutons à plusieurs états (extrémités, pente, rotation, sens, type de ligne de l'arc)
 *   montrent l'état courant, et leur titre dit ce que fait le clic.
 * - **Schéma** : la forme dans le repère 24 × 24, ses lignes de repère et les lettres des valeurs calculées ; les
 *   couleurs sont celles de la palette (lisibles de jour comme de nuit).
 * - **Résultats** : les valeurs, et le code du chemin (`d`) quand il y en a un ; l'icône de l'en-tête copie ce code
 *   (ou les valeurs pour le trait oblique).
 *
 * Les calculs sont des fonctions pures (`SHAPES`) ; seuls les attributs du schéma qui changent sont réécrits.
 *
 * ```html
 * <mod-container header="Trigonométrie" module="trigo" content="mod-trigo"></mod-container>
 * ```
 *
 * @item {in,out} modtrigo-item - La forme : `lin`, `rct`, `qrt`, `arc`, `sig`, `cor`, `hol`, `int`.
 * @item {in,out} modtrigo-int-mode - L'intersection : `ll` (deux droites) ou `lc` (une droite et un cercle).
 * @item {in,out} modtrigo-x1 - Les points de l'intersection : `modtrigo-x1` … `-y4` (P1, P2 : la première droite ; P3,
 *   P4 : la seconde), `modtrigo-xo`, `-yo` (le centre du cercle ; son rayon : `modtrigo-radius`).
 * @item {in,out} modtrigo-path - Le chemin de la forme à creuser (`M…z`).
 * @item {in,out} modtrigo-width - L'épaisseur du trait qui reste autour du trou (2 par défaut).
 * @item {in,out} modtrigo-deltax - Delta X (ou largeur), de 1 à 24.
 * @item {in,out} modtrigo-deltay - Delta Y (ou hauteur), de 1 à 24.
 * @item {in,out} modtrigo-radius - Le rayon (le premier de la sigmoïde).
 * @item {in,out} modtrigo-radius2 - Le second rayon de la sigmoïde.
 * @item {in,out} modtrigo-rotation - Quarts de tour vers la droite : 1 à 4.
 * @item {in,out} modtrigo-sense - `yes` : sens horaire.
 * @item {in,out} modtrigo-slope - `plus`, `minus`.
 * @item {in,out} modtrigo-square - `square` : extrémités perpendiculaires ; `trap` : trapézoïdales.
 * @item {in,out} modtrigo-arc-mode - `cut`, `tgt`, `ver`, `hor`.
 * @item {in,out} modtrigo-xa - Les coordonnées des points du coin arrondi : `modtrigo-xa`, `-ya`, `-xb`, `-yb`, `-xc`, `-yc`.
 * @listens modTrigoDeltaSwap - Échange Delta X et Delta Y.
 * @listens modTrigoRadiusSwap - Échange les deux rayons.
 * @listens {{how: string}} modTrigoLine - La première droite de l'intersection : miroir `h`, `v`, ou quart de tour `r`.
 * @listens modTrigoLineSwap - Échange les deux droites de l'intersection.
 */
export class ModTrigo extends WComponent {
  attach () {
    const field = (key, name) => `<div class="t-row" name="${key}"><span></span>` +
      `<rc-input type="number" min="1" max="24" required data-item="${ITEMS[key]}" label="${name}"></rc-input></div>`
    const toggle = key => `<rc-icon-button flat size="20" name="${key}" data-item="${ITEMS[key]}"></rc-icon-button>`
    this.innerHTML(/* html */ `
      <span slot="module-actions">
        <rc-icon-button flat size="18" icon="copy" name="copy" title="Copier le résultat"></rc-icon-button>
      </span>
      <rc-select data-item="${ITEMS.topic}" options="${Object.entries(TOPICS).map(([key, label]) => `${label}#${key}`).join('|')}" label="Forme"></rc-select>
      ${field('deltax', 'Delta X')}
      ${field('deltay', 'Delta Y')}
      ${POINTS.map(point => `<div class="t-row" name="p${point}"><span>${point.toUpperCase()} (x, y)</span><div class="t-pair">` +
        `<rc-input type="number" step="any" required data-item="${ITEMS['x' + point]}" label="x${point.toUpperCase()}"></rc-input>` +
        `<rc-input type="number" step="any" required data-item="${ITEMS['y' + point]}" label="y${point.toUpperCase()}"></rc-input></div></div>`).join('')}
      ${INT_POINTS.map(point => `<div class="t-row" name="${point.name}"><span>${point.label}</span><div class="t-pair">` +
        `<rc-input type="number" step="any" required data-item="${ITEMS[point.x]}" label="x"></rc-input>` +
        `<rc-input type="number" step="any" required data-item="${ITEMS[point.y]}" label="y"></rc-input></div></div>`).join('')}
      <div class="t-row t-path" name="path"><span>Forme (M…z)</span>
        <rc-textarea rows="3" max-rows="10" data-item="${ITEMS.path}" spellcheck="false" placeholder="M2 2h20v20h-20z"></rc-textarea></div>
      <div class="t-row" name="width"><span>Épaisseur</span>
        <rc-input type="number" min="0.01" step="any" required data-item="${ITEMS.width}" label="Épaisseur"></rc-input></div>
      ${field('radius', 'Rayon')}
      ${field('radius2', 'Second rayon')}
      <div class="t-buttons">
        ${toggle('square')}
        ${toggle('slope')}
        ${toggle('arcMode')}
        <rc-icon-button flat size="20" name="rotation" icon="arc" data-item="${ITEMS.rotation}"></rc-icon-button>
        <rc-icon-button flat size="20" name="sense" icon="rotate" data-item="${ITEMS.sense}"></rc-icon-button>
        <rc-icon-button flat size="20" name="deltaSwap" icon="syncvertical" data-event="modTrigoDeltaSwap" title="Échanger les deux deltas"></rc-icon-button>
        <rc-icon-button flat size="20" name="radiusSwap" icon="syncvertical" data-event="modTrigoRadiusSwap" title="Échanger les deux rayons"></rc-icon-button>
        ${toggle('intMode')}
        <rc-icon-button flat size="20" name="lineSwap" icon="syncvertical" data-event="modTrigoLineSwap"
          title="Échanger les deux droites (P1, P2 et P3, P4 ; aussi avec le cercle : la seconde droite revient en première)"></rc-icon-button>
        <rc-icon-button flat size="20" name="lineFlipH" icon="fliph" data-event="modTrigoLine" data-param='{"how":"h"}'
          title="Première droite : miroir par l'axe horizontal (y devient 24 - y)"></rc-icon-button>
        <rc-icon-button flat size="20" name="lineFlipV" icon="flipv" data-event="modTrigoLine" data-param='{"how":"v"}'
          title="Première droite : miroir par l'axe vertical (x devient 24 - x)"></rc-icon-button>
        <rc-icon-button flat size="20" name="lineRotate" icon="rotate" data-event="modTrigoLine" data-param='{"how":"r"}'
          title="Première droite : tourner de 90° vers la droite autour du centre (12, 12)"></rc-icon-button>
      </div>
      <div class="t-board"></div>
      <div class="t-output"><div class="t-results"></div></div>`)
    const element = this.element
    const named = name => element.querySelector(`[name="${name}"]`)
    this.elFields = Object.fromEntries(['deltax', 'deltay', 'radius', 'radius2'].map(key => [key, named(key)]))
    this.elPoints = POINTS.map(point => named(`p${point}`))
    this.elHole = [named('path'), named('width')]
    this.elIntPoints = INT_POINTS.map(point => [point, named(point.name)])
    this.elRadius = this.elFields.radius.querySelector('rc-input')
    this.elButtons = Object.fromEntries(['square', 'slope', 'arcMode', 'rotation', 'sense', 'deltaSwap', 'radiusSwap', 'intMode', 'lineSwap', 'lineFlipH',
      'lineFlipV', 'lineRotate'].map(key => [key, named(key)]))
    this.elCopy = named('copy')
    this.elResults = element.querySelector('.t-results')
    // le schéma ne contient aucun composant : écrit directement (le nettoyage de innerHTML() retirerait ses attributs)
    const board = element.querySelector('.t-board')
    board.innerHTML = SVG
    const svg = board.querySelector('svg')
    this.elDraw = {
      line: svg.querySelector('[name="line"]'),
      filled: svg.querySelector('[name="filled"]'),
      construct: svg.querySelector('[name="construct"]'),
      contour: svg.querySelector('[name="contour"]'),
      polygon: svg.querySelector('polygon')
    }
    this.elGroups = Object.fromEntries(LETTER_GROUPS.map(name => [name, svg.querySelector(`g[name="${name}"]`)]))
    this.shown = {results: null}
    this.values = null
    this.listen(['modTrigoDeltaSwap', 'modTrigoRadiusSwap', 'modTrigoLine', 'modTrigoLineSwap'])
    this.observeItems(Object.values(ITEMS))
  }

  itemsChanged (items) {
    const v = Object.fromEntries(Object.entries(ITEMS).map(([key, item]) => [key, items[item] ?? DEFAULTS[key]]))
    if (TOPICS[v.topic] === undefined) { v.topic = DEFAULTS.topic }
    this.values = v
    // un champ jamais saisi : il montre la valeur par défaut, celle du calcul
    for (const key of ['deltax', 'deltay', 'radius', 'radius2', 'xa', 'ya', 'xb', 'yb', 'xc', 'yc', 'path', 'width', ...INT_POINTS.flatMap(p => [p.x, p.y])]) {
      const input = this.element.querySelector(`[data-item="${ITEMS[key]}"]`)?._component
      if (items[ITEMS[key]] === undefined && input !== undefined && input.elField.value === '') { input.value = DEFAULTS[key] }
    }
    this.#showControls(v)
    this.#show(SHAPES[v.topic](v))
  }

  modTrigoDeltaSwapDispatched () {
    const {deltax, deltay} = this.values
    this.setItems([{item: ITEMS.deltax, value: deltay}, {item: ITEMS.deltay, value: deltax}])
  }

  modTrigoRadiusSwapDispatched () {
    const {radius, radius2} = this.values
    this.setItems([{item: ITEMS.radius, value: radius2}, {item: ITEMS.radius2, value: radius}])
  }

  // la première droite de l'intersection : miroir horizontal, vertical, ou quart de tour
  // les deux droites de l'intersection échangées (la seconde est gardée en mode droite/cercle)
  modTrigoLineSwapDispatched () {
    const pairs = [['x1', 'x3'], ['y1', 'y3'], ['x2', 'x4'], ['y2', 'y4']]
    this.setItems(pairs.flatMap(([a, b]) => [{item: ITEMS[a], value: this.values[b]}, {item: ITEMS[b], value: this.values[a]}]))
  }

  modTrigoLineDispatched ({how}) {
    const keys = ['x1', 'y1', 'x2', 'y2']
    const values = transformLine(how, keys.map(key => Number(this.values[key])))
    this.setItems(keys.map((key, index) => ({item: ITEMS[key], value: String(values[index])})))
  }

  // les champs et boutons de la forme : libellés, état des boutons, masqués ou affichés
  #showControls (v) {
    for (const [key, label] of Object.entries(fieldsOf(v))) {
      const row = this.elFields[key]
      row.hidden = label === null
      if (label !== null && row.firstElementChild.textContent !== label) { row.firstElementChild.textContent = label }
    }
    for (const [name, button] of Object.entries(this.elButtons)) { button.hidden = !showsButton(v, name) }
    // le coin arrondi : ses trois points, et un rayon qui peut être nul
    for (const row of this.elPoints) { row.hidden = v.topic !== 'cor' }
    for (const row of this.elHole) { row.hidden = v.topic !== 'hol' }
    for (const [point, row] of this.elIntPoints) { row.hidden = v.topic !== 'int' || !point.modes.includes(v.intMode === 'lc' ? 'lc' : 'll') }
    // les points et le rayon ne sont pas bornés au repère des icônes : le module sert aussi ailleurs, et des points hors
    // du repère peuvent donner un tracé qui y reste
    const free = v.topic === 'cor' || v.topic === 'int'
    setAttr(this.elRadius, 'min', free ? '0' : '1')
    setAttr(this.elRadius, 'max', free ? null : '24')
    setAttr(this.elRadius, 'step', free ? 'any' : null)
    for (const key of ['square', 'slope', 'arcMode', 'intMode']) {
      const state = TOGGLES[key][v[key]] ?? TOGGLES[key][DEFAULTS[key]]
      const button = this.elButtons[key]
      setAttr(button, 'icon', state.icon)
      setAttr(button, 'title', state.title)
      setAttr(button, 'data-value', state.next)
    }
    const rotation = Number(v.rotation) || 1
    const shape = v.topic === 'qrt' ? 'le quart de cercle' : 'la sigmoïde'
    setAttr(this.elButtons.rotation, 'data-value', String(rotation % 4 + 1))
    setAttr(this.elButtons.rotation, 'title', `Tourner ${shape} de 90° vers la droite`)
    this.elButtons.rotation.querySelector('rc-icon')?.style.setProperty('rotate', `${90 * (rotation - 1)}deg`)
    const clockwise = v.sense === 'yes'
    setAttr(this.elButtons.sense, 'data-value', clockwise ? 'no' : 'yes')
    setAttr(this.elButtons.sense, 'title', clockwise ? 'Sens horaire ; passer au sens antihoraire' : 'Sens antihoraire ; passer au sens horaire')
    this.elButtons.sense.querySelector('rc-icon')?.style.setProperty('scale', clockwise ? '1 1' : '-1 1')
  }

  // le schéma et les résultats d'une forme
  #show (draw) {
    for (const [name, el] of Object.entries(this.elDraw)) {
      const value = draw[name] ?? null
      el.toggleAttribute('hidden', value === null)
      setAttr(el, name === 'polygon' ? 'points' : 'd', value)
    }
    const [group, positions] = draw.letters ?? [null, {}]
    for (const [name, el] of Object.entries(this.elGroups)) { el.toggleAttribute('hidden', name !== group) }
    if (group !== null) {
      for (const [name, [x, y]] of Object.entries(positions)) {
        const use = this.elGroups[group].querySelector(`[name="${name}"]`)
        setAttr(use, 'x', String(round2(x)))
        setAttr(use, 'y', String(round2(y)))
      }
    }
    const html = resultsHtml(draw)
    if (html !== this.shown.results) {
      this.shown.results = html
      this.elResults.innerHTML = html
    }
    const paste = draw.error === undefined ? draw.paste ?? draw.code ?? null : null
    this.elCopy.toggleAttribute('disabled', paste === null)
    setAttr(this.elCopy, 'data-paste', paste)
  }
}
WComponent.define('mod-trigo', ModTrigo)
