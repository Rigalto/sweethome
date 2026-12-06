import {WComponent, WController, css, keyboard, markdownToHtml} from 'ricochet/ricochet.mjs'
import {Random, formatNumber, toInteger} from 'ricochet/ricochet-utils.mjs'
import '/components/view-components/view-shared.mjs'

// Le réseau de neurones (brique 'bra', mode 'brain') : un perceptron multicouche apprend à reconnaître les chiffres de
// 0 à 9 dessinés sur une grille de 5 × 7 pixels. En trois parties :
// 1. le cœur, sans DOM ni bus (testé sous Node) : les chiffres, le réseau (Perceptron), le laboratoire (BrainLab),
//    les réglages lus dans les items (brainSettings) ;
// 2. le contrôleur (SimuBrainController, l'instance simuBrainController) : les événements, l'apprentissage par
//    tranches ;
// 3. la vue (<simu-brain>) et ses sept panneaux, sur quatre colonnes (PC) ou une seule (téléphone) : entrée et sortie,
//    pilotage, tests du résultat, paramètres.

// ////////////////////////////////////////////
// 1. Le cœur
// ////////////////////////////////////////////

export const BRAIN_WIDTH = 5
export const BRAIN_HEIGHT = 7
export const BRAIN_CELLS = BRAIN_WIDTH * BRAIN_HEIGHT

// les dessins des chiffres, ligne par ligne : '#' pixel allumé, '.' pixel éteint
const DRAWINGS = [
  ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  ['....#', '...##', '..#.#', '.#..#', '....#', '....#', '....#'],
  ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  ['.###.', '#...#', '....#', '..##.', '....#', '#...#', '.###.'],
  ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.']
]

/** Les dix chiffres : pour chacun, les 35 pixels (0 ou 1), ligne par ligne. */
export const DIGITS = DRAWINGS.map(lines => [...lines.join('')].map(c => c === '#' ? 1 : 0))

// les exemples de l'apprentissage : chaque chiffre, avec la sortie attendue (1 pour son neurone, 0 pour les autres)
const SAMPLES = DIGITS.map((input, digit) => ({input, output: DIGITS.map((_, k) => k === digit ? 1 : 0)}))

/**
 * Inverse `count` pixels différents, tirés au hasard (au plus les 35).
 * @param {number[]} pixels - La grille, modifiée.
 * @param {number} count - Le nombre de pixels à inverser.
 * @param {Random} random - Le générateur.
 * @returns {number[]} La grille.
 */
export const addNoise = (pixels, count, random) => {
  const indexes = random.shuffle(Array.from({length: pixels.length}, (_, i) => i))
  for (const index of indexes.slice(0, Math.min(count, pixels.length))) { pixels[index] ^= 1 }
  return pixels
}

/** L'indice de la plus grande valeur. */
const argmax = values => values.reduce((best, value, index) => value > values[best] ? index : best, 0)

/**
 * Un perceptron multicouche : des couches de neurones à sigmoïde, entièrement reliées, entraînées par rétropropagation
 * du gradient avec moment (comme le `NeuralNetwork` de brain.js, qu'il remplace).
 *
 * ```javascript
 * const net = new Perceptron([35, 5, 10], new Random(1))
 * net.train(samples, 1000, {errorThresh: 0.005})
 * net.likely(pixels) // l'indice du neurone de sortie le plus actif
 * ```
 */
export class Perceptron {
  /**
   * @param {number[]} sizes - Le nombre de neurones de chaque couche, de l'entrée à la sortie.
   * @param {Random} [random] - Le générateur des poids initiaux (entre -0,2 et 0,2).
   */
  constructor (sizes, random = new Random()) {
    this.sizes = [...sizes]
    const weight = () => random.float(-0.2, 0.2)
    // pour la couche l (à partir de 1) : weights[l - 1][j][i], le poids du neurone i de la couche l - 1 vers le
    // neurone j de la couche l ; biases[l - 1][j] ; changes : la dernière correction, pour le moment
    this.weights = []
    this.biases = []
    this.changes = []
    for (let l = 1; l < sizes.length; l++) {
      this.weights.push(Array.from({length: sizes[l]}, () => Float64Array.from({length: sizes[l - 1]}, weight)))
      this.biases.push(Float64Array.from({length: sizes[l]}, weight))
      this.changes.push(Array.from({length: sizes[l]}, () => new Float64Array(sizes[l - 1])))
    }
    this.outputs = sizes.map(n => new Float64Array(n))
    this.deltas = sizes.map(n => new Float64Array(n))
  }

  // propage l'entrée ; renvoie la couche de sortie (le tableau interne)
  #forward (input) {
    const outputs = this.outputs
    outputs[0].set(input)
    for (let l = 1; l < this.sizes.length; l++) {
      const previous = outputs[l - 1]
      const current = outputs[l]
      const weights = this.weights[l - 1]
      const biases = this.biases[l - 1]
      for (let j = 0; j < current.length; j++) {
        const w = weights[j]
        let sum = biases[j]
        for (let i = 0; i < previous.length; i++) { sum += w[i] * previous[i] }
        current[j] = 1 / (1 + Math.exp(-sum))
      }
    }
    return outputs[outputs.length - 1]
  }

  /**
   * Les sorties du réseau pour une entrée.
   * @param {number[]} input - Les valeurs de la couche d'entrée.
   * @returns {number[]} Les valeurs de la couche de sortie, de 0 à 1.
   */
  run (input) { return Array.from(this.#forward(input)) }

  /**
   * Le neurone de sortie le plus actif.
   * @param {number[]} input - Les valeurs de la couche d'entrée.
   * @returns {number} Son indice.
   */
  likely (input) { return argmax(this.#forward(input)) }

  // un exemple : propagation, rétropropagation, correction des poids ; renvoie l'erreur quadratique moyenne
  #learn (input, target, rate, momentum) {
    const output = this.#forward(input)
    const last = this.sizes.length - 1
    const {outputs, deltas} = this
    let error = 0
    for (let j = 0; j < output.length; j++) {
      const e = target[j] - output[j]
      error += e * e
      deltas[last][j] = e * output[j] * (1 - output[j])
    }
    for (let l = last - 1; l > 0; l--) {
      const next = this.weights[l]
      for (let i = 0; i < this.sizes[l]; i++) {
        let sum = 0
        for (let j = 0; j < this.sizes[l + 1]; j++) { sum += deltas[l + 1][j] * next[j][i] }
        const o = outputs[l][i]
        deltas[l][i] = sum * o * (1 - o)
      }
    }
    for (let l = 1; l <= last; l++) {
      const previous = outputs[l - 1]
      const weights = this.weights[l - 1]
      const changes = this.changes[l - 1]
      const biases = this.biases[l - 1]
      for (let j = 0; j < this.sizes[l]; j++) {
        const delta = deltas[l][j]
        const w = weights[j]
        const c = changes[j]
        for (let i = 0; i < previous.length; i++) {
          const change = rate * delta * previous[i] + momentum * c[i]
          c[i] = change
          w[i] += change
        }
        biases[j] += rate * delta
      }
    }
    return error / output.length
  }

  /**
   * Entraîne le réseau : au plus `count` passages sur tous les exemples, arrêtés dès que l'erreur (moyenne des
   * erreurs quadratiques des exemples, pendant le passage) est sous le seuil.
   * @param {{input: number[], output: number[]}[]} samples - Les exemples.
   * @param {number} count - Le nombre maximum de passages.
   * @param {{learningRate: number, momentum: number, errorThresh: number}} [options] - Le taux d'apprentissage (0,3),
   *   le moment (0,1), le seuil d'erreur (0,005).
   * @returns {{iterations: number, error: number}} Les passages faits et l'erreur du dernier.
   */
  train (samples, count, {learningRate = 0.3, momentum = 0.1, errorThresh = 0.005} = {}) {
    let error = Infinity
    let iterations = 0
    while (iterations < count && error > errorThresh) {
      error = 0
      for (const {input, output} of samples) { error += this.#learn(input, output, learningRate, momentum) }
      error /= samples.length
      iterations += 1
    }
    return {iterations, error}
  }
}

/** Les items des réglages. */
export const BRAIN_ITEMS = {
  noise: 'simu-brain-noise', // les pixels inversés par « Aléa » et par le test de stabilité
  iterations: 'simu-brain-iterations', // le nombre maximum de passages de l'apprentissage
  error: 'simu-brain-error', // l'erreur visée, en parties par million
  layers: 'simu-brain-layers', // le nombre de couches cachées
  neurons1: 'simu-brain-neurons-1', // les neurones de chaque couche cachée
  neurons2: 'simu-brain-neurons-2',
  neurons3: 'simu-brain-neurons-3',
  stabilityTests: 'simu-brain-stability-tests', // les tirages du test de stabilité (pour chaque chiffre)
  spreadTests: 'simu-brain-spread-tests' // les pas du test de répartition
}

/** Pour chaque réglage : la valeur par défaut, le minimum, le maximum. */
export const BRAIN_LIMITS = {
  noise: [3, 1, BRAIN_CELLS],
  iterations: [20000, 100, 100000],
  error: [5000, 1, 100000],
  layers: [1, 1, 3],
  neurons1: [3, 3, 30],
  neurons2: [5, 3, 30],
  neurons3: [3, 3, 30],
  stabilityTests: [500, 100, 10000],
  spreadTests: [500, 100, 10000]
}

/**
 * Les réglages, lus dans les valeurs des items (des textes) : un entier, borné ; la valeur par défaut quand l'item
 * est vide ou n'est pas un nombre.
 * @param {Object<string, string>} items - Les valeurs des items `BRAIN_ITEMS`.
 * @returns {{noise: number, iterations: number, errorThresh: number, hidden: number[], stabilityTests: number,
 *   spreadTests: number}} Les réglages (`errorThresh` : de 0 à 1 ; `hidden` : les neurones des couches cachées).
 */
export const brainSettings = (items = {}) => {
  const value = {}
  for (const [key, [fallback, min, max]] of Object.entries(BRAIN_LIMITS)) {
    value[key] = toInteger(items[BRAIN_ITEMS[key]], {fallback, min, max})
  }
  return {
    noise: value.noise,
    iterations: value.iterations,
    errorThresh: value.error / 1e6,
    hidden: [value.neurons1, value.neurons2, value.neurons3].slice(0, value.layers),
    stabilityTests: value.stabilityTests,
    spreadTests: value.spreadTests
  }
}

/**
 * Le laboratoire : la grille d'entrée, le réseau, son apprentissage et ses tests ; sans DOM ni bus.
 *
 * | Propriété | Contenu |
 * | --- | --- |
 * | `pixels` | la grille d'entrée (35 valeurs, 0 ou 1) |
 * | `target` | le dernier chiffre posé sur la grille (`null` : aucun) |
 * | `network` | le réseau (`null` : pas encore d'apprentissage) |
 * | `training` | `{sizes, iterations, max, error, errorThresh, state}` ; `state` : `running`, `reached` (erreur atteinte), `limit` (passages épuisés), `stopped` |
 * | `stability` | `{rate, digits, tests, noise}` : le pourcentage de bonnes réponses, en tout et pour chaque chiffre |
 * | `spread` | `{counts, tests}` : le nombre de réponses de chaque chiffre |
 */
export class BrainLab {
  /**
   * @param {number|string} [seed] - La graine du hasard (par défaut, tirée par le navigateur).
   */
  constructor (seed) {
    this.random = new Random(seed)
    this.pixels = new Array(BRAIN_CELLS).fill(0)
    this.target = null
    this.network = null
    this.training = null
    this.stability = null
    this.spread = null
  }

  /** Pose un chiffre sur la grille. */
  setDigit (digit) {
    this.pixels = [...DIGITS[digit]]
    this.target = digit
  }

  /** Inverse un pixel. */
  invert (index) { this.pixels[index] ^= 1 }

  /** Inverse `count` pixels tirés au hasard. */
  noise (count) { addNoise(this.pixels, count, this.random) }

  /** La grille n'est plus le chiffre posé. */
  get modified () { return this.target !== null && this.pixels.some((p, i) => p !== DIGITS[this.target][i]) }

  /** L'apprentissage est en cours. */
  get running () { return this.training?.state === 'running' }

  /** Un réseau existe et n'est pas en cours d'apprentissage : il peut répondre et être testé. */
  get ready () { return this.network !== null && !this.running }

  /**
   * Crée un nouveau réseau et prépare son apprentissage (fait par `trainChunk()`) ; les résultats des tests sont
   * effacés.
   * @param {{hidden: number[], iterations: number, errorThresh: number}} settings - Les réglages.
   */
  startTraining ({hidden, iterations, errorThresh}) {
    const sizes = [BRAIN_CELLS, ...hidden, DIGITS.length]
    this.network = new Perceptron(sizes, this.random)
    this.training = {sizes, iterations: 0, max: iterations, error: null, errorThresh, state: 'running'}
    this.stability = null
    this.spread = null
  }

  /**
   * Poursuit l'apprentissage de `count` passages au plus.
   * @param {number} count - Le nombre de passages.
   * @returns {boolean} L'apprentissage continue.
   */
  trainChunk (count) {
    const training = this.training
    if (!this.running) { return false }
    const {iterations, error} = this.network.train(SAMPLES, Math.min(count, training.max - training.iterations),
      {errorThresh: training.errorThresh})
    training.iterations += iterations
    training.error = error
    if (error <= training.errorThresh) {
      training.state = 'reached'
    } else if (training.iterations >= training.max) {
      training.state = 'limit'
    }
    return this.running
  }

  /** Arrête l'apprentissage : le réseau garde ce qu'il a appris. */
  stop () {
    if (this.running) { this.training.state = 'stopped' }
  }

  /** Les sorties du réseau pour la grille (`null` sans réseau). */
  outputs () { return this.network === null ? null : this.network.run(this.pixels) }

  /** Le chiffre reconnu sur la grille (`null` sans réseau). */
  recognized () { return this.network === null ? null : this.network.likely(this.pixels) }

  /**
   * Le test de stabilité : chaque chiffre, perturbé de `noise` pixels, `tests` fois ; le pourcentage de bonnes réponses.
   * @param {number} tests - Le nombre de tirages pour chaque chiffre.
   * @param {number} noise - Le nombre de pixels inversés.
   * @returns {{rate: number, digits: number[], tests: number, noise: number}|null} Le résultat (`null` sans réseau).
   */
  testStability (tests, noise) {
    if (this.network === null) { return null }
    const digits = DIGITS.map((figure, digit) => {
      let ok = 0
      for (let k = 0; k < tests; k++) {
        if (this.network.likely(addNoise([...figure], noise, this.random)) === digit) { ok += 1 }
      }
      return 100 * ok / tests
    })
    this.stability = {rate: digits.reduce((a, b) => a + b, 0) / digits.length, digits, tests, noise}
    return this.stability
  }

  /**
   * Le test de répartition : une grille tirée au hasard, dont un pixel est inversé à chaque pas ; le nombre de fois
   * où chaque chiffre est reconnu. Un réseau qui ne privilégie aucun chiffre répond chacun à peu près autant.
   * @param {number} tests - Le nombre de pas.
   * @returns {{counts: number[], tests: number}|null} Le résultat (`null` sans réseau).
   */
  testSpread (tests) {
    if (this.network === null) { return null }
    const grid = Array.from({length: BRAIN_CELLS}, () => this.random.bool() ? 1 : 0)
    const counts = new Array(DIGITS.length).fill(0)
    for (let k = 0; k < tests; k++) {
      counts[this.network.likely(grid)] += 1
      grid[this.random.int(BRAIN_CELLS - 1)] ^= 1
    }
    this.spread = {counts, tests}
    return this.spread
  }
}

// ////////////////////////////////////////////
// 2. Le contrôleur
// ////////////////////////////////////////////

const CHUNK_TIME = 25 // la durée d'une tranche d'apprentissage, en millisecondes
const CHUNK_PASSES = 20 // les passages entre deux lectures de l'horloge
const PROGRESS_DELAY = 100 // l'intervalle minimum entre deux annonces de la progression, en millisecondes

/**
 * Le contrôleur du réseau de neurones : il garde le laboratoire (`lab`) et les réglages (`settings`, lus dans les
 * items). Créé à l'import du module (`simuBrainController`) : le réseau survit quand on quitte la vue.
 *
 * L'apprentissage avance par tranches de 25 ms, l'interface reste fluide ; la progression est annoncée au plus dix
 * fois par seconde.
 *
 * | Événement reçu | Effet |
 * | --- | --- |
 * | `simuBrainDigit {digit}` | pose le chiffre sur la grille |
 * | `simuBrainInvert {index}` | inverse un pixel |
 * | `simuBrainNoise` | inverse des pixels au hasard (item `simu-brain-noise`) |
 * | `simuBrainTrain` | crée un réseau et lance son apprentissage |
 * | `simuBrainStop` | arrête l'apprentissage |
 * | `simuBrainStability` | lance le test de stabilité |
 * | `simuBrainSpread` | lance le test de répartition |
 *
 * @fires simuBrainGrid - La grille, ou la réponse du réseau, a changé.
 * @fires simuBrainTraining - L'apprentissage a commencé, avancé ou fini.
 * @fires simuBrainTested - Un test a donné son résultat (`lab.stability`, `lab.spread`).
 */
export class SimuBrainController extends WController {
  constructor () {
    super()
    this.lab = new BrainLab()
    this.settings = brainSettings()
    this.timer = null
    this.announced = 0 // l'heure de la dernière annonce de la progression
    this.listen(['simuBrainDigit', 'simuBrainInvert', 'simuBrainNoise', 'simuBrainTrain', 'simuBrainStop',
      'simuBrainStability', 'simuBrainSpread'])
    this.observeItems(Object.values(BRAIN_ITEMS))
  }

  itemsChanged (items) { this.settings = brainSettings(items) }

  simuBrainDigitDispatched ({digit}) {
    this.lab.setDigit(Number(digit))
    this.emit('simuBrainGrid', {})
  }

  simuBrainInvertDispatched ({index}) {
    this.lab.invert(Number(index))
    this.emit('simuBrainGrid', {})
  }

  simuBrainNoiseDispatched () {
    this.lab.noise(this.settings.noise)
    this.emit('simuBrainGrid', {})
  }

  simuBrainTrainDispatched () {
    if (this.lab.running) { return }
    this.lab.startTraining(this.settings)
    this.emit('simuBrainTraining', {})
    this.emit('simuBrainTested', {})
    this.emit('simuBrainGrid', {})
    this.announced = performance.now()
    this.#chunk()
  }

  simuBrainStopDispatched () {
    if (!this.lab.running) { return }
    clearTimeout(this.timer)
    this.lab.stop()
    this.#finished()
  }

  simuBrainStabilityDispatched () {
    if (!this.lab.ready) { return }
    this.lab.testStability(this.settings.stabilityTests, this.settings.noise)
    this.emit('simuBrainTested', {})
  }

  simuBrainSpreadDispatched () {
    if (!this.lab.ready) { return }
    this.lab.testSpread(this.settings.spreadTests)
    this.emit('simuBrainTested', {})
  }

  // une tranche d'apprentissage, puis la suivante après la main rendue au navigateur
  #chunk () {
    const end = performance.now() + CHUNK_TIME
    let running = true
    while (running && performance.now() < end) { running = this.lab.trainChunk(CHUNK_PASSES) }
    if (!running) {
      this.#finished()
      return
    }
    const now = performance.now()
    if (now - this.announced >= PROGRESS_DELAY) {
      this.announced = now
      this.emit('simuBrainTraining', {})
    }
    this.timer = setTimeout(() => this.#chunk(), 0)
  }

  #finished () {
    this.timer = null
    this.emit('simuBrainTraining', {})
    this.emit('simuBrainGrid', {})
  }
}
export const simuBrainController = new SimuBrainController()

// ////////////////////////////////////////////
// 3. La vue
// ////////////////////////////////////////////

// des barres horizontales, une par chiffre : le chiffre, la barre (largeur : valeur / max), le texte de la valeur ;
// 'best' : le chiffre mis en avant
const barsHtml = (values, max, text, best = null) => values.map((value, digit) => {
  const width = max > 0 ? Math.max(0, Math.min(100, 100 * value / max)) : 0
  return `<span class="sb-bar-label">${digit}</span>` +
    `<span class="sb-bar"${digit === best ? ' best' : ''}><span style="width: ${width.toFixed(1)}%"></span></span>` +
    `<span class="sb-bar-value">${text(value)}</span>`
}).join('')

css(/* css */ `
simu-brain { display: block; }
simu-brain [hidden] { display: none !important; }
simu-brain .sb-body { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); align-items: start; gap: .8rem;
  padding: .8rem;
  background: light-dark(oklch(99.5% .006 var(--rc-hue)), oklch(17% .02 var(--rc-hue))); } /* plus clair que les panneaux (plus sombre la nuit) */
simu-brain .sb-column { display: flex; flex-direction: column; gap: .8rem; min-width: 0; }
[display-mode="phone"] simu-brain .sb-body { grid-template-columns: minmax(0, 1fr); padding: .5rem .3rem; gap: .6rem; }
[display-mode="phone"] simu-brain .sb-column { gap: .6rem; }

simu-brain .sb-panel { display: flex; flex-direction: column; gap: .5rem; padding: .6rem .8rem; border-radius: .6rem;
  border: 1px solid var(--rc-border); background: var(--rc-surface); box-shadow: var(--rc-elevation-1); }
simu-brain .sb-panel > h3 { margin: 0; font-size: 1rem; font-weight: 600; color: var(--rc-text-strong); }
simu-brain .sb-line { display: flex; align-items: baseline; justify-content: space-between; gap: .5rem; }
simu-brain .sb-line > :first-child, simu-brain .sb-field > span, simu-brain .sb-muted { color: var(--rc-text-muted); }
simu-brain .sb-line > :last-child { font-variant-numeric: tabular-nums; text-align: right; }
simu-brain .sb-field { display: flex; flex-direction: column; gap: .2rem; }
simu-brain .sb-big { font-size: 2.4rem; font-weight: 700; line-height: 1; color: var(--rc-text-strong); }
simu-brain rc-text-button { align-self: center; }

/* la grille : un bouton par pixel */
simu-brain-grid .sb-grid { display: grid; grid-template-columns: repeat(${BRAIN_WIDTH}, 1.9rem);
  grid-auto-rows: 1.9rem; gap: 3px; justify-content: center; }
simu-brain-grid .sb-grid > button { all: unset; box-sizing: border-box; cursor: pointer; border-radius: 3px;
  border: 1px solid var(--rc-border); background: var(--rc-surface-raised); }
simu-brain-grid .sb-grid > button[on] { background: var(--rc-text-strong); border-color: var(--rc-text-strong); }
@media (hover: hover) { simu-brain-grid .sb-grid > button:hover { outline: 2px solid var(--rc-focus); } }

/* le clavier : 7 8 9 / 4 5 6 / 1 2 3 / 0 Aléa */
simu-brain-keyboard .sb-keys { display: grid; grid-template-columns: repeat(3, 3rem); gap: .4rem; justify-content: center; }
simu-brain-keyboard .sb-keys > rc-text-button { align-self: stretch; }
simu-brain-keyboard .sb-keys > [name="noise"] { grid-column: span 2; }

/* le résultat */
simu-brain-result .sb-answer { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }

/* l'apprentissage : la progression */
simu-brain-training progress { width: 100%; accent-color: var(--rc-accent); }
simu-brain-training .sb-state[state="reached"] { color: var(--rc-success); }
simu-brain-training .sb-state[state="limit"], simu-brain-training .sb-state[state="stopped"] { color: var(--rc-warning); }

/* les barres : chiffre, barre, valeur */
simu-brain .sb-bars { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: .15rem .5rem;
  font-variant-numeric: tabular-nums; font-size: .85rem; }
simu-brain .sb-bar-label { color: var(--rc-text-muted); }
simu-brain .sb-bar { height: .7rem; border-radius: .35rem; background: var(--rc-surface-raised); overflow: hidden; }
simu-brain .sb-bar > span { display: block; height: 100%; border-radius: .35rem; background: var(--rc-info); }
simu-brain .sb-bar[best] > span { background: var(--rc-success); }
simu-brain .sb-bar-value { text-align: right; min-width: 3.2rem; }

/* les paramètres */
simu-brain-param fieldset { display: flex; flex-direction: column; gap: .4rem; margin: 0; padding: .4rem .6rem .6rem;
  border: 1px solid var(--rc-border); border-radius: .4rem; }
simu-brain-param legend { padding: 0 .3rem; color: var(--rc-text-muted); }

/* l'aide */
#simu-brain-help > dialog { width: min(48rem, calc(100vw - 2rem)); }
#simu-brain-help .sb-help { max-height: min(32rem, 70vh); overflow-y: auto; padding: 0 .3rem; line-height: 1.45; }
#simu-brain-help .sb-help h3 { margin: 1rem 0 .4rem; font-size: 1.05em; text-decoration: none; color: var(--rc-text-strong); }
#simu-brain-help .sb-help :is(p, ul, ol) { margin: .4rem 0; }
#simu-brain-help .sb-help table { border-collapse: collapse; margin: .4rem 0; }
#simu-brain-help .sb-help :is(th, td) { padding: .25rem .6rem; border-bottom: 1px solid var(--rc-border); text-align: left;
  vertical-align: top; }
#simu-brain-help .sb-help td:first-child { white-space: nowrap; }
[display-mode="phone"] #simu-brain-help .sb-help td:first-child { white-space: normal; }
`)

// l'aide : trois onglets (principe, mode d'emploi, paramètres)
const HELP_PRINCIPLE = `
### Un neurone

Un neurone reçoit des valeurs, multiplie chacune par un **poids**, ajoute un **biais** et fait passer la somme dans
une fonction en S (la sigmoïde) : sa sortie est un nombre entre 0 et 1. Un poids positif pousse la sortie vers 1, un
poids négatif vers 0.

### Le réseau

Les neurones sont rangés en couches ; chaque neurone d'une couche reçoit les sorties de tous les neurones de la couche
précédente.

- **L'entrée** : 35 valeurs, une par pixel de la grille de 5 × 7 (1 allumé, 0 éteint).
- **Les couches cachées** : de une à trois, de 3 à 30 neurones chacune (les paramètres).
- **La sortie** : 10 neurones, un par chiffre de 0 à 9.

Tout ce que le réseau « sait » tient dans ses poids et ses biais.

### Le jeu de chiffres

Le réseau apprend dix dessins seulement : les chiffres de 0 à 9, tels que le clavier les pose sur la grille. Pour
chacun, la réponse attendue est 1 sur le neurone du chiffre et 0 sur les neuf autres.

### L'apprentissage

Les poids sont d'abord tirés au hasard. Puis le réseau voit les dix chiffres, l'un après l'autre (un **passage**) :
pour chacun, l'écart entre ses sorties et la réponse attendue donne une **erreur**, et la **rétropropagation** corrige
un peu chaque poids dans le sens qui réduit cette erreur, de la sortie vers l'entrée. Les passages se répètent jusqu'à
ce que l'erreur moyenne descende sous l'erreur visée, ou que le nombre maximum de passages soit atteint.

### L'utilisation

Après l'apprentissage, les poids ne bougent plus. Pour n'importe quelle grille, le réseau calcule ses dix sorties ; le
chiffre **reconnu** est celui du neurone le plus actif.

Le réseau n'a jamais vu de chiffre abîmé : l'intérêt est de voir comment il réagit à une grille qu'il ne connaît pas,
un chiffre perturbé (stabilité) ou une grille sans rapport avec les chiffres (répartition).

Comme les poids de départ sont tirés au hasard, deux apprentissages avec les mêmes paramètres donnent deux réseaux
différents, et des résultats différents aux tests.
`

const HELP_GUIDE = `
### Apprendre

**Apprendre** crée un nouveau réseau, d'après les paramètres, et le fait apprendre. Le panneau montre l'état, la
progression, le nombre de passages, l'erreur (et l'erreur visée) et les couches du réseau (35 → … → 10).
**Arrêter** interrompt l'apprentissage : le réseau garde ce qu'il a appris et peut être utilisé et testé.

| État | Signification |
| --- | --- |
| Terminé : erreur atteinte | l'erreur est sous l'erreur visée : le réseau a appris les dix chiffres |
| Terminé : nombre maximum de passages | l'erreur visée n'est pas atteinte : le réseau est peut-être trop petit, ou il lui faut plus de passages |
| Arrêté | interrompu par le bouton Arrêter |

### Voir le résultat

Un chiffre du clavier pose son dessin sur la grille. Le panneau **Résultat** montre la cible (le chiffre posé), le
chiffre reconnu et les dix sorties du réseau, en barres ; la barre verte est celle du chiffre reconnu.

Sur un chiffre appris, un réseau bien entraîné donne une barre proche de 1 et neuf barres proches de 0. Plusieurs
barres hautes : le réseau hésite entre ces chiffres.

### Perturber l'entrée

Un clic sur un pixel l'allume ou l'éteint ; **Aléa** inverse au hasard le nombre de pixels choisi dans les paramètres
(Perturbation). La cible devient « modifié ». En perturbant peu à peu un chiffre, on voit les sorties glisser : quel
chiffre prend le relais, et à partir de combien de pixels (par exemple le 8 vers le 0 ou le 9).

### Le test de stabilité

Il mesure la **robustesse** du réseau. Chaque chiffre est perturbé (autant de pixels différents que la Perturbation)
autant de fois que les **Tirages par chiffre** ; le résultat est le pourcentage de bonnes réponses, en tout et pour
chaque chiffre.

- Plus de tirages : un pourcentage plus précis (moins de variations d'un test à l'autre), un test plus long.
- Plus de pixels perturbés : un test plus difficile. Au-delà de 8 à 10 pixels sur 35, le dessin est trop abîmé pour
  que même un humain le reconnaisse à coup sûr.
- Un chiffre nettement plus faible que les autres ressemble trop à un autre chiffre pour ce réseau ; la grille, en
  perturbant ce chiffre à la main, montre lequel.

### Le test de répartition

Il mesure ce que le réseau « voit » dans une grille qui n'est **aucun chiffre**. Il part d'une grille tirée au hasard,
change un pixel à chaque pas (le **Nombre de pas**) et compte le chiffre reconnu à chaque pas.

- Une répartition assez égale (autour de 10 % chacun) : le réseau ne privilégie aucun chiffre.
- Une barre dominante : ce chiffre est la réponse « par défaut » du réseau devant l'inconnu.
- Plus de pas : des pourcentages plus stables. Les pas se suivent (un pixel à la fois) : un petit nombre de pas
  explore une seule région des grilles possibles.

Les deux tests attendent la fin de l'apprentissage ; un nouvel apprentissage efface leurs résultats.
`

const HELP_PARAMS = `
Les paramètres de l'apprentissage et de la structure servent au **prochain** apprentissage. Un champ vide prend la
valeur par défaut (affichée en grisé).

### Pixels inversés (3, de 1 à 35)

Les pixels changés par **Aléa** et par le **test de stabilité**.

- **Plus** : un test plus exigeant, qui sépare mieux les bons réseaux des moins bons ; trop haut, presque tout échoue.
- **Moins** : un test facile, où tous les réseaux se ressemblent.

### Nombre maximum de passages (20 000)

La limite de l'apprentissage, s'il n'atteint pas l'erreur visée.

- **Plus** : laisse le temps à un réseau lent d'atteindre l'erreur visée ; un apprentissage qui n'y arrive pas dure
  plus longtemps.
- **Moins** : un apprentissage plus court, qui peut s'arrêter avant l'erreur visée.

### Erreur visée (5 000 parties par million, soit 0,005)

L'erreur moyenne qui termine l'apprentissage.

- **Plus** : un apprentissage plus court, des sorties moins tranchées (barres moins proches de 0 et de 1).
- **Moins** : des sorties plus nettes, un apprentissage plus long ; passé un certain point, les tests ne s'améliorent
  presque plus.

### Nombre de couches cachées (1, de 1 à 3)

La profondeur du réseau.

- **Plus** : plus de combinaisons possibles, mais un apprentissage plus difficile : la correction des poids
  s'affaiblit en traversant les couches, et l'erreur visée peut ne pas être atteinte.
- **Moins** : un réseau plus simple, qui apprend vite ; une couche suffit pour dix chiffres.

### Neurones des couches 1 à 3 (3, 5 et 3, de 3 à 30)

La largeur de chaque couche cachée (seules les couches utilisées sont affichées).

- **Plus** : plus de capacité ; en général un réseau plus robuste au test de stabilité, mais chaque passage est plus
  long.
- **Moins** : plus rapide, mais une couche étroite est un goulot : avec 3 neurones pour distinguer 10 chiffres, le
  réseau est fragile.

### Quelques essais

- Une couche de 3 neurones, puis de 10 : comparer le test de stabilité (3 pixels perturbés).
- Trois couches de 3, 5 et 3 neurones : l'erreur visée peut rester hors d'atteinte.
- Le même réglage plusieurs fois : le hasard des poids de départ fait varier les tests ; pour comparer deux réglages,
  mieux vaut faire plusieurs apprentissages.
`

// la touche de la vue : l'aide (l'action 'gameHelp' de l'en-tête fait de même)
const KEYS = [{key: 'F1', action: {event: 'gameHelp'}}]

/**
 * Le réseau de neurones (chemin `#…/bra`, mode `brain`) : l'en-tête et les sept panneaux, sur quatre colonnes
 * (une seule sur téléphone) : la grille et le clavier ; le résultat et l'apprentissage ; les tests de stabilité et
 * de répartition ; les paramètres.
 *
 * L'aide (action `gameHelp` de l'en-tête, ou `F1`) : une fenêtre modale (`rc-dialog`) à trois onglets, le principe,
 * le mode d'emploi et les paramètres, remplie à sa première ouverture.
 * @listens gameHelp - Ouvre l'aide.
 */
export class SimuBrain extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="bra" label="Réseau de neurones" actions="gameHelp"></view-title>
        <div class="sb-body">
          <div class="sb-column"><simu-brain-grid></simu-brain-grid><simu-brain-keyboard></simu-brain-keyboard></div>
          <div class="sb-column"><simu-brain-result></simu-brain-result><simu-brain-training></simu-brain-training></div>
          <div class="sb-column"><simu-brain-stability></simu-brain-stability><simu-brain-spread></simu-brain-spread></div>
          <div class="sb-column"><simu-brain-param></simu-brain-param></div>
        </div>
      </div>`)
    this.elHelp = null
    this.listen('gameHelp')
    keyboard.setViewKeys(KEYS, this)
  }

  gameHelpDispatched () {
    if (this.elHelp === null) {
      const tab = (value, label, icon, text) => `<rc-tab value="${value}" label="${label}" icon="${icon}"><div class="sb-help">${markdownToHtml(text)}</div></rc-tab>`
      const help = document.createElement('div')
      this.elementInnerHTML(help, /* html */ `
        <rc-dialog id="simu-brain-help" label="Réseau de neurones : aide" closedby="any">
          <rc-tabs>
            ${tab('principle', 'Principe', 'graduationcap', HELP_PRINCIPLE)}
            ${tab('guide', "Mode d'emploi", 'bookopen', HELP_GUIDE)}
            ${tab('params', 'Paramètres', 'slidersh', HELP_PARAMS)}
          </rc-tabs>
          <footer><rc-text-button data-close="ok" default>Fermer</rc-text-button></footer>
        </rc-dialog>`)
      this.elHelp = help.firstElementChild
      this.element.append(this.elHelp)
    }
    this.elHelp.setAttribute('open', '')
  }
}
WComponent.define('simu-brain', SimuBrain)

/**
 * La grille d'entrée : un clic sur un pixel l'inverse.
 * @fires simuBrainInvert - `{index}` : le pixel cliqué.
 * @listens simuBrainGrid - La grille a changé.
 */
export class SimuBrainGrid extends WComponent {
  attach () {
    const buttons = Array.from({length: BRAIN_CELLS}, (_, index) =>
      `<button type="button" data-event="simuBrainInvert" data-param='{"index": ${index}}' aria-label="Pixel ${index + 1}"></button>`).join('')
    this.innerHTML(/* html */ `
      <section class="sb-panel">
        <h3>Entrée</h3>
        <div class="sb-grid">${buttons}</div>
      </section>`)
    this.elCells = [...this.element.querySelectorAll('.sb-grid > button')]
    this.listen('simuBrainGrid')
    this.simuBrainGridDispatched()
  }

  simuBrainGridDispatched () {
    const pixels = simuBrainController.lab.pixels
    this.elCells.forEach((cell, index) => cell.toggleAttribute('on', pixels[index] === 1))
  }
}
WComponent.define('simu-brain-grid', SimuBrainGrid)

/**
 * Le clavier : un chiffre pose son dessin sur la grille ; « Aléa » inverse quelques pixels au hasard.
 * @fires simuBrainDigit - `{digit}`.
 * @fires simuBrainNoise - Inverse des pixels au hasard (item `simu-brain-noise`).
 * @item {in} simu-brain-noise - Le nombre de pixels inversés (dans le titre du bouton).
 */
export class SimuBrainKeyboard extends WComponent {
  attach () {
    const keys = [7, 8, 9, 4, 5, 6, 1, 2, 3, 0].map(digit =>
      `<rc-text-button data-event="simuBrainDigit" data-param='{"digit": ${digit}}' title="Pose le chiffre ${digit} sur la grille">${digit}</rc-text-button>`).join('')
    this.innerHTML(/* html */ `
      <section class="sb-panel">
        <h3>Chiffres</h3>
        <div class="sb-keys">${keys}<rc-text-button name="noise" data-event="simuBrainNoise">Aléa</rc-text-button></div>
      </section>`)
    this.elNoise = this.element.querySelector('[name="noise"]')
    this.observeItems([BRAIN_ITEMS.noise])
  }

  itemsChanged (items) {
    const noise = brainSettings(items).noise
    this.elNoise.title = `Inverse ${noise} pixel${noise > 1 ? 's' : ''} au hasard`
  }
}
WComponent.define('simu-brain-keyboard', SimuBrainKeyboard)

/**
 * Le résultat : le chiffre posé (la cible), le chiffre reconnu par le réseau et les dix sorties du réseau.
 * @listens simuBrainGrid - La grille, ou le réseau, a changé.
 */
export class SimuBrainResult extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <section class="sb-panel">
        <h3>Résultat</h3>
        <div class="sb-answer">
          <div class="sb-field"><span>Cible</span><strong name="target"></strong></div>
          <div class="sb-field"><span>Reconnu</span><span class="sb-big" name="recognized"></span></div>
        </div>
        <div class="sb-bars" name="outputs"></div>
      </section>`)
    this.elTarget = this.element.querySelector('[name="target"]')
    this.elRecognized = this.element.querySelector('[name="recognized"]')
    this.elOutputs = this.element.querySelector('[name="outputs"]')
    this.listen('simuBrainGrid')
    this.simuBrainGridDispatched()
  }

  simuBrainGridDispatched () {
    const lab = simuBrainController.lab
    this.elTarget.textContent = lab.target === null ? '—' : `${lab.target}${lab.modified ? ' (modifié)' : ''}`
    const outputs = lab.running ? null : lab.outputs()
    if (outputs === null) {
      this.elRecognized.textContent = '—'
      this.elOutputs.innerHTML = `<span class="sb-muted" style="grid-column: 1 / -1">${lab.running ? 'Apprentissage en cours…' : 'Le réseau n\'a pas encore appris.'}</span>`
      return
    }
    const best = lab.recognized()
    this.elRecognized.textContent = best
    this.elOutputs.innerHTML = barsHtml(outputs, 1, value => formatNumber(value, {locale: 'fr-FR', decimals: 3}), best)
  }
}
WComponent.define('simu-brain-result', SimuBrainResult)

const TRAINING_STATES = {
  running: 'En cours…',
  reached: 'Terminé : erreur atteinte',
  limit: 'Terminé : nombre maximum de passages',
  stopped: 'Arrêté'
}

/**
 * L'apprentissage : le bouton qui crée le réseau et le fait apprendre (ou l'arrête), la progression, l'erreur et la
 * structure du réseau.
 * @fires simuBrainTrain - Crée un réseau et lance son apprentissage.
 * @fires simuBrainStop - Arrête l'apprentissage.
 * @listens simuBrainTraining - L'apprentissage a commencé, avancé ou fini.
 */
export class SimuBrainTraining extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <section class="sb-panel">
        <h3>Apprentissage</h3>
        <div class="sb-line"><span>État</span><span class="sb-state" name="state"></span></div>
        <progress max="1" value="0"></progress>
        <div class="sb-line"><span>Passages</span><span name="iterations"></span></div>
        <div class="sb-line"><span>Erreur</span><span name="error"></span></div>
        <div class="sb-line"><span>Couches</span><span name="sizes"></span></div>
        <rc-text-button name="train" data-event="simuBrainTrain" title="Crée un nouveau réseau, d'après les paramètres, et le fait apprendre">Apprendre</rc-text-button>
        <rc-text-button name="stop" data-event="simuBrainStop" title="Arrête l'apprentissage : le réseau garde ce qu'il a appris" hidden>Arrêter</rc-text-button>
      </section>`)
    const element = this.element
    this.elState = element.querySelector('[name="state"]')
    this.elProgress = element.querySelector('progress')
    this.elIterations = element.querySelector('[name="iterations"]')
    this.elError = element.querySelector('[name="error"]')
    this.elSizes = element.querySelector('[name="sizes"]')
    this.elTrain = element.querySelector('[name="train"]')
    this.elStop = element.querySelector('[name="stop"]')
    this.listen('simuBrainTraining')
    this.simuBrainTrainingDispatched()
  }

  simuBrainTrainingDispatched () {
    const lab = simuBrainController.lab
    const training = lab.training
    this.elTrain.hidden = lab.running
    this.elStop.hidden = !lab.running
    if (training === null) {
      this.elState.textContent = 'Pas encore de réseau'
      this.elState.removeAttribute('state')
      this.elProgress.value = 0
      this.elIterations.textContent = '—'
      this.elError.textContent = '—'
      this.elSizes.textContent = '—'
      return
    }
    this.elState.textContent = TRAINING_STATES[training.state]
    this.elState.setAttribute('state', training.state)
    this.elProgress.value = training.state === 'reached' ? 1 : training.iterations / training.max
    this.elIterations.textContent = `${formatNumber(training.iterations, {locale: 'fr-FR', decimals: 0})} / ${formatNumber(training.max, {locale: 'fr-FR', decimals: 0})}`
    this.elError.textContent = training.error === null ? '—' : `${formatNumber(training.error, {locale: 'fr-FR', decimals: 6})} (visée ${formatNumber(training.errorThresh, {locale: 'fr-FR', decimals: 6})})`
    this.elSizes.textContent = training.sizes.join(' → ')
    this.elSizes.title = 'Entrée, couches cachées, sortie'
  }
}
WComponent.define('simu-brain-training', SimuBrainTraining)

/**
 * Le test de stabilité : chaque chiffre est perturbé au hasard, plusieurs fois ; le pourcentage de bonnes réponses,
 * en tout et pour chaque chiffre.
 * @fires simuBrainStability - Lance le test de stabilité.
 * @listens simuBrainTraining - Le test n'est possible qu'avec un réseau qui n'apprend pas.
 * @listens simuBrainTested - Le résultat.
 * @item {in/out} simu-brain-stability-tests - Le nombre de tirages pour chaque chiffre.
 * @item {in} simu-brain-noise - Le nombre de pixels inversés.
 */
export class SimuBrainStability extends WComponent {
  attach () {
    const [initial, min, max] = BRAIN_LIMITS.stabilityTests
    this.innerHTML(/* html */ `
      <section class="sb-panel">
        <h3>Stabilité</h3>
        <label class="sb-field"><span>Tirages par chiffre</span>
          <rc-input type="number" data-item="${BRAIN_ITEMS.stabilityTests}" min="${min}" max="${max}" placeholder="${initial} (de ${formatNumber(min, {locale: 'fr-FR', decimals: 0})} à ${formatNumber(max, {locale: 'fr-FR', decimals: 0})})"></rc-input></label>
        <div class="sb-line"><span>Perturbation</span><span name="noise"></span></div>
        <rc-text-button name="test" data-event="simuBrainStability" title="Perturbe chaque chiffre et compte les bonnes réponses">Tester la stabilité</rc-text-button>
        <div class="sb-line"><span>Bonnes réponses</span><span class="sb-big" name="rate"></span></div>
        <div class="sb-bars" name="digits"></div>
      </section>`)
    const element = this.element
    this.elNoise = element.querySelector('[name="noise"]')
    this.elTest = element.querySelector('[name="test"]')
    this.elRate = element.querySelector('[name="rate"]')
    this.elDigits = element.querySelector('[name="digits"]')
    this.observeItems([BRAIN_ITEMS.noise])
    this.listen(['simuBrainTraining', 'simuBrainTested'])
    this.simuBrainTrainingDispatched()
    this.simuBrainTestedDispatched()
  }

  itemsChanged (items) {
    const noise = brainSettings(items).noise
    this.elNoise.textContent = `${noise} pixel${noise > 1 ? 's' : ''}`
  }

  simuBrainTrainingDispatched () { this.elTest.toggleAttribute('disabled', !simuBrainController.lab.ready) }

  simuBrainTestedDispatched () {
    const stability = simuBrainController.lab.stability
    this.elRate.textContent = stability === null ? '—' : `${formatNumber(stability.rate, {locale: 'fr-FR', decimals: 1})} %`
    this.elDigits.innerHTML = stability === null ? '' : barsHtml(stability.digits, 100, value => `${formatNumber(value, {locale: 'fr-FR', decimals: 1})} %`)
  }
}
WComponent.define('simu-brain-stability', SimuBrainStability)

/**
 * Le test de répartition : une grille tirée au hasard, dont un pixel change à chaque pas ; combien de fois chaque
 * chiffre est reconnu.
 * @fires simuBrainSpread - Lance le test de répartition.
 * @listens simuBrainTraining - Le test n'est possible qu'avec un réseau qui n'apprend pas.
 * @listens simuBrainTested - Le résultat.
 * @item {in/out} simu-brain-spread-tests - Le nombre de pas.
 */
export class SimuBrainSpread extends WComponent {
  attach () {
    const [initial, min, max] = BRAIN_LIMITS.spreadTests
    this.innerHTML(/* html */ `
      <section class="sb-panel">
        <h3>Répartition</h3>
        <label class="sb-field"><span>Nombre de pas</span>
          <rc-input type="number" data-item="${BRAIN_ITEMS.spreadTests}" min="${min}" max="${max}" placeholder="${initial} (de ${formatNumber(min, {locale: 'fr-FR', decimals: 0})} à ${formatNumber(max, {locale: 'fr-FR', decimals: 0})})"></rc-input></label>
        <rc-text-button name="test" data-event="simuBrainSpread" title="Part d'une grille au hasard, en change un pixel à chaque pas et compte les chiffres reconnus">Tester la répartition</rc-text-button>
        <div class="sb-bars" name="counts"></div>
      </section>`)
    this.elTest = this.element.querySelector('[name="test"]')
    this.elCounts = this.element.querySelector('[name="counts"]')
    this.listen(['simuBrainTraining', 'simuBrainTested'])
    this.simuBrainTrainingDispatched()
    this.simuBrainTestedDispatched()
  }

  simuBrainTrainingDispatched () { this.elTest.toggleAttribute('disabled', !simuBrainController.lab.ready) }

  simuBrainTestedDispatched () {
    const spread = simuBrainController.lab.spread
    if (spread === null) {
      this.elCounts.innerHTML = ''
      return
    }
    const max = Math.max(...spread.counts)
    const best = spread.counts.indexOf(max)
    this.elCounts.innerHTML = barsHtml(spread.counts, max, value => `${formatNumber(100 * value / spread.tests, {locale: 'fr-FR', decimals: 1})} %`, best)
  }
}
WComponent.define('simu-brain-spread', SimuBrainSpread)

/**
 * Les paramètres : la perturbation, l'apprentissage (passages, erreur visée), la structure du réseau (couches
 * cachées et leurs neurones). La structure sert au prochain apprentissage.
 * @item {in/out} simu-brain-* - Les réglages : `noise`, `iterations`, `error`, `layers`, `neurons-1` (`-2`, `-3`).
 */
export class SimuBrainParam extends WComponent {
  attach () {
    const field = (key, label) => {
      const [initial, min, max] = BRAIN_LIMITS[key]
      return `<label class="sb-field${key.startsWith('neurons') ? ' sb-neurons' : ''}"><span>${label}</span>` +
        `<rc-input type="number" data-item="${BRAIN_ITEMS[key]}" min="${min}" max="${max}" placeholder="${formatNumber(initial, {locale: 'fr-FR', decimals: 0})} (de ${formatNumber(min, {locale: 'fr-FR', decimals: 0})} à ${formatNumber(max, {locale: 'fr-FR', decimals: 0})})"></rc-input></label>`
    }
    this.innerHTML(/* html */ `
      <section class="sb-panel">
        <h3>Paramètres</h3>
        <fieldset><legend>Perturbation</legend>
          ${field('noise', 'Pixels inversés (Aléa, stabilité)')}
        </fieldset>
        <fieldset><legend>Apprentissage</legend>
          ${field('iterations', 'Nombre maximum de passages')}
          ${field('error', 'Erreur visée (parties par million)')}
        </fieldset>
        <fieldset><legend>Structure</legend>
          ${field('layers', 'Nombre de couches cachées')}
          ${field('neurons1', 'Neurones de la couche 1')}
          ${field('neurons2', 'Neurones de la couche 2')}
          ${field('neurons3', 'Neurones de la couche 3')}
        </fieldset>
      </section>`)
    this.elNeurons = [...this.element.querySelectorAll('.sb-neurons')]
    this.observeItems([BRAIN_ITEMS.layers])
  }

  // les neurones des seules couches utilisées
  itemsChanged (items) {
    const layers = brainSettings(items).hidden.length
    this.elNeurons.forEach((el, index) => { el.hidden = index >= layers })
  }
}
WComponent.define('simu-brain-param', SimuBrainParam)
