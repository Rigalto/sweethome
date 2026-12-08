// tests/test-game-stats.mjs — node tests/run.mjs GameStats
// Les statistiques des jeux : la ligne d'une fin de partie, la clé libre, le contrôleur (onglets factices).

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {bus} from 'ricochet/core/bus.mjs'
import {GAME_STATS, MAX_DURATION, categoryOf, formatEnd, formatScore, freeKey, gameCategories, gameRecords, gameStats, gameSummary, isLong, periodRows, playBars,
  scoreBars, scoredRows, statsColumns, statsRow} from '/components/game-components/game-stats.mjs'

const ended = (game, more = {}) => ({game, outcome: 'won', score: 42, duration: 42.4, at: '2026-12-07T15:02:31', device: 'pc', details: {}, ...more})

describe('Statistiques — les lignes', () => {
  assert('les en-têtes : communs, du jeu, Autres', statsColumns('mines').join() === 'Fin,Résultat,Score,Durée,Appareil,Niveau,Largeur,Hauteur,Bombes,Découvertes,Sûres,Autres')
  assert('chaque jeu : nom, brique, sens et unité du score', Object.values(GAME_STATS).every(s => s.label && s.brick.length === 3 && ['low', 'high'].includes(s.better) && s.unit && s.columns.length > 0))
  const row = statsRow(ended('mines', {device: 'phone', details: {level: 'expert', width: 12, height: 20, bombs: 50, revealed: 190, safe: 190}}))
  assert('une partie gagnée : en français, durée arrondie', row.Fin === '2026-12-07T15:02:31' && row.Résultat === 'gagnée' && row.Score === 42 &&
    row.Durée === 42 && row.Appareil === 'téléphone' && row.Niveau === 'expert' && row.Bombes === 50 && row.Autres === '')
  const lost = statsRow(ended('breakout', {outcome: 'lost', score: 1230, details: {level: 3, bricks: 80, cheated: false}}))
  assert('… perdue ; oui / non', lost.Résultat === 'perdue' && lost.Triche === 'non' && lost.Niveau === 3)
  const gave = statsRow(ended('sudoku', {outcome: 'abandoned', score: null, details: {level: null, origin: 'statement', givens: 25}}))
  assert('… abandonnée, sans score ; niveau au-delà, énoncé ; détail absent vide', gave.Résultat === 'abandonnée' && gave.Score === '' &&
    gave.Niveau === 'au-delà' && gave.Origine === 'énoncé' && gave.Indices === '')
  assert('un détail inconnu : dans Autres, en JSON', statsRow(ended('wordle', {details: {word: 'ARBRE', hard: true}})).Autres === '{"hard":true}')
  assert('non valable : jeu, résultat, date ou durée', [ended('chess'), ended('wordle', {outcome: 'draw'}), ended('wordle', {at: ''}), ended('wordle', {duration: null}), null]
    .every(event => statsRow(event) === null))
  assert('la clé : la date, puis -2, -3', freeKey('a', new Set()) === 'a' && freeKey('a', new Set(['a'])) === 'a-2' && freeKey('a', new Set(['a', 'a-2'])) === 'a-3')
})

// des lignes du tableur, comme les donne DriveSheet
const line = (fin, résultat, score, durée, more = {}) => ({Fin: fin, Résultat: résultat, Score: score, Durée: durée, Appareil: 'PC', ...more})

describe('Statistiques — les calculs de la vue', () => {
  const mines = [
    line('2026-12-01T10:00:00', 'gagnée', 120, 120, {Niveau: 'expert'}),
    line('2026-12-01T11:00:00', 'perdue', '', 30, {Niveau: 'débutant'}),
    line('2026-12-03T09:00:00', 'gagnée', 40, 40, {Niveau: 'débutant'}),
    line('2026-12-05T09:00:00', 'abandonnée', '', MAX_DURATION + 1, {Niveau: 'débutant'}),
    line('2026-12-06T09:00:00', 'gagnée', 35, 35, {Niveau: 'intermédiaire', Appareil: 'téléphone'})
  ]
  const summary = gameSummary(mines, 'mines')
  assert('le résumé : par résultat ; la partie trop longue écartée des temps', summary.count === 5 && summary.won === 3 && summary.lost === 1 &&
    summary.abandoned === 1 && summary.time === 225 && summary.average === 65 && summary.excluded === 1 && summary.last === '2026-12-06T09:00:00')
  assert('… sans partie : zéros, pas de moyenne', gameSummary([], 'mines').count === 0 && Number.isNaN(gameSummary([], 'mines').average))
  assert('trop longue : au-delà de 2 h', isLong(mines[3], 'mines') && !isLong(mines[0], 'mines'))
  assert('les catégories : niveau · appareil, dans l\'ordre des niveaux', gameCategories(mines, 'mines').join('|') === 'débutant · PC|intermédiaire · téléphone|expert · PC' &&
    categoryOf(mines[4], 'mines') === 'intermédiaire · téléphone' && gameCategories(mines, 'wordle').length === 0)
  assert('… des tailles : dans l\'ordre des nombres', gameCategories([line('a', 'gagnée', 1, 1, {Taille: 10}), line('b', 'gagnée', 1, 1, {Taille: 6})], 'takuzu').join() === '6,10')
  assert('les scores : un temps, gagnées seulement, pas les écartées', scoredRows(mines, 'mines').map(r => r.Score).join() === '120,40,35')
  assert('… les meilleurs : le plus petit d\'abord', gameRecords(mines, 'mines', 2).map(r => r.Score).join() === '35,40')
  const arcade = [line('2026-12-01T10:00:00', 'perdue', 500, 60), line('2026-12-02T10:00:00', 'abandonnée', 900, 90), line('2026-12-03T10:00:00', 'perdue', 500, 40)]
  assert('… des points : toutes les parties, le plus grand d\'abord, à égalité la plus courte', gameRecords(arcade, 'asteroids').map(r => r.Durée).join() === '90,40,60')
  const bars = scoreBars(mines, 'mines')
  assert('les barres des scores : dans l\'ordre, le mois marqué au début', bars.map(b => b.value).join() === '120,40,35' && bars[0].mark === 'déc. 2026' && bars[1].mark === undefined &&
    bars[2].title === '06/12/2026 09:00 : 0:35')
  const play = playBars({mines, asteroids: arcade}, '2026-12-07')
  assert('le temps par jour : de la première partie à aujourd\'hui, en minutes, sans les écartées', play.length === 7 &&
    play.map(b => b.value).join() === '4,2,1,0,0,1,0' && play[0].mark === 'déc. 2026')
  assert('… aucune partie : aucune barre', playBars({mines: []}, '2026-12-07').length === 0)
  assert('la période : 30 jours, aujourd\'hui compris', periodRows([line('2026-11-08T23:59:59', 'perdue', '', 1), line('2026-11-07T10:00:00', 'perdue', '', 1)], 'month', '2026-12-07').length === 1 &&
    periodRows(mines, 'all', '2026-12-07').length === 5)
  assert('les textes : une fin, un temps, des essais, des points', formatEnd('2026-12-07T15:02:31-2') === '07/12/2026 15:02' && formatScore(65, 'sudoku') === '1:05' &&
    formatScore(1, 'wordle') === '1 essai' && formatScore(4, 'wordle') === '4 essais' && formatScore('', 'wordle') === '' && formatScore(12340, 'breakout').replace(/\s/g, ' ') === '12 340')
})

// un onglet factice : la copie locale, le tableur de Drive (null : pas de tableur), les lignes en attente
const drive = {exists: false, created: 0, pulls: 0}
const sheets = new Map()
const synced = [] // les onglets envoyés (sync)
const fakeSheet = game => {
  const sheet = {
    rows: null,
    pending: [],
    load: async () => sheet.rows,
    pull: async () => { drive.pulls++; if (!drive.exists) { return null } sheet.rows ??= []; sheet.pending = []; return sheet.rows },
    create: async rows => { drive.created++; drive.exists = true; sheet.rows = [...rows]; sheet.pending = []; return sheet.rows },
    put: async row => { (sheet.rows ??= []).push(row); sheet.pending.push(row.Fin) },
    sync: async () => { synced.push(game) }
  }
  sheets.set(game, sheet)
  return sheet
}

describe('Statistiques — le contrôleur', async () => {
  let online = false
  gameStats.makeSheet = fakeSheet
  gameStats.connected = () => online
  const changed = []
  bus.on('gameStatsChanged', payload => changed.push(payload.game))
  const error = console.error
  console.error = () => {}
  bus.emit('gameEnded', ended('wordle', {score: 4, details: {word: 'ARBRE'}}))
  bus.emit('gameEnded', ended('wordle', {outcome: 'lost', score: null}))
  bus.emit('gameEnded', ended('chess'))
  await gameStats.idle()
  console.error = error
  const wordle = sheets.get('wordle')
  assert('hors ligne : les lignes attendent dans la copie locale ; même seconde : -2', wordle.rows.map(r => r.Fin).join() === '2026-12-07T15:02:31,2026-12-07T15:02:31-2' &&
    wordle.rows[0].Mot === 'ARBRE' && drive.pulls === 0 && wordle.pending.length === 2)
  assert('… une annonce par partie écrite ; un jeu inconnu ignoré', changed.join() === 'wordle,wordle' && !sheets.has('chess'))
  online = true
  bus.emit('googleConnected', {})
  await gameStats.idle()
  assert('connecté : le tableur créé avec les lignes en attente ; les jeux sans partie pas ouverts', drive.created === 1 && wordle.pending.length === 0 &&
    wordle.rows.length === 2 && drive.pulls === 1)
  bus.emit('gameEnded', ended('takuzu', {details: {size: 8, origin: 'generated'}}))
  await gameStats.idle()
  assert('un autre jeu : son onglet lu dans le tableur existant, pas de second tableur', drive.created === 1 && sheets.get('takuzu').rows[0].Taille === 8)
  const pulls = drive.pulls
  bus.emit('gameEnded', ended('takuzu', {at: '2026-12-07T16:00:00'}))
  assert('… lu une seule fois par session', (await gameStats.rows('takuzu')).length === 2 && drive.pulls === pulls)
  // « Mettre à jour toutes les informations »
  await gameStats.sync()
  assert('sync : chaque onglet ouvert envoie ses parties', synced.length === sheets.size && synced.includes('takuzu'))
  changed.length = 0
  const before = drive.pulls
  await gameStats.forget()
  assert('forget : la vue prévenue, tout est à relire', changed.length === 1 && changed[0] === null)
  await gameStats.rows('takuzu')
  assert('… l\'onglet relu dans Drive', drive.pulls === before + 1)
})
