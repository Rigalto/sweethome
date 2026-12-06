// tests/test-mines-game.mjs — node tests/run.mjs MinesGame
// Le contrôleur du démineur (components/game-components/game-mines.mjs) : réglages (niveaux, limites par appareil,
// items), clic selon le mode, drapeaux, ouverture rapide, fin de partie (statistiques), abandon, partie gardée dans la
// session, événements émis.

import {values, storage} from './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {bus} from 'ricochet/core/bus.mjs'
import {itemStore} from 'ricochet/core/items.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {minesController as controller, MinesController, minesSettings, minesMaxBombs, minesItems} from '/components/game-components/game-mines.mjs'

const SESSION_KEY = 'ricochet-session-game-mines'
const stored = () => JSON.parse(storage.get(SESSION_KEY) ?? 'null')
const EVENTS = ['minesStarted', 'minesCells', 'minesEnded', 'minesModeChanged', 'gameEnded']
const got = []
for (const name of EVENTS) { bus.on(name, payload => got.push([name, payload])) }
const send = (name, payload) => {
  got.length = 0
  bus.emit(name, payload)
  return [...got]
}
const named = (events, name) => events.filter(e => e[0] === name).map(e => e[1])
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
// une grille 5 × 5 aux bombes connues : (1, 1) et (3, 4) (voir tests/test-mines.mjs)
const at = (row, column) => row * 5 + column
const known = () => {
  send('minesNew')
  controller.grid.load({width: 5, height: 5, mines: [at(1, 1), at(3, 4)]})
}

describe('MinesGame — réglages', () => {
  assert('par défaut : débutant', same(minesSettings('pc'), {level: 'beginner', width: 9, height: 9, bombs: 10}))
  assert('niveaux PC', same(minesSettings('pc', {level: 'intermediate'}), {level: 'intermediate', width: 16, height: 16, bombs: 40}) &&
    same(minesSettings('pc', {level: 'expert'}), {level: 'expert', width: 30, height: 16, bombs: 99}))
  assert('niveaux téléphone', same(minesSettings('phone', {level: 'intermediate'}), {level: 'intermediate', width: 10, height: 14, bombs: 22}) &&
    same(minesSettings('phone', {level: 'expert'}), {level: 'expert', width: 12, height: 20, bombs: 50}))
  assert('un niveau tout fait ignore les autres valeurs', same(minesSettings('pc', {level: 'beginner', width: 20, height: 20, bombs: 50}), {level: 'beginner', width: 9, height: 9, bombs: 10}))
  assert('niveau inconnu : débutant', minesSettings('pc', {level: 'facile'}).level === 'beginner')
  assert('personnalisé : valeurs gardées, textes lus', same(minesSettings('pc', {level: 'custom', width: '20', height: '12', bombs: '45'}), {level: 'custom', width: 20, height: 12, bombs: 45}))
  assert('personnalisé PC : 5 × 5 au moins, 30 × 20 au plus', same(minesSettings('pc', {level: 'custom', width: 50, height: 2, bombs: 5}), {level: 'custom', width: 30, height: 5, bombs: 5}))
  assert('personnalisé téléphone : 12 de large au plus', minesSettings('phone', {level: 'custom', width: 30, height: 30, bombs: 10}).width === 12 && minesSettings('phone', {level: 'custom', width: 30, height: 30, bombs: 10}).height === 20)
  assert('au plus un tiers de bombes, au moins une', minesMaxBombs(9, 9) === 27 && minesSettings('pc', {level: 'custom', width: 9, height: 9, bombs: 100}).bombs === 27 && minesSettings('pc', {level: 'custom', width: 9, height: 9, bombs: 0}).bombs === 1)
  assert('valeurs illisibles : celles du débutant', same(minesSettings('pc', {level: 'custom', width: 'x', height: '', bombs: null}), {level: 'custom', width: 9, height: 9, bombs: 10}))
  assert('items par appareil', minesItems('phone').level === 'game-mines-phone-level' && minesItems('pc').bombs === 'game-mines-pc-bombs')
})

describe('MinesGame — départ', () => {
  assert('PC, débutant, grille prête, mode dévoiler', controller.device === 'pc' && controller.settings.level === 'beginner' && controller.grid.width === 9 && controller.grid.state === 'ready' && controller.mode === 'dig')
  assert('pas encore de temps', !controller.stopwatch.running && controller.duration === 0)
  random.seed(7)
  const events = send('minesClick', {index: 40})
  const cells = named(events, 'minesCells')[0]
  assert('premier clic : minesCells, la zone s\'ouvre, bombes restantes', cells !== undefined && cells.cells.length > 1 && cells.remaining === 10 && controller.grid.state === 'playing')
  assert('premier clic : le temps part, gardé dans la session', controller.stopwatch.running && stored().running === true && same(stored().grid, controller.grid.serialize()))
  assert('clic sur une case déjà dévoilée et sans drapeau voisin : rien', send('minesClick', {index: 40}).length === 0)
})

describe('MinesGame — mode, drapeaux, ouverture rapide', () => {
  known()
  send('minesClick', {index: at(0, 0)})
  let events = send('minesMode')
  assert('minesMode sans mode : l\'autre', same(named(events, 'minesModeChanged'), [{mode: 'flag'}]) && controller.mode === 'flag' && stored().mode === 'flag')
  assert('le même mode : rien', send('minesMode', {mode: 'flag'}).length === 0)
  events = send('minesClick', {index: at(1, 1)})
  assert('mode drapeau : le clic pose un drapeau', same(named(events, 'minesCells'), [{cells: [{index: at(1, 1), value: 'F'}], remaining: 1}]))
  events = send('minesClick', {index: at(0, 0)})
  assert('mode drapeau, clic sur un chiffre : l\'ouverture rapide', named(events, 'minesCells')[0].cells.length === 2 && controller.grid.value(at(0, 1)) === 1)
  send('minesMode', {mode: 'dig'})
  events = send('minesFlag', {index: at(1, 1)})
  assert('minesFlag, quel que soit le mode : retire le drapeau', same(named(events, 'minesCells'), [{cells: [{index: at(1, 1), value: '-'}], remaining: 2}]))
  assert('minesFlag sur une case dévoilée : rien', send('minesFlag', {index: at(0, 0)}).length === 0)
})

describe('MinesGame — fin de partie', () => {
  known()
  send('minesClick', {index: at(0, 0)})
  send('minesFlag', {index: at(0, 4)})
  let events = send('minesClick', {index: at(1, 1)})
  assert('une bombe : minesCells (X, W), minesEnded perdue', named(events, 'minesCells')[0].cells.some(c => c.value === 'X') && named(events, 'minesEnded')[0].state === 'lost')
  let stats = named(events, 'gameEnded')[0]
  assert('perdue : gameEnded, score null, détails', stats.game === 'mines' && stats.outcome === 'lost' && stats.score === null && same(stats.details, {level: 'beginner', width: 5, height: 5, bombs: 2, revealed: 1, safe: 23}))
  assert('gameEnded : durée en secondes, date ISO locale, appareil', Number.isInteger(stats.duration) && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(stats.at) && stats.device === 'pc')
  assert('perdue : temps arrêté, plus rien ne change', !controller.stopwatch.running && send('minesClick', {index: at(4, 0)}).length === 0 && send('minesFlag', {index: at(4, 0)}).length === 0)
  assert('nouvelle partie après la fin : pas d\'abandon', named(send('minesNew'), 'gameEnded').length === 0)
  known()
  send('minesClick', {index: at(4, 0)})
  send('minesClick', {index: at(0, 4)})
  send('minesClick', {index: at(3, 3)})
  send('minesClick', {index: at(0, 0)})
  send('minesClick', {index: at(0, 1)})
  send('minesClick', {index: at(1, 0)})
  events = send('minesClick', {index: at(4, 4)})
  assert('dernière case sans bombe : minesEnded gagnée, les bombes reçoivent un drapeau', named(events, 'minesEnded')[0]?.state === 'won' && named(events, 'minesCells')[0].remaining === 0)
  stats = named(events, 'gameEnded')[0]
  assert('gagnée : gameEnded, score = durée', stats.outcome === 'won' && stats.score === stats.duration && stats.details.revealed === 23)
})

describe('MinesGame — partie abandonnée', () => {
  known()
  assert('nouvelle partie sans coup joué : pas d\'abandon', named(send('minesNew'), 'gameEnded').length === 0)
  send('minesNew')
  send('minesFlag', {index: 0})
  assert('un drapeau avant le premier dévoilement ne lance pas le temps', !controller.stopwatch.running && controller.grid.state === 'ready')
  assert('pas d\'abandon', named(send('minesNew'), 'gameEnded').length === 0)
  known()
  assert('pas encore commencée : pas en cours (inProgress)', !controller.inProgress)
  send('minesClick', {index: at(0, 0)})
  assert('un dévoilement : en cours', controller.inProgress)
  const stats = named(send('minesNew'), 'gameEnded')
  assert('nouvelle partie après un dévoilement : abandonnée, score null', stats.length === 1 && stats[0].outcome === 'abandoned' && stats[0].score === null && stats[0].details.revealed === 1)
})

describe('MinesGame — réglages et items', () => {
  let events = send('minesSettings', {level: 'expert'})
  assert('minesSettings : le niveau écrit, pas les valeurs du personnalisé', values['game-mines-pc-level'] === 'expert' && values['game-mines-pc-width'] === undefined)
  assert('minesSettings : une seule nouvelle partie', same(named(events, 'minesStarted'), [{width: 30, height: 16, bombs: 99}]) && controller.settings.level === 'expert')
  assert('les mêmes réglages : pas de nouvelle partie', send('minesSettings', {level: 'expert'}).length === 0)
  events = send('minesSettings', {level: 'custom', width: 50, height: 3, bombs: 999})
  assert('personnalisé : corrigé, écrit', same(named(events, 'minesStarted'), [{width: 30, height: 5, bombs: 50}]) && values['game-mines-pc-height'] === '5' && values['game-mines-pc-bombs'] === '50')
  assert('personnalisé : gardé par le contrôleur, pour le menu', same(controller.custom, {level: 'custom', width: 30, height: 5, bombs: 50}))
  random.seed(2)
  send('minesClick', {index: 0})
  events = send('minesSettings', {level: 'custom', width: 30, height: 5, bombs: 40})
  assert('autres réglages pendant une partie : abandonnée, nouvelle grille', named(events, 'gameEnded')[0]?.outcome === 'abandoned' && named(events, 'minesStarted')[0]?.bombs === 40)
  send('minesSettings', {level: 'expert'})
  assert('un niveau tout fait garde les valeurs du personnalisé', values['game-mines-pc-bombs'] === '40' && controller.custom.bombs === 40)
  got.length = 0
  itemStore().setItem('game-mines-pc-level', 'beginner')
  events = [...got]
  assert('item changé ailleurs (un autre onglet) : nouvelle partie', same(named(events, 'minesStarted'), [{width: 9, height: 9, bombs: 10}]) && controller.settings.level === 'beginner')
  assert('les items d\'un autre appareil n\'y font rien', (() => { got.length = 0; itemStore().setItem('game-mines-phone-level', 'expert'); return got.length === 0 })())
})

describe('MinesGame — partie en cours dans la session', () => {
  send('minesNew')
  random.seed(5)
  send('minesClick', {index: 40})
  send('minesMode', {mode: 'flag'})
  const again = new MinesController('pc')
  again.release()
  assert('rechargement : la grille, le mode', same(again.grid.serialize(), controller.grid.serialize()) && again.mode === 'flag')
  assert('rechargement : le temps de jeu reprend', again.stopwatch.running && again.stopwatch.elapsed >= stored().elapsed)
  again.stopwatch.stop() // la copie ne compte plus : seul le contrôleur du module garde la session
  send('minesMode', {mode: 'dig'})
  storage.set(SESSION_KEY, JSON.stringify({grid: {width: 9, height: 9, mines: [1, 1]}}))
  const broken = new MinesController('pc')
  broken.release()
  assert('session illisible : une grille neuve', broken.grid.state === 'ready' && broken.mode === 'dig')
  storage.delete(SESSION_KEY)
  itemStore().setItem('game-mines-phone-level', 'expert')
  const phone = new MinesController('phone')
  phone.release()
  assert('téléphone : ses propres réglages', phone.settings.level === 'expert' && phone.grid.width === 12 && phone.grid.height === 20 && phone.grid.bombs === 50)
  storage.delete(SESSION_KEY)
})
