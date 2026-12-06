// tests/test-simu-particles.mjs — node tests/run.mjs Particles
// La vie des particules (components/simu-components/simu-particles.mjs) : réglages, matrice des forces, règles
// (comparées au calcul de toutes les paires), chevauchements, bords, simulations mémorisées.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {Random} from 'ricochet/ricochet-utils.mjs'
import {STRIDE, Area} from '/components/simu-components/simu-kit.mjs'
import {
  RADIUS, DIAMETER, MAX_SPEED, PARTICLES_ITEMS, ForceMatrix, ParticleLife, particlesSettings, maxPopulation,
  slotText, readSlot, SLOT_KEYS
} from '/components/simu-components/simu-particles.mjs'

// des particules posées à la main : [x, y, vx, vy, espèce]
const lifeOf = (particles, matrix, edges = 'walls', width = 200, height = 150) => {
  const life = new ParticleLife(new Area(width, height, edges))
  life.populate(particles.length, matrix.colors, new Random(1))
  particles.forEach(([x, y, vx, vy, kind], i) => {
    life.set.data.set([x, y, vx, vy], i * STRIDE)
    life.set.kinds[i] = kind
  })
  life.matrix = matrix
  return life
}
const matrixOf = (attraction, inversion = attraction.map(() => 0)) => {
  const n = Math.round(Math.sqrt(attraction.length))
  const m = new ForceMatrix(n)
  m.attraction.set(attraction)
  m.inversion.set(inversion)
  return m
}
const at = (life, i) => Array.from(life.set.data.subarray(i * STRIDE, i * STRIDE + STRIDE))
const settings = more => ({acceleration: 0.8, range: 100, steps: 1, ...more})

// le calcul de toutes les paires (l'ancienne version, le défaut du tore corrigé)
const reference = (life, s) => {
  const {width, height, torus} = life.area
  const d = Float64Array.from(life.set.data)
  const n = life.set.count
  const c = life.matrix.colors
  const gap = (v, size) => torus ? v - size * Math.round(v / size) : v
  const next = new Float64Array(n * 4)
  for (let i = 0; i < n; i++) {
    let fx = 0
    let fy = 0
    for (let j = 0; j < n; j++) {
      if (i === j) { continue }
      let dx = gap(d[4 * i] - d[4 * j], width)
      let dy = gap(d[4 * i + 1] - d[4 * j + 1], height)
      const dist = Math.hypot(dx, dy)
      if (dist > DIAMETER && dist < s.range) {
        const k = life.set.kinds[i] * c + life.set.kinds[j]
        const inv = life.matrix.inversion[k]
        if (inv > 0) {
          dx -= dx * inv / dist
          dy -= dy * inv / dist
        }
        const f = life.matrix.attraction[k] * 0.5 / dist
        fx += f * dx
        fy += f * dy
      }
    }
    let vx = (d[4 * i + 2] + fx) * s.acceleration
    let vy = (d[4 * i + 3] + fy) * s.acceleration
    const speed = Math.hypot(vx, vy)
    if (speed > MAX_SPEED) {
      vx *= MAX_SPEED / speed
      vy *= MAX_SPEED / speed
    }
    next.set([d[4 * i] + vx / s.steps, d[4 * i + 1] + vy / s.steps, vx, vy], 4 * i)
  }
  return next
}

describe('Particles — réglages et matrice', () => {
  const initial = particlesSettings()
  assert('par défaut', initial.population === 800 && initial.colors === 4 && initial.edges === 'walls' &&
    initial.acceleration === 0.8 && initial.range === 100 && initial.steps === 1 && initial.engine === 'gpu' && initial.inversionRate === 10)
  const s = particlesSettings({[PARTICLES_ITEMS.colors]: '12', [PARTICLES_ITEMS.steps]: '2.6', [PARTICLES_ITEMS.range]: '1',
    [PARTICLES_ITEMS.edges]: 'torus', [PARTICLES_ITEMS.engine]: 'cpu'})
  assert('lus et bornés', s.colors === 8 && s.steps === 3 && s.range === DIAMETER && s.edges === 'torus' && s.engine === 'cpu')
  assert('population maximale', maxPopulation(600, 600) === 6900)
  const m = new ForceMatrix(3).randomize(new Random(4))
  assert('forces au hasard entre -1 et 1, inversions 0 ou de 5 à 50',
    m.attraction.every(v => v >= -1 && v <= 1) && m.inversion.every(v => v === 0 || (v >= 5 && v <= 50)))
  const big = new ForceMatrix(8)
  const share = rate => big.randomize(new Random(5), rate).inversion.filter(v => v > 0).length
  assert('la part des inversions : 0 %, environ 50 %, 100 %', share(0) === 0 && share(50) > 20 && share(50) < 44 && share(100) === 64)
  const back = ForceMatrix.parse(m.toString())
  assert('texte aller-retour', back.colors === 3 && back.toString() === m.toString())
  assert('l\'ancien format', ForceMatrix.parse('2|0.5|-1|0|0.25|0|20|0|0').inversion[1] === 20)
  assert('refusé : mauvais texte, mauvais nombre d\'espèces', ForceMatrix.parse('2|1|2') === null &&
    ForceMatrix.parse(m.toString(), 4) === null && ForceMatrix.parse('') === null && ForceMatrix.parse('2|a|0|0|0|0|0|0|0') === null)
})

describe('Particles — les règles', () => {
  const attract = lifeOf([[50, 75, 0, 0, 0], [80, 75, 0, 0, 0]], matrixOf([-1]))
  attract.step(settings())
  assert('attraction : elles se rapprochent', at(attract, 1)[0] - at(attract, 0)[0] < 30)
  const repel = lifeOf([[50, 75, 0, 0, 0], [80, 75, 0, 0, 0]], matrixOf([1]))
  repel.step(settings())
  assert('répulsion : elles s\'écartent', at(repel, 1)[0] - at(repel, 0)[0] > 30)
  const asym = lifeOf([[50, 75, 0, 0, 0], [80, 75, 0, 0, 1]], matrixOf([0, -1, 1, 0]))
  asym.step(settings())
  assert('forces non réciproques : la bleue poursuit, la verte fuit', at(asym, 0)[2] > 0 && at(asym, 1)[2] > 0)
  const inverted = lifeOf([[50, 75, 0, 0, 0], [70, 75, 0, 0, 0]], matrixOf([-1], [40]))
  inverted.step(settings())
  assert('inversion : plus près que 40, l\'attraction repousse', at(inverted, 1)[0] - at(inverted, 0)[0] > 20)
  const ignored = lifeOf([[50, 75, 0, 0, 0], [70, 75, 0, 0, 0]], matrixOf([-1], [40]))
  ignored.inversion = false
  ignored.step(settings())
  assert('inversions ignorées : l\'attraction attire', at(ignored, 1)[0] - at(ignored, 0)[0] < 20)
  const far = lifeOf([[20, 75, 0, 0, 0], [180, 75, 0, 0, 0]], matrixOf([-1]))
  far.step(settings())
  assert('hors de portée : rien', at(far, 0)[0] === 20 && at(far, 1)[0] === 180)
  const fast = lifeOf([[50, 75, 50, 0, 0]], matrixOf([0]))
  fast.step(settings({acceleration: 1}))
  assert('vitesse bornée', Math.abs(at(fast, 0)[2] - MAX_SPEED) < 1e-6)
  const steps = lifeOf([[50, 75, 2, 0, 0]], matrixOf([0]))
  steps.step(settings({acceleration: 1, steps: 4}))
  assert('plusieurs passes par image : un pas plus fin', Math.abs(at(steps, 0)[0] - 50.5) < 1e-5)
})

describe('Particles — chevauchements et bords', () => {
  const overlap = lifeOf([[50, 75, 1, 0, 0], [53, 75, -1, 0, 0]], matrixOf([0]))
  assert('chevauchement compté', overlap.overlaps() === 2)
  overlap.step(settings({acceleration: 1}))
  assert('écartées, vitesses échangées', at(overlap, 1)[0] - at(overlap, 0)[0] >= DIAMETER - 1e-3 && at(overlap, 0)[2] < 0 && at(overlap, 1)[2] > 0)
  const wall = lifeOf([[RADIUS + 0.5, 75, -2, 0, 0]], matrixOf([0]))
  wall.step(settings({acceleration: 1}))
  assert('mur : renvoyée à son rayon du bord', at(wall, 0)[0] >= RADIUS && at(wall, 0)[2] > 0)
  // le défaut corrigé : à travers le bord du tore, les deux particules sont écartées de part et d'autre du bord
  const torus = lifeOf([[1, 75, 0, 0, 0], [198, 75, 0, 0, 0]], matrixOf([0]), 'torus')
  torus.step(settings())
  const [a] = at(torus, 0)
  const [b] = at(torus, 1)
  assert('tore : écartées à travers le bord', a > 1 && a < 10 && b < 198 && b > 190)
  const wrap = lifeOf([[199, 75, 2, 0, 0]], matrixOf([0]), 'torus')
  wrap.step(settings({acceleration: 1}))
  assert('tore : de l\'autre côté', at(wrap, 0)[0] < 5)
})

describe('Particles — comme le calcul de toutes les paires', () => {
  for (const edges of ['walls', 'torus']) {
    const life = new ParticleLife(new Area(400, 300, edges))
    life.populate(400, 5, new Random(7))
    life.matrix = new ForceMatrix(5).randomize(new Random(8))
    const random = new Random(9)
    for (let i = 0; i < 400; i++) { life.set.data.set([random.float(-1, 1), random.float(-1, 1)], i * STRIDE + 2) }
    const s = settings({range: 60, steps: 2})
    const expected = reference(life, s)
    life.step(s)
    // avant les chevauchements : le mouvement seul (les particules sans voisine trop proche ne bougent plus ensuite)
    let same = 0
    let compared = 0
    for (let i = 0; i < 400; i++) {
      let alone = true
      for (let j = 0; j < 400; j++) {
        if (i !== j && Math.hypot(life.area.gapX(life.next[4 * i] - life.next[4 * j]), life.area.gapY(life.next[4 * i + 1] - life.next[4 * j + 1])) < DIAMETER) { alone = false }
      }
      if (!alone || expected[4 * i] < RADIUS || expected[4 * i] > 400 - RADIUS || expected[4 * i + 1] < RADIUS || expected[4 * i + 1] > 300 - RADIUS) { continue }
      compared += 1
      if ([0, 1, 2, 3].every(c => Math.abs(life.set.data[4 * i + c] - expected[4 * i + c]) < 1e-4)) { same += 1 }
    }
    assert(`${edges === 'walls' ? 'murs' : 'tore'} : forces et mouvement identiques (${same} sur ${compared} particules)`, compared > 200 && same === compared)
  }
})

describe('Particles — simulations mémorisées', () => {
  const s = particlesSettings({[PARTICLES_ITEMS.colors]: '2', [PARTICLES_ITEMS.forces]: '2|0.5|-1|0|0.25|0|20|0|0', [PARTICLES_ITEMS.edges]: 'torus'})
  const text = slotText('Cellules', s)
  const slot = readSlot(text)
  assert('nom et réglages', slot.name === 'Cellules' && slot.items.length === SLOT_KEYS.length &&
    slot.items.find(i => i.item === PARTICLES_ITEMS.edges).value === 'torus' &&
    slot.items.find(i => i.item === PARTICLES_ITEMS.forces).value === '2|0.5|-1|0|0.25|0|20|0|0')
  assert('la part des inversions n\'en fait pas partie', !text.includes('inversion') && slot.items.every(i => i.item !== PARTICLES_ITEMS.inversionRate))
  assert('le moteur n\'en fait pas partie', !text.includes('engine') && !SLOT_KEYS.includes('engine'))
  assert('vide ou illisible : rien', readSlot('') === null && readSlot('{') === null && readSlot(slotText('', s)) === null &&
    readSlot(JSON.stringify({name: 'x', colors: 3, forces: '2|0|0|0|0|0|0|0|0'})) === null)
})
