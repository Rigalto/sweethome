// tests/test-takuzu-game.mjs — node tests/run.mjs TakuzuGame
// Le contrôleur de la partie de takuzu (components/game-components/game-takuzu.mjs) : coups, historique,
// marques, règles, grille sauvegardée, presse-papiers, vérification planifiée, événements émis.

import {values, clipboard, storage} from './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {bus} from 'ricochet/core/bus.mjs'
import {scheduler} from 'ricochet/core/scheduler.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {takuzuGame as game, TakuzuGame, MAX_TIPS} from '/components/game-components/game-takuzu.mjs'

const SESSION_KEY = 'ricochet-session-game-takuzu'
const stored = () => JSON.parse(storage.get(SESSION_KEY) ?? 'null')


// les événements émis par le contrôleur pendant fn()
const EVENTS = ['takuzuGrid', 'takuzuCells', 'takuzuState', 'takuzuTipAdded', 'takuzuTipsCleared', 'takuzuChecked', 'takuzuMessage', 'takuzuValidated', 'takuzuEditRequested', 'gameEnded']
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

// une grille 6 × 6 complète et valide
const SOLUTION = '001011' + '001101' + '110010' + '010011' + '101100' + '110100'
const STATE = (undoable, saved = false, marked = false) => ({undoable, saved, marked})
const EDIT = {mode: 'takuzu-edit'}
const PLAY = {mode: 'takuzu'}

// une partie à partir d'un énoncé : grille vide, saisie, validation ; renvoie les événements de la validation
const startGame = statement => {
  send('takuzuNew', {size: Math.sqrt(statement.length)})
  send('routeChanged', EDIT)
  ;[...statement].forEach((value, index) => { if (value !== '-') { send('takuzuSet', {index, value}) } })
  const events = send('takuzuValidate')
  send('routeChanged', PLAY)
  return events
}

describe('TakuzuGame — départ', () => {
  assert('8 × 8 vide au départ, en partie', game.grid.size === 8 && game.grid.getEmptyCells().length === 64 && !game.editing)
  assert('état de départ', same(game.state, STATE(false)))
  assert('item « grille générée » écrit au départ', values['game-takuzu-generated'] === 'no')
})

describe('TakuzuGame — coups et historique', () => {
  let events = send('takuzuToggle', {index: '0'})
  assert('clic : la case et elle seule', same(named(events, 'takuzuCells'), [{cells: [{index: 0, value: '0', mark: false}]}]))
  assert('clic : un coup à annuler', same(named(events, 'takuzuState'), [STATE(true)]))
  send('takuzuToggle', {index: 0})
  assert('clics successifs sur la même case : un seul coup', game.history.length === 2 && game.grid.getIndex(0) === '1')
  events = send('takuzuToggle', {index: 0})
  assert('retour au vide : plus rien à annuler', game.history.length === 1 && same(named(events, 'takuzuState'), [STATE(false)]))
  send('takuzuToggle', {index: 0})
  send('takuzuToggle', {index: 1})
  send('takuzuSet', {index: 2, value: '1'})
  assert('trois coups', game.history.length === 4 && game.grid.serialize().startsWith('001'))
  assert('takuzuSet sans changement : rien', send('takuzuSet', {index: 2, value: '1'}).length === 0)
  assert('takuzuSet avec une valeur inconnue : rien', send('takuzuSet', {index: 3, value: 'A'}).length === 0)
  events = send('takuzuUndo')
  assert('annuler : la case du dernier coup seule', same(named(events, 'takuzuCells'), [{cells: [{index: 2, value: '-', mark: false}]}]))
  send('takuzuToggle', {index: 0}) // 0 → 1 : un nouveau coup, pas la suite des clics d'avant l'annulation
  assert('après une annulation, un clic est un nouveau coup', game.history.length === 4)
})

describe('TakuzuGame — saisie de l\'énoncé', () => {
  const before = game.grid.serialize()
  let events = send('takuzuNew', {size: '6'})
  assert('grille vide : un brouillon 6 × 6, la partie intacte', game.editing && game.shown.size === 6 && game.grid.serialize() === before)
  assert('grille vide : la grille affichée change entièrement', same(named(events, 'takuzuGrid'), [{size: 6, editing: true}]))
  assert('taille refusée : rien ne change', send('takuzuNew', {size: 7}).length === 0 && game.shown.size === 6)
  assert('route de la saisie : le brouillon reste', send('routeChanged', EDIT).length === 0 && game.editing)
  send('takuzuSet', {index: 0, value: '1'})
  send('takuzuToggle', {index: 1})
  assert('saisie : le brouillon change, avec son historique', game.shown.serialize().startsWith('10') && game.draftHistory.length === 3 && game.state.undoable)
  send('takuzuUndo')
  assert('saisie : annuler', game.shown.serialize().startsWith('1-'))
  assert('saisie : ni indice, ni résolution, ni marques', send('takuzuHint').length === 0 && send('takuzuSolve').length === 0)
  events = send('routeChanged', PLAY)
  assert('quitter la saisie sans valider : la partie d\'avant revient', !game.editing && game.grid.serialize() === before && same(named(events, 'takuzuGrid'), [{size: 8, editing: false}]))
  send('routeChanged', EDIT)
  assert('modifier l\'énoncé : le brouillon part de l\'énoncé de la partie (vide ici)', game.editing && game.shown.size === 8 && game.shown.getFullCells().length === 0)
  events = send('takuzuValidate')
  assert('énoncé vide : refusé', game.editing && named(events, 'takuzuMessage')[0].message === 'L\'énoncé est vide.')
  send('takuzuNew', {size: 6})
  send('takuzuSet', {index: 0, value: '1'})
  send('takuzuSet', {index: 1, value: '1'})
  send('takuzuSet', {index: 2, value: '1'})
  events = send('takuzuValidate')
  const refused = named(events, 'takuzuChecked')[0]
  assert('énoncé fautif : refusé, cases fautives', game.editing && !refused.ok && same(refused.cells, [0, 1, 2]) && refused.message.startsWith('L\'énoncé enfreint une règle.'))
  send('takuzuClear')
  assert('vider l\'énoncé', game.shown.getFullCells().length === 0 && game.editing)
  send('takuzuSet', {index: 0, value: '1'})
  events = send('takuzuValidate')
  assert('énoncé que les règles ne résolvent pas : un avertissement, mais validé', !game.editing && named(events, 'takuzuMessage')[0].message.startsWith('Attention') && named(events, 'takuzuValidated').length === 1)
  assert('validé : l\'énoncé est verrouillé, la partie commence', game.grid.serialize() === 'B' + '-'.repeat(35) && game.history.length === 1 && !game.generated)
  assert('validé : la route de la partie ne change rien', send('routeChanged', PLAY).length === 0)
  // une partie à partir d'une grille presque complète
  events = startGame('-' + SOLUTION.slice(1))
  assert('énoncé résoluble : validé sans avertissement', named(events, 'takuzuMessage').length === 0 && game.grid.getEmptyCells().length === 1)
  assert('chiffre de l\'énoncé : ni clic, ni saisie', send('takuzuToggle', {index: 1}).length === 0 && send('takuzuSet', {index: 1, value: '1'}).length === 0)
  // modifier l'énoncé : on revient à l'énoncé seul
  send('takuzuSet', {index: 0, value: '0'})
  send('routeChanged', EDIT)
  assert('modifier l\'énoncé : le brouillon est l\'énoncé, sans les cases du joueur', game.shown.serialize() === '-' + SOLUTION.slice(1))
  send('takuzuSet', {index: 1, value: '-'})
  send('takuzuValidate')
  assert('énoncé corrigé : nouvelle partie, à partir de l\'énoncé seul', game.grid.getEmptyCells().length === 2 && game.history.length === 1)
  send('routeChanged', PLAY)
})

describe('TakuzuGame — recommencer', () => {
  startGame('-' + SOLUTION.slice(1, 30) + '------')
  send('takuzuSet', {index: 0, value: '0'})
  send('takuzuSet', {index: 30, value: '1'})
  const events = send('takuzuReset')
  assert('recommencer : retour à l\'énoncé seul', game.grid.statement() === '-' + SOLUTION.slice(1, 30) + '------' && game.grid.getEmptyCells().length === 7 && named(events, 'takuzuCells')[0].cells.length === 2)
  assert('recommencer : un coup, qu\'on peut annuler', game.history.length === 4)
  send('takuzuUndo')
  assert('annuler « recommencer »', game.grid.getIndex(0) === '0' && game.grid.getIndex(30) === '1')
})

describe('TakuzuGame — indices, marques et règles', () => {
  startGame('-11' + '-'.repeat(33))
  random.seed(1)
  let events = send('takuzuHint')
  const cells = named(events, 'takuzuCells')[0].cells
  assert('indice : des chiffres du joueur, marqués', cells.length >= 1 && cells.every(c => c.mark && (c.value === '0' || c.value === '1')))
  assert('indice : une règle', named(events, 'takuzuTipAdded').length === 1 && game.tips.length === 1)
  assert('indice : des marques', game.state.marked && game.marks.size === cells.length)
  assert('indice : un coup', game.history.length === 2)
  assert('case d\'un indice : modifiable comme une case du joueur', send('takuzuToggle', {index: cells[0].index}).length > 0)
  send('takuzuUndo')
  events = send('takuzuErase')
  assert('effacer les marques : les cases marquées, sans marque', named(events, 'takuzuCells')[0].cells.every(c => !c.mark) && !game.state.marked)
  assert('effacer sans marque : rien', send('takuzuErase').length === 0)
  send('takuzuHint')
  events = send('takuzuUndo')
  assert('annuler un indice : la case se vide et perd sa marque', named(events, 'takuzuCells')[0].cells.every(c => c.value === '-' && !c.mark) && !game.state.marked)
  assert('annuler garde les règles', game.tips.length === 2)
  for (let i = 0; i < MAX_TIPS + 3; i++) { send('takuzuHint') }
  assert(`au plus ${MAX_TIPS} règles`, game.tips.length === MAX_TIPS)
  events = startGame('1' + '-'.repeat(35))
  assert('nouvelle partie : règles et marques effacées', game.tips.length === 0 && game.marks.size === 0)
  events = send('takuzuHint')
  assert('aucun indice', same(named(events, 'takuzuTipAdded'), [{tip: 'Aucun indice disponible'}]) && named(events, 'takuzuCells').length === 0)
})

describe('TakuzuGame — grille générée, résolution et vérification', () => {
  random.seed(3)
  send('takuzuGenerate', {size: 8})
  assert('grille générée : item à « yes »', game.generated && values['game-takuzu-generated'] === 'yes')
  const start = game.grid.getEmptyCells().length
  let events = send('takuzuSolve')
  const cells = named(events, 'takuzuCells')[0].cells
  assert('résolution : toutes les cases vides, marquées', cells.length === start && cells.every(c => c.mark))
  assert('résolution : une règle qui compte les chiffres', named(events, 'takuzuTipAdded')[0].tip === `${start} chiffres déduits`)
  assert('résolution : un coup', game.history.length === 2)
  assert('grille remplie : vérification planifiée', scheduler.has('takuzu-check'))
  events = send('takuzuAutoCheck')
  assert('vérification automatique', same(named(events, 'takuzuChecked'), [{ok: true, complete: true, message: 'Grille valide.', cells: []}]))
  send('takuzuUndo')
  send('takuzuToggle', {index: game.grid.getEmptyCells()[0]})
  assert('grille incomplète : plus de vérification planifiée', !scheduler.has('takuzu-check'))
  startGame('1' + '-'.repeat(35))
  assert('énoncé validé : item à « no »', values['game-takuzu-generated'] === 'no')
  send('takuzuSet', {index: 1, value: '1'})
  send('takuzuSet', {index: 2, value: '1'})
  events = send('takuzuCheck')
  const result = named(events, 'takuzuChecked')[0]
  assert('vérification : les cases fautives', !result.ok && same(result.cells, [0, 1, 2]))
  assert('vérification automatique d\'une grille incomplète : rien', send('takuzuAutoCheck').length === 0)
})

describe('TakuzuGame — grille sauvegardée', () => {
  let events = send('takuzuSave')
  assert('sauvegarde : l\'item (énoncé et partie)', values['game-takuzu-grid'] === 'B11' + '-'.repeat(33))
  assert('sauvegarde : une grille à charger', same(named(events, 'takuzuState'), [STATE(true, true)]))
  random.seed(4)
  send('takuzuGenerate', {size: 6})
  send('takuzuSave')
  assert('sauvegarde d\'une grille générée : « g: » devant', values['game-takuzu-grid'].startsWith('g:'))
  startGame('1' + '-'.repeat(63))
  events = send('takuzuLoad')
  assert('chargement d\'une grille générée', game.grid.size === 6 && game.generated && values['game-takuzu-generated'] === 'yes' && same(named(events, 'takuzuGrid'), [{size: 6, editing: false}]))
  assert('chargement : historique à une grille', game.history.length === 1)
  game.setItem('game-takuzu-grid', 'B11' + '-'.repeat(33))
  send('takuzuLoad')
  assert('chargement d\'une sauvegarde sans « g: » : une grille saisie', !game.generated && game.grid.serialize().startsWith('B11'))
})

await describe('TakuzuGame — presse-papiers', async () => {
  startGame('-' + SOLUTION.slice(1))
  send('takuzuSet', {index: 0, value: '0'})
  await game.takuzuCopyDispatched()
  assert('copie : l\'énoncé seul, une ligne de texte par ligne', clipboard.text === ('-' + SOLUTION.slice(1)).match(/.{6}/g).join('\n'))
  // collé pendant la partie : un énoncé valide commence une partie
  clipboard.text = SOLUTION.slice(0, 18).replaceAll('1', '.') + '\n' + SOLUTION.slice(18)
  got.length = 0
  await game.takuzuPasteDispatched()
  assert('collage : « . » pour une case vide, blancs ignorés, l\'énoncé verrouillé', game.grid.statement() === SOLUTION.slice(0, 18).replaceAll('1', '-') + SOLUTION.slice(18) && !game.editing && named(got, 'takuzuValidated').length === 1)
  // un énoncé fautif attend dans la saisie
  clipboard.text = '111' + '-'.repeat(33)
  got.length = 0
  await game.takuzuPasteDispatched()
  assert('collage d\'un énoncé fautif : la saisie est demandée', game.editing && named(got, 'takuzuEditRequested').length === 1 && named(got, 'takuzuChecked')[0].cells.length === 3)
  send('routeChanged', EDIT)
  // collé pendant la saisie : il remplace le brouillon
  clipboard.text = '1' + '-'.repeat(63)
  await game.takuzuPasteDispatched()
  assert('collage pendant la saisie : le brouillon change de taille', game.editing && game.shown.size === 8 && game.shown.getIndex(0) === '1')
  await game.takuzuCopyDispatched()
  assert('copie pendant la saisie : le brouillon', clipboard.text.startsWith('1-------\n'))
  send('routeChanged', PLAY)
  clipboard.text = 'AB' + '-'.repeat(34)
  got.length = 0
  await game.takuzuPasteDispatched()
  assert('collage refusé (A, B) : un message, grille inchangée', named(got, 'takuzuMessage').length === 1 && named(got, 'takuzuCells').length === 0 && named(got, 'takuzuGrid').length === 0)
  assert('collage refusé : le message dit que le format ne convient pas', named(got, 'takuzuMessage')[0].message.startsWith('Le presse-papiers ne contient pas un énoncé de takuzu'))
  clipboard.text = ' \n '
  got.length = 0
  await game.takuzuPasteDispatched()
  assert('presse-papiers sans texte : son message', named(got, 'takuzuMessage')[0]?.message === 'Le presse-papiers ne contient pas de texte.')
  clipboard.fail = true
  got.length = 0
  await game.takuzuCopyDispatched()
  await game.takuzuPasteDispatched()
  assert('presse-papiers inaccessible : un message à chaque fois', named(got, 'takuzuMessage').length === 2)
  assert('lecture refusée par le navigateur : son message', named(got, 'takuzuMessage')[1].message.startsWith('Le navigateur a refusé'))
  clipboard.fail = false
})

describe('TakuzuGame — fin de partie pour les statistiques (gameEnded)', () => {
  startGame('-' + SOLUTION.slice(1))
  send('takuzuSet', {index: 0, value: '1'})
  assert('grille complète mais fausse : pas de fin', named(send('takuzuCheck'), 'gameEnded').length === 0)
  send('takuzuSet', {index: 0, value: '0'})
  let events = send('takuzuCheck')
  const ended = named(events, 'gameEnded')
  assert('grille complète et valide : gameEnded, une fois', ended.length === 1 && ended[0].game === 'takuzu' && ended[0].outcome === 'won' && ended[0].score === ended[0].duration)
  assert('détails : taille, origine (énoncé), indices, résolutions', same(ended[0].details, {size: 6, origin: 'statement', hints: 0, solves: 0}))
  assert('durée en secondes, date ISO locale, appareil', Number.isInteger(ended[0].duration) && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(ended[0].at) && ended[0].device === 'pc')
  assert('vérifiée de nouveau : pas une seconde fin', named(send('takuzuCheck'), 'gameEnded').length === 0)
  send('takuzuUndo')
  send('takuzuSet', {index: 0, value: '0'})
  assert('annulée puis refaite : pas une seconde fin', named(send('takuzuAutoCheck'), 'gameEnded').length === 0)
  const again = new TakuzuGame()
  again.release()
  assert('la fin déjà annoncée est gardée dans la session', again.stats.ended)
  random.seed(5)
  send('takuzuGenerate', {size: 6})
  send('takuzuHint')
  send('takuzuSolve')
  events = send('takuzuAutoCheck')
  const generated = named(events, 'gameEnded')[0]
  assert('grille générée, résolue : vérification automatique, origine, indices et résolutions comptés', generated !== undefined && same(generated.details, {size: 6, origin: 'generated', hints: 1, solves: 1}))
  // abandons : une autre grille remplace une partie commencée et pas gagnée
  random.seed(6)
  send('takuzuGenerate', {size: 6})
  assert('grille générée sans coup joué : pas d\'abandon', named(send('takuzuGenerate', {size: 6}), 'gameEnded').length === 0)
  send('takuzuSet', {index: game.grid.getEmptyCells()[0], value: '0'})
  let abandoned = named(send('takuzuGenerate', {size: 8}), 'gameEnded')
  assert('grille générée après un coup : abandonnée, durée, détails de la partie quittée', abandoned.length === 1 && abandoned[0].outcome === 'abandoned' && abandoned[0].score === null && Number.isInteger(abandoned[0].duration) && same(abandoned[0].details, {size: 6, origin: 'generated', hints: 0, solves: 0}))
  send('takuzuSet', {index: game.grid.getEmptyCells()[0], value: '1'})
  abandoned = named(startGame('-' + SOLUTION.slice(1)), 'gameEnded')
  assert('énoncé validé après un coup : abandonnée', abandoned.length === 1 && abandoned[0].outcome === 'abandoned' && abandoned[0].details.size === 8)
  send('takuzuSet', {index: 0, value: '0'})
  send('takuzuSave')
  abandoned = named(send('takuzuLoad'), 'gameEnded')
  assert('grille sauvegardée reprise après un coup : abandonnée, origine énoncé', abandoned.length === 1 && abandoned[0].outcome === 'abandoned' && same(abandoned[0].details, {size: 6, origin: 'statement', hints: 0, solves: 0}))
})

describe('TakuzuGame — partie en cours dans la session', () => {
  startGame('-11' + '-'.repeat(33))
  random.seed(1)
  send('takuzuHint')
  const saved = stored()
  assert('chaque action est gardée : historique, marques, règles, origine', same(saved.history, game.history) && same(saved.marks, [...game.marks]) && same(saved.tips, game.tips) && saved.generated === false && saved.draft === null)
  send('takuzuHint')
  send('takuzuUndo')
  assert('après une annulation, la session suit', same(stored().history, game.history))
  // une autre instance (un rechargement de la page) reprend la partie
  const again = new TakuzuGame()
  again.release()
  assert('rechargement : la grille', again.grid.serialize() === game.grid.serialize() && again.grid.size === 6)
  assert('rechargement : l\'historique (on peut annuler)', same(again.history, game.history) && again.state.undoable)
  assert('rechargement : marques et règles', same([...again.marks], [...game.marks]) && same(again.tips, game.tips) && again.state.marked)
  assert('rechargement : le temps de jeu reprend', game.stopwatch.running && again.stopwatch.running && again.stopwatch.elapsed >= stored().elapsed)
  again.stopwatch.stop() // la copie ne compte plus : seul le contrôleur du module garde la session
  // un rechargement pendant la saisie reprend le brouillon
  send('routeChanged', EDIT)
  send('takuzuSet', {index: 5, value: '0'})
  assert('saisie : le brouillon est gardé', same(stored().draft, game.draftHistory))
  const editing = new TakuzuGame()
  editing.release()
  assert('rechargement pendant la saisie : le brouillon et son historique', editing.editing && editing.shown.serialize() === game.shown.serialize() && editing.state.undoable)
  send('routeChanged', PLAY)
  assert('saisie abandonnée : plus de brouillon dans la session', stored().draft === null)
  // une session illisible : la partie commence vide
  storage.set(SESSION_KEY, JSON.stringify({history: ['01', 'abc'], marks: [0], tips: ['x']}))
  const broken = new TakuzuGame()
  broken.release()
  assert('session illisible : grille vide 8 × 8', broken.grid.size === 8 && broken.history.length === 1 && broken.marks.size === 0 && broken.tips.length === 0)
  storage.set(SESSION_KEY, JSON.stringify({history: ['-'.repeat(36)], marks: [0, 99, 'a'], tips: [], draft: ['AB']}))
  const marks = new TakuzuGame()
  marks.release()
  assert('marques sur des cases vides ou hors grille, brouillon illisible : ignorés', marks.grid.size === 6 && marks.marks.size === 0 && !marks.editing)
  storage.delete(SESSION_KEY)
  const fresh = new TakuzuGame()
  fresh.release()
  assert('nouvel onglet : grille vide 8 × 8', fresh.grid.size === 8 && fresh.grid.getFullCells().length === 0)
})
