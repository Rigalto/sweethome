// tests/test-game-stats.mjs — node tests/run.mjs GameStats
// Les statistiques des jeux : la ligne d'une fin de partie, la clé libre, le contrôleur (onglets factices).

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {bus} from 'ricochet/core/bus.mjs'
import {GAME_STATS, freeKey, gameStats, statsColumns, statsRow} from '/components/game-components/game-stats.mjs'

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

// un onglet factice : la copie locale, le tableur de Drive (null : pas de tableur), les lignes en attente
const drive = {exists: false, created: 0, pulls: 0}
const sheets = new Map()
const fakeSheet = game => {
  const sheet = {
    rows: null,
    pending: [],
    load: async () => sheet.rows,
    pull: async () => { drive.pulls++; if (!drive.exists) { return null } sheet.rows ??= []; sheet.pending = []; return sheet.rows },
    create: async rows => { drive.created++; drive.exists = true; sheet.rows = [...rows]; sheet.pending = []; return sheet.rows },
    put: async row => { (sheet.rows ??= []).push(row); sheet.pending.push(row.Fin) }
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
})
