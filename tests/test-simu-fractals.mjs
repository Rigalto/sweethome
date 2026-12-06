// tests/test-simu-fractals.mjs — node tests/run.mjs Fractals
// Fractales (components/simu-components/simu-fractals.mjs) : la vue, Mandelbrot et Julia, les attracteurs, les
// L-systèmes, les courbes qui remplissent le plan, le bruit, le dessin progressif, l'export SVG, les réglages.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {
  FRACTALS, FractalView, escapeTime, mandelbrotTime, escapeIterations, attractorPoints, boundsOf, ATTRACTORS, parseRules,
  rewrite, turtle, hilbertCurve, mooreCurve, peanoCurve, lebesgueCurve, customCurve, CURVES, makeNoise, hexToRgb,
  hueToRgb, FractalJob, defaultView, vectorSvg, fractalsSettings, FRACTALS_ITEMS, paramItem, presetItems,
  LSYSTEM_PRESETS, FRACTAL_PARAMS
} from '/components/simu-components/simu-fractals.mjs'

const near = (a, b, e = 1e-9) => Math.abs(a - b) < e
// des points voisins d'une case (pas de saut)
const steps = (points, n) => {
  for (let i = 2; i < points.length; i += 2) {
    if (!near(Math.abs(points[i] - points[i - 2]) + Math.abs(points[i + 1] - points[i - 1]), 1 / n)) { return false }
  }
  return true
}
// toutes les cases, une fois chacune
const covers = (points, n) => new Set(Array.from({length: points.length / 2}, (_, i) =>
  `${Math.round(points[i * 2] * n - 0.5)},${Math.round(points[i * 2 + 1] * n - 0.5)}`)).size === n * n
const run = job => {
  for (let i = 0; i < 10000 && !job.done; i++) { job.work(true) }
  return job
}

describe('Fractals — la vue', () => {
  const v = new FractalView(1, 2, 50, true)
  const [x, y] = v.toWorld(30, 70, 200, 100)
  const [sx, sy] = v.toScreen(x, y, 200, 100)
  assert('aller-retour image ↔ monde ; l\'axe vertical monte', near(sx, 30) && near(sy, 70) && y < 2)
  v.zoomAt(30, 70, 3, 200, 100)
  const [x2, y2] = v.toWorld(30, 70, 200, 100)
  assert('zoom autour d\'un point : il ne bouge pas, ×3', near(x, x2) && near(y, y2) && near(v.zoom, 3))
  v.pan(10, 0)
  assert('déplacer de 10 pixels', near(v.toWorld(40, 70, 200, 100)[0], x))
  const f = new FractalView().fit({minX: 0, minY: 0, maxX: 2, maxY: 1}, 400, 400, 0)
  assert('cadrer : centre et échelle', f.cx === 1 && f.cy === 0.5 && f.scale === 200 && f.zoom === 1)
})

describe('Fractals — Mandelbrot et Julia', () => {
  assert('0 et -1 restent, 1 s\'échappe', mandelbrotTime(0, 0, 100) === -1 && mandelbrotTime(-1, 0, 100) === -1 && mandelbrotTime(1, 0, 100) > 0)
  assert('le test de la cardioïde donne la même réponse', mandelbrotTime(-0.1, 0.2, 500) === escapeTime(0, 0, -0.1, 0.2, 500))
  assert('temps lissé : croissant près du bord', escapeTime(0, 0, 0.3, 0, 1000) > escapeTime(0, 0, 0.5, 0, 1000))
  assert('Julia du lapin : l\'origine reste', escapeTime(0, 0, -0.12256, 0.74486, 1000) === -1 && escapeTime(1.5, 1.5, -0.12256, 0.74486, 500) >= 0)
  assert('itérations : plus avec le zoom', escapeIterations(200, 1, true) === 200 && escapeIterations(200, 1024, true) === 800 &&
    escapeIterations(200, 1024, false) === 200)
  const s = fractalsSettings()
  const job = run(new FractalJob({kind: 'mandelbrot', settings: s, view: defaultView('mandelbrot', s, 80, 50), width: 80, height: 50}))
  const inside = job.pixels.slice((25 * 80 + 52) * 4, (25 * 80 + 52) * 4 + 3) // près de (-0,2 ; 0)
  assert('l\'image : finie, l\'intérieur en noir (arc-en-ciel)', job.done && job.progress === 1 && inside.every(v => v === 0) &&
    job.pixels.slice(0, 3).some(v => v > 0))
})

describe('Fractals — attracteurs', () => {
  const s = fractalsSettings()
  for (const kind of Object.keys(ATTRACTORS)) {
    const b = boundsOf(attractorPoints(kind, s.params[kind], 5000))
    assert(`${kind} : borné (${b.minX.toFixed(2)} … ${b.maxX.toFixed(2)})`, Number.isFinite(b.minX) && b.maxX - b.minX > 0.3 && b.maxX - b.minX < 20)
  }
  const h = attractorPoints('henon', {a: 1.4, b: 0.3, variant: false}, 1, 0)
  assert('Hénon : (0, 0) → (1, 0)', h[0] === 1 && h[1] === 0)
  const settings = {...s, progressive: true, speed: 50, params: {...s.params, henon: {...s.params.henon, points: 10}}}
  const job = new FractalJob({kind: 'henon', settings, view: defaultView('henon', settings, 100, 60), width: 100, height: 60})
  job.work()
  assert('tracé progressif : une partie par image', !job.done && job.progress > 0 && job.progress < 0.1)
  run(job)
  assert('… puis tout', job.done && job.iterated === 10000 && job.max > 1)
})

describe('Fractals — L-systèmes', () => {
  const rules = parseRules('X=+YF-#Y=-XF+\nF=FF')
  assert('règles : # ou retour à la ligne', rules.get('X') === '+YF-' && rules.get('Y') === '-XF+' && rules.get('F') === 'FF')
  assert('réécriture', rewrite('F', parseRules('F=F-F+F+F-F'), 2).text.length === 49 && rewrite('AB', new Map(), 3).text === 'AB')
  const long = rewrite('F', parseRules('F=FF'), 30, 1000)
  assert('chaîne trop longue : tronquée', long.truncated && long.text.length === 1000)
  const t = turtle('F+F[+F]F', {angle: 90})
  assert('tortue : vers le haut, + à droite, [ ] reviennent', t.count === 4 && t.segments[3] === -1 && t.segments[7] === 1 &&
    near(t.segments[15], 1) && near(t.segments[16], -1) && near(t.segments[17], 2))
  const scaled = turtle('F>F%F', {lengthScale: 0.5, width: 2, widthScale: 3})
  assert('> réduit le pas, % épaissit', near(scaled.segments[8], -1.5) && scaled.segments[14] === 6)
  const koch = LSYSTEM_PRESETS.find(p => p.value === 'koch')
  const k = turtle(rewrite(koch.axiom, parseRules(koch.rules), 2).text, koch)
  assert('courbe de Koch d\'ordre 2 : 25 segments', k.count === 25)
})

describe('Fractals — courbes qui remplissent le plan', () => {
  for (const [kind, n] of [['hilbert', 3], ['moore', 3], ['peano', 2], ['custom', 3]]) {
    const points = kind === 'custom' ? customCurve(n) : CURVES[kind].build(n)
    const side = kind === 'peano' ? 3 ** n : 2 ** n
    assert(`${kind} d'ordre ${n} : toutes les cases, sans saut`, covers(points, side) && steps(points, side))
  }
  const m = mooreCurve(3)
  assert('Moore : refermée', near(Math.abs(m[0] - m.at(-2)) + Math.abs(m[1] - m.at(-1)), 1 / 8))
  const h = hilbertCurve(4)
  assert('personnalisée, réglages de départ : Hilbert', customCurve(4).every((v, i) => near(v, h[i])))
  const z = lebesgueCurve(2)
  assert('Lebesgue : toutes les cases, avec des sauts', covers(z, 4) && !steps(z, 4))
  assert('personnalisée en N : Lebesgue', customCurve(3, {start: 'z', corners: [['x', 'n'], ['x', 'n'], ['x', 'n'], ['x', 'n']]})
    .every((v, i) => near(v, lebesgueCurve(3)[i])))
  assert('personnalisée, autre réglage : une autre courbe', !customCurve(3, {corners: [['x', 'n'], ['x', 'n'], ['x', 'n'], ['x', 'n']]})
    .every((v, i) => near(v, hilbertCurve(3)[i])))
  assert('Peano d\'ordre 1 : en serpentin', peanoCurve(1).map(v => Math.round(v * 3 - 0.5)).join() === '0,2,0,1,0,0,1,0,1,1,1,2,2,2,2,1,2,0')
})

describe('Fractals — bruit, couleurs, dessin, export', () => {
  const a = makeNoise({algorithm: 'value', seed: 3, octaves: 4, falloff: 0.5})
  const b = makeNoise({algorithm: 'value', seed: 3, octaves: 4, falloff: 0.5})
  const p = makeNoise({algorithm: 'perlin', seed: 3, octaves: 4, falloff: 0.5})
  assert('bruit : même graine, mêmes valeurs ; entre 0 et 1', a.get(1.3, 2.7) === b.get(1.3, 2.7) && [0.1, 5.5, 17].every(x => p.get(x, x / 2) >= 0 && p.get(x, x / 2) <= 1))
  assert('couleurs', hexToRgb('#ff8000').join() === '255,128,0' && hueToRgb(0).join() === '255,0,0' && hueToRgb(1 / 3).join() === '0,255,0')
  const s = fractalsSettings({[FRACTALS_ITEMS.palette]: 'color', [paramItem('noise', 'cell')]: '4'})
  const noise = run(new FractalJob({kind: 'noise', settings: s, view: defaultView('noise', s, 40, 20), width: 40, height: 20}))
  assert('bruit : une valeur par case, l\'histogramme compte les cases', noise.done && noise.histogram.reduce((t, v) => t + v, 0) === 50)
  const curve = new FractalJob({kind: 'hilbert', settings: {...s, progressive: true, speed: 1}, view: defaultView('hilbert', s, 100, 100), width: 100, height: 100})
  curve.work()
  assert('tracé progressif d\'une courbe : quelques segments', curve.drawn > 0 && curve.drawn < curve.data.count)
  run(curve)
  const svg = vectorSvg(curve, 100, 100)
  assert('export SVG : autonome, un chemin, le fond', svg.startsWith('<?xml') && svg.includes('viewBox="0 0 100 100"') &&
    (svg.match(/<path /g) || []).length === 1 && svg.includes(`fill="${s.background}"`))
  const blob = new FractalJob({kind: 'blob', settings: s, view: null, width: 100, height: 100})
  const ring = blob.blobPoints(30)
  assert('forme molle : un contour de 64 points autour du rayon', ring.length === 64 && ring.every(([x, y]) => Math.hypot(x, y) > 20 && Math.hypot(x, y) < 40))
})

describe('Fractals — réglages', () => {
  const s = fractalsSettings()
  assert('par défaut', s.kind === 'mandelbrot' && s.palette === 'rainbow' && s.progressive && s.speed === 70 &&
    s.params.lsystem.preset === 'tree' && s.params.julia.re === -0.12256 && s.params.custom.corners[0].join() === 'p,h')
  const t = fractalsSettings({[FRACTALS_ITEMS.kind]: 'peano', [paramItem('peano', 'order')]: '12', [paramItem('julia', 're')]: '0,25',
    [FRACTALS_ITEMS.background]: 'red', [paramItem('henon', 'variant')]: 'yes', [paramItem('lsystem', 'preset')]: ''})
  assert('lus et bornés (virgule décimale, ordre, couleur)', t.kind === 'peano' && t.params.peano.order === 6 && t.params.julia.re === 0.25 &&
    t.background === '#0b1020' && t.params.henon.variant && t.params.lsystem.preset === '')
  const items = presetItems('lsystem', 'canopy')
  assert('modèle de L-système : ses valeurs', items.length === 8 && items.find(i => i.item === paramItem('lsystem', 'widthScale')).value === '0.75')
  assert('modèle de Julia : c', presetItems('julia', 'dendrite').map(i => i.value).join() === '0,1')
  assert('chaque fractale a ses réglages', FRACTALS.every(f => Array.isArray(FRACTAL_PARAMS[f.value])))
})
