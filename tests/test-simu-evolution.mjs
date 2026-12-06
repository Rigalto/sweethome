// tests/test-simu-evolution.mjs — node tests/run.mjs Evolution
// Évolution (components/simu-components/simu-evolution.mjs) : gènes, cerveau, capteurs, actions, barrières, critères
// de sélection, générations, réglages ; et une population qui apprend à gagner la moitié droite.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {Random} from 'ricochet/ricochet-utils.mjs'
import {
  S, A, SENSORS, ACTIONS, DIRECTIONS, geneFields, makeGene, randomGenome, mutateGenome, genomeSimilarity, genomeColor,
  buildBrain, barrierCells, BARRIERS, SELECTIONS, Evolution, evolutionSettings, needsNewWorld, EVOLUTION_ITEMS,
  describeCreature, responseCurve
} from '/components/simu-components/simu-evolution.mjs'

const ALL_SENSORS = SENSORS.map((s, i) => i)
const ALL_ACTIONS = ACTIONS.map((a, i) => i)
const gene = (fromSensor, source, toAction, sink, weight) => makeGene({fromSensor, source, toAction, sink, weight})
const settings = more => ({...evolutionSettings(), width: 20, height: 12, population: 0, genes: 4, neurons: 2, steps: 10, ...more})

// un monde vide (sans créature) où l'on pose des créatures à la main
const worldOf = more => new Evolution(settings(more), new Random(3))
const put = (world, x, y, genes, {dir = 0, responsiveness = 1} = {}) => {
  const index = world.creatures.length
  const genome = Uint32Array.from(genes)
  const brain = buildBrain(genome, world.sensorList, world.actionList, world.neurons)
  const c = {
    index, x, y, dir, genome, brain, color: genomeColor(genome), alive: true, touched: false, responsiveness,
    oscPeriod: 34, probe: 16, sensors: new Float32Array(SENSORS.length), inner: new Float32Array(brain.neurons).fill(0.5),
    accumulators: new Float32Array(brain.neurons), actions: new Float32Array(ACTIONS.length)
  }
  world.creatures.push(c)
  world.cells[y * world.width + x] = index
  world.population = world.creatures.length
  return c
}
// la valeur d'un capteur pour une créature : un cerveau qui ne lit que lui
const sense = (world, c, sensor) => {
  c.brain = buildBrain(Uint32Array.of(gene(true, world.sensorList.indexOf(sensor), true, 0, 0)), world.sensorList, world.actionList, world.neurons)
  c.sensors.fill(-1)
  world.step = world.step + 0 // (pas de changement)
  const saved = world.creatures.map(o => [o.x, o.y, o.alive])
  // un pas sans effet : poids nul, réactivité nulle
  const r = c.responsiveness
  c.responsiveness = 0
  world.creatures.filter(o => o !== c).forEach(o => { o.alive = false })
  world.advance()
  world.step -= 1
  world.creatures.forEach((o, i) => { [o.x, o.y, o.alive] = saved[i] })
  c.responsiveness = r
  return c.sensors[sensor]
}

describe('Evolution — gènes et génomes', () => {
  const g = gene(true, 17, false, 99, -1.5)
  const f = geneFields(g)
  assert('un gène : aller-retour des champs', f.fromSensor && f.source === 17 && !f.toAction && f.sink === 99 && f.weight === -1.5)
  assert('poids bornés à ±4', geneFields(gene(false, 0, true, 0, 9)).weight < 4 && geneFields(gene(false, 0, true, 0, -9)).weight === -4)
  const random = new Random(1)
  const a = randomGenome(16, random)
  assert('ressemblance : 1 avec soi-même, 0 avec le complément', genomeSimilarity(a, a) === 1 &&
    genomeSimilarity(a, a.map(x => (~x) >>> 0)) === 0)
  const b = a.slice()
  assert('sans mutation, rien ne change', mutateGenome(b, 0, random) === 0 && genomeSimilarity(a, b) === 1)
  assert('mutation certaine : un bit par gène', mutateGenome(b, 1, random) === 16 && Math.abs(genomeSimilarity(a, b) - (1 - 16 / 512)) < 1e-9)
  assert('génomes au hasard : ressemblance proche de ½', Math.abs(genomeSimilarity(randomGenome(64, random), randomGenome(64, random)) - 0.5) < 0.08)
  assert('couleur : la même pour des poids différents', genomeColor(Uint32Array.of(gene(true, 2, true, 3, 1), gene(false, 1, true, 4, 2))) ===
    genomeColor(Uint32Array.of(gene(true, 2, true, 3, -3), gene(false, 1, true, 4, 0.5))))
  assert('réactivité aplatie : 0, ½ → 0,17, 1', Math.abs(responseCurve(0)) < 1e-12 && Math.abs(responseCurve(0.5) - 0.1663) < 1e-3 &&
    Math.abs(responseCurve(1) - 1) < 1e-12)
})

describe('Evolution — le cerveau', () => {
  const direct = buildBrain(Uint32Array.of(gene(true, S.LX, true, A.MVE, 2), gene(true, S.LY, true, A.MVN, 1)), ALL_SENSORS, ALL_ACTIONS, 2)
  assert('liaisons directes : capteurs et actions reliés, aucun neurone', direct.neurons === 0 &&
    direct.sensors.join() === `${S.LX},${S.LY}` && direct.actions.join() === `${A.MVE},${A.MVN}`)
  const chain = buildBrain(Uint32Array.of(gene(false, 1, true, A.MX, 1), gene(true, S.OSC, false, 1, 1)), ALL_SENSORS, ALL_ACTIONS, 2)
  assert('un neurone : renuméroté, alimenté, ses liaisons d\'abord', chain.neurons === 1 && chain.driven[0] &&
    !chain.conns[0].toAction && chain.conns[1].toAction && chain.conns[1].source === 0)
  const self = buildBrain(Uint32Array.of(gene(true, S.LX, false, 0, 1), gene(false, 0, false, 0, 1), gene(true, S.LY, true, A.MX, 1)),
    ALL_SENSORS, ALL_ACTIONS, 2)
  assert('un neurone qui ne sort que vers lui-même est retiré', self.neurons === 0 && self.conns.length === 1 && self.sensors.join() === `${S.LY}`)
  const cascade = buildBrain(Uint32Array.of(gene(true, S.LX, false, 0, 1), gene(false, 0, false, 1, 1), gene(false, 1, false, 1, 1)),
    ALL_SENSORS, ALL_ACTIONS, 2)
  assert('retrait en cascade : plus rien', cascade.neurons === 0 && cascade.conns.length === 0)
  const short = ALL_SENSORS.filter(s => s < S.SG)
  const modulo = buildBrain(Uint32Array.of(gene(true, S.SG, true, A.MX, 1)), short, ALL_ACTIONS, 1)
  assert('numéros ramenés aux capteurs permis (sans phéromones : 18 → Lx)', modulo.sensors.join() === `${S.LX}`)
  assert('la description nomme capteurs, neurones et actions', describeCreature({index: 3, color: 'red', genome: Uint32Array.of(1), brain: chain}).conns
    .map(c => `${c.from}>${c.to}`).join() === 'Osc>N1,N1>MX')
})

describe('Evolution — les capteurs', () => {
  const world = worldOf()
  const c = put(world, 0, 11, [])
  assert('Lx, Ly : en bas à gauche', sense(world, c, S.LX) === 0 && sense(world, c, S.LY) === 1)
  assert('BDx, BD : au bord, 0', sense(world, c, S.BDX) === 0 && sense(world, c, S.BD) === 0)
  c.dir = 7 // nord-est
  assert('LMx, LMy : la direction', sense(world, c, S.LMX) === 1 && sense(world, c, S.LMY) === 0)
  const w2 = worldOf()
  const a = put(w2, 5, 5, [gene(true, 1, true, 2, 0.5)], {dir: 0})
  const b = put(w2, 8, 5, [])
  const moveB = x => {
    w2.cells[5 * 20 + b.x] = -1
    b.x = x
    w2.cells[5 * 20 + x] = b.index
  }
  assert('LPf : deux cases vides avant la voisine, sur 16', Math.abs(sense(w2, a, S.LPF) - 2 / 16) < 1e-6)
  moveB(7)
  assert('Pfd : la population est devant (> ½)', sense(w2, a, S.PFD) > 0.5)
  a.dir = 4
  assert('LPf : rien derrière avant le bord → 1', sense(w2, a, S.LPF) === 1)
  assert('Pfd : la population est derrière (< ½)', sense(w2, a, S.PFD) < 0.5)
  a.dir = 0
  b.genome = a.genome
  moveB(6) // la voisine juste devant
  assert('Gen : 1 pour un génome identique devant', sense(w2, a, S.GEN) === 1)
  const w3 = worldOf({barrier: 'none'})
  const d = put(w3, 5, 5, [], {dir: 0})
  assert('sondes de barrière : ½ sans barrière, LBf au maximum', sense(w3, d, S.BFB) === 0.5 && sense(w3, d, S.LBF) === 1)
  w3.cells[5 * 20 + 7] = -2
  assert('Bfb : une barrière à deux cases devant → 1/8', sense(w3, d, S.BFB) === 1 / 8)
  assert('LBf : une case vide avant la barrière', sense(w3, d, S.LBF) === 1 / 16)
  d.dir = 6 // nord : la barrière est à droite
  assert('Blr : barrière à droite → 1/8', sense(w3, d, S.BLR) === 1 / 8)
  assert('Age : 0 au début de la génération', sense(w3, d, S.AGE) === 0)
})

describe('Evolution — les actions', () => {
  const world = worldOf()
  const c = put(world, 10, 5, [gene(true, 0, true, world.actionList.indexOf(A.MVE), 4)], {dir: 6})
  world.cells[5 * 20 + 10] = c.index
  let moved = 0
  for (let i = 0; i < 5; i++) { world.advance() }
  moved = c.x - 10
  assert('MvE (Lx × 4, réactivité 1) : vers la droite, tournée vers l\'est', moved >= 4 && c.dir === 0)
  const lazy = worldOf()
  const l = put(lazy, 10, 5, [gene(true, 0, true, lazy.actionList.indexOf(A.MVE), 4)], {responsiveness: 0})
  for (let i = 0; i < 5; i++) { lazy.advance() }
  assert('réactivité nulle : ne bouge pas', l.x === 10)
  const blocked = worldOf()
  const k = put(blocked, 10, 5, [gene(true, 0, true, blocked.actionList.indexOf(A.MVE), 4)], {dir: 4})
  blocked.cells[5 * 20 + 11] = -2
  blocked.advance()
  assert('case prise : reste sur place, mais regarde vers l\'est', k.x === 10 && k.dir === 0)
  const fight = worldOf({kill: true})
  const killer = put(fight, 4, 4, [gene(true, 0, true, fight.actionList.indexOf(A.KILL), 4)], {dir: 0})
  const victim = put(fight, 5, 4, [])
  for (let i = 0; i < 6 && victim.alive; i++) { fight.advance() }
  assert('Kill : la voisine de devant meurt (case libérée)', !victim.alive && fight.cells[4 * 20 + 5] === -1 && killer.alive && fight.deaths === 1)
  const smell = worldOf({pheromone: true})
  const emitter = put(smell, 6, 6, [gene(true, 0, true, smell.actionList.indexOf(A.SG), 4)])
  smell.emit(6, 6)
  assert('phéromones : 3 au centre, 1 autour, rien plus loin', smell.signals[6 * 20 + 6] === 3 && smell.signals[6 * 20 + 7] === 1 &&
    smell.signals[7 * 20 + 7] === 1 && smell.signals[6 * 20 + 8] === 0)
  emitter.brain = buildBrain(Uint32Array.of(), smell.sensorList, smell.actionList, 2)
  smell.advance()
  assert('phéromones : évaporation d\'une unité par pas', smell.signals[6 * 20 + 6] === 2 && smell.signals[6 * 20 + 7] === 0)
  assert('Sg : sent les phéromones', sense(smell, emitter, S.SG) > 0)
})

describe('Evolution — barrières et critères', () => {
  const random = new Random(5)
  for (const {value} of BARRIERS) {
    const cells = barrierCells(value, 64, 48, random)
    assert(`barrières « ${value} » : ${cells.length} cases dans la grille`, (value === 'none') === (cells.length === 0) &&
      cells.every(i => i >= 0 && i < 64 * 48))
  }
  assert('mur vertical au centre : 2 colonnes sur la moitié de la hauteur', barrierCells('bar', 64, 48, random).length === 48)
  const moving = new Evolution(settings({population: 20, barrier: 'islands', steps: 2}), new Random(9))
  const before = moving.barriers.join()
  moving.advance()
  moving.advance()
  assert('îlots au hasard : changent à chaque génération', moving.generation === 2 && moving.barriers.join() !== before)
  const zone = (selection, x, y, w = 64, h = 64) => {
    const world = new Evolution(settings({width: w, height: h, population: 1, selection}), new Random(1))
    return world.zone[y * w + x] === 1
  }
  assert('moitié droite', zone('right-half', 32, 3) && !zone('right-half', 31, 3))
  assert('huitièmes gauche et droit', zone('east-west-eighths', 7, 9) && zone('east-west-eighths', 56, 9) && !zone('east-west-eighths', 8, 9))
  assert('disque en haut à gauche, disque central, coins', zone('circle', 16, 16) && !zone('circle', 40, 40) &&
    zone('center-disk', 32, 32) && zone('corners', 63, 63) && !zone('corners', 32, 0))
  assert('contre un bord', zone('against-wall', 0, 30) && !zone('against-wall', 1, 30))
  assert('dix-sept critères, en trois groupes', SELECTIONS.length === 17 && new Set(SELECTIONS.map(s => s.group)).size === 3)
  const pairs = worldOf({selection: 'pairs'})
  const p1 = put(pairs, 5, 5, [])
  const p2 = put(pairs, 6, 6, [])
  const lone = put(pairs, 12, 5, [])
  const t1 = put(pairs, 15, 5, [])
  put(pairs, 16, 5, [])
  put(pairs, 17, 5, [])
  pairs.computeZone()
  assert('par paires : deux voisines seules oui, seule ou à trois non', pairs.survives(p1) && pairs.survives(p2) && !pairs.survives(lone) && !pairs.survives(t1))
  const touch = worldOf({selection: 'touch-wall'})
  const t = put(touch, 5, 5, [])
  assert('a touché un bord : seulement si c\'est arrivé', !touch.survives(t) && (t.touched = true) && touch.survives(t))
  const radio = worldOf({selection: 'radioactive'})
  const burnt = put(radio, 0, 3, [])
  const safe = put(radio, 15, 3, [])
  radio.advance()
  assert('murs radioactifs : au mur de gauche, mort ; loin, vivante', !burnt.alive && safe.alive && radio.radioactiveX === 0)
  const near = new Evolution(settings({width: 40, height: 40, population: 50, selection: 'near-barrier', barrier: 'none', steps: 1}), new Random(4))
  near.advance()
  assert('près d\'une barrière, sans barrière : extinction, nouvelle population', near.extinctions === 1 && near.history[0].survivors === 0 &&
    near.creatures.length === 50)
})

describe('Evolution — générations', () => {
  const world = new Evolution(settings({width: 30, height: 30, population: 120, steps: 5, selection: 'right-half'}), new Random(11))
  assert('population placée, une créature par case', world.creatures.length === 120 &&
    world.creatures.every(c => world.cells[c.y * 30 + c.x] === c.index) && Array.from(world.cells).filter(v => v >= 0).length === 120)
  for (let i = 0; i < 4; i++) { world.advance() }
  const expected = world.creatures.filter(c => c.x >= 15).length // le dernier pas va encore bouger : on refait le calcul
  const ended = world.advance()
  assert('cinq pas : une génération terminée', ended && world.generation === 2 && world.step === 0 && world.history.length === 1)
  assert('survivantes comptées, population refaite', world.history[0].survivors >= 0 && Math.abs(world.history[0].survivors - expected) <= 10 &&
    world.creatures.length === 120 && world.creatures.every(c => c.alive))
  world.setBarrier('bar')
  assert('barrières changées au début d\'une génération : aussitôt', world.barrier === 'bar' && world.barriers.length > 0 &&
    world.creatures.every(c => world.cells[c.y * 30 + c.x] === c.index))
  world.advance()
  world.setBarrier('none')
  assert('en cours de génération : à la suivante', world.barrier === 'bar' && world.pendingBarrier === 'none')
  for (let i = 0; i < 4; i++) { world.advance() }
  assert('… appliquées à la génération suivante', world.barrier === 'none' && world.barriers.length === 0)
  const twin = s => {
    const w = new Evolution(settings({width: 24, height: 24, population: 60, steps: 8}), new Random(s))
    for (let i = 0; i < 40; i++) { w.advance() }
    return JSON.stringify(w.history)
  }
  assert('même graine, même histoire', twin(7) === twin(7) && twin(7) !== twin(8))
})

describe('Evolution — la sélection fait évoluer', () => {
  const world = new Evolution(settings({width: 32, height: 32, population: 150, genes: 8, neurons: 2, steps: 60,
    mutation: 0.002, selection: 'right-half'}), new Random(21))
  for (let g = 0; g < 40; g++) { for (let i = 0; i < 60; i++) { world.advance() } }
  const rates = world.history.map(h => h.rate)
  const mean = list => list.reduce((s, v) => s + v, 0) / list.length
  const first = mean(rates.slice(0, 3))
  const last = mean(rates.slice(-5))
  assert(`moitié droite : de ${Math.round(first * 100)} % à ${Math.round(last * 100)} % de survivantes en 40 générations`, last > first + 0.2)
  assert('la diversité baisse', world.history.at(-1).diversity < world.history[0].diversity)
})

describe('Evolution — réglages', () => {
  const initial = evolutionSettings()
  assert('par défaut', initial.width === 64 && initial.height === 64 && initial.population === 300 && initial.genes === 8 &&
    initial.neurons === 2 && initial.steps === 100 && initial.mutation === 0.001 && initial.selection === 'right-half' &&
    initial.barrier === 'none' && !initial.kill && !initial.pheromone && initial.speed === 1 && initial.signals)
  const phone = evolutionSettings({[EVOLUTION_ITEMS.width]: '128', [EVOLUTION_ITEMS.population]: '1000'}, 'phone')
  assert('téléphone : plus petit', evolutionSettings({}, 'phone').width === 32 && phone.width === 48 && phone.population === 200)
  const s = evolutionSettings({[EVOLUTION_ITEMS.width]: '16', [EVOLUTION_ITEMS.height]: '16', [EVOLUTION_ITEMS.population]: '900',
    [EVOLUTION_ITEMS.selection]: 'pairs', [EVOLUTION_ITEMS.barrier]: 'spots', [EVOLUTION_ITEMS.kill]: 'yes',
    [EVOLUTION_ITEMS.mutation]: '50', [EVOLUTION_ITEMS.speed]: '3'})
  assert('lus et bornés : population à la moitié des cases', s.population === 128 && s.selection === 'pairs' &&
    s.barrier === 'spots' && s.kill && s.mutationRate === 20 && s.speed === 1)
  assert('nouveau monde : taille, oui ; sélection, non', needsNewWorld(initial, {...initial, width: 32}) &&
    !needsNewWorld(initial, {...initial, selection: 'pairs', steps: 50}))
  const k = new Evolution(settings({kill: false, pheromone: false, population: 2}), new Random(1))
  assert('options : sans attaque ni phéromones, leurs capteurs et actions disparaissent', !k.actionList.includes(A.KILL) &&
    !k.actionList.includes(A.SG) && !k.sensorList.includes(S.SG) && k.sensorList.length === 18 && DIRECTIONS.length === 8)
})
