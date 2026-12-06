// tests/test-simu-brain.mjs — node tests/run.mjs Brain
// Le réseau de neurones (components/simu-components/simu-brain.mjs) : les chiffres, le perceptron, les réglages lus
// dans les items, le laboratoire (apprentissage, tests de stabilité et de répartition) et le contrôleur.

import {values} from './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {bus} from 'ricochet/core/bus.mjs'
import {itemStore} from 'ricochet/core/items.mjs'
import {Random} from 'ricochet/ricochet-utils.mjs'
import {
  BRAIN_CELLS, BRAIN_ITEMS, DIGITS, Perceptron, BrainLab, addNoise, brainSettings, simuBrainController
} from '/components/simu-components/simu-brain.mjs'

const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i])
const samples = DIGITS.map((input, digit) => ({input, output: DIGITS.map((_, k) => k === digit ? 1 : 0)}))

describe('Brain — les chiffres', () => {
  assert('dix chiffres de 35 pixels', DIGITS.length === 10 && DIGITS.every(d => d.length === BRAIN_CELLS))
  assert('des pixels 0 ou 1', DIGITS.every(d => d.every(p => p === 0 || p === 1)))
  assert('tous différents', new Set(DIGITS.map(d => d.join(''))).size === 10)
  assert('le 1 : sa colonne de droite allumée', [4, 9, 14, 19, 24, 29, 34].every(i => DIGITS[1][i] === 1))
  const grid = [...DIGITS[8]]
  addNoise(grid, 5, new Random(3))
  assert('le bruit inverse des pixels différents', grid.filter((p, i) => p !== DIGITS[8][i]).length === 5)
  const all = addNoise([...DIGITS[8]], 50, new Random(3))
  assert('au plus les 35 pixels', all.every((p, i) => p !== DIGITS[8][i]))
})

describe('Brain — le perceptron', () => {
  const net = new Perceptron([35, 8, 10], new Random(1))
  assert('les couches', same(net.sizes, [35, 8, 10]) && net.weights.length === 2 && net.weights[0].length === 8 && net.weights[0][0].length === 35)
  const out = net.run(DIGITS[0])
  assert('dix sorties entre 0 et 1', out.length === 10 && out.every(v => v > 0 && v < 1))
  assert('reproductible avec la même graine', same(new Perceptron([35, 8, 10], new Random(1)).run(DIGITS[3]), net.run(DIGITS[3])))
  const first = net.train(samples, 1)
  const status = net.train(samples, 5000, {errorThresh: 0.005})
  assert('l\'erreur diminue', status.error < first.error)
  assert('arrêt au seuil d\'erreur', status.error <= 0.005 && status.iterations < 5000)
  assert('les dix chiffres reconnus', DIGITS.every((d, digit) => net.likely(d) === digit))
  const deep = new Perceptron([35, 10, 10, 10], new Random(2))
  deep.train(samples, 20000, {errorThresh: 0.005})
  assert('avec deux couches cachées aussi', DIGITS.every((d, digit) => deep.likely(d) === digit))
  const capped = new Perceptron([35, 3, 10], new Random(1)).train(samples, 7, {errorThresh: 1e-9})
  assert('arrêt au nombre maximum de passages', capped.iterations === 7)
})

describe('Brain — les réglages', () => {
  const initial = brainSettings()
  assert('par défaut', initial.noise === 3 && initial.iterations === 20000 && initial.errorThresh === 0.005 &&
    same(initial.hidden, [3]) && initial.stabilityTests === 500 && initial.spreadTests === 500)
  const s = brainSettings({[BRAIN_ITEMS.layers]: '2', [BRAIN_ITEMS.neurons1]: '12', [BRAIN_ITEMS.neurons2]: '7', [BRAIN_ITEMS.error]: '100'})
  assert('les couches cachées utilisées', same(s.hidden, [12, 7]))
  assert('l\'erreur en parties par million', s.errorThresh === 0.0001)
  const bounded = brainSettings({[BRAIN_ITEMS.noise]: '99', [BRAIN_ITEMS.layers]: '0', [BRAIN_ITEMS.iterations]: 'abc'})
  assert('bornés, et le défaut pour un texte', bounded.noise === 35 && bounded.hidden.length === 1 && bounded.iterations === 20000)
})

describe('Brain — le laboratoire', () => {
  const lab = new BrainLab(7)
  assert('au départ : grille vide, pas de réseau', lab.pixels.every(p => p === 0) && lab.target === null && lab.network === null &&
    lab.outputs() === null && lab.recognized() === null && !lab.ready)
  lab.setDigit(4)
  assert('un chiffre posé', lab.target === 4 && same(lab.pixels, DIGITS[4]) && !lab.modified)
  lab.invert(0)
  assert('un pixel inversé : modifié', lab.pixels[0] === 1 && lab.modified)
  lab.invert(0)
  lab.noise(3)
  assert('le bruit', lab.pixels.filter((p, i) => p !== DIGITS[4][i]).length === 3)
  assert('pas de test sans réseau', lab.testStability(10, 1) === null && lab.testSpread(10) === null)
  lab.startTraining({hidden: [10], iterations: 20000, errorThresh: 0.005})
  assert('l\'apprentissage commence', lab.running && !lab.ready && same(lab.training.sizes, [35, 10, 10]) && lab.training.iterations === 0)
  let chunks = 0
  while (lab.trainChunk(50)) { chunks += 1 }
  assert('par tranches', chunks > 1 && lab.training.state === 'reached' && lab.training.error <= 0.005 && lab.ready)
  lab.setDigit(6)
  assert('le chiffre reconnu', lab.recognized() === 6 && lab.outputs().length === 10)
  const stability = lab.testStability(50, 0)
  assert('stabilité sans perturbation : 100 %', stability.rate === 100 && stability.digits.every(v => v === 100))
  const noisy = lab.testStability(50, 3)
  assert('stabilité perturbée : entre 0 et 100 %', noisy.rate >= 0 && noisy.rate <= 100 && noisy.noise === 3 && lab.stability === noisy)
  const spread = lab.testSpread(300)
  assert('répartition : un compte par pas', spread.counts.length === 10 && spread.counts.reduce((a, b) => a + b, 0) === 300)
  lab.startTraining({hidden: [3], iterations: 100, errorThresh: 1e-9})
  assert('un nouvel apprentissage efface les tests', lab.stability === null && lab.spread === null)
  lab.trainChunk(30)
  lab.stop()
  assert('arrêté : le réseau reste utilisable', lab.training.state === 'stopped' && lab.training.iterations === 30 && lab.ready)
  lab.startTraining({hidden: [3], iterations: 100, errorThresh: 1e-9})
  while (lab.trainChunk(40)) { /* jusqu'au bout */ }
  assert('le nombre maximum de passages', lab.training.state === 'limit' && lab.training.iterations === 100)
})

// le contrôleur : les événements reçus, les réglages lus dans les items
const got = []
for (const name of ['simuBrainGrid', 'simuBrainTraining', 'simuBrainTested']) { bus.on(name, () => got.push(name)) }
values[BRAIN_ITEMS.noise] = '2'
values[BRAIN_ITEMS.neurons1] = '10'
values[BRAIN_ITEMS.iterations] = '20000'
const store = itemStore()
for (const key of [BRAIN_ITEMS.noise, BRAIN_ITEMS.neurons1, BRAIN_ITEMS.iterations]) { store.setItem(key, values[key]) }
const lab = simuBrainController.lab
bus.emit('simuBrainDigit', {digit: 2})
const afterDigit = [...lab.pixels]
bus.emit('simuBrainNoise', {})
const afterNoise = lab.pixels.filter((p, i) => p !== afterDigit[i]).length
const beforeInvert = lab.pixels[34] // le bruit a pu l'inverser déjà
bus.emit('simuBrainInvert', {index: 34})
const inverted = lab.pixels[34] !== beforeInvert
bus.emit('simuBrainStability', {})
const testedEarly = lab.stability !== null
got.length = 0
const finished = new Promise(resolve => bus.on('simuBrainTraining', () => { if (!lab.running) { resolve() } }))
bus.emit('simuBrainTrain', {})
await finished
bus.emit('simuBrainStability', {})
bus.emit('simuBrainSpread', {})

describe('Brain — le contrôleur', () => {
  assert('les réglages lus dans les items', simuBrainController.settings.noise === 2 && simuBrainController.settings.hidden[0] === 10)
  assert('un chiffre posé', lab.target === 2 && same(afterDigit, DIGITS[2]))
  assert('le bruit d\'après l\'item', afterNoise === 2)
  assert('un pixel inversé', inverted)
  assert('pas de test sans réseau', !testedEarly)
  assert('l\'apprentissage, par tranches', lab.training.state === 'reached' && same(lab.training.sizes, [35, 10, 10]))
  assert('les annonces', got[0] === 'simuBrainTraining' && got.includes('simuBrainGrid') && got.includes('simuBrainTested'))
  assert('les tests après l\'apprentissage', lab.stability?.noise === 2 && lab.stability.tests === 500 && lab.spread?.tests === 500)
})
