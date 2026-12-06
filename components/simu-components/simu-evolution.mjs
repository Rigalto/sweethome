/* eslint-disable no-bitwise */
import {WComponent, WController, css, keyboard, markdownToHtml, displayMode} from 'ricochet/ricochet.mjs'
import {Random, setupCanvas, formatNumber, toInteger, toNumber, clamp} from 'ricochet/ricochet-utils.mjs'
import '/components/view-components/view-shared.mjs'

// Évolution (brique 'lif', mode 'evolution') : des créatures sur une grille, chacune avec un génome qui construit son
// cerveau (un petit réseau de neurones) ; à la fin de chaque génération, seules celles qui remplissent le critère de
// sélection ont des enfants (copies de leur génome, avec de rares mutations). D'après biosim4 de David R. Miller
// (« I programmed some creatures. They evolved », 2021). En quatre parties :
// 1. le cœur, sans DOM ni bus (testé sous Node) : capteurs et actions, génome, cerveau, barrières, critères de
//    sélection, le monde (Evolution : pas, générations, phéromones) ;
// 2. les réglages, lus dans les items ;
// 3. le contrôleur (simuEvolutionController) : le monde, la lecture, la créature observée ;
// 4. la vue (<simu-evolution>) : la grille (<simu-evolution-board>) et, à sa droite, le panneau
//    (<simu-evolution-panel>), qui ne parle qu'à travers les items et les événements ; l'aide.

// ////////////////////////////////////////////
// 1. Le cœur
// ////////////////////////////////////////////

// les capteurs (couche d'entrée) : une valeur de 0 à 1
export const SENSORS = [
  {name: 'Lx', label: 'position horizontale (0 à gauche, 1 à droite)'},
  {name: 'Ly', label: 'position verticale (0 en haut, 1 en bas)'},
  {name: 'BDx', label: 'distance au bord gauche ou droit le plus proche (0 au bord, 1 au milieu)'},
  {name: 'BDy', label: 'distance au bord haut ou bas le plus proche'},
  {name: 'BD', label: 'distance au bord le plus proche'},
  {name: 'Age', label: 'âge : 0 au début de la génération, 1 à la fin'},
  {name: 'LMx', label: 'dernière direction, horizontalement (0 à gauche, ½ ni l\'un ni l\'autre, 1 à droite)'},
  {name: 'LMy', label: 'dernière direction, verticalement (0 en haut, 1 en bas)'},
  {name: 'Osc', label: 'oscillateur (sinusoïde dont la période est réglée par l\'action OSC)'},
  {name: 'Rnd', label: 'nombre au hasard'},
  {name: 'Pop', label: 'densité de population autour (rayon 2,5)'},
  {name: 'Pfd', label: 'population plutôt devant (plus de ½) ou derrière (moins de ½)'},
  {name: 'Plr', label: 'population plutôt à droite (plus de ½) ou à gauche (moins de ½)'},
  {name: 'LPf', label: 'distance de la créature la plus proche, droit devant (sonde longue ; 1 si personne)'},
  {name: 'LBf', label: 'distance de la barrière la plus proche, droit devant (sonde longue ; 1 si aucune)'},
  {name: 'Blr', label: 'barrière proche à droite (vers 0) ou à gauche (vers 1) ; ½ sans barrière à 4 cases'},
  {name: 'Bfb', label: 'barrière proche devant (vers 0) ou derrière (vers 1) ; ½ sans barrière à 4 cases'},
  {name: 'Gen', label: 'ressemblance génétique avec la créature de devant (0 si personne)'},
  {name: 'Sg', label: 'phéromones autour (rayon 2)'},
  {name: 'Sfd', label: 'phéromones plutôt devant (plus de ½) ou derrière'},
  {name: 'Slr', label: 'phéromones plutôt à droite (plus de ½) ou à gauche'}
]
export const S = Object.fromEntries(SENSORS.map((s, i) => [s.name.toUpperCase(), i]))

// les actions (couche de sortie) : la somme des liaisons qui y arrivent
export const ACTIONS = [
  {name: 'Res', label: 'réactivité : la probabilité d\'agir (déplacements, phéromones, attaque)'},
  {name: 'LPD', label: 'portée des sondes longues (LPf, LBf), de 1 à 33 cases'},
  {name: 'OSC', label: 'période de l\'oscillateur (capteur Osc)'},
  {name: 'MX', label: 'déplacement horizontal (positif vers la droite)'},
  {name: 'MY', label: 'déplacement vertical (positif vers le bas)'},
  {name: 'Mfd', label: 'avancer dans sa direction'},
  {name: 'Mrv', label: 'reculer'},
  {name: 'Mr', label: 'aller à droite de sa direction'},
  {name: 'Ml', label: 'aller à gauche de sa direction'},
  {name: 'Mrn', label: 'aller dans une direction au hasard'},
  {name: 'MvE', label: 'aller vers l\'est (la droite)'},
  {name: 'MvW', label: 'aller vers l\'ouest (la gauche)'},
  {name: 'MvN', label: 'aller vers le nord (le haut)'},
  {name: 'MvS', label: 'aller vers le sud (le bas)'},
  {name: 'Kill', label: 'tuer la créature de devant (si l\'option est cochée)'},
  {name: 'SG', label: 'déposer des phéromones (si l\'option est cochée)'}
]
export const A = Object.fromEntries(ACTIONS.map((a, i) => [a.name.toUpperCase(), i]))

// les huit directions, dans le sens des aiguilles d'une montre (y vers le bas) : tourner à droite = +2
export const DIRECTIONS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]
export const DIRECTION_ARROWS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗']
const directionOf = (dx, dy) => DIRECTIONS.findIndex(([x, y]) => x === dx && y === dy)
const UNITS = DIRECTIONS.map(([x, y]) => [x / Math.hypot(x, y), y / Math.hypot(x, y)])

// les constantes de biosim4
export const EVOLUTION_CONSTANTS = Object.freeze({
  populationRadius: 2.5, // capteurs Pop, Pfd, Plr
  signalRadius: 2, // capteurs Sg, Sfd, Slr
  emitRadius: 1.5, // dépôt des phéromones : 2 de plus au centre, 1 autour
  signalMax: 255,
  signalFade: 1, // évaporation, à chaque pas
  shortProbe: 4, // capteurs Blr, Bfb
  longProbe: 16, // portée de départ des sondes longues
  maxLongProbe: 32,
  oscPeriod: 34, // période de départ de l'oscillateur
  responseK: 2, // aplatissement de la réactivité
  threshold: 0.5 // seuil de l'attaque et du dépôt des phéromones
})
const K = EVOLUTION_CONSTANTS

// les cases à moins de `radius` (centre compris), avec, pour chaque direction, le poids d'une case dans la mesure
// « devant plutôt que derrière » : sa projection sur la direction divisée par le carré de sa distance
const neighbourhood = radius => {
  const r = Math.floor(radius)
  const list = []
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d2 = dx * dx + dy * dy
      if (d2 > radius * radius) { continue }
      list.push({dx, dy, weights: UNITS.map(([ux, uy]) => d2 === 0 ? 0 : (dx * ux + dy * uy) / d2)})
    }
  }
  return list
}
const POPULATION_MASK = neighbourhood(K.populationRadius)
const SIGNAL_MASK = neighbourhood(K.signalRadius)
const EMIT_MASK = neighbourhood(K.emitRadius)

/** La réactivité aplatie (biosim4) : 0 → 0, ½ → 0,17, 1 → 1. */
export const responseCurve = r => {
  const k = -2 * K.responseK
  return ((r - 2) ** k) - ((2 ** k) * (1 - r))
}

// le génome : un gène par liaison, sur 32 bits — source (1 bit capteur/neurone, 7 bits numéro), destination (1 bit
// action/neurone, 7 bits numéro), poids (16 bits signés, divisés par 8192 : de -4 à 4)

/**
 * Les champs d'un gène.
 * @param {number} gene - Le gène (32 bits).
 * @returns {{fromSensor: boolean, source: number, toAction: boolean, sink: number, weight: number}} Ses champs.
 */
export const geneFields = gene => ({
  fromSensor: (gene >>> 31) === 1,
  source: (gene >>> 24) & 0x7f,
  toAction: ((gene >>> 23) & 1) === 1,
  sink: (gene >>> 16) & 0x7f,
  weight: ((gene & 0xffff) << 16 >> 16) / 8192
})

/** Un gène à partir de ses champs (l'inverse de `geneFields`). */
export const makeGene = ({fromSensor, source, toAction, sink, weight}) =>
  ((fromSensor ? 0x80000000 : 0) | ((source & 0x7f) << 24) | (toAction ? 0x800000 : 0) | ((sink & 0x7f) << 16) |
    (Math.max(-32768, Math.min(32767, Math.round(weight * 8192))) & 0xffff)) >>> 0

/** Un génome au hasard. */
export const randomGenome = (length, random) => Uint32Array.from({length}, () => Math.floor(random.next() * 4294967296) >>> 0)

/**
 * Les mutations : chaque gène a la probabilité `rate` d'avoir un bit inversé.
 * @returns {number} Le nombre de mutations.
 */
export const mutateGenome = (genome, rate, random) => {
  let count = 0
  for (let i = 0; i < genome.length; i++) {
    if (random.next() < rate) {
      genome[i] = (genome[i] ^ (1 << random.int(0, 31))) >>> 0
      count += 1
    }
  }
  return count
}

const bits = x => {
  x -= (x >>> 1) & 0x55555555
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333)
  return (Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24)
}

/** La ressemblance de deux génomes de même longueur : la part des bits identiques (1 : les mêmes ; ½ : au hasard). */
export const genomeSimilarity = (a, b) => {
  let different = 0
  for (let i = 0; i < a.length; i++) { different += bits((a[i] ^ b[i]) >>> 0) }
  return 1 - different / (32 * a.length)
}

/**
 * La couleur d'un génome, tirée de la structure de son premier et de son dernier gène (types et parité des numéros,
 * pas les poids) : des génomes voisins ont la même couleur.
 */
export const genomeColor = genome => {
  const f = geneFields(genome[0])
  const b = geneFields(genome[genome.length - 1])
  const bit = (value, n) => value ? 1 << n : 0
  const hue = bit(f.fromSensor, 0) | bit(f.toAction, 1) | bit(f.source & 1, 2) | bit(f.sink & 1, 3) |
    bit(b.fromSensor, 4) | bit(b.toAction, 5) | bit(b.source & 1, 6) | bit(b.sink & 1, 7)
  const sat = 55 + 12 * ((f.source >> 1) & 1) + 12 * ((b.sink >> 1) & 1)
  const light = 36 + 8 * ((f.sink >> 1) & 1) + 8 * ((b.source >> 1) & 1)
  return `hsl(${Math.round(hue * 360 / 256)} ${sat}% ${light}%)`
}

/**
 * Le cerveau construit à partir d'un génome (biosim4) : chaque gène devient une liaison (numéros ramenés au nombre
 * de capteurs, d'actions, de neurones permis) ; les neurones sans sortie (ou qui ne sortent que vers eux-mêmes) sont
 * retirés, avec leurs liaisons, jusqu'à ce qu'il n'y en ait plus ; les neurones restants sont renumérotés ; les
 * liaisons vers les neurones passent avant celles vers les actions.
 * @param {Uint32Array} genome - Le génome.
 * @param {number[]} sensorList - Les capteurs permis.
 * @param {number[]} actionList - Les actions permises.
 * @param {number} neurons - Le nombre de neurones intermédiaires permis (1 au moins).
 * @returns {{conns: object[], neurons: number, driven: boolean[], sensors: number[], actions: number[]}} Le cerveau :
 *   les liaisons `{fromSensor, source, toAction, sink, weight}`, le nombre de neurones, ceux qui reçoivent une entrée,
 *   les capteurs et les actions reliés.
 */
export const buildBrain = (genome, sensorList, actionList, neurons) => {
  let conns = Array.from(genome, gene => {
    const g = geneFields(gene)
    return {
      fromSensor: g.fromSensor,
      source: g.fromSensor ? sensorList[g.source % sensorList.length] : g.source % neurons,
      toAction: g.toAction,
      sink: g.toAction ? actionList[g.sink % actionList.length] : g.sink % neurons,
      weight: g.weight
    }
  })
  for (;;) {
    const present = new Array(neurons).fill(false)
    const outputs = new Array(neurons).fill(0)
    for (const c of conns) {
      if (!c.toAction) { present[c.sink] = true }
      if (!c.fromSensor) {
        present[c.source] = true
        if (c.toAction || c.sink !== c.source) { outputs[c.source] += 1 }
      }
    }
    const useless = present.map((p, n) => p && outputs[n] === 0)
    if (!useless.some(Boolean)) { break }
    conns = conns.filter(c => (c.toAction || !useless[c.sink]) && (c.fromSensor || !useless[c.source]))
  }
  const kept = [...new Set(conns.flatMap(c => [c.fromSensor ? -1 : c.source, c.toAction ? -1 : c.sink]))]
    .filter(n => n >= 0).sort((a, b) => a - b)
  const renumber = new Map(kept.map((n, i) => [n, i]))
  for (const c of conns) {
    if (!c.fromSensor) { c.source = renumber.get(c.source) }
    if (!c.toAction) { c.sink = renumber.get(c.sink) }
  }
  conns.sort((a, b) => Number(a.toAction) - Number(b.toAction))
  const driven = new Array(kept.length).fill(false)
  for (const c of conns) { if (!c.toAction && (c.fromSensor || c.source !== c.sink)) { driven[c.sink] = true } }
  const sensors = [...new Set(conns.filter(c => c.fromSensor).map(c => c.source))].sort((a, b) => a - b)
  const actions = [...new Set(conns.filter(c => c.toAction).map(c => c.sink))].sort((a, b) => a - b)
  return {conns, neurons: kept.length, driven, sensors, actions}
}

// les barrières (biosim4) : `random` pour celles qui changent de place à chaque génération
export const BARRIERS = [
  {value: 'none', label: 'Aucune'},
  {value: 'bar', label: 'Mur vertical au centre'},
  {value: 'bar-random', label: 'Mur vertical, placé au hasard', random: true},
  {value: 'blocks', label: 'Cinq blocs en quinconce'},
  {value: 'hbar', label: 'Mur horizontal, en bas'},
  {value: 'islands', label: 'Îlots placés au hasard', random: true},
  {value: 'spots', label: 'Cinq disques en colonne'}
]

/**
 * Les cases des barrières d'une disposition.
 * @returns {number[]} Les indices des cases (ligne par ligne).
 */
export const barrierCells = (kind, width, height, random) => {
  const cells = new Set()
  const box = (x0, y0, x1, y1) => {
    for (let y = Math.max(0, Math.round(y0)); y <= Math.min(height - 1, Math.round(y1)); y++) {
      for (let x = Math.max(0, Math.round(x0)); x <= Math.min(width - 1, Math.round(x1)); x++) { cells.add(y * width + x) }
    }
  }
  const disk = (cx, cy, r) => {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if (x >= 0 && y >= 0 && x < width && y < height && (x - cx) ** 2 + (y - cy) ** 2 <= r * r) { cells.add(y * width + x) }
      }
    }
  }
  const half = Math.floor(height / 2)
  switch (kind) {
    case 'bar': {
      const x = Math.floor(width / 2)
      box(x, Math.floor(height / 4), x + 1, Math.floor(height / 4) + half - 1)
      break
    }
    case 'bar-random': {
      const x = random.int(Math.floor(width * 0.15), Math.ceil(width * 0.85) - 2)
      const y = random.int(Math.floor(height / 8), Math.floor(height * 3 / 8))
      box(x, y, x + 1, y + half - 1)
      break
    }
    case 'blocks': {
      const h = Math.max(2, Math.floor(height / 3))
      for (const [fx, fy] of [[1, 1], [3, 1], [3, 3], [1, 3], [2, 2]]) {
        const x = Math.floor(width * fx / 4) - 1
        const y = Math.floor(height * fy / 4 - h / 2)
        box(x, y, x + 1, y + h - 1)
      }
      break
    }
    case 'hbar': {
      const y = Math.floor(height * 3 / 4)
      box(Math.floor(width / 4), y, Math.floor(width / 4) + Math.floor(width / 2) - 1, y + 1)
      break
    }
    case 'islands': {
      const r = Math.max(2, Math.round(Math.min(width, height) / 20))
      const margin = 2 * r
      const centers = []
      for (let tries = 0; centers.length < 3 && tries < 200; tries++) {
        const c = [random.int(margin, width - 1 - margin), random.int(margin, height - 1 - margin)]
        if (centers.every(o => Math.hypot(o[0] - c[0], o[1] - c[1]) >= 2 * r + margin)) { centers.push(c) }
      }
      for (const [x, y] of centers) { disk(x, y, r) }
      break
    }
    case 'spots': {
      const r = Math.max(1.5, Math.min(width, height) * 5 / 128)
      for (let n = 1; n <= 5; n++) { disk(Math.floor(width / 2), Math.floor(n * height / 6), r) }
      break
    }
  }
  return [...cells].sort((a, b) => a - b)
}

// les critères de sélection : `zone(x, y, world)` dit si la case peut sauver une créature (elle est montrée sur la
// grille) ; `test(creature, world)` ajoute une condition sur le voisinage ou sur la génération écoulée
const onEdge = (x, y, w, h) => x === 0 || y === 0 || x === w - 1 || y === h - 1
export const SELECTIONS = [
  {value: 'right-half', group: 'Zones', label: 'Moitié droite', zone: (x, y, {width}) => x >= width / 2},
  {value: 'right-quarter', group: 'Zones', label: 'Quart droit', zone: (x, y, {width}) => x >= width * 3 / 4},
  {value: 'left-half', group: 'Zones', label: 'Moitié gauche', zone: (x, y, {width}) => x < width / 2},
  {value: 'left-quarter', group: 'Zones', label: 'Quart gauche', zone: (x, y, {width}) => x < width / 4},
  {value: 'left-eighth', group: 'Zones', label: 'Huitième gauche', zone: (x, y, {width}) => x < width / 8},
  {value: 'sides', group: 'Zones', label: 'Quarts gauche et droit', zone: (x, y, {width}) => x < width / 4 || x >= width * 3 / 4},
  {value: 'east-west-eighths', group: 'Zones', label: 'Huitièmes gauche et droit', zone: (x, y, {width}) => x < width / 8 || x >= width - width / 8},
  {value: 'center-band', group: 'Zones', label: 'Bande centrale', zone: (x, y, {width}) => x >= width / 4 && x < width * 3 / 4},
  {value: 'circle', group: 'Zones', label: 'Disque en haut à gauche', zone: (x, y, {width, height}) => Math.hypot(x - width / 4, y - height / 4) <= width / 4},
  {value: 'center-disk', group: 'Zones', label: 'Disque central', zone: (x, y, {width, height}) => Math.hypot(x - width / 2, y - height / 2) <= width / 3},
  {value: 'corners', group: 'Zones', label: 'Coins', zone: (x, y, {width, height}) => [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1]].some(([cx, cy]) => Math.hypot(x - cx, y - cy) <= width / 8)},
  {value: 'against-wall', group: 'Zones', label: 'Contre un bord', zone: (x, y, {width, height}) => onEdge(x, y, width, height)},
  {
    value: 'center-cluster',
    group: 'Voisinage',
    label: 'Disque central, en groupe',
    zone: (x, y, {width, height}) => Math.hypot(x - width / 2, y - height / 2) <= width / 4,
    test: (c, world) => { const n = world.adjacent(c.x, c.y, true); return n >= 5 && n <= 8 }
  },
  {
    value: 'pairs',
    group: 'Voisinage',
    label: 'Par paires',
    zone: (x, y, {width, height}) => !onEdge(x, y, width, height),
    test: (c, world) => world.paired(c)
  },
  {value: 'near-barrier', group: 'Voisinage', label: 'Près d\'une barrière', zone: (x, y, world) => world.barrierDistance(x, y) <= Math.max(2, world.width / 8)},
  {value: 'touch-wall', group: 'Pendant la génération', label: 'A touché un bord', zone: (x, y, {width, height}) => onEdge(x, y, width, height), anywhere: true, test: c => c.touched},
  {value: 'radioactive', group: 'Pendant la génération', label: 'Murs radioactifs', zone: () => true, radioactive: true}
]
const selectionOf = value => SELECTIONS.find(s => s.value === value) ?? SELECTIONS[0]

/**
 * Le monde : la grille (barrières, créatures, phéromones), la population, les pas et les générations. Sans DOM ni
 * bus ; le hasard vient de `random` (graine pour les tests).
 *
 * `cells` : -2 barrière, -1 vide, sinon le numéro de la créature. `signals` : les phéromones (0 à 255).
 */
export class Evolution {
  /**
   * @param {object} settings - Les réglages (voir `evolutionSettings`) : `width`, `height`, `population`, `genes`,
   *   `neurons`, `steps`, `mutation` (probabilité par gène), `selection`, `barrier`, `kill`, `pheromone`.
   * @param {Random} [random] - Le hasard.
   */
  constructor (settings, random = new Random()) {
    this.random = random
    this.width = settings.width
    this.height = settings.height
    this.genes = settings.genes
    this.neurons = settings.neurons
    this.kill = settings.kill
    this.pheromone = settings.pheromone
    this.steps = settings.steps
    this.mutation = settings.mutation
    this.selection = settings.selection
    this.barrier = settings.barrier
    this.pendingBarrier = null
    this.sensorList = SENSORS.map((s, i) => i).filter(i => this.pheromone || i < S.SG)
    this.actionList = ACTIONS.map((a, i) => i).filter(i => (this.kill || i !== A.KILL) && (this.pheromone || i !== A.SG))
    this.cells = new Int32Array(this.width * this.height)
    this.signals = new Uint8Array(this.width * this.height)
    this.zone = new Uint8Array(this.width * this.height)
    this.barriers = []
    this.distances = null
    this.generation = 1
    this.step = 0
    this.mutations = 0
    this.extinctions = 0
    this.deaths = 0 // pendant la génération en cours (attaques, radioactivité)
    this.history = [] // une entrée par génération terminée : {survivors, rate, diversity, deaths}
    this.#buildBarriers()
    this.population = Math.min(settings.population, Math.floor((this.cells.length - this.barriers.length) / 2))
    this.creatures = []
    this.#populate(Array.from({length: this.population}, () => randomGenome(this.genes, random)))
    this.diversity = this.measureDiversity()
    this.computeZone()
  }

  /** Les créatures vivantes. */
  get alive () {
    let count = 0
    for (const c of this.creatures) { if (c.alive) { count += 1 } }
    return count
  }

  /** La créature d'une case, ou `null`. */
  creatureAt (x, y) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) { return null }
    const v = this.cells[y * this.width + x]
    return v >= 0 ? this.creatures[v] : null
  }

  #buildBarriers () {
    this.cells.fill(-1)
    this.barriers = barrierCells(this.barrier, this.width, this.height, this.random)
    for (const i of this.barriers) { this.cells[i] = -2 }
    this.distances = null
  }

  // place les créatures (une par génome) dans des cases vides au hasard
  #populate (genomes) {
    this.creatures = genomes.map((genome, index) => {
      let i
      do { i = this.random.int(0, this.cells.length - 1) } while (this.cells[i] !== -1)
      this.cells[i] = index
      const brain = buildBrain(genome, this.sensorList, this.actionList, this.neurons)
      return {
        index,
        x: i % this.width,
        y: Math.floor(i / this.width),
        dir: this.random.int(0, 7),
        genome,
        brain,
        color: genomeColor(genome),
        alive: true,
        touched: false,
        responsiveness: 0.5,
        oscPeriod: K.oscPeriod,
        probe: K.longProbe,
        sensors: new Float32Array(SENSORS.length),
        inner: new Float32Array(brain.neurons).fill(0.5),
        accumulators: new Float32Array(brain.neurons),
        actions: new Float32Array(ACTIONS.length)
      }
    })
  }

  /** Recalcule les cases qui sauvent (critère, taille ou barrières changés). */
  computeZone () {
    const selection = selectionOf(this.selection)
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const i = y * this.width + x
        this.zone[i] = this.cells[i] !== -2 && selection.zone(x, y, this) ? 1 : 0
      }
    }
  }

  /** Change le critère de sélection (aussitôt). */
  setSelection (value) {
    this.selection = selectionOf(value).value
    this.computeZone()
  }

  /** Change les barrières : aussitôt au début d'une génération, sinon à la suivante. */
  setBarrier (value) {
    if (value === this.barrier) {
      this.pendingBarrier = null
      return
    }
    if (this.step > 0) {
      this.pendingBarrier = value
      return
    }
    this.barrier = value
    this.#replace(this.creatures.map(c => c.genome))
  }

  // refait la grille (barrières, phéromones) et replace les créatures
  #replace (genomes) {
    this.#buildBarriers()
    this.signals.fill(0)
    this.#populate(genomes)
    this.computeZone()
  }

  /** La distance d'une case à la barrière la plus proche (Infinity sans barrière). */
  barrierDistance (x, y) {
    if (this.distances === null) {
      this.distances = new Float32Array(this.cells.length).fill(Infinity)
      const points = this.barriers.map(i => [i % this.width, Math.floor(i / this.width)])
      for (let i = 0; i < this.cells.length; i++) {
        const px = i % this.width
        const py = Math.floor(i / this.width)
        for (const [bx, by] of points) {
          const d = Math.hypot(px - bx, py - by)
          if (d < this.distances[i]) { this.distances[i] = d }
        }
      }
    }
    return this.distances[y * this.width + x]
  }

  /** Le nombre de créatures dans les huit cases voisines (et la case elle-même avec `self`). */
  adjacent (x, y, self = false) {
    let count = 0
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0 && !self) { continue }
        if (this.creatureAt(x + dx, y + dy) !== null) { count += 1 }
      }
    }
    return count
  }

  /** Critère « par paires » (biosim4) : pas au bord, une seule voisine, qui n'en a pas d'autre. */
  paired (c) {
    if (onEdge(c.x, c.y, this.width, this.height)) { return false }
    let mate = null
    for (const [dx, dy] of DIRECTIONS) {
      const other = this.creatureAt(c.x + dx, c.y + dy)
      if (other === null) { continue }
      if (mate !== null) { return false }
      mate = other
    }
    return mate !== null && this.adjacent(mate.x, mate.y) === 1
  }

  /** La créature remplit-elle le critère de sélection ? */
  survives (c) {
    if (!c.alive) { return false }
    const selection = selectionOf(this.selection)
    if (!selection.anywhere && this.zone[c.y * this.width + c.x] === 0) { return false }
    return selection.test ? selection.test(c, this) : true
  }

  // la valeur d'un capteur
  #sense (c, s) {
    const {width: w, height: h} = this
    const [dx, dy] = DIRECTIONS[c.dir]
    switch (s) {
      case S.LX: return w > 1 ? c.x / (w - 1) : 0
      case S.LY: return h > 1 ? c.y / (h - 1) : 0
      case S.BDX: return Math.min(c.x, w - 1 - c.x) / (w / 2)
      case S.BDY: return Math.min(c.y, h - 1 - c.y) / (h / 2)
      case S.BD: return Math.min(c.x, w - 1 - c.x, c.y, h - 1 - c.y) / Math.max(w / 2 - 1, h / 2 - 1, 1)
      case S.AGE: return this.step / this.steps
      case S.LMX: return (dx + 1) / 2
      case S.LMY: return (dy + 1) / 2
      case S.OSC: return (1 - Math.cos(2 * Math.PI * (this.step % c.oscPeriod) / c.oscPeriod)) / 2
      case S.RND: return this.random.next()
      case S.POP: return this.#density(c, POPULATION_MASK, false)
      case S.PFD: return this.#axis(c, POPULATION_MASK, c.dir, false, K.populationRadius)
      case S.PLR: return this.#axis(c, POPULATION_MASK, (c.dir + 2) % 8, false, K.populationRadius)
      case S.LPF: return this.#longProbe(c, false) / c.probe
      case S.LBF: return this.#longProbe(c, true) / c.probe
      case S.BLR: return this.#shortProbe(c, (c.dir + 2) % 8)
      case S.BFB: return this.#shortProbe(c, c.dir)
      case S.GEN: {
        const other = this.creatureAt(c.x + dx, c.y + dy)
        return other === null ? 0 : genomeSimilarity(c.genome, other.genome)
      }
      case S.SG: return this.#density(c, SIGNAL_MASK, true)
      case S.SFD: return this.#axis(c, SIGNAL_MASK, c.dir, true, K.signalRadius)
      case S.SLR: return this.#axis(c, SIGNAL_MASK, (c.dir + 2) % 8, true, K.signalRadius)
    }
    return 0
  }

  // la part de créatures (ou de phéromones) dans le voisinage, centre compris
  #density (c, mask, signal) {
    let cells = 0
    let sum = 0
    for (const {dx, dy} of mask) {
      const x = c.x + dx
      const y = c.y + dy
      if (x < 0 || y < 0 || x >= this.width || y >= this.height) { continue }
      const i = y * this.width + x
      cells += 1
      sum += signal ? this.signals[i] : this.cells[i] >= 0 ? 1 : 0
    }
    return cells === 0 ? 0 : sum / (cells * (signal ? K.signalMax : 1))
  }

  // devant plutôt que derrière (biosim4) : somme des projections, ramenée de -1..1 à 0..1
  #axis (c, mask, dir, signal, radius) {
    let sum = 0
    for (const {dx, dy, weights} of mask) {
      if (dx === 0 && dy === 0) { continue }
      const x = c.x + dx
      const y = c.y + dy
      if (x < 0 || y < 0 || x >= this.width || y >= this.height) { continue }
      const i = y * this.width + x
      const v = signal ? this.signals[i] : this.cells[i] >= 0 ? 1 : 0
      if (v !== 0) { sum += v * weights[dir] }
    }
    const value = Math.max(-1, Math.min(1, sum / (6 * radius * (signal ? K.signalMax : 1))))
    return (value + 1) / 2
  }

  // sonde longue : les cases vides avant une créature (ou une barrière), la portée si rien (ou un bord, une barrière)
  #longProbe (c, barrier) {
    const [dx, dy] = DIRECTIONS[c.dir]
    let x = c.x + dx
    let y = c.y + dy
    let count = 0
    let left = c.probe
    const inside = () => x >= 0 && y >= 0 && x < this.width && y < this.height
    while (left > 0 && inside() && (barrier ? this.cells[y * this.width + x] !== -2 : this.cells[y * this.width + x] === -1)) {
      count += 1
      x += dx
      y += dy
      left -= 1
    }
    if (left > 0 && (!inside() || (!barrier && this.cells[y * this.width + x] === -2))) { return c.probe }
    return count
  }

  // sonde courte (4 cases) : ½ sans barrière, plus près de 1 quand la barrière est devant, de 0 derrière
  #shortProbe (c, dir) {
    const count = d => {
      const [dx, dy] = DIRECTIONS[d]
      let x = c.x + dx
      let y = c.y + dy
      let n = 0
      let left = K.shortProbe
      const inside = () => x >= 0 && y >= 0 && x < this.width && y < this.height
      while (left > 0 && inside() && this.cells[y * this.width + x] !== -2) {
        n += 1
        x += dx
        y += dy
        left -= 1
      }
      return left > 0 && !inside() ? K.shortProbe : n
    }
    const forward = count(dir)
    const backward = count((dir + 4) % 8)
    return ((forward - backward) + K.shortProbe) / (2 * K.shortProbe)
  }

  // le cerveau : les capteurs, puis les liaisons (vers les neurones, puis vers les actions)
  #think (c) {
    const {brain, sensors, inner, accumulators, actions} = c
    for (const s of brain.sensors) { sensors[s] = this.#sense(c, s) }
    accumulators.fill(0)
    actions.fill(0)
    let computed = false
    for (const conn of brain.conns) {
      if (conn.toAction && !computed) {
        for (let n = 0; n < brain.neurons; n++) { if (brain.driven[n]) { inner[n] = Math.tanh(accumulators[n]) } }
        computed = true
      }
      const value = conn.fromSensor ? sensors[conn.source] : inner[conn.source]
      if (conn.toAction) { actions[conn.sink] += value * conn.weight } else { accumulators[conn.sink] += value * conn.weight }
    }
    if (!computed) {
      for (let n = 0; n < brain.neurons; n++) { if (brain.driven[n]) { inner[n] = Math.tanh(accumulators[n]) } }
    }
  }

  // les actions
  #act (c) {
    const {actions: a, brain} = c
    const has = action => brain.actions.includes(action)
    const level = action => (Math.tanh(a[action]) + 1) / 2
    if (has(A.RES)) { c.responsiveness = level(A.RES) }
    const responsiveness = responseCurve(c.responsiveness)
    if (has(A.OSC)) { c.oscPeriod = Math.max(2, 1 + Math.floor(1.5 + Math.exp(7 * level(A.OSC)))) }
    if (has(A.LPD)) { c.probe = 1 + Math.floor(level(A.LPD) * K.maxLongProbe) }
    const [dx, dy] = DIRECTIONS[c.dir]
    if (this.pheromone && has(A.SG)) {
      const l = level(A.SG) * responsiveness
      if (l > K.threshold && this.random.next() < l) { this.emit(c.x, c.y) }
    }
    if (this.kill && has(A.KILL)) {
      const l = level(A.KILL) * responsiveness
      if (l > K.threshold && this.random.next() < l) {
        const victim = this.creatureAt(c.x + dx, c.y + dy)
        if (victim !== null) { this.#die(victim) }
      }
    }
    let mx = 0
    let my = 0
    const add = (d, v) => {
      mx += DIRECTIONS[d][0] * v
      my += DIRECTIONS[d][1] * v
    }
    for (const action of brain.actions) {
      const v = a[action]
      switch (action) {
        case A.MX: mx += v; break
        case A.MY: my += v; break
        case A.MFD: add(c.dir, v); break
        case A.MRV: add((c.dir + 4) % 8, v); break
        case A.MR: add((c.dir + 2) % 8, v); break
        case A.ML: add((c.dir + 6) % 8, v); break
        case A.MRN: add(this.random.int(0, 7), v); break
        case A.MVE: mx += v; break
        case A.MVW: mx -= v; break
        case A.MVN: my -= v; break
        case A.MVS: my += v; break
      }
    }
    mx = Math.tanh(mx) * responsiveness
    my = Math.tanh(my) * responsiveness
    const sx = this.random.next() < Math.abs(mx) ? Math.sign(mx) : 0
    const sy = this.random.next() < Math.abs(my) ? Math.sign(my) : 0
    if (sx !== 0 || sy !== 0) {
      c.dir = directionOf(sx, sy) // la créature regarde où elle veut aller, même si la case est prise
      const x = c.x + sx
      const y = c.y + sy
      if (x >= 0 && y >= 0 && x < this.width && y < this.height && this.cells[y * this.width + x] === -1) {
        this.cells[c.y * this.width + c.x] = -1
        c.x = x
        c.y = y
        this.cells[y * this.width + x] = c.index
      }
    }
    if (onEdge(c.x, c.y, this.width, this.height)) { c.touched = true }
  }

  /** Dépose des phéromones autour d'une case (biosim4 : 1 dans un rayon de 1,5, 2 de plus au centre). */
  emit (x, y) {
    for (const {dx, dy} of EMIT_MASK) {
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= this.width || ny >= this.height) { continue }
      const i = ny * this.width + nx
      this.signals[i] = Math.min(K.signalMax, this.signals[i] + 1 + (dx === 0 && dy === 0 ? 2 : 0))
    }
  }

  #die (c) {
    if (!c.alive) { return }
    c.alive = false
    this.cells[c.y * this.width + c.x] = -1
    this.deaths += 1
  }

  /** Le mur radioactif du moment (x), ou `null` : celui de gauche pendant la première moitié, puis celui de droite. */
  get radioactiveX () {
    if (!selectionOf(this.selection).radioactive) { return null }
    return this.step < this.steps / 2 ? 0 : this.width - 1
  }

  /**
   * Un pas : chaque créature vivante perçoit, réfléchit, agit ; puis la radioactivité et l'évaporation des
   * phéromones ; au dernier pas, la sélection et la génération suivante.
   * @returns {boolean} Une génération s'est terminée.
   */
  advance () {
    for (const c of this.creatures) {
      if (!c.alive) { continue }
      this.#think(c)
      this.#act(c)
    }
    const wall = this.radioactiveX
    if (wall !== null) {
      for (const c of this.creatures) {
        if (!c.alive) { continue }
        const d = Math.abs(c.x - wall)
        if (d < this.width / 2 && this.random.next() < (d === 0 ? 1 : 1 / d)) { this.#die(c) }
      }
    }
    if (this.pheromone) {
      const s = this.signals
      for (let i = 0; i < s.length; i++) { if (s[i] > 0) { s[i] = Math.max(0, s[i] - K.signalFade) } }
    }
    this.step += 1
    if (this.step < this.steps) { return false }
    this.endGeneration()
    return true
  }

  /** La sélection, puis la génération suivante (enfants des survivantes, ou une population au hasard s'il n'y en a pas). */
  endGeneration () {
    const survivors = this.creatures.filter(c => this.survives(c))
    let genomes
    if (survivors.length === 0) {
      this.extinctions += 1
      genomes = Array.from({length: this.population}, () => randomGenome(this.genes, this.random))
    } else {
      genomes = Array.from({length: this.population}, () => {
        const genome = this.random.pick(survivors).genome.slice()
        this.mutations += mutateGenome(genome, this.mutation, this.random)
        return genome
      })
    }
    const entry = {survivors: survivors.length, rate: survivors.length / this.population, deaths: this.deaths}
    let rebuild = BARRIERS.find(b => b.value === this.barrier)?.random ?? false
    if (this.pendingBarrier !== null) {
      this.barrier = this.pendingBarrier
      this.pendingBarrier = null
      rebuild = true
    }
    if (rebuild) {
      this.#replace(genomes)
    } else {
      this.cells.fill(-1)
      for (const i of this.barriers) { this.cells[i] = -2 }
      this.signals.fill(0)
      this.#populate(genomes)
      this.computeZone()
    }
    this.generation += 1
    this.step = 0
    this.deaths = 0
    this.diversity = this.measureDiversity()
    entry.diversity = this.diversity
    this.history.push(entry)
  }

  /**
   * La diversité génétique : deux fois l'écart moyen entre deux génomes tirés au hasard (1 : des génomes au hasard,
   * 0 : tous identiques).
   */
  measureDiversity (pairs = 200) {
    const n = this.creatures.length
    if (n < 2) { return 0 }
    let total = 0
    for (let p = 0; p < pairs; p++) {
      const i = this.random.int(0, n - 1)
      let j = this.random.int(0, n - 2)
      if (j >= i) { j += 1 }
      total += genomeSimilarity(this.creatures[i].genome, this.creatures[j].genome)
    }
    return Math.max(0, Math.min(1, 2 * (1 - total / pairs)))
  }
}

// ////////////////////////////////////////////
// 2. Les réglages
// ////////////////////////////////////////////

/** Les items de configuration. */
export const EVOLUTION_ITEMS = {
  width: 'simu-evolution-width',
  height: 'simu-evolution-height',
  population: 'simu-evolution-population',
  genes: 'simu-evolution-genes',
  neurons: 'simu-evolution-neurons',
  steps: 'simu-evolution-steps',
  mutation: 'simu-evolution-mutation',
  selection: 'simu-evolution-selection',
  barrier: 'simu-evolution-barrier',
  kill: 'simu-evolution-kill',
  pheromone: 'simu-evolution-pheromone',
  speed: 'simu-evolution-speed',
  generations: 'simu-evolution-generations',
  signals: 'simu-evolution-signals'
}

/** Les bornes [défaut, minimum, maximum] ; la taille et la population dépendent de l'appareil. */
export const EVOLUTION_LIMITS = {
  pc: {width: [64, 16, 128], height: [64, 16, 128], population: [300, 10, 1000]},
  phone: {width: [32, 16, 48], height: [32, 16, 48], population: [100, 10, 200]},
  genes: [8, 4, 32],
  neurons: [2, 1, 6],
  steps: [100, 10, 500],
  mutation: [1, 0, 20], // pour mille, par gène
  generations: [10, 1, 1000]
}
export const EVOLUTION_SPEEDS = [0.25, 0.5, 1, 2, 5, 10, 20, 50] // pas par image

// les réglages qui demandent un nouveau monde
const WORLD_KEYS = ['width', 'height', 'population', 'genes', 'neurons', 'kill', 'pheromone']

/**
 * Les réglages, lus dans les items (défauts si absents, bornés sinon).
 * @param {object} [items] - Les items `simu-evolution-*`.
 * @param {string} [device] - `pc` ou `phone` : les bornes de la taille et de la population.
 * @returns {object} Les réglages (`mutation` en probabilité par gène, `mutationRate` en pour mille).
 */
export const evolutionSettings = (items = {}, device = 'pc') => {
  const L = EVOLUTION_LIMITS
  const D = L[device] ?? L.pc
  const int = (key, [fallback, min, max]) => toInteger(items[EVOLUTION_ITEMS[key]], {fallback, min, max})
  const width = int('width', D.width)
  const height = int('height', D.height)
  const population = Math.min(int('population', D.population), Math.floor(width * height / 2))
  const mutationRate = clamp(toNumber(items[EVOLUTION_ITEMS.mutation], L.mutation[0]), L.mutation[1], L.mutation[2])
  const speed = Number.parseFloat(items[EVOLUTION_ITEMS.speed])
  return {
    width,
    height,
    population,
    genes: int('genes', L.genes),
    neurons: int('neurons', L.neurons),
    steps: int('steps', L.steps),
    mutationRate,
    mutation: mutationRate / 1000,
    selection: selectionOf(items[EVOLUTION_ITEMS.selection]).value,
    barrier: BARRIERS.some(b => b.value === items[EVOLUTION_ITEMS.barrier]) ? items[EVOLUTION_ITEMS.barrier] : 'none',
    kill: items[EVOLUTION_ITEMS.kill] === 'yes',
    pheromone: items[EVOLUTION_ITEMS.pheromone] === 'yes',
    speed: EVOLUTION_SPEEDS.includes(speed) ? speed : 1,
    generations: int('generations', L.generations),
    signals: items[EVOLUTION_ITEMS.signals] !== 'no'
  }
}

/** Les réglages diffèrent-ils sur ce qui demande un nouveau monde ? */
export const needsNewWorld = (a, b) => WORLD_KEYS.some(key => a[key] !== b[key])

/**
 * La description d'une créature pour le panneau : son génome (en hexadécimal) et son cerveau, avec des noms.
 * @returns {object} `{index, color, genome, neurons, sensors, actions, conns: [{from, to, weight, source, sink, fromSensor, toAction}]}`.
 */
export const describeCreature = c => ({
  index: c.index,
  color: c.color,
  genome: Array.from(c.genome, g => g.toString(16).padStart(8, '0')),
  neurons: c.brain.neurons,
  sensors: c.brain.sensors.map(s => SENSORS[s].name),
  actions: c.brain.actions.map(a => ACTIONS[a].name),
  conns: c.brain.conns.map(conn => ({
    fromSensor: conn.fromSensor,
    source: conn.source,
    toAction: conn.toAction,
    sink: conn.sink,
    from: conn.fromSensor ? SENSORS[conn.source].name : `N${conn.source + 1}`,
    to: conn.toAction ? ACTIONS[conn.sink].name : `N${conn.sink + 1}`,
    weight: conn.weight
  }))
})

// ////////////////////////////////////////////
// 3. Le contrôleur
// ////////////////////////////////////////////

const BUDGET = 12 // le temps de calcul maximum par image, en millisecondes
const ANNOUNCE_DELAY = 200 // l'intervalle minimum entre deux annonces (état, créature observée, courbe)

/**
 * Le contrôleur : le monde (refait quand la taille, la population, le génome ou les options changent), la lecture,
 * la créature observée. Créé à l'import du module : le monde survit quand on quitte la vue (la lecture s'arrête). Le
 * calcul est fait image par image (`tick`, appelé par la grille), dans un budget de temps.
 *
 * | Événement reçu | Effet |
 * | --- | --- |
 * | `simuEvolutionPlay`, `simuEvolutionPause` | lance (à l'item `simu-evolution-speed` pas par image), arrête |
 * | `simuEvolutionStep` | un pas |
 * | `simuEvolutionGeneration` | jusqu'à la fin de la génération, aussi vite que possible |
 * | `simuEvolutionGenerations` | `n` générations (item `simu-evolution-generations`), aussi vite que possible |
 * | `simuEvolutionNew` | une nouvelle population, tirée au hasard |
 * | `simuEvolutionSelect {x, y}` | observe la créature de la case (ou n'observe plus) |
 *
 * @fires simuEvolutionState - L'état (lecture, génération, pas, mesures), au plus cinq fois par seconde.
 * @fires simuEvolutionHistory - `{history}` : les générations terminées (survivantes, diversité).
 * @fires simuEvolutionCreature - `{creature}` : la créature observée (`describeCreature`), ou `null`.
 * @fires simuEvolutionValues - Les valeurs du moment de la créature observée (capteurs, neurones, actions).
 * @fires simuEvolutionDraw - Le monde a changé : à redessiner.
 */
export class SimuEvolutionController extends WController {
  constructor () {
    super()
    this.random = new Random()
    this.settings = evolutionSettings()
    this.world = null
    this.mode = 'idle' // 'play', 'generation', 'generations'
    this.target = 0
    this.pending = 0
    this.selected = -1
    this.announced = 0
    this.steps = 0
    this.measure = {time: 0, steps: 0}
    this.speed = 0
    this.historyChanged = true
    this.listen(['simuEvolutionPlay', 'simuEvolutionPause', 'simuEvolutionStep', 'simuEvolutionGeneration',
      'simuEvolutionGenerations', 'simuEvolutionNew', 'simuEvolutionSelect'])
    this.observeItems(Object.values(EVOLUTION_ITEMS))
  }

  get device () { return displayMode === 'phone' ? 'phone' : 'pc' }

  itemsChanged (items) {
    const old = this.settings
    this.settings = evolutionSettings(items, this.device)
    const s = this.settings
    if (this.world === null || needsNewWorld(old, s)) {
      this.#newWorld()
      return
    }
    const world = this.world
    if (old.selection !== s.selection) { world.setSelection(s.selection) }
    if (old.barrier !== s.barrier) {
      const step = world.step
      world.setBarrier(s.barrier)
      if (step === 0 && world.pendingBarrier === null) { this.#select(-1) }
    }
    world.steps = s.steps
    world.mutation = s.mutation
    this.emit('simuEvolutionDraw', {})
    this.announce(true)
  }

  #newWorld () {
    this.world = new Evolution(this.settings, this.random)
    this.mode = 'idle'
    this.historyChanged = true
    this.#select(-1)
    this.emit('simuEvolutionDraw', {})
    this.announce(true)
  }

  get playing () { return this.mode !== 'idle' }

  /** Arrête la lecture (et le calcul rapide). */
  stop () {
    this.mode = 'idle'
    this.speed = 0
    this.announce(true)
  }

  #advance () {
    if (this.world.advance()) {
      this.historyChanged = true
      if (this.selected >= 0) { this.#select(-1) } // la créature observée n'est plus
    }
    this.steps += 1
  }

  /**
   * Le calcul d'une image : en lecture, `speed` pas par image (un soixantième de seconde) ; en calcul rapide, autant de
   * pas que le budget le permet.
   * @param {number} dt - Le temps écoulé depuis l'image précédente (millisecondes).
   * @returns {boolean} Le monde a changé.
   */
  tick (dt) {
    if (this.mode === 'idle' || this.world === null) { return false }
    const start = performance.now()
    let done = 0
    if (this.mode === 'play') {
      this.pending += this.settings.speed * Math.min(dt, 100) / (1000 / 60)
      let count = Math.floor(this.pending)
      this.pending -= count
      while (count > 0 && performance.now() - start < BUDGET) {
        this.#advance()
        count -= 1
        done += 1
      }
      if (count > 0) { this.pending = 0 } // trop lent : la vitesse demandée n'est pas tenue
    } else {
      while (performance.now() - start < BUDGET) {
        this.#advance()
        done += 1
        if (this.world.generation >= this.target) {
          this.mode = 'idle'
          break
        }
      }
    }
    return done > 0
  }

  simuEvolutionPlayDispatched () {
    if (this.world === null) { return }
    this.mode = 'play'
    this.pending = 0
    this.measure = {time: performance.now(), steps: this.steps}
    this.announce(true)
  }

  simuEvolutionPauseDispatched () { this.stop() }

  simuEvolutionStepDispatched () {
    if (this.world === null) { return }
    this.mode = 'idle'
    this.#advance()
    this.emit('simuEvolutionDraw', {})
    this.announce(true)
  }

  #fast (count) {
    if (this.world === null) { return }
    this.mode = 'generations'
    this.target = this.world.generation + count
    this.measure = {time: performance.now(), steps: this.steps}
    this.announce(true)
  }

  simuEvolutionGenerationDispatched () { this.#fast(1) }

  simuEvolutionGenerationsDispatched () { this.#fast(this.settings.generations) }

  simuEvolutionNewDispatched () { this.#newWorld() }

  simuEvolutionSelectDispatched ({x, y}) {
    const creature = this.world?.creatureAt(Number(x), Number(y)) ?? null
    this.#select(creature === null || creature.index === this.selected ? -1 : creature.index)
    this.emit('simuEvolutionDraw', {})
  }

  #select (index) {
    this.selected = index
    const creature = index >= 0 ? this.world.creatures[index] : null
    this.emit('simuEvolutionCreature', {creature: creature === null ? null : describeCreature(creature)})
    this.#values()
  }

  // les valeurs du moment de la créature observée
  #values () {
    if (this.selected < 0) { return }
    const world = this.world
    const c = world.creatures[this.selected]
    this.emit('simuEvolutionValues', {
      index: c.index,
      x: c.x,
      y: c.y,
      dir: c.dir,
      alive: c.alive,
      saved: world.survives(c),
      responsiveness: c.responsiveness,
      oscPeriod: c.oscPeriod,
      probe: c.probe,
      sensors: c.brain.sensors.map(s => [SENSORS[s].name, c.sensors[s]]),
      neurons: Array.from(c.inner, (v, n) => [`N${n + 1}`, v]),
      actions: c.brain.actions.map(a => [ACTIONS[a].name, c.actions[a]])
    })
  }

  /** Tout annoncer de nouveau (un panneau vient d'être monté). */
  refresh () {
    this.historyChanged = true
    this.#select(this.selected)
    this.announce(true)
  }

  /**
   * Annonce l'état, la courbe (si une génération s'est terminée) et la créature observée, au plus cinq fois par
   * seconde (toujours avec `force`).
   * @param {boolean} [force] - Sans attendre.
   */
  announce (force = false) {
    const now = performance.now()
    if (!force && now - this.announced < ANNOUNCE_DELAY) { return }
    this.announced = now
    const world = this.world
    if (world === null) { return }
    if (this.mode !== 'idle' && now - this.measure.time >= 1000) {
      this.speed = (this.steps - this.measure.steps) * 1000 / (now - this.measure.time)
      this.measure = {time: now, steps: this.steps}
    }
    if (this.historyChanged) {
      this.historyChanged = false
      this.emit('simuEvolutionHistory', {history: world.history})
    }
    this.emit('simuEvolutionState', {
      mode: this.mode,
      generation: world.generation,
      target: this.target,
      step: world.step,
      steps: world.steps,
      alive: world.alive,
      population: world.population,
      last: world.history.at(-1) ?? null,
      diversity: world.diversity,
      mutations: world.mutations,
      extinctions: world.extinctions,
      deaths: world.deaths,
      deadly: world.kill || world.radioactiveX !== null || this.settings.selection === 'radioactive',
      pendingBarrier: world.pendingBarrier,
      speed: this.mode === 'idle' ? 0 : this.speed,
      width: world.width,
      height: world.height
    })
    this.#values()
  }
}
export const simuEvolutionController = new SimuEvolutionController()

// ////////////////////////////////////////////
// 4. La vue
// ////////////////////////////////////////////

// les couleurs de la grille (fixes : la grille reste claire, de jour comme de nuit)
const COLORS = {
  empty: [251, 250, 245],
  zone: [222, 242, 220],
  barrier: [64, 68, 76],
  radioactive: [235, 70, 50],
  signal: [150, 80, 210],
  selected: '#1a1a1a'
}

css(/* css */ `
simu-evolution { display: block; }
simu-evolution-board { display: flex; justify-content: center; min-width: 0; }
simu-evolution-board .sev-stage { width: min(100%, var(--sev-w, 768px), calc((100dvh - 11rem) * var(--sev-ratio, 1))); }
[display-mode="phone"] simu-evolution-board .sev-stage { width: min(100%, var(--sev-w, 768px)); }
simu-evolution-board canvas { display: block; border-radius: .3rem; box-shadow: var(--rc-elevation-1); cursor: pointer;
  touch-action: manipulation; }

simu-evolution-panel .sev-generations { display: grid; grid-template-columns: auto 5.5rem; align-items: center; gap: .4rem; }
simu-evolution-panel .sev-chart svg { display: block; width: 100%; height: auto; }
simu-evolution-panel .sev-chart .sev-axis { stroke: var(--rc-border); stroke-width: 1; }
simu-evolution-panel .sev-chart .sev-survivors { stroke: var(--sev-green); }
simu-evolution-panel .sev-chart .sev-diversity { stroke: var(--sev-orange); }
simu-evolution-panel .sev-chart polyline { fill: none; stroke-width: 1.6; stroke-linejoin: round; }
simu-evolution-panel .sev-chart text { font-size: 9px; fill: var(--rc-text-muted); }
simu-evolution-panel .sev-legend { display: flex; gap: .8rem; font-size: .85rem; color: var(--rc-text-muted); }
simu-evolution-panel .sev-legend span::before { content: ""; display: inline-block; width: .9rem; height: .2rem; margin-right: .3rem;
  vertical-align: middle; background: var(--sev-dot); }
simu-evolution-panel { --sev-green: light-dark(oklch(55% .15 150), oklch(72% .15 150));
  --sev-orange: light-dark(oklch(62% .16 55), oklch(75% .14 55)); --sev-red: light-dark(oklch(55% .19 25), oklch(70% .17 25)); }
simu-evolution-panel .sev-head { display: flex; align-items: center; gap: .5rem; }
simu-evolution-panel .sev-swatch { width: 1rem; height: 1rem; border-radius: 50%; border: 1px solid var(--rc-border); flex: none; }
simu-evolution-panel .sev-brain svg { display: block; width: 100%; height: auto; }
simu-evolution-panel .sev-brain .sev-node circle { fill: var(--rc-surface-raised); stroke-width: 1.4; }
simu-evolution-panel .sev-brain .sev-sensor circle { stroke: var(--rc-info); }
simu-evolution-panel .sev-brain .sev-neuron circle { stroke: var(--rc-text-muted); }
simu-evolution-panel .sev-brain .sev-action circle { stroke: var(--rc-accent); }
simu-evolution-panel .sev-brain text { font-size: 8px; fill: var(--rc-text-strong); text-anchor: middle; dominant-baseline: central; }
simu-evolution-panel .sev-brain .sev-edge { fill: none; opacity: .8; }
simu-evolution-panel .sev-brain .sev-plus { stroke: var(--sev-green); }
simu-evolution-panel .sev-brain .sev-minus { stroke: var(--sev-red); }
simu-evolution-panel .sev-values { display: grid; grid-template-columns: repeat(3, 1fr); gap: .1rem .6rem; font-size: .8rem;
  font-variant-numeric: tabular-nums; }
simu-evolution-panel .sev-values span { display: flex; justify-content: space-between; gap: .3rem; }
simu-evolution-panel .sev-values b { font-weight: 600; color: var(--rc-text-muted); }
simu-evolution-panel .sev-genome { font-family: ui-monospace, monospace; font-size: .78rem; word-spacing: .3rem; overflow-wrap: anywhere; }
simu-evolution-panel details summary { cursor: pointer; color: var(--rc-text-muted); font-size: .9rem; }
simu-evolution-panel .sev-warning { color: var(--rc-warning); }
`, {name: 'simu-evolution'})

/**
 * La grille : un canvas (cases, zone qui sauve, barrières, phéromones, créatures), redessiné à chaque image tant que
 * la simulation tourne ; un clic sur une créature l'observe. Elle fait aussi avancer le calcul (`tick`) : quitter la
 * vue arrête la simulation.
 * @fires simuEvolutionSelect - `{x, y}` : la case cliquée.
 * @listens simuEvolutionDraw - Redessiner.
 * @listens simuEvolutionState - La lecture : l'animation tourne.
 */
export class SimuEvolutionBoard extends WComponent {
  attach () {
    this.innerHTML(/* html */ '<div class="sev-stage"><canvas></canvas></div>')
    this.elStage = this.element.querySelector('.sev-stage')
    this.elCanvas = this.element.querySelector('canvas')
    this.layer = document.createElement('canvas') // une case = un point, agrandi sans lissage
    this.view = null
    this.key = ''
    this.animated = false
    this.redraw = true
    this.observeDom(this.elCanvas, 'pointerdown', 'pointerDown')
    this.listen(['simuEvolutionDraw', 'simuEvolutionState'])
    this.#animate()
  }

  detach () { simuEvolutionController.stop() }

  #animate () {
    if (!this.animated) {
      this.animated = true
      this.setAnimationFrame('frameUpdate', 'frameRender')
    }
  }

  simuEvolutionDrawDispatched () {
    this.redraw = true
    this.#animate()
  }

  simuEvolutionStateDispatched ({mode}) { if (mode !== 'idle') { this.#animate() } }

  pointerDown (e) {
    const world = simuEvolutionController.world
    if (world === null || e.button > 0) { return }
    const rect = this.elCanvas.getBoundingClientRect()
    const x = Math.floor((e.clientX - rect.left) / rect.width * world.width)
    const y = Math.floor((e.clientY - rect.top) / rect.height * world.height)
    if (x < 0 || y < 0 || x >= world.width || y >= world.height) { return }
    this.emit('simuEvolutionSelect', {x, y})
  }

  frameUpdate (time, dt) { if (simuEvolutionController.tick(dt)) { this.redraw = true } }

  frameRender () {
    const controller = simuEvolutionController
    if (this.redraw) {
      this.redraw = false
      this.#draw()
    }
    controller.announce()
    if (!controller.playing) {
      this.animated = false
      this.unsetAnimationFrame()
      controller.announce(true)
    }
  }

  // la taille du dessin : des cases de 3 à 24 pixels, 768 pixels au plus
  #resize (world) {
    const key = `${world.width}x${world.height}`
    if (key === this.key) { return }
    this.key = key
    this.cell = Math.max(3, Math.min(24, Math.floor(768 / Math.max(world.width, world.height))))
    const width = world.width * this.cell
    const height = world.height * this.cell
    this.view = setupCanvas(this.elCanvas, width, height, {alpha: false})
    this.elStage.style.setProperty('--sev-w', `${width}px`)
    this.elStage.style.setProperty('--sev-ratio', `${world.width / world.height}`)
    this.layer.width = world.width
    this.layer.height = world.height
    this.image = new ImageData(world.width, world.height)
  }

  #draw () {
    const controller = simuEvolutionController
    const world = controller.world
    if (world === null) { return }
    this.#resize(world)
    // les cases : vide, zone qui sauve, barrière, radioactivité, phéromones
    const {width, height, cells, zone, signals} = world
    const data = this.image.data
    const wall = world.radioactiveX
    const showSignals = world.pheromone && controller.settings.signals
    for (let i = 0; i < cells.length; i++) {
      let [r, g, b] = cells[i] === -2 ? COLORS.barrier : zone[i] === 1 && wall === null ? COLORS.zone : COLORS.empty
      if (wall !== null && cells[i] !== -2) {
        const d = Math.abs((i % width) - wall)
        if (d < width / 2) {
          const t = 0.55 / (d + 1)
          r += (COLORS.radioactive[0] - r) * t
          g += (COLORS.radioactive[1] - g) * t
          b += (COLORS.radioactive[2] - b) * t
        }
      }
      if (showSignals && signals[i] > 0) {
        const t = 0.15 + 0.7 * signals[i] / 255
        r += (COLORS.signal[0] - r) * t
        g += (COLORS.signal[1] - g) * t
        b += (COLORS.signal[2] - b) * t
      }
      const p = i * 4
      data[p] = r
      data[p + 1] = g
      data[p + 2] = b
      data[p + 3] = 255
    }
    this.layer.getContext('2d').putImageData(this.image, 0, 0)
    const {ctx} = this.view
    const cell = this.cell
    this.view.reset()
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(this.layer, 0, 0, width * cell, height * cell)
    // les créatures
    const round = cell >= 5
    const radius = cell * 0.42
    for (const c of world.creatures) {
      if (!c.alive) { continue }
      ctx.fillStyle = c.color
      if (round) {
        ctx.beginPath()
        ctx.arc((c.x + 0.5) * cell, (c.y + 0.5) * cell, radius, 0, 2 * Math.PI)
        ctx.fill()
      } else {
        ctx.fillRect(c.x * cell, c.y * cell, cell, cell)
      }
    }
    // la créature observée : un cercle et sa direction
    if (controller.selected >= 0) {
      const c = world.creatures[controller.selected]
      const cx = (c.x + 0.5) * cell
      const cy = (c.y + 0.5) * cell
      const [dx, dy] = UNITS[c.dir]
      const ring = Math.max(cell * 0.9, 7)
      ctx.lineWidth = 2
      ctx.strokeStyle = COLORS.selected
      ctx.setLineDash(c.alive ? [] : [3, 3])
      ctx.beginPath()
      ctx.arc(cx, cy, ring, 0, 2 * Math.PI)
      ctx.moveTo(cx + dx * ring, cy + dy * ring)
      ctx.lineTo(cx + dx * (ring + 6), cy + dy * (ring + 6))
      ctx.stroke()
      ctx.setLineDash([])
    }
  }
}
WComponent.define('simu-evolution-board', SimuEvolutionBoard)

/**
 * Le schéma du cerveau d'une créature : capteurs à gauche, neurones au milieu, actions à droite ; liaisons vertes
 * (poids positif) ou rouges (négatif), d'autant plus épaisses que le poids est fort.
 * @param {object} creature - La description (`describeCreature`).
 * @returns {string} Le SVG.
 */
export const brainSvg = creature => {
  const columns = [creature.sensors, Array.from({length: creature.neurons}, (_, n) => `N${n + 1}`), creature.actions]
  const rows = Math.max(1, ...columns.map(c => c.length))
  const height = Math.max(70, rows * 30 + 16)
  const xs = [30, 150, 270]
  const place = columns.map((names, k) => new Map(names.map((name, i) => [name, [xs[k], (i + 1) * height / (names.length + 1)]])))
  const node = (kind, k) => name => {
    const [x, y] = place[k].get(name)
    return `<g class="sev-node sev-${kind}"><circle cx="${x}" cy="${y}" r="13"/><text x="${x}" y="${y}">${name}</text></g>`
  }
  const edges = creature.conns.map(c => {
    const [x1, y1] = place[c.fromSensor ? 0 : 1].get(c.from)
    const [x2, y2] = place[c.toAction ? 2 : 1].get(c.to)
    const width = (0.7 + Math.min(4, Math.abs(c.weight)) * 0.6).toFixed(2)
    let d
    if (!c.fromSensor && !c.toAction && c.from === c.to) {
      d = `M${x1 - 7} ${y1 - 11}C${x1 - 26} ${y1 - 40} ${x1 + 26} ${y1 - 40} ${x1 + 7} ${y1 - 11}`
    } else if (!c.fromSensor && !c.toAction) {
      d = `M${x1 + 12} ${y1}Q${x1 + 50} ${(y1 + y2) / 2} ${x2 + 12} ${y2}`
    } else {
      d = `M${x1} ${y1}L${x2} ${y2}`
    }
    const title = `${c.from} → ${c.to} : ${c.weight > 0 ? '+' : ''}${formatNumber(c.weight, {locale: 'fr-FR', decimals: 2})}`
    return `<path class="sev-edge ${c.weight >= 0 ? 'sev-plus' : 'sev-minus'}" d="${d}" stroke-width="${width}"><title>${title}</title></path>`
  })
  return `<svg viewBox="0 0 300 ${height}" role="img" aria-label="Le cerveau de la créature">${edges.join('')}` +
    `${columns[0].map(node('sensor', 0)).join('')}${columns[1].map(node('neuron', 1)).join('')}${columns[2].map(node('action', 2)).join('')}</svg>`
}

// la courbe : la part des survivantes et la diversité, génération après génération
const chartSvg = history => {
  const W = 280
  const H = 100
  const n = history.length
  const points = key => {
    if (n === 0) { return '' }
    const count = Math.min(n, W)
    return Array.from({length: count}, (_, k) => {
      const i = count === 1 ? 0 : Math.round(k * (n - 1) / (count - 1))
      const x = count === 1 ? 0 : k * W / (count - 1)
      return `${x.toFixed(1)},${(H - history[i][key] * H).toFixed(1)}`
    }).join(' ')
  }
  return `<svg viewBox="-34 -6 ${W + 40} ${H + 20}" role="img" aria-label="Survivantes et diversité par génération">
    <line class="sev-axis" x1="0" y1="0" x2="${W}" y2="0"/><line class="sev-axis" x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}"/>
    <line class="sev-axis" x1="0" y1="${H}" x2="${W}" y2="${H}"/>
    <text x="-4" y="3" text-anchor="end">100 %</text><text x="-4" y="${H / 2 + 3}" text-anchor="end">50 %</text>
    <text x="-4" y="${H + 3}" text-anchor="end">0</text>
    <text x="0" y="${H + 12}">1</text><text x="${W}" y="${H + 12}" text-anchor="end">${n}</text>
    <polyline class="sev-diversity" points="${points('diversity')}"/><polyline class="sev-survivors" points="${points('rate')}"/></svg>`
}

/**
 * Le panneau, à droite de la grille (dessous sur téléphone) : les commandes, les mesures, la courbe, la créature
 * observée, la sélection, le monde, l'affichage. Il ne connaît la simulation que par les items et les événements.
 * @fires simuEvolutionPlay - Lance (à l'item `simu-evolution-speed` pas par image).
 * @fires simuEvolutionPause - Arrête.
 * @fires simuEvolutionStep - Un pas.
 * @fires simuEvolutionGeneration - Jusqu'à la fin de la génération, aussi vite que possible.
 * @fires simuEvolutionGenerations - `n` générations (item `simu-evolution-generations`), aussi vite que possible.
 * @fires simuEvolutionNew - Une nouvelle population, tirée au hasard.
 * @listens simuEvolutionState - L'état (lecture, génération, pas, mesures).
 * @listens simuEvolutionHistory - Les générations terminées : la courbe.
 * @listens simuEvolutionCreature - La créature observée, ou aucune.
 * @listens simuEvolutionValues - Les valeurs du moment de la créature observée (capteurs, neurones, actions).
 * @item {in/out} simu-evolution-* - Les réglages (`EVOLUTION_ITEMS`).
 */
export class SimuEvolutionPanel extends WComponent {
  attach () {
    const device = displayMode === 'phone' ? 'phone' : 'pc'
    const L = EVOLUTION_LIMITS
    const D = L[device]
    const slider = (key, label, [value, min, max], unit = '', step = 1) =>
      `<label class="simu-row"><span>${label}</span><rc-slider data-item="${EVOLUTION_ITEMS[key]}" min="${min}" max="${max}" step="${step}" value="${value}" unit="${unit}" label="${label}"></rc-slider></label>`
    const select = (key, label, value) =>
      `<label class="simu-row"><span>${label}</span><rc-select name="${key}" data-item="${EVOLUTION_ITEMS[key]}" value="${value}"></rc-select></label>`
    this.innerHTML(/* html */ `
      <section>
        <h3>Commandes</h3>
        <div class="simu-buttons">
          <rc-text-button name="play" data-event="simuEvolutionPlay" title="Lance la simulation, en montrant chaque pas"><rc-icon icon="remoteplay"></rc-icon>Lecture</rc-text-button>
          <rc-text-button name="pause" data-event="simuEvolutionPause" title="Arrête la simulation" hidden><rc-icon icon="remotepause"></rc-icon>Pause</rc-text-button>
          <rc-text-button data-event="simuEvolutionStep" title="Un seul pas"><rc-icon icon="remotestepforward"></rc-icon>Pas</rc-text-button>
          <rc-text-button data-event="simuEvolutionGeneration" title="Jusqu'à la fin de la génération, aussi vite que possible"><rc-icon icon="remoteforward"></rc-icon>Génération</rc-text-button>
          <rc-text-button data-event="simuEvolutionNew" title="Une nouvelle population, tirée au hasard"><rc-icon icon="dices"></rc-icon>Nouvelle</rc-text-button>
        </div>
        <div class="sev-generations">
          <rc-text-button data-event="simuEvolutionGenerations" title="Plusieurs générations, aussi vite que possible"><rc-icon icon="remotefastforward"></rc-icon>Générations :</rc-text-button>
          <rc-input type="number" data-item="${EVOLUTION_ITEMS.generations}" min="${L.generations[1]}" max="${L.generations[2]}" placeholder="${L.generations[0]}" label="Nombre de générations"></rc-input>
        </div>
        <p class="simu-note">Un clic sur une créature l'observe (un second clic, ou une autre case, la quitte).</p>
      </section>
      <section>
        <h3>Mesures</h3>
        <div class="simu-line"><span>Génération</span><span name="generation"></span></div>
        <div class="simu-line"><span>Pas</span><span name="step"></span></div>
        <div class="simu-line"><span>Vivantes</span><span name="alive"></span></div>
        <div class="simu-line" name="deaths-line"><span>Mortes pendant la génération</span><span name="deaths"></span></div>
        <div class="simu-line" title="Les survivantes de la génération précédente"><span>Dernière sélection</span><span name="survivors"></span></div>
        <div class="simu-line"><span>Diversité génétique</span><span name="diversity"></span></div>
        <div class="simu-line"><span>Mutations</span><span name="mutations"></span></div>
        <div class="simu-line"><span>Extinctions</span><span name="extinctions"></span></div>
        <div class="simu-line"><span>Pas par seconde</span><span name="speed"></span></div>
      </section>
      <section>
        <h3>Évolution</h3>
        <div class="sev-chart" name="chart"></div>
        <div class="sev-legend"><span style="--sev-dot: var(--sev-green)">survivantes</span><span style="--sev-dot: var(--sev-orange)">diversité</span></div>
      </section>
      <section name="creature" hidden>
        <h3 class="sev-head"><span class="sev-swatch" name="swatch"></span><span name="title"></span></h3>
        <div class="simu-line"><span>Case</span><span name="cell"></span></div>
        <div class="simu-line"><span>État</span><span name="state"></span></div>
        <p class="simu-note" name="inner-state"></p>
        <div class="sev-brain" name="brain"></div>
        <div class="sev-values" name="values"></div>
        <details><summary name="genome-title">Génome</summary><div class="sev-genome" name="genome"></div></details>
      </section>
      <section>
        <h3>Sélection</h3>
        ${select('selection', 'Critère', 'right-half')}
        ${select('barrier', 'Barrières', 'none')}
        <p class="simu-note sev-warning" name="pending" hidden>Les barrières changeront à la génération suivante.</p>
        ${slider('steps', 'Pas / génération', L.steps)}
        ${slider('mutation', 'Mutations', L.mutation, ' ‰')}
      </section>
      <section>
        <h3>Monde</h3>
        <p class="simu-note">Une nouvelle population est tirée quand un de ces réglages change.</p>
        ${slider('width', 'Largeur', D.width)}
        ${slider('height', 'Hauteur', D.height)}
        ${slider('population', 'Population', D.population)}
        ${slider('genes', 'Gènes', L.genes)}
        ${slider('neurons', 'Neurones', L.neurons)}
        <rc-checkbox data-item="${EVOLUTION_ITEMS.kill}" title="Ajoute l'action Kill : une créature peut tuer celle de devant">Attaque (Kill)</rc-checkbox>
        <rc-checkbox data-item="${EVOLUTION_ITEMS.pheromone}" title="Ajoute l'action SG (déposer) et les capteurs Sg, Sfd, Slr (sentir)">Phéromones</rc-checkbox>
      </section>
      <section>
        <h3>Affichage</h3>
        ${select('speed', 'Pas / image', '1')}
        <rc-checkbox name="signals" data-item="${EVOLUTION_ITEMS.signals}" checked title="Les phéromones en violet sur la grille">Montrer les phéromones</rc-checkbox>
      </section>`)
    const q = selector => this.element.querySelector(selector)
    q('rc-select[name="selection"]')._component.options = SELECTIONS.map(s => ({label: s.label, value: s.value, group: s.group}))
    q('rc-select[name="barrier"]')._component.options = BARRIERS.map(b => ({label: b.label, value: b.value}))
    q('rc-select[name="speed"]')._component.options = EVOLUTION_SPEEDS.map(v => ({label: v < 1 ? `1 toutes les ${1 / v} images` : `${v}`, value: `${v}`}))
    this.elPlay = q('[name="play"]')
    this.elPause = q('[name="pause"]')
    this.elDeaths = q('[name="deaths-line"]')
    this.elPending = q('[name="pending"]')
    this.elChart = q('[name="chart"]')
    this.elCreature = q('[name="creature"]')
    this.elSignals = q('[name="signals"]')
    this.fields = Object.fromEntries(['generation', 'step', 'alive', 'deaths', 'survivors', 'diversity', 'mutations',
      'extinctions', 'speed'].map(name => [name, q(`.simu-line [name="${name}"]`)]))
    this.creature = Object.fromEntries(['swatch', 'title', 'cell', 'state', 'inner-state', 'brain', 'values', 'genome',
      'genome-title'].map(name => [name, this.elCreature.querySelector(`[name="${name}"]`)]))
    this.observeItems([EVOLUTION_ITEMS.pheromone])
    this.listen(['simuEvolutionState', 'simuEvolutionHistory', 'simuEvolutionCreature', 'simuEvolutionValues'])
    simuEvolutionController.refresh()
  }

  itemsChanged (items) { this.elSignals.hidden = items[EVOLUTION_ITEMS.pheromone] !== 'yes' }

  simuEvolutionStateDispatched (s) {
    const playing = s.mode !== 'idle'
    this.elPlay.hidden = playing
    this.elPause.hidden = !playing
    const f = this.fields
    f.generation.textContent = s.mode === 'generations' && s.target > s.generation + 1
      ? `${formatNumber(s.generation, {locale: 'fr-FR', decimals: 0})} → ${formatNumber(s.target, {locale: 'fr-FR', decimals: 0})}`
      : formatNumber(s.generation, {locale: 'fr-FR', decimals: 0})
    f.step.textContent = `${formatNumber(s.step, {locale: 'fr-FR', decimals: 0})} / ${formatNumber(s.steps, {locale: 'fr-FR', decimals: 0})}`
    f.alive.textContent = `${formatNumber(s.alive, {locale: 'fr-FR', decimals: 0})} / ${formatNumber(s.population, {locale: 'fr-FR', decimals: 0})}`
    this.elDeaths.hidden = !s.deadly
    f.deaths.textContent = formatNumber(s.deaths, {locale: 'fr-FR', decimals: 0})
    f.survivors.textContent = s.last === null ? '—' : `${formatNumber(s.last.survivors, {locale: 'fr-FR', decimals: 0})} (${formatNumber(s.last.rate * 100, {locale: 'fr-FR', decimals: 0})} %)`
    f.diversity.textContent = formatNumber(s.diversity, {locale: 'fr-FR', decimals: 3})
    f.mutations.textContent = formatNumber(s.mutations, {locale: 'fr-FR', decimals: 0})
    f.extinctions.textContent = formatNumber(s.extinctions, {locale: 'fr-FR', decimals: 0})
    f.speed.textContent = playing ? formatNumber(Math.round(s.speed), {locale: 'fr-FR', decimals: 0}) : '—'
    this.elPending.hidden = s.pendingBarrier === null
  }

  simuEvolutionHistoryDispatched ({history}) { this.elChart.innerHTML = chartSvg(history) }

  simuEvolutionCreatureDispatched ({creature}) {
    this.elCreature.hidden = creature === null
    if (creature === null) { return }
    const e = this.creature
    e.swatch.style.background = creature.color
    e.title.textContent = `Créature n° ${formatNumber(creature.index + 1, {locale: 'fr-FR', decimals: 0})}`
    e.brain.innerHTML = creature.conns.length === 0 ? '<p class="simu-note">Aucune liaison : elle ne fait rien.</p>' : brainSvg(creature)
    e['genome-title'].textContent = `Génome (${creature.genome.length} gènes)`
    e.genome.textContent = creature.genome.join(' ')
  }

  simuEvolutionValuesDispatched (v) {
    const e = this.creature
    e.cell.textContent = `${v.x + 1}, ${v.y + 1}  ${DIRECTION_ARROWS[v.dir]}`
    e.state.textContent = !v.alive ? 'morte' : v.saved ? 'vivante, sauvée pour l\'instant' : 'vivante, pas sauvée pour l\'instant'
    e['inner-state'].textContent = `Réactivité ${formatNumber(v.responsiveness, {locale: 'fr-FR', decimals: 2})} · période ${formatNumber(v.oscPeriod, {locale: 'fr-FR', decimals: 0})} · portée ${formatNumber(v.probe, {locale: 'fr-FR', decimals: 0})}`
    const cell = ([name, value], signed = false) => `<span><b>${name}</b>${signed && value > 0 ? '+' : ''}${formatNumber(value, {locale: 'fr-FR', decimals: 2})}</span>`
    e.values.innerHTML = [...v.sensors.map(s => cell(s)), ...v.neurons.map(n => cell(n, true)), ...v.actions.map(a => cell(a, true))].join('')
  }
}
WComponent.define('simu-evolution-panel', SimuEvolutionPanel)

// l'aide : deux onglets (principe, mode d'emploi) ; les tables des capteurs et des actions viennent du cœur
const table = (rows, title) => `| ${title} | Rôle |\n| --- | --- |\n${rows.map(r => `| **${r.name}** | ${r.label} |`).join('\n')}`

const HELP_PRINCIPLE = `
### D'où vient cette simulation

David R. Miller a publié en 2021 la vidéo « I programmed some creatures. They evolved » et son programme, *biosim4*.
Des créatures très simples, sans aucun comportement programmé, finissent par en avoir un, par la seule sélection
naturelle. Cette simulation en reprend les règles.

### Le monde

Une grille de cases, chacune vide, occupée par une créature ou par une barrière. Une génération dure un nombre fixe de
**pas** ; à chaque pas, chaque créature perçoit son environnement, réfléchit, puis agit (se déplacer d'une case, déposer
des phéromones, tuer sa voisine).

### Le génome et le cerveau

Le **génome** d'une créature est une liste de **gènes** ; chaque gène décrit une liaison de son cerveau : d'où elle part
(un capteur ou un neurone), où elle arrive (un neurone ou une action), et son poids (de -4 à 4). Le cerveau est donc un
petit réseau de neurones : les capteurs (de 0 à 1) alimentent des neurones intermédiaires et des actions ; chaque
neurone fait la somme pondérée de ses entrées, ramenée entre -1 et 1. Les neurones qui ne mènent nulle part sont
retirés. Une action est déclenchée avec une probabilité qui dépend de sa somme et de la réactivité de la créature.

### La sélection

À la fin de la génération, seules les créatures qui remplissent le **critère de sélection** survivent (la zone qui
sauve est teintée de vert sur la grille). La génération suivante a la même taille : chaque créature est l'enfant d'une
survivante tirée au hasard, dont elle reçoit le génome, avec de rares **mutations** (un bit inversé dans un gène). Les
enfants sont placés au hasard. Si personne ne survit (une **extinction**), la population est tirée de nouveau au hasard.

Au début, environ la moitié des créatures se trouvent par chance dans une moitié de la grille. Celles dont le cerveau
les pousse vers la droite y sont plus souvent à la fin : avec le critère « Moitié droite », leurs gènes se répandent
et, en quelques dizaines de générations, presque toutes filent vers la droite dès le premier pas.

### Les critères de sélection

- **Zones** : être dans une zone à la fin (une moitié, un quart, un huitième, une bande, un disque, les coins, contre
  un bord).
- **Disque central, en groupe** : dans le disque central, avec 4 à 7 voisines parmi les 8 cases autour.
- **Par paires** : pas contre un bord, avec une seule voisine, qui n'en a pas d'autre.
- **Près d'une barrière** : à moins d'un huitième de la largeur d'une barrière (à combiner avec des barrières).
- **A touché un bord** : avoir touché un bord à un moment de la génération.
- **Murs radioactifs** : le mur de gauche irradie pendant la première moitié de la génération, celui de droite
  ensuite ; une créature à *d* cases du mur meurt avec une probabilité de 1/*d* à chaque pas (jusqu'à la moitié de la
  largeur). Survivre, c'est fuir au bon moment.

### Les barrières

Des cases infranchissables, d'après biosim4 : un mur vertical (au centre, ou placé au hasard à chaque génération),
cinq blocs en quinconce, un mur horizontal en bas, des îlots placés au hasard à chaque génération, cinq disques en
colonne.

### Les capteurs

${table(SENSORS, 'Capteur')}

Les capteurs de phéromones n'existent qu'avec l'option **Phéromones**.

### Les actions

${table(ACTIONS, 'Action')}

Les actions de déplacement s'additionnent ; la créature avance d'une case dans la direction obtenue si la case est
libre, et se tourne dans cette direction même si elle ne peut pas y aller. **Kill** et **SG** n'existent qu'avec leur
option.
`

const HELP_GUIDE = `
### Les commandes

- **Lecture** / **Pause** : la simulation, pas à pas, au rythme réglé dans **Affichage**.
- **Pas** : un seul pas.
- **Génération** : jusqu'à la fin de la génération, aussi vite que possible.
- **Générations** : le nombre de générations indiqué, aussi vite que possible (la grille reste à jour) ; **Pause**
  l'arrête.
- **Nouvelle** : une nouvelle population, tirée au hasard (les générations repartent de 1).

Quitter la vue arrête la simulation ; elle reprend là où elle en était.

### Les mesures

- **Pas** : les pas faits dans la génération en cours, sur sa durée.
- **Vivantes** : les créatures en vie (moins que la population quand elles peuvent mourir : attaque, radioactivité).
- **Dernière sélection** : les survivantes de la génération précédente (celles qui ont rempli le critère), et leur part.
- **Diversité génétique** : 1 pour des génomes tirés au hasard, 0 quand tous sont identiques ; elle baisse quand la
  sélection agit.
- **Mutations**, **Extinctions** : depuis le début.

### La courbe

La part des survivantes (en vert) et la diversité (en orange), génération après génération.

### Observer une créature

Un clic sur une créature l'entoure (un trait montre sa direction) et affiche :

- sa case, sa direction, son état (sauvée ou non, si la génération finissait maintenant) ;
- sa réactivité, la période de son oscillateur, la portée de ses sondes longues ;
- le schéma de son cerveau : capteurs à gauche, neurones au milieu, actions à droite, liaisons vertes (poids positif) ou
  rouges (négatif), d'autant plus épaisses que le poids est fort ; le survol d'une liaison donne son poids ;
- les valeurs du moment : capteurs, neurones, sommes des actions ;
- son génome, un gène par groupe de huit chiffres hexadécimaux.

Elle n'est plus observée à la fin de la génération (ses enfants sont d'autres créatures).

### Les réglages

- **Sélection** : le critère et les barrières changent tout de suite (les barrières, à la génération suivante si
  elle est commencée) ; le nombre de pas par génération et le taux de mutation (pour mille, par gène et par
  génération) aussi.
- **Monde** : la taille de la grille, la population (au plus la moitié des cases), la longueur du génome, le nombre de
  neurones intermédiaires, les options Attaque et Phéromones : une nouvelle population est tirée quand l'un d'eux
  change.
- **Affichage** : le nombre de pas par image (de 1 toutes les 4 images à 50 par image) ; les phéromones en violet.

### Sur téléphone

La grille est au-dessus du panneau ; la taille et la population sont plus petites (48 × 48 cases et 200 créatures au
plus).
`

const KEYS = [{key: 'F1', action: {event: 'gameHelp'}}]

/**
 * Évolution (chemin `#…/lif`, mode `evolution`) : l'en-tête, la grille et, à sa droite (dessous sur téléphone), le
 * panneau. L'aide (action `gameHelp` de l'en-tête, ou `F1`) : deux onglets, le principe et le mode d'emploi.
 * @listens gameHelp - Ouvre l'aide.
 */
export class SimuEvolution extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="lif" label="Évolution" actions="gameHelp"></view-title>
        <div class="simu-body">
          <simu-evolution-board></simu-evolution-board>
          <simu-evolution-panel class="simu-panel"></simu-evolution-panel>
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
        <rc-dialog class="simu-help-dialog" label="Évolution : aide" closedby="any">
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
WComponent.define('simu-evolution', SimuEvolution)
