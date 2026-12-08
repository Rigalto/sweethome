// tests/test-mastermind.mjs — node tests/run.mjs Mastermind
// Le Mastermind (components/game-components/game-mastermind.mjs) : résultat d'un essai, réglages, saisie et curseur,
// essais, tirage du secret ; le contrôleur : réglages pour la prochaine partie, fin, abandon, session, statistiques.

import {storage} from './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {bus} from 'ricochet/core/bus.mjs'
import {random} from 'ricochet/ricochet-utils.mjs'
import {MASTERMIND_ITEMS, MastermindController, MastermindGame, mastermindController as controller, mastermindSettings, scoreCode}
  from '/components/game-components/game-mastermind.mjs'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const SESSION_KEY = 'ricochet-session-game-mastermind'
const stored = () => JSON.parse(storage.get(SESSION_KEY) ?? 'null')

describe('Mastermind — résultat d\'un essai', () => {
  assert('trouvé : tout bien placé', same(scoreCode([1, 2, 3, 4], [1, 2, 3, 4]), {exact: 4, misplaced: 0}))
  assert('rien de commun', same(scoreCode([5, 5, 6, 6], [1, 2, 3, 4]), {exact: 0, misplaced: 0}))
  assert('tout mal placé', same(scoreCode([4, 3, 2, 1], [1, 2, 3, 4]), {exact: 0, misplaced: 4}))
  assert('doubles : chaque pion du secret ne compte qu\'une fois', same(scoreCode([1, 1, 2, 3], [1, 2, 1, 1]), {exact: 1, misplaced: 2}))
  assert('un pion bien placé n\'est pas compté mal placé', same(scoreCode([1, 1, 1, 1], [1, 2, 3, 4]), {exact: 1, misplaced: 0}))
  assert('six colonnes', same(scoreCode([1, 2, 3, 4, 5, 6], [6, 2, 3, 4, 5, 1]), {exact: 4, misplaced: 2}))
})

describe('Mastermind — réglages', () => {
  assert('par défaut : 4 colonnes, 6 couleurs, sans doubles', same(mastermindSettings(), {columns: 4, colors: 6, doubles: false}))
  assert('dans les limites ; les items (texte, yes)', same(mastermindSettings({columns: '9', colors: '2', doubles: 'yes'}), {columns: 6, colors: 5, doubles: true}))
  assert('sans doubles, moins de couleurs que de colonnes : doubles permis', mastermindSettings({columns: 6, colors: 5, doubles: false}).doubles === true)
})

describe('Mastermind — saisie et essais', () => {
  const game = new MastermindGame({columns: 4, colors: 6})
  game.start(undefined, [1, 2, 3, 4])
  game.place(5)
  game.place(6)
  assert('une couleur : sous le curseur, qui avance', same(game.input, [5, 6, 0, 0]) && game.cursor === 2)
  assert('couleur hors des réglages : refusée', !game.place(7) && !game.place(0))
  game.select(0)
  game.place(1)
  assert('le curseur replacé : la couleur remplace, puis la case vide suivante', same(game.input, [1, 6, 0, 0]) && game.cursor === 2)
  game.place(2)
  game.place(3)
  assert('la ligne pleine : le curseur reste sur la dernière case', same(game.input, [1, 6, 2, 3]) && game.cursor === 3)
  assert('effacer : la case du curseur', game.erase() && same(game.input, [1, 6, 2, 0]) && game.cursor === 3)
  assert('effacer une case vide : la précédente', game.erase() && same(game.input, [1, 6, 0, 0]) && game.cursor === 2)
  assert('incomplète : refusée', same(game.submit(), {ok: false, reason: 'incomplete'}) && game.guesses.length === 0)
  game.place(2)
  game.place(3)
  assert('un essai : son résultat, une nouvelle ligne vide', same(game.submit(), {ok: true, exact: 1, misplaced: 2}) && same(game.input, [0, 0, 0, 0]) &&
    game.cursor === 0 && game.state === 'playing')
  for (const color of [1, 2, 3, 4]) { game.place(color) }
  assert('trouvé : gagnée, plus de saisie', game.submit().exact === 4 && game.state === 'won' && !game.place(1) && game.submit().reason === 'ended')
  random.seed(7)
  const draws = Array.from({length: 30}, () => (game.start({columns: 6, colors: 8, doubles: false}), game.secret))
  assert('sans doubles : six couleurs différentes, de 1 à 8', draws.every(s => s.length === 6 && new Set(s).size === 6 && s.every(c => c >= 1 && c <= 8)))
  const doubled = Array.from({length: 30}, () => (game.start({columns: 6, colors: 5, doubles: true}), game.secret))
  assert('avec doubles : des répétitions, de 1 à 5', doubled.some(s => new Set(s).size < 6) && doubled.every(s => s.every(c => c >= 1 && c <= 5)))
})

describe('Mastermind — le contrôleur', () => {
  const got = []
  for (const name of ['mastermindStarted', 'mastermindInput', 'mastermindGuess', 'mastermindRejected', 'mastermindEnded', 'gameEnded']) {
    bus.on(name, payload => got.push([name, payload]))
  }
  const send = (name, payload) => { got.length = 0; bus.emit(name, payload); return [...got] }
  const named = (events, name) => events.filter(e => e[0] === name).map(e => e[1])
  const startWith = secret => { send('mastermindNew'); controller.game.start(undefined, secret) }

  startWith([1, 2, 3, 4])
  let events = send('mastermindColor', {color: 2})
  assert('une couleur : la saisie et le curseur', same(named(events, 'mastermindInput'), [{input: [2, 0, 0, 0], cursor: 1}]) && stored().input[0] === 2)
  assert('le curseur : une case, ou un pas', (send('mastermindSelect', {index: 3}), controller.game.cursor === 3) &&
    (send('mastermindMove', {step: -1}), controller.game.cursor === 2) && send('mastermindMove', {step: 0}).length === 0)
  events = send('mastermindSubmit')
  assert('incomplète : refusée', same(named(events, 'mastermindRejected'), [{reason: 'incomplete'}]))
  send('mastermindSelect', {index: 0})
  for (const color of [2, 1, 3, 3]) { send('mastermindColor', {color}) }
  events = send('mastermindSubmit')
  assert('un essai : sa ligne, son résultat', same(named(events, 'mastermindGuess'), [{row: 0, code: [2, 1, 3, 3], exact: 1, misplaced: 2}]))
  // les réglages : pour la prochaine partie seulement
  controller.itemsChanged({[MASTERMIND_ITEMS.columns]: '5', [MASTERMIND_ITEMS.colors]: '7', [MASTERMIND_ITEMS.doubles]: 'yes'})
  assert('les réglages lus dans les items', same(controller.settings, {columns: 5, colors: 7, doubles: true}))
  assert('réglages changés : la partie en cours continue avec les siens', controller.game.settings.columns === 4 && controller.game.guesses.length === 1)
  for (const color of [1, 2, 3, 4]) { send('mastermindColor', {color}) }
  events = send('mastermindSubmit')
  const ended = named(events, 'gameEnded')[0]
  assert('trouvé : la fin, le secret', same(named(events, 'mastermindEnded'), [{state: 'won', secret: [1, 2, 3, 4]}]))
  assert('… les statistiques : essais, réglages de la partie', ended.game === 'mastermind' && ended.outcome === 'won' && ended.score === 2 &&
    same(ended.details, {columns: 4, colors: 6, doubles: false, attempts: 2}))
  events = send('mastermindSubmit')
  assert('Entrée après la fin : une nouvelle partie, avec les nouveaux réglages', named(events, 'mastermindStarted').length === 1 &&
    same(controller.game.settings, {columns: 5, colors: 7, doubles: true}) && named(events, 'gameEnded').length === 0)
  send('mastermindColor', {color: 1})
  events = send('mastermindNew')
  assert('nouvelle partie pendant une partie commencée : abandonnée', named(events, 'gameEnded')[0]?.outcome === 'abandoned' &&
    named(events, 'gameEnded')[0].score === null)
  assert('nouvelle partie pas commencée : rien aux statistiques', named(send('mastermindNew'), 'gameEnded').length === 0)
  // la session : une partie reprise
  controller.game.start(undefined, [5, 4, 3, 2, 1])
  for (const color of [1, 1, 1, 1, 1]) { send('mastermindColor', {color}) }
  send('mastermindSubmit')
  send('mastermindColor', {color: 7})
  const restored = new MastermindController()
  assert('la partie reprise de la session : secret, essais, saisie', same(restored.game.secret, [5, 4, 3, 2, 1]) && restored.game.guesses.length === 1 &&
    restored.game.guesses[0].exact === 1 && restored.game.input[0] === 7 && restored.game.cursor === 1)
  storage.set(SESSION_KEY, JSON.stringify({settings: {columns: 4, colors: 6}, secret: [9, 9, 9, 9], guesses: []}))
  assert('une session illisible : une nouvelle partie', new MastermindController().game.secret.every(c => c >= 1 && c <= 7))
})
