// tests/test-simu-flock.mjs — node tests/run.mjs Flock
// Le socle des simulations (simu-kit : particules, zone, mesure) et la murmuration (simu-flock : réglages, règles,
// voisins, champ de vision, bords).

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {Random} from 'ricochet/ricochet-utils.mjs'
import {STRIDE, ParticleSet, Area, FrameMeter} from '/components/simu-components/simu-kit.mjs'
import {Flock, FLOCK_ITEMS, FLOCK_DEFAULTS, TOPOLOGICAL, flockSettings} from '/components/simu-components/simu-flock.mjs'

// une nuée posée à la main : [x, y, vx, vy] par oiseau
const flockOf = (birds, edges = 'torus', width = 400, height = 300) => {
  const flock = new Flock(new Area(width, height, edges))
  flock.populate(birds.length, 4, new Random(1))
  birds.forEach((bird, i) => flock.set.data.set(bird, i * STRIDE))
  return flock
}
const bird = (flock, i) => Array.from(flock.set.data.subarray(i * STRIDE, i * STRIDE + STRIDE))
const settings = (more = {}) => ({...flockSettings(), ...more})

describe('Flock — le socle', () => {
  const area = new Area(100, 50)
  const set = new ParticleSet(200)
  set.randomize(area, 1, 2, new Random(2), 3)
  let inside = true
  let speeds = true
  for (let i = 0; i < set.count; i++) {
    const [x, y, vx, vy] = set.data.subarray(i * STRIDE, i * STRIDE + STRIDE)
    if (x < 0 || x > 100 || y < 0 || y > 50) { inside = false }
    const v = Math.hypot(vx, vy)
    if (v < 1 - 1e-5 || v > 2 + 1e-5) { speeds = false }
  }
  assert('des particules dans la zone, des vitesses bornées', inside && speeds)
  assert('des espèces', set.kinds.every(k => k < 3) && new Set(set.kinds).size === 3)
  assert('écart le plus court sur le tore', area.gapX(90) === -10 && area.gapY(-40) === 10)
  assert('pas de raccourci entre des murs', new Area(100, 50, 'walls').gapX(90) === 90)
  const d = new Float32Array([105, -3, 1, -1])
  area.confine(d, 0)
  assert('le tore : de l\'autre côté', Math.abs(d[0] - 5) < 1e-5 && Math.abs(d[1] - 47) < 1e-5)
  const w = new Float32Array([105, -3, 1, -1])
  new Area(100, 50, 'walls').confine(w, 0)
  assert('les murs : renvoyée, vitesse inversée', w[0] === 95 && w[1] === 3 && w[2] === -1 && w[3] === 1)
  const one = new ParticleSet(3)
  one.data.set([10, 10, 0, 0, 98, 10, 0, 0, 50, 25, 0, 0])
  assert('la plus proche, à travers le bord', one.closest(area, 1, 10, 5) === 1 && one.closest(area, 30, 40, 5) === -1)
  one.scale(2, 0.5)
  assert('mise à l\'échelle', one.data[0] === 20 && one.data[1] === 5)
  const meter = new FrameMeter()
  let ready = false
  for (let t = 0; t <= 1000; t += 20) { ready = meter.frame(t, 2, 1) || ready }
  assert('la mesure : 50 images par seconde', ready && Math.round(meter.result.fps) === 51 && meter.result.compute === 2)
})

describe('Flock — les réglages', () => {
  const initial = flockSettings()
  assert('par défaut (ceux de l\'ancienne version)', initial.population === 600 && initial.alignment === 94 &&
    initial.cohesion === 42 && initial.separation === 100 && initial.alignmentRadius === 25 && initial.cohesionRadius === 114 &&
    initial.separationRadius === 18 && initial.speed === 4 && initial.force === 0.2 && initial.vision === 360 &&
    initial.neighbours === 'radius' && initial.edges === 'walls')
  const s = flockSettings({[FLOCK_ITEMS.population]: '99999', [FLOCK_ITEMS.force]: '0.35', [FLOCK_ITEMS.vision]: 'abc',
    [FLOCK_ITEMS.neighbours]: 'nearest', [FLOCK_ITEMS.edges]: 'torus'})
  assert('lus et bornés', s.population === 3000 && s.force === 0.35 && s.vision === 360 && s.neighbours === 'nearest' && s.edges === 'torus')
  assert('les valeurs par défaut de tous les items', FLOCK_DEFAULTS.length === Object.keys(FLOCK_ITEMS).length &&
    FLOCK_DEFAULTS.every(({value}) => typeof value === 'string'))
})

describe('Flock — les règles', () => {
  const aligned = flockOf([[100, 100, 3, 0], [110, 100, 3, 0], [100, 110, 3, 0], [110, 110, 3, 0]])
  aligned.step(settings({separation: 0, cohesion: 0}))
  assert('alignés : ils le restent (et accélèrent vers la vitesse maximale)', [0, 1, 2, 3].every(i => Math.abs(bird(aligned, i)[3]) < 1e-6 && bird(aligned, i)[2] > 3))
  const align = flockOf([[100, 100, 3, 0], [110, 100, 0, 3]])
  align.step(settings({separation: 0, cohesion: 0, vision: 360}))
  assert('alignement : la direction se rapproche de celle du voisin', bird(align, 0)[3] > 0 && bird(align, 1)[2] > 0)
  const close = flockOf([[100, 100, 2, 0], [105, 100, 2, 0]])
  close.step(settings({alignment: 0, cohesion: 0, vision: 360}))
  assert('séparation : les deux s\'écartent', bird(close, 1)[0] - bird(close, 0)[0] > 5)
  const far = flockOf([[100, 100, 0, 2], [140, 100, 0, 2]])
  far.step(settings({alignment: 0, separation: 0, vision: 360}))
  assert('cohésion : les deux se rapprochent', bird(far, 1)[0] - bird(far, 0)[0] < 40)
  const alone = flockOf([[100, 100, 2, 0], [300, 200, 0, 2]])
  alone.step(settings({vision: 360}))
  assert('trop loin : rien ne change', bird(alone, 0)[2] === 2 && bird(alone, 0)[3] === 0)
  const wrapped = flockOf([[2, 100, 0, 2], [396, 100, 0, 2]])
  wrapped.step(settings({alignment: 0, cohesion: 0, vision: 360}))
  assert('sur le tore, les voisins à travers le bord', bird(wrapped, 0)[2] > 0 && bird(wrapped, 1)[2] < 0)
  const fast = flockOf([[100, 100, 50, 0]])
  fast.step(settings())
  assert('vitesse bornée', Math.abs(Math.hypot(bird(fast, 0)[2], bird(fast, 0)[3]) - 4) < 1e-5)
})

describe('Flock — voisins et vision', () => {
  // un voisin juste derrière : vu à 360°, ignoré à 270°
  const behind = [[100, 100, 2, 0], [95, 100, 2, 0]]
  const blind = flockOf(behind)
  blind.followed = 0
  blind.step(settings({vision: 270}))
  const sees = flockOf(behind)
  sees.followed = 0
  sees.step(settings({vision: 360}))
  assert('champ de vision : l\'angle mort', blind.seen.length === 0 && sees.seen.length === 1)
  // les 7 plus proches, même loin ; dans un rayon, aucun
  const ring = [[200, 150, 2, 0]]
  for (let k = 0; k < 10; k++) {
    const angle = k * Math.PI / 5
    ring.push([200 + Math.cos(angle) * (80 + k), 150 + Math.sin(angle) * (80 + k), 2, 0])
  }
  const topo = flockOf(ring)
  topo.followed = 0
  topo.step(settings({neighbours: 'nearest', vision: 360}))
  const metric = flockOf(ring)
  metric.followed = 0
  metric.step(settings({vision: 360, alignmentRadius: 25, cohesionRadius: 50}))
  assert(`les ${TOPOLOGICAL} plus proches, quelle que soit la distance`, topo.seen.length === TOPOLOGICAL && metric.seen.length === 0)
  assert('les plus proches : les 7 premiers du cercle', topo.seen.every(j => j >= 1 && j <= 7))
  const walls = flockOf([[5, 150, -2, 0]], 'walls')
  for (let k = 0; k < 30; k++) { walls.step(settings()) }
  assert('les murs : l\'oiseau vire et reste dedans', bird(walls, 0)[2] > 0 && bird(walls, 0)[0] >= 0)
  const big = new Flock(new Area(800, 500))
  big.populate(500, 4, new Random(3))
  for (let k = 0; k < 20; k++) { big.step(settings()) }
  let ok = true
  for (let i = 0; i < 500; i++) {
    const [x, y, vx, vy] = bird(big, i)
    const v = Math.hypot(vx, vy)
    if (!(x >= 0 && x <= 800 && y >= 0 && y <= 500 && v >= 2 - 1e-4 && v <= 4 + 1e-4)) { ok = false }
  }
  assert('500 oiseaux, 20 pas : dans la zone, vitesse entre 2 et 4', ok)
})
