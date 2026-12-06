// tests/test-simu-physics.mjs — node tests/run.mjs Physics
// La physique (simu-physics) : réglages, géométries de la zone, neige (parallaxe), rebonds (chocs, conservation),
// planètes (gravitation).

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {Random} from 'ricochet/ricochet-utils.mjs'
import {STRIDE} from '/components/simu-components/simu-kit.mjs'
import {Physics, PhysicsArea, PHYSICS_ITEMS, PHYSICS_MODE_ITEM, physicsItem, physicsSettings, physicsDefaults, STARTING_KEYS} from '/components/simu-components/simu-physics.mjs'

const near = (a, b, epsilon = 1e-4) => Math.abs(a - b) < epsilon

// des particules posées à la main : [x, y, vx, vy, rayon] par particule
const physicsOf = (mode, particles, geometry = 'walls', more = {}, width = 400, height = 300) => {
  const s = {...physicsSettings({}, mode), geometry, population: particles.length, ...more}
  const physics = new Physics(new PhysicsArea(width, height, geometry))
  physics.populate(s, new Random(1))
  particles.forEach(([x, y, vx, vy, r], i) => {
    physics.set.data.set([x, y, vx, vy], i * STRIDE)
    physics.radius[i] = r
  })
  physics.maxRadius = Math.max(...physics.radius)
  return {physics, s}
}
const at = (physics, i) => Array.from(physics.set.data.subarray(i * STRIDE, i * STRIDE + STRIDE))

describe('Physics — les réglages', () => {
  const snow = physicsSettings()
  assert('par défaut : la neige, sur un cylindre haut ↔ bas', snow.mode === 'snow' && snow.geometry === 'wrapY' &&
    snow.population === 400 && snow.colors === 4 && snow.gravity === 0.05 && snow.wind === 0)
  const bounce = physicsSettings({[PHYSICS_MODE_ITEM]: 'bounce'})
  assert('les rebonds : des murs, élasticité 100 %, tailles égales', bounce.mode === 'bounce' && bounce.geometry === 'walls' &&
    bounce.elasticity === 100 && bounce.friction === 0 && bounce.variety === false && bounce.wind === undefined)
  const planets = physicsSettings({[PHYSICS_MODE_ITEM]: 'planets', [physicsItem('planets', 'population')]: '9999',
    [physicsItem('planets', 'trails')]: 'no', [physicsItem('planets', 'geometry')]: 'abc', [physicsItem('planets', 'force')]: 'x'})
  assert('les planètes : bornes, case, géométrie invalide', planets.population === 200 && planets.trails === false &&
    planets.geometry === 'torus' && planets.force === 0.5)
  assert('une simulation inconnue : la neige', physicsSettings({[PHYSICS_MODE_ITEM]: 'abc'}).mode === 'snow')
  assert('chaque simulation a ses items', physicsSettings({[physicsItem('snow', 'population')]: '50'}, 'bounce').population === 600)
  const defaults = physicsDefaults('bounce')
  assert('par défaut : les items de la simulation seulement', defaults.every(({item}) => item.startsWith('simu-physics-bounce-')) &&
    defaults.some(({item, value}) => item === physicsItem('bounce', 'variety') && value === 'no'))
  assert('tous les items sont déclarés', defaults.every(({item}) => PHYSICS_ITEMS.includes(item)) && PHYSICS_ITEMS.includes(PHYSICS_MODE_ITEM))
  assert('les réglages de départ', STARTING_KEYS.includes('population') && !STARTING_KEYS.includes('geometry'))
})

describe('Physics — les géométries', () => {
  const confined = (geometry, p, margin = 0, elasticity = 1) => {
    const d = new Float32Array(p)
    new PhysicsArea(100, 50, geometry).confine(d, 0, margin, elasticity)
    return Array.from(d)
  }
  assert('les murs : renvoyée, vitesse inversée', confined('walls', [105, -3, 1, -1]).join() === '95,3,-1,1')
  assert('les murs : à distance du rayon, élasticité', confined('walls', [99, 25, 2, 0], 2, 0.5).join() === '97,25,-1,0')
  assert('le tore : de l\'autre côté', confined('torus', [105, -3, 1, -1]).map(Math.round).join() === '5,47,1,-1')
  assert('cylindre gauche ↔ droite', confined('wrapX', [105, -3, 1, -1]).map(Math.round).join() === '5,3,1,1')
  assert('cylindre haut ↔ bas', confined('wrapY', [105, -3, 1, -1]).map(Math.round).join() === '95,47,-1,-1')
  assert('le sol : rebond en bas', confined('ground', [50, 53, 0, 2]).join() === '50,47,0,-2')
  assert('le sol : rien en haut', confined('ground', [50, -30, 0, -2]).join() === '50,-30,0,-2')
  assert('le sol : la gauche touche la droite', near(confined('ground', [-2, 10, -1, 0])[0], 98))
  const area = new PhysicsArea(100, 50, 'wrapX')
  assert('les écarts : enroulés d\'un seul côté', area.gapX(90) === -10 && area.gapY(40) === 40 && area.torus)
  assert('les murs : pas de grille enroulée', !new PhysicsArea(100, 50, 'walls').torus)
  area.geometry = 'wrapY'
  assert('la géométrie change', area.gapX(90) === 90 && area.gapY(40) === -10)
})

describe('Physics — la population', () => {
  const physics = new Physics(new PhysicsArea(400, 300, 'walls'))
  const snow = physicsSettings()
  physics.populate(snow, new Random(3))
  const radii = Array.from(physics.radius)
  assert('neige : des tailles du sixième au maximum', physics.set.count === 400 &&
    radii.every(r => r >= 10 / 6 - 1e-5 && r <= 10 + 1e-5) && Math.min(...radii) < 3 && Math.max(...radii) > 8)
  assert('neige : 4 couleurs', new Set(physics.set.kinds).size === 4)
  assert('neige : immobiles au départ', physics.momentum().every(p => p === 0))
  physics.populate({...physicsSettings({}, 'bounce'), population: 50}, new Random(3))
  assert('rebonds : une seule couleur, une seule taille', physics.set.kinds.every(k => k === 0) && physics.radius.every(r => r === 4))
  physics.populate({...physicsSettings({}, 'bounce'), population: 50, variety: true}, new Random(3))
  assert('rebonds : des tailles variées', physics.radius.every(r => r >= 2 && r <= 6) && new Set(physics.radius).size > 10)
  physics.populate({...physicsSettings({}, 'planets'), population: 10, colors: 3}, new Random(3))
  const stars = Array.from(physics.set.kinds).filter(k => k === 0).length
  assert('planètes : une étoile sur cinq, plus grosse', stars === 2 && physics.radius[0] === 10 && physics.radius[5] < 7.6)
  let inside = true
  for (let i = 0; i < physics.set.count; i++) {
    const [x, y] = at(physics, i)
    if (x < 0 || x > 400 || y < 0 || y > 300) { inside = false }
  }
  assert('dans la zone', inside && physics.followed === -1)
})

describe('Physics — la neige', () => {
  const {physics, s} = physicsOf('snow', [[100, 10, 0, 0, 10], [200, 10, 0, 0, 2]], 'wrapY', {speed: 3, gravity: 0.2})
  for (let t = 0; t < 200; t++) { physics.step(s) }
  const big = at(physics, 0)
  const small = at(physics, 1)
  assert('la parallaxe : les gros tombent plus vite', near(big[3], 3, 0.05) && near(small[3], 0.6, 0.05))
  const windy = physicsOf('snow', [[100, 10, 0, 0, 10]], 'torus', {speed: 3, gravity: 0.2, wind: 2})
  for (let t = 0; t < 300; t++) { windy.physics.step(windy.s) }
  assert('le vent pousse vers la droite, la chute reste bornée', at(windy.physics, 0)[2] > 1.5 && near(at(windy.physics, 0)[3], 3, 0.01))
})

describe('Physics — les rebonds', () => {
  const head = physicsOf('bounce', [[100, 100, 2, 0, 5], [109, 100, -1, 0, 5]])
  head.physics.step(head.s)
  assert('de face, même masse : les vitesses s\'échangent', near(at(head.physics, 0)[2], -1) && near(at(head.physics, 1)[2], 2))
  assert('la particule suivie : aucune voisine', head.physics.seen.length === 0)
  const sticky = physicsOf('bounce', [[100, 100, 2, 0, 5], [109, 100, -2, 0, 5]], 'walls', {elasticity: 0})
  sticky.physics.step(sticky.s)
  assert('élasticité nulle : elles repartent ensemble', near(at(sticky.physics, 0)[2], 0) && near(at(sticky.physics, 1)[2], 0))
  const heavy = physicsOf('bounce', [[100, 100, 2, 0, 2], [109, 100, 0, 0, 8]])
  const before = heavy.physics.energy()
  const [px] = heavy.physics.momentum()
  heavy.physics.step(heavy.s)
  assert('une légère sur une lourde : elle rebondit', at(heavy.physics, 0)[2] < 0 && at(heavy.physics, 1)[2] > 0 && at(heavy.physics, 1)[2] < 0.5)
  assert('énergie et quantité de mouvement conservées', near(heavy.physics.energy(), before, 1e-2) && near(heavy.physics.momentum()[0], px, 1e-2))
  const apart = physicsOf('bounce', [[100, 100, -1, 0, 5], [109, 100, 1, 0, 5]])
  apart.physics.step(apart.s)
  assert('elles s\'éloignent : pas de choc, mais écartées', near(at(apart.physics, 0)[2], -1) &&
    at(apart.physics, 1)[0] - at(apart.physics, 0)[0] >= 10 - 1e-4)
  const slide = physicsOf('bounce', [[100, 100, 1, 1, 5], [109, 100, 0, 0, 5]], 'walls', {friction: 100})
  slide.physics.step(slide.s)
  assert('frottement total : plus de vitesse tangentielle', near(at(slide.physics, 0)[3], 0) && near(at(slide.physics, 1)[2], 1))
  const edge = physicsOf('bounce', [[2, 100, -1, 0, 5], [396, 100, 1, 0, 5]], 'wrapX')
  edge.physics.followed = 0
  edge.physics.step(edge.s)
  assert('à travers le bord du cylindre', at(edge.physics, 0)[2] > 0 && edge.physics.seen.join() === '1')
  // un gaz : sans pesanteur, élasticité 100 %, l'énergie se conserve (aux murs près, élastiques eux aussi)
  const gas = new Physics(new PhysicsArea(300, 200, 'walls'))
  const s = {...physicsSettings({}, 'bounce'), population: 300, speed: 10}
  gas.populate(s, new Random(7))
  const start = gas.energy()
  for (let t = 0; t < 100; t++) { gas.step(s) }
  assert('un gaz élastique garde son énergie', Math.abs(gas.energy() - start) / start < 0.02)
  const damped = {...s, elasticity: 50}
  for (let t = 0; t < 100; t++) { gas.step(damped) }
  assert('un gaz inélastique la perd', gas.energy() < start / 2)
  const heap = new Physics(new PhysicsArea(200, 200, 'ground'))
  const heavySettings = {...physicsSettings({}, 'bounce'), population: 40, gravity: 0.3, elasticity: 60}
  heap.populate(heavySettings, new Random(2))
  for (let t = 0; t < 600; t++) { heap.step(heavySettings) }
  let low = 0
  for (let i = 0; i < heap.set.count; i++) { if (at(heap, i)[1] > 150) { low += 1 } }
  assert('pesanteur et sol : les billes s\'empilent en bas', low === heap.set.count)
})

describe('Physics — les planètes', () => {
  const pair = physicsOf('planets', [[100, 100, 0, 0, 10], [200, 100, 0, 0, 5]], 'walls', {friction: 0})
  pair.physics.followed = 1
  pair.physics.step(pair.s)
  const a0 = at(pair.physics, 0)[2]
  const a1 = at(pair.physics, 1)[2]
  assert('elles s\'attirent, la légère davantage', a0 > 0 && a1 < 0 && near(-a1 / a0, 4, 1e-3))
  assert('en raison de la masse et du carré de la distance', near(-a1, 2 * 100 / 10000, 1e-5))
  assert('la planète suivie voit l\'étoile', pair.physics.seen.join() === '0')
  const far = physicsOf('planets', [[10, 100, 0, 0, 10], [390, 100, 0, 0, 5]], 'walls', {friction: 0, distance: 300})
  far.physics.step(far.s)
  assert('hors de portée : rien', at(far.physics, 0)[2] === 0)
  const torus = physicsOf('planets', [[10, 100, 0, 0, 10], [390, 100, 0, 0, 5]], 'torus', {friction: 0, distance: 300})
  torus.physics.step(torus.s)
  assert('sur le tore : à travers le bord', at(torus.physics, 0)[2] < 0)
  const close = physicsOf('planets', [[100, 100, 0, 0, 5], [116, 100, 0, 0, 5]], 'walls', {friction: 0, force: 0.1})
  close.physics.step(close.s)
  assert('l\'accélération est bornée', near(at(close.physics, 0)[2], 0.1))
  const touching = physicsOf('planets', [[100, 100, 0, 0, 10], [110, 100, 0, 0, 10]], 'walls', {friction: 0})
  touching.physics.step(touching.s)
  assert('au contact : plus d\'attraction', at(touching.physics, 0)[2] === 0)
  // une orbite : une planète légère autour d'une étoile lourde, sur un cercle de rayon 100
  const g = 2 * 100 / 100 // l'attraction par défaut : 2 × 100 %
  const v = Math.sqrt(g * 30 * 30 / 100)
  const orbit = physicsOf('planets', [[200, 150, 0, 0, 30], [300, 150, 0, v, 2]], 'walls', {friction: 0, force: 3, speed: 5, distance: 1000})
  let minR = Infinity
  let maxR = 0
  for (let t = 0; t < 1000; t++) {
    orbit.physics.step(orbit.s)
    const [x0, y0] = at(orbit.physics, 0)
    const [x1, y1] = at(orbit.physics, 1)
    const r = Math.hypot(x1 - x0, y1 - y0)
    minR = Math.min(minR, r)
    maxR = Math.max(maxR, r)
  }
  assert('une orbite à peu près circulaire', minR > 80 && maxR < 125)
  const slowed = physicsOf('planets', [[100, 100, 1, 0, 5]], 'walls', {friction: 10})
  slowed.physics.step(slowed.s)
  assert('la friction ralentit', near(at(slowed.physics, 0)[2], 0.9))
})
