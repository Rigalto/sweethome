// tests/test-sudoku-game.mjs — node tests/run.mjs SudokuGame
// Le contrôleur du sudoku (components/game-components/game-sudoku.mjs) : départ, chiffres et notes selon le mode,
// effacer, couleurs, annulation, saisie de l'énoncé (une solution et une seule), génération par microtâches, aides
// (indice, vérification, notes automatiques, assistant), sauvegarde, presse-papiers, fin de partie, abandon, session.

import {values, clipboard, storage} from './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {bus} from 'ricochet/core/bus.mjs'
import {microtasker} from 'ricochet/core/microtasker.mjs'
import {sudokuController as controller, SudokuController} from '/components/game-components/game-sudoku.mjs'

const SESSION_KEY = 'ricochet-session-game-sudoku'
const stored = () => JSON.parse(storage.get(SESSION_KEY) ?? 'null')
const EVENTS = ['sudokuStarted', 'sudokuCells', 'sudokuState', 'sudokuGenerating', 'sudokuHinted', 'sudokuChecked', 'sudokuMessage',
  'sudokuValidated', 'sudokuEditRequested', 'sudokuEnded', 'gameEnded']
const got = []
for (const name of EVENTS) { bus.on(name, payload => got.push([name, payload])) }
const during = fn => {
  got.length = 0
  fn()
  return [...got]
}
const send = (name, payload) => during(() => bus.emit(name, payload))
const named = (events, name) => events.filter(e => e[0] === name).map(e => e[1])
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// une grille facile (voir tests/test-sudoku.mjs), ligne par ligne
const EASY = '530070000600195000098000060800060003400803001700020006060000280000419005000080079'
const SOLUTION = '534678912672195348198342567859761423426853791713924856961537284287419635345286179'
const EMPTY = [...[...EASY].keys()].filter(cell => EASY[cell] === '0')
const EDIT = {mode: 'sudoku-edit'}
const PLAY = {mode: 'sudoku'}

// une partie à partir d'un énoncé : saisie, validation ; renvoie les événements de la validation
const startGame = statement => {
  send('routeChanged', EDIT)
  send('sudokuClear')
  ;[...statement].forEach((c, cell) => { if (c !== '0') { send('sudokuDigit', {cells: [cell], digit: Number(c)}) } })
  const events = send('sudokuValidate')
  send('routeChanged', PLAY)
  return events
}
// remplit la grille avec la solution, sauf les cases données
const fill = (except = []) => {
  for (const cell of EMPTY) { if (!except.includes(cell) && controller.board.value(cell) === 0) { send('sudokuDigit', {cells: [cell], digit: Number(SOLUTION[cell])}) } }
}
// la case vide suivante et un chiffre faux, sans conflit avec les chiffres de l'énoncé
const wrongDigit = cell => [1, 2, 3, 4, 5, 6, 7, 8, 9].find(d => String(d) !== SOLUTION[cell] &&
  ![...[...EASY].keys()].some(o => EASY[o] === String(d) && o !== cell && (Math.floor(o / 9) === Math.floor(cell / 9) || o % 9 === cell % 9 ||
    (Math.floor(o / 27) === Math.floor(cell / 27) && Math.floor(o % 9 / 3) === Math.floor(cell % 9 / 3)))))

describe('SudokuGame — départ', () => {
  assert('une grille facile, générée d\'emblée', controller.board.statement.length === 81 && controller.level === 'easy' &&
    controller.solution.length === 81 && controller.origin === 'generated' && values['game-sudoku-generated'] === 'yes')
  assert('mode chiffre, pas de temps, pas de saisie', controller.mode === 'digit' && !controller.stopwatch.running && !controller.editing)
})

describe('SudokuGame — saisie de l\'énoncé', () => {
  let events = send('routeChanged', EDIT)
  assert('mode sudoku-edit : la saisie, depuis l\'énoncé de la partie', controller.editing && controller.draft.statement === controller.board.statement &&
    same(named(events, 'sudokuStarted'), [{editing: true}]))
  send('sudokuClear')
  assert('vider le brouillon', controller.draft.statement === '0'.repeat(81))
  events = send('sudokuValidate')
  assert('énoncé vide : refusé', controller.editing && named(events, 'sudokuMessage')[0].message.includes('vide'))
  send('sudokuDigit', {cells: [0, 1], digit: 5})
  events = send('sudokuValidate')
  assert('conflit : refusé', controller.editing && named(events, 'sudokuMessage')[0].message.includes('conflit'))
  send('sudokuDigit', {cells: [1], digit: 5})
  assert('le même chiffre : retiré', controller.draft.givens[1] === 0 && controller.draft.givens[0] === 5)
  events = send('sudokuValidate')
  assert('plusieurs solutions : refusé', controller.editing && named(events, 'sudokuMessage')[0].message.includes('plusieurs'))
  send('sudokuUndo')
  assert('annuler dans la saisie : le 5 revient', controller.draft.givens[1] === 5)
  send('routeChanged', PLAY)
  assert('quitter le chemin : la saisie se referme sans valider', !controller.editing && controller.level === 'easy')
  events = startGame(EASY)
  assert('un énoncé valide : une partie, son niveau et sa solution', controller.board.statement === EASY && controller.solution === SOLUTION &&
    controller.level === 'easy' && controller.origin === 'statement' && named(events, 'sudokuValidated').length === 1)
  assert('l\'en-tête le sait (item)', values['game-sudoku-generated'] === 'no')
  send('routeChanged', EDIT)
  send('sudokuClear')
  ;[...EASY].forEach((c, cell) => { if (c !== '0') { send('sudokuDigit', {cells: [cell], digit: Number(c)}) } })
  send('sudokuDigit', {cells: [EMPTY.at(-1)], digit: wrongDigit(EMPTY.at(-1))})
  events = send('sudokuValidate')
  assert('sans solution : refusé', controller.editing && named(events, 'sudokuMessage')[0].message.includes('pas de solution'))
  send('routeChanged', PLAY)
  events = send('sudokuBlank')
  assert('grille vide : la saisie s\'ouvre sur un énoncé vide', controller.editing && controller.draft.statement === '0'.repeat(81) &&
    same(named(events, 'sudokuStarted'), [{editing: true}]))
  send('routeChanged', EDIT)
  assert('puis la route de la saisie : le brouillon reste vide', controller.editing && controller.draft.statement === '0'.repeat(81))
  send('routeChanged', PLAY)
  send('routeChanged', EDIT)
  send('sudokuBlank')
  assert('grille vide après la route : le brouillon est vidé', controller.draft.statement === '0'.repeat(81) && controller.draftHistory.length === 1)
  send('routeChanged', PLAY)
})

describe('SudokuGame — chiffres, notes, couleurs, annulation', () => {
  startGame(EASY)
  const [a, b] = EMPTY
  let events = send('sudokuDigit', {cells: [0], digit: 1})
  assert('une case de l\'énoncé : rien', events.length === 0)
  events = send('sudokuDigit', {cells: [a], digit: Number(SOLUTION[a])})
  assert('mode chiffre : posé, le temps part', controller.board.digits[a] === Number(SOLUTION[a]) && controller.stopwatch.running &&
    named(events, 'sudokuCells')[0].cells.includes(a))
  send('sudokuDigit', {cells: [a], digit: Number(SOLUTION[a])})
  assert('le même chiffre : retiré', controller.board.digits[a] === 0)
  send('sudokuMode')
  assert('sudokuMode sans mode : l\'autre', controller.mode === 'note' && stored().mode === 'note')
  send('sudokuDigit', {cells: [a, b], digit: 4})
  assert('mode note : la note dans les cases vides', controller.board.notesOf(a).includes(4) && controller.board.notesOf(b).includes(4))
  send('sudokuDigit', {cells: [a, b], digit: 4})
  assert('toutes l\'ont : retirée', !controller.board.notesOf(a).includes(4) && !controller.board.notesOf(b).includes(4))
  send('sudokuDigit', {cells: [a], digit: 4})
  send('sudokuDigit', {cells: [a, b], digit: 4})
  assert('une seule l\'a : ajoutée à l\'autre', controller.board.notesOf(a).includes(4) && controller.board.notesOf(b).includes(4))
  send('sudokuMode', {mode: 'digit'})
  send('sudokuColor', {cells: [a, 0], color: 3})
  assert('couleur, même sur l\'énoncé', controller.board.colors[a] === 3 && controller.board.colors[0] === 3)
  send('sudokuColorsClear')
  assert('couleurs retirées', controller.board.colors.every(c => c === 0))
  send('sudokuUndo')
  assert('annuler : les couleurs reviennent', controller.board.colors[a] === 3)
  send('sudokuErase', {cells: [a]})
  assert('effacer : les notes partent', controller.board.notesOf(a).length === 0)
})

describe('SudokuGame — aides', () => {
  startGame(EASY)
  let events = send('sudokuHint')
  const hint = named(events, 'sudokuHinted')[0]
  const cell = hint?.targets[0]
  assert('indice : un chiffre juste posé, expliqué, ses cases', hint !== undefined && hint.text.length > 10 && hint.cells.length > 0 &&
    controller.board.digits[cell] === Number(SOLUTION[cell]) && controller.stats.hints === 1)
  const wrongCell = EMPTY.find(c => controller.board.value(c) === 0 && wrongDigit(c) !== undefined)
  send('sudokuDigit', {cells: [wrongCell], digit: wrongDigit(wrongCell)})
  events = send('sudokuCheck')
  assert('vérification : le chiffre faux, compté', same(named(events, 'sudokuChecked')[0].wrong, [wrongCell]) && controller.stats.checks === 1)
  send('sudokuErase', {cells: [wrongCell]})
  events = send('sudokuCheck')
  assert('vérification sans erreur', named(events, 'sudokuChecked')[0].ok && controller.stats.checks === 2)
  send('sudokuAutoNotes')
  const empty = EMPTY.filter(c => controller.board.value(c) === 0)
  assert('notes automatiques : toutes les cases vides, la solution dedans', empty.every(c => controller.board.notesOf(c).includes(Number(SOLUTION[c]))) &&
    controller.stats.autoNotes === 1)
  events = send('sudokuTechnique', {id: 'hs'})
  const assist = named(events, 'sudokuHinted')[0]
  assert('assistant : une technique précise', assist?.technique === 'hs' && controller.stats.assists === 1 &&
    controller.board.digits[assist.targets[0]] === Number(SOLUTION[assist.targets[0]]))
  events = send('sudokuTechnique', {id: 'zz'})
  assert('technique inconnue : rien', events.length === 0)
  // un conflit : l'indice refuse
  const c1 = EMPTY.find(c => controller.board.value(c) === 0)
  const peerGiven = [...[...EASY].keys()].find(o => EASY[o] !== '0' && Math.floor(o / 9) === Math.floor(c1 / 9))
  send('sudokuDigit', {cells: [c1], digit: Number(EASY[peerGiven])})
  events = send('sudokuHint')
  assert('conflit : l\'indice refuse', named(events, 'sudokuMessage')[0].message.includes('conflit') && named(events, 'sudokuHinted').length === 0)
})

describe('SudokuGame — fin de partie (gameEnded)', () => {
  startGame(EASY)
  send('sudokuHint')
  const last = EMPTY.find(c => controller.board.value(c) === 0)
  fill([last])
  assert('pas fini avant la dernière case', !controller.stats.ended)
  const events = send('sudokuDigit', {cells: [last], digit: Number(SOLUTION[last])})
  const ended = named(events, 'gameEnded')[0]
  assert('gagné : sudokuEnded et gameEnded', named(events, 'sudokuEnded').length === 1 && ended?.game === 'sudoku' && ended.outcome === 'won' &&
    ended.details.level === 'easy' && ended.details.origin === 'statement' && ended.details.hints === 1 &&
    ended.details.givens === EASY.replaceAll('0', '').length && ended.device !== undefined && typeof ended.at === 'string')
  assert('fini : le temps s\'arrête, plus de coup', !controller.stopwatch.running && send('sudokuErase', {cells: [last]}).length === 0)
  assert('une partie finie remplacée : pas d\'abandon', named(startGame(EASY), 'gameEnded').length === 0)
  send('sudokuDigit', {cells: [EMPTY[0]], digit: Number(SOLUTION[EMPTY[0]])})
  const abandoned = named(startGame(EASY), 'gameEnded')[0]
  assert('une partie commencée remplacée : abandonnée', abandoned?.outcome === 'abandoned' && abandoned.score === null)
})

describe('SudokuGame — génération par microtâches', () => {
  let events = send('sudokuNew', {level: 'medium'})
  assert('sudokuNew : la génération démarre', controller.generating && named(events, 'sudokuGenerating')[0]?.level === 'medium')
  events = during(() => { for (let i = 0; i < 2000 && controller.generating; i++) { microtasker.run(10, true) } })
  assert('les microtâches avancent jusqu\'à une nouvelle partie', !controller.generating && named(events, 'sudokuStarted').length === 1 &&
    controller.origin === 'generated' && controller.level === 'medium' && values['game-sudoku-generated'] === 'yes')
  assert('la solution correspond', [...controller.board.statement].every((c, cell) => c === '0' || c === controller.solution[cell]))
  send('sudokuNew', {level: 'hard'})
  send('sudokuGenerateCancel')
  events = during(() => microtasker.run(10, true))
  assert('annulée : rien ne change', !controller.generating && named(events, 'sudokuStarted').length === 0 && controller.level === 'medium')
  assert('niveau inconnu : rien', send('sudokuNew', {level: 'diabolique'}).length === 0)
})

describe('SudokuGame — sauvegarde', () => {
  startGame(EASY)
  send('sudokuDigit', {cells: [EMPTY[0]], digit: Number(SOLUTION[EMPTY[0]])})
  send('sudokuSave')
  assert('l\'item garde la grille', JSON.parse(values['game-sudoku-saved']).board.digits[EMPTY[0]] === SOLUTION[EMPTY[0]])
  send('sudokuErase', {cells: [EMPTY[0]]})
  send('sudokuLoad')
  assert('reprendre : le chiffre revient', controller.board.digits[EMPTY[0]] === Number(SOLUTION[EMPTY[0]]) && controller.solution === SOLUTION)
})

await describe('SudokuGame — presse-papiers', async () => {
  startGame(EASY)
  await controller.sudokuCopyDispatched()
  assert('copie : neuf lignes de neuf', clipboard.text === EASY.match(/.{9}/g).join('\n'))
  clipboard.text = 'bonjour'
  let events = await new Promise(resolve => { got.length = 0; controller.sudokuPasteDispatched().then(() => resolve([...got])) })
  assert('collage illisible : message', named(events, 'sudokuMessage')[0]?.message.includes('81 cases'))
  clipboard.text = EASY.replaceAll('0', '.').match(/.{9}/g).join('\n')
  events = await new Promise(resolve => { got.length = 0; controller.sudokuPasteDispatched().then(() => resolve([...got])) })
  assert('collage valide : une partie (points et retours à la ligne lus)', named(events, 'sudokuValidated').length === 1 && controller.board.statement === EASY && !controller.editing)
  clipboard.text = '5'.repeat(81)
  events = await new Promise(resolve => { got.length = 0; controller.sudokuPasteDispatched().then(() => resolve([...got])) })
  assert('collage refusé : il attend dans la saisie', controller.editing && named(events, 'sudokuEditRequested').length === 1)
  send('routeChanged', PLAY)
})

describe('SudokuGame — partie en cours dans la session', () => {
  startGame(EASY)
  send('sudokuDigit', {cells: [EMPTY[0]], digit: Number(SOLUTION[EMPTY[0]])})
  send('sudokuHint')
  const copy = new SudokuController()
  assert('un nouveau contrôleur reprend la partie', copy.board.values === controller.board.values && copy.solution === SOLUTION &&
    copy.stats.hints === 1 && copy.stopwatch.running && copy.history.length === controller.history.length)
  copy.release()
})
