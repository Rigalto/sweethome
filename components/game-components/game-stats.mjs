/**
 * Les statistiques des jeux (brique `gam-gst`) : chaque fin de partie, annoncée par un jeu (`gameEnded`), est écrite
 * dans un tableur de Google Drive ; la vue des statistiques (à venir) lit ce tableur.
 *
 * - **Le tableur** : `SweetHome/data/gam/gst/statistiques`, un onglet par jeu (`wordle`, `421`, `sudoku`…), nommé par
 *   la clé du jeu dans `GAME_STATS`. Chaque onglet a les colonnes communes `Fin` (la clé : date et heure locales de la
 *   fin, à la seconde ; `-2`, `-3`… ajouté si deux parties finissent dans la même seconde), `Résultat` (gagnée, perdue,
 *   abandonnée), `Score` (vide sans score), `Durée` (secondes de jeu), `Appareil` (PC, téléphone) ; puis les colonnes
 *   du jeu (ses `details`, valeurs en français : niveaux, origines, oui/non) ; puis `Autres` (JSON des détails que
 *   `GAME_STATS` ne connaît pas encore : rien n'est perdu quand un jeu évolue avant cette brique). Les valeurs sont
 *   en français, pour travailler le tableur dans Google Drive.
 * - **Tout est gardé** : les parties trop longues (restées affichées des heures) seront écartées par la vue, pas ici.
 * - **Le contrôleur** (`gameStats`, créé à l'import ; importé au démarrage de l'application, il ne fait rien tant
 *   qu'aucune partie ne finit) : à la première partie d'un jeu, ouvre son onglet (copie locale du navigateur, puis
 *   Drive ; le tableur créé s'il n'existe pas, l'onglet ajouté s'il manque), puis y ajoute une ligne. Les écritures
 *   passent une à la fois (pas deux créations du tableur). Sans compte Google, les lignes attendent dans la copie
 *   locale (`DriveSheet`) ; à la connexion, les onglets qui ont des lignes en attente sont ouverts (et le tableur
 *   créé au besoin).
 * - **La vue** (`game-stats`, route `#gam/gst/table`) : la période (tout, 12 mois, 30 jours ; menu de l'engrenage de
 *   la barre de la vue, `game-stats-settings`), puis des onglets :
 *   **Général** (une ligne par jeu : parties, gagnées, perdues, abandonnées, temps, dernière partie ; un clic ouvre
 *   l'onglet du jeu ; le temps de jeu par jour, en minutes) et un onglet par jeu, avec l'icône de sa brique (sur
 *   téléphone, l'icône seule) : sa catégorie (`groups` : le niveau et l'appareil au démineur…), le résumé, les dix
 *   meilleurs scores, les scores des dernières parties, les vingt dernières parties. Un jeu sans partie garde son
 *   onglet, statistiques grisées. Une partie plus longue que `maxDuration` (2 h par défaut) compte dans le nombre de
 *   parties, pas dans les temps ni les scores (« écartées »). Lue par `gameStats.rows(game)`, refaite à chaque
 *   `gameStatsChanged`.
 * - **« Mettre à jour toutes les informations »** (en-tête) : les parties qui attendent partent d'abord dans Drive
 *   (`sync`) ; une fois les copies locales oubliées, chaque onglet est relu dans Drive, et la vue avec (`forget`).
 *
 * @module game-stats
 */

import {WComponent, WController, css, displayMode, escapeHtml} from 'ricochet/ricochet.mjs'
import {addDays, formatDuration, formatNumber, today as localDay} from 'ricochet/ricochet-utils.mjs'
import 'ricochet/ui/rc-bar-chart.mjs'
import 'ricochet/ui/rc-tabs.mjs'
import {universBricksIcon} from '/components/config/com-param-brick.mjs'
import '/components/view-components/view-shared.mjs' // <view-title>
import {googleAccount} from 'ricochet/adapters/google.mjs'
import {DriveSheet} from 'ricochet/adapters/drive-sheet.mjs'
import {LOCAL_DATABASE} from '/components/com-components/com-google-drive.mjs'

// les valeurs en français des détails
const YES_NO = {true: 'oui', false: 'non'}
const LEVELS = {beginner: 'débutant', intermediate: 'intermédiaire', expert: 'expert', custom: 'personnalisé'}
const SUDOKU_LEVELS = {easy: 'facile', medium: 'moyen', hard: 'difficile', null: 'au-delà'}
const ORIGINS = {generated: 'générée', statement: 'énoncé'}

/**
 * Les jeux, par leur nom dans `gameEnded` (`game`) : `label` (nom affiché), `brick` (sa brique, pour l'icône),
 * `better` (`low` : le plus petit score est le meilleur ; `high` : le plus grand), `unit` (du score), `columns`
 * (les colonnes propres au jeu : `[clé de details, en-tête, valeurs en français]`), `groups` (les en-têtes qui
 * font les catégories : on ne compare que des parties de la même catégorie), `maxDuration` (secondes ; au-delà, la
 * partie est écartée des temps et des scores ; `MAX_DURATION` par défaut). Un jeu ajouté : une entrée.
 */
export const GAME_STATS = {
  wordle: {label: 'Wordle', brick: 'wrd', better: 'low', unit: 'essais', columns: [['word', 'Mot']]},
  421: {label: '421', brick: 'fto', better: 'low', unit: 's', columns: [['lines', 'Suites'], ['found', 'Trouvées'], ['errors', 'Erreurs']]},
  takuzu: {
    label: 'Takuzu',
    brick: 'tkz',
    better: 'low',
    unit: 's',
    columns: [['size', 'Taille'], ['origin', 'Origine', ORIGINS], ['hints', 'Indices'], ['solves', 'Solutions']],
    groups: ['Taille']
  },
  sudoku: {
    label: 'Sudoku',
    brick: 'sdk',
    better: 'low',
    unit: 's',
    columns: [['level', 'Niveau', SUDOKU_LEVELS], ['origin', 'Origine', ORIGINS], ['givens', 'Données'], ['hints', 'Indices'],
      ['checks', 'Vérifications'], ['autoNotes', 'Notes auto'], ['assists', 'Aides']],
    groups: ['Niveau']
  },
  mines: {
    label: 'Démineur',
    brick: 'min',
    better: 'low',
    unit: 's',
    columns: [['level', 'Niveau', LEVELS], ['width', 'Largeur'], ['height', 'Hauteur'], ['bombs', 'Bombes'],
      ['revealed', 'Découvertes'], ['safe', 'Sûres']],
    groups: ['Niveau', 'Appareil']
  },
  puzzle: {
    label: 'Puzzle',
    brick: 'puz',
    better: 'low',
    unit: 's',
    columns: [['level', 'Niveau', LEVELS], ['rows', 'Lignes'], ['columns', 'Colonnes'], ['images', 'Images'],
      ['cleared', 'Dégagées'], ['moves', 'Coups'], ['shuffles', 'Mélanges']],
    groups: ['Niveau', 'Appareil']
  },
  mastermind: {
    label: 'Mastermind',
    brick: 'mmd',
    better: 'low',
    unit: 'essais',
    columns: [['columns', 'Colonnes'], ['colors', 'Couleurs'], ['doubles', 'Doubles', YES_NO], ['attempts', 'Essais']],
    groups: ['Colonnes', 'Couleurs', 'Doubles']
  },
  breakout: {
    label: 'Casse-brique',
    brick: 'bko',
    better: 'high',
    unit: 'points',
    columns: [['level', 'Niveau'], ['bricks', 'Briques'], ['cheated', 'Triche', YES_NO]]
  },
  asteroids: {label: 'Asteroids', brick: 'ast', better: 'high', unit: 'points', columns: [['levels', 'Niveaux'], ['asteroids', 'Astéroïdes'], ['aliens', 'Aliens']]},
  invaders: {label: 'Space Invaders', brick: 'spi', better: 'high', unit: 'points', columns: [['waves', 'Vagues'], ['kills', 'Abattus'], ['bosses', 'Boss']]},
  aliens: {label: 'Aliens', brick: 'alx', better: 'high', unit: 'points', columns: [['kills', 'Abattus'], ['planesHit', 'Avions touchés']]}
}

/** La durée au-delà de laquelle une partie est écartée des temps et des scores (secondes) : restée affichée. */
export const MAX_DURATION = 2 * 3600
/** Les colonnes communes à tous les jeux ; `Fin` est la clé. */
export const COMMON_COLUMNS = ['Fin', 'Résultat', 'Score', 'Durée', 'Appareil']
/** Le résultat d'une partie, en français. */
export const OUTCOMES = {won: 'gagnée', lost: 'perdue', abandoned: 'abandonnée'}
/** L'appareil, en français. */
export const DEVICES = {pc: 'PC', phone: 'téléphone'}

/**
 * Les en-têtes de l'onglet d'un jeu : communs, du jeu, puis `Autres`.
 * @param {string} game - Le nom du jeu.
 * @returns {string[]}
 */
export const statsColumns = game => [...COMMON_COLUMNS, ...GAME_STATS[game].columns.map(([, header]) => header), 'Autres']

// une valeur de détail pour le tableur : traduite si le jeu le dit, '' pour rien
const cell = (value, values) => {
  if (value === undefined || value === null) { return values?.null ?? '' }
  if (values !== undefined && String(value) in values) { return values[String(value)] }
  return typeof value === 'object' ? JSON.stringify(value) : value
}

/**
 * La ligne du tableur d'une fin de partie ; `null` si l'événement n'est pas valable (jeu inconnu, résultat inconnu,
 * date ou durée absente).
 * @param {object} event - `gameEnded` : `{game, outcome, score, duration, at, device, details}`.
 * @returns {object|null} La ligne, ses clés sont les en-têtes.
 */
export const statsRow = event => {
  const stats = GAME_STATS[event?.game]
  if (stats === undefined || !(event.outcome in OUTCOMES) || typeof event.at !== 'string' || event.at === '' ||
    !Number.isFinite(event.duration)) { return null }
  const details = event.details ?? {}
  const row = {
    Fin: event.at,
    Résultat: OUTCOMES[event.outcome],
    Score: Number.isFinite(event.score) ? event.score : '',
    Durée: Math.round(event.duration),
    Appareil: DEVICES[event.device] ?? event.device ?? ''
  }
  for (const [key, header, values] of stats.columns) { row[header] = cell(details[key], values) }
  const known = new Set(stats.columns.map(([key]) => key))
  const others = Object.fromEntries(Object.entries(details).filter(([key]) => !known.has(key)))
  row.Autres = Object.keys(others).length === 0 ? '' : JSON.stringify(others)
  return row
}

/**
 * Une clé libre : la date de fin, ou suivie de `-2`, `-3`… si elle est déjà prise.
 * @param {string} at - La date de fin.
 * @param {Set<string>} taken - Les clés de l'onglet.
 * @returns {string}
 */
export const freeKey = (at, taken) => {
  if (!taken.has(at)) { return at }
  let n = 2
  while (taken.has(`${at}-${n}`)) { n++ }
  return `${at}-${n}`
}

/**
 * Le contrôleur des statistiques : écrit chaque fin de partie dans l'onglet de son jeu.
 *
 * @listens {{game: string, outcome: string, score: ?number, duration: number, at: string, device: string, details: object}} gameEnded - Une partie finie.
 * @listens {{}} googleConnected - Les onglets qui ont des lignes en attente sont ouverts.
 * @fires gameStatsChanged - `{game}` : une partie écrite dans la copie locale ; `{game: null}` : tout est à relire
 *   (`forget`).
 */
export class GameStatsController extends WController {
  #sheets = new Map() // jeu → DriveSheet
  #synced = new Set() // les jeux dont l'onglet a été lu (ou créé) dans Drive pendant cette session
  #queue = Promise.resolve() // les écritures, une à la fois

  constructor () {
    super()
    /** Crée l'onglet d'un jeu (remplacé par les tests). */
    this.makeSheet = game => new DriveSheet({
      account: googleAccount,
      path: ['SweetHome', 'data', 'gam', 'gst'],
      file: 'statistiques',
      tab: game,
      columns: statsColumns(game),
      key: 'Fin',
      name: `statistiques/gam/${game}`,
      database: LOCAL_DATABASE,
      source: `statistiques ${GAME_STATS[game].label}`
    })
    /** Le compte Google est-il connecté (remplacé par les tests) ? */
    this.connected = () => googleAccount.connected
    this.listen(['gameEnded', 'googleConnected'])
  }

  /**
   * Les lignes d'un jeu : celles de Drive à la première demande de la session (compte connecté), sinon la copie
   * locale.
   * @param {string} game - Le nom du jeu.
   * @returns {Promise<object[]>}
   */
  rows (game) { return this.#enqueue(() => this.#open(game)) }

  /** Attend la fin des écritures en cours (tests). */
  idle () { return this.#queue }

  /**
   * Envoie dans Drive les parties qui attendent (« Mettre à jour toutes les informations », avant d'oublier les
   * copies locales).
   * @returns {Promise<void>}
   */
  sync () { return this.#enqueue(() => Promise.all([...this.#sheets.values()].map(sheet => sheet.sync()))) }

  /**
   * Après l'oubli des copies locales (« Mettre à jour toutes les informations », `DriveSheet.forgetAll`) : chaque
   * onglet sera relu dans Drive à sa prochaine demande ; la vue est prévenue (`gameStatsChanged {game: null}`) et
   * relit tout.
   * @returns {Promise<void>}
   */
  forget () {
    return this.#enqueue(() => {
      this.#synced.clear()
      this.emit('gameStatsChanged', {game: null})
    })
  }

  gameEndedDispatched (event) {
    const row = statsRow(event)
    if (row === null) {
      console.error('Statistiques des jeux : fin de partie non valable', event)
      return
    }
    this.#enqueue(async () => {
      const rows = await this.#open(event.game)
      row.Fin = freeKey(row.Fin, new Set(rows.map(r => String(r.Fin))))
      await this.#sheet(event.game).put(row)
      this.emit('gameStatsChanged', {game: event.game})
    })
  }

  googleConnectedDispatched () {
    this.#enqueue(async () => {
      for (const game of Object.keys(GAME_STATS)) {
        if (this.#synced.has(game)) { continue }
        const sheet = this.#sheet(game)
        if (await sheet.load() !== null && sheet.pending.length > 0) { await this.#open(game) }
      }
    })
  }

  #sheet (game) {
    if (!this.#sheets.has(game)) { this.#sheets.set(game, this.makeSheet(game)) }
    return this.#sheets.get(game)
  }

  // l'onglet d'un jeu, lu dans Drive une fois par session (créé s'il n'existe pas) ; sans Drive : la copie locale
  async #open (game) {
    const sheet = this.#sheet(game)
    const local = (await sheet.load()) ?? []
    if (this.#synced.has(game) || !this.connected()) { return local }
    try {
      const pulled = await sheet.pull()
      const rows = pulled ?? (await sheet.create(local))
      this.#synced.add(game)
      return rows
    } catch (error) {
      console.error(`Statistiques des jeux : onglet ${game} non lu dans Drive`, error)
      return local
    }
  }

  #enqueue (task) {
    const run = this.#queue.then(task)
    this.#queue = run.catch(error => console.error('Statistiques des jeux', error))
    return run
  }
}

/** Le contrôleur des statistiques, créé à l'import (au démarrage de l'application). */
export const gameStats = new GameStatsController()

// ================================================================== les calculs de la vue

const OUTCOME_KEYS = Object.fromEntries(Object.entries(OUTCOMES).map(([key, text]) => [text, key])) // gagnée → won

/** Les périodes de la vue : leur nombre de jours (`all` : tout). */
export const PERIODS = {all: 0, year: 365, month: 30}

/**
 * Les lignes d'une période : celles finies depuis `days` jours (aujourd'hui compris).
 * @param {object[]} rows - Les lignes.
 * @param {string} period - `all`, `year` ou `month`.
 * @param {string} today - Aujourd'hui (`AAAA-MM-JJ`).
 * @returns {object[]}
 */
export const periodRows = (rows, period, today) => {
  const days = PERIODS[period] ?? 0
  if (days === 0) { return rows }
  const from = addDays(today, 1 - days)
  return rows.filter(row => String(row.Fin).slice(0, 10) >= from)
}

const number = value => value === '' || value === null || value === undefined ? NaN : Number(value)
const outcomeOf = row => OUTCOME_KEYS[row.Résultat] ?? ''

/**
 * Une partie restée affichée trop longtemps : écartée des temps et des scores.
 * @param {object} row - La ligne.
 * @param {string} game - Le jeu.
 * @returns {boolean}
 */
export const isLong = (row, game) => number(row.Durée) > (GAME_STATS[game].maxDuration ?? MAX_DURATION)

/**
 * La catégorie d'une partie : les valeurs de ses colonnes `groups`, jointes par ` · ` ; `''` pour un jeu sans
 * catégorie.
 * @param {object} row - La ligne.
 * @param {string} game - Le jeu.
 * @returns {string}
 */
export const categoryOf = (row, game) => (GAME_STATS[game].groups ?? []).map(header => String(row[header] ?? '')).join(' · ')

/**
 * Les catégories d'un jeu présentes dans ses lignes, dans l'ordre des valeurs du jeu (débutant, intermédiaire,
 * expert…), puis des nombres (tailles), puis des textes.
 * @param {object[]} rows - Les lignes.
 * @param {string} game - Le jeu.
 * @returns {string[]}
 */
export const gameCategories = (rows, game) => {
  const stats = GAME_STATS[game]
  const groups = stats.groups ?? []
  if (groups.length === 0) { return [] }
  const rank = (header, value) => {
    const values = stats.columns.find(([, name]) => name === header)?.[2] ?? (header === 'Appareil' ? DEVICES : undefined)
    const index = values === undefined ? -1 : Object.values(values).indexOf(value)
    return index === -1 ? [1, value] : [0, index]
  }
  const compare = (a, b) => {
    for (let i = 0; i < groups.length; i++) {
      const [ka, va] = rank(groups[i], a[i])
      const [kb, vb] = rank(groups[i], b[i])
      if (ka !== kb) { return ka - kb }
      if (va !== vb) { return typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb), 'fr', {numeric: true}) }
    }
    return 0
  }
  const seen = new Map()
  for (const row of rows) { seen.set(categoryOf(row, game), groups.map(header => String(row[header] ?? ''))) }
  return [...seen.entries()].sort((a, b) => compare(a[1], b[1])).map(([category]) => category)
}

/**
 * Le résumé des parties d'un jeu : leur nombre par résultat, le temps de jeu (sans les parties écartées), le temps
 * moyen d'une partie gagnée, le nombre de parties écartées, la dernière fin.
 * @param {object[]} rows - Les lignes.
 * @param {string} game - Le jeu.
 * @returns {{count: number, won: number, lost: number, abandoned: number, time: number, average: number, excluded: number, last: string}}
 */
export const gameSummary = (rows, game) => {
  const summary = {count: rows.length, won: 0, lost: 0, abandoned: 0, time: 0, average: NaN, excluded: 0, last: ''}
  let wonTime = 0
  let wonCount = 0
  for (const row of rows) {
    const outcome = outcomeOf(row)
    if (outcome in summary) { summary[outcome]++ }
    if (String(row.Fin) > summary.last) { summary.last = String(row.Fin) }
    if (isLong(row, game)) { summary.excluded++; continue }
    const duration = number(row.Durée)
    if (!Number.isFinite(duration)) { continue }
    summary.time += duration
    if (outcome === 'won') { wonTime += duration; wonCount++ }
  }
  if (wonCount > 0) { summary.average = wonTime / wonCount }
  return summary
}

/**
 * Les parties qui ont un score à comparer, de la plus ancienne à la plus récente : un score, pas écartées ; gagnées
 * pour un jeu où le plus petit score est le meilleur (un temps, des essais), toutes sinon (les points d'une partie
 * perdue).
 * @param {object[]} rows - Les lignes.
 * @param {string} game - Le jeu.
 * @returns {object[]}
 */
export const scoredRows = (rows, game) => rows.filter(row => Number.isFinite(number(row.Score)) && !isLong(row, game) &&
  (GAME_STATS[game].better !== 'low' || outcomeOf(row) === 'won')).sort((a, b) => String(a.Fin).localeCompare(String(b.Fin)))

/**
 * Les meilleurs scores d'un jeu, dans le sens du jeu ; à score égal, la partie la plus courte, puis la plus ancienne.
 * @param {object[]} rows - Les lignes.
 * @param {string} game - Le jeu.
 * @param {number} [count] - Le nombre de scores.
 * @returns {object[]}
 */
export const gameRecords = (rows, game, count = 10) => {
  const sign = GAME_STATS[game].better === 'low' ? 1 : -1
  return scoredRows(rows, game).sort((a, b) => sign * (number(a.Score) - number(b.Score)) || number(a.Durée) - number(b.Durée) ||
    String(a.Fin).localeCompare(String(b.Fin))).slice(0, count)
}

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

/**
 * Une fin de partie lisible : `07/12/2026 15:02`.
 * @param {string} end - La fin (`AAAA-MM-JJTHH:MM:SS`, peut-être suivie de `-2`).
 * @returns {string}
 */
export const formatEnd = end => {
  const text = String(end ?? '')
  return /^\d{4}-\d\d-\d\d/.test(text) ? `${text.slice(8, 10)}/${text.slice(5, 7)}/${text.slice(0, 4)}${text.length >= 16 ? ` ${text.slice(11, 16)}` : ''}` : text
}

/**
 * Un temps de jeu lisible : `1:05`, `1:02:03`.
 * @param {number} seconds - Les secondes.
 * @returns {string}
 */
export const formatTime = seconds => Number.isFinite(seconds) ? formatDuration(Math.round(seconds) * 1000, {style: 'clock'}) : '—'

/**
 * Un score lisible, selon son unité : un temps (`1:05`), des essais (`4 essais`), des points (`12 340`).
 * @param {*} score - Le score.
 * @param {string} game - Le jeu.
 * @returns {string}
 */
export const formatScore = (score, game) => {
  const value = number(score)
  if (!Number.isFinite(value)) { return '' }
  const {unit} = GAME_STATS[game]
  if (unit === 's') { return formatTime(value) }
  if (unit === 'essais') { return `${value} essai${value > 1 ? 's' : ''}` }
  return formatNumber(value, {locale: 'fr-FR'})
}

/**
 * Les barres des scores des dernières parties (les plus récentes à droite), un mois marqué à son changement.
 * @param {object[]} rows - Les lignes.
 * @param {string} game - Le jeu.
 * @param {number} [count] - Le nombre de parties.
 * @returns {{value: number, label: string, title: string, mark?: string}[]}
 */
export const scoreBars = (rows, game, count = 50) => {
  let previous = ''
  return scoredRows(rows, game).slice(-count).map((row, index) => {
    const month = String(row.Fin).slice(0, 7)
    const mark = month !== previous ? `${MONTHS[Number(month.slice(5, 7)) - 1]}${index === 0 || month.endsWith('-01') ? ` ${month.slice(0, 4)}` : ''}` : undefined
    previous = month
    return {value: number(row.Score), label: '', title: `${formatEnd(row.Fin)} : ${formatScore(row.Score, game)}`, ...(mark ? {mark} : {})}
  })
}

/**
 * Les barres du temps de jeu par jour, en minutes, tous jeux confondus (sans les parties écartées) : de la première
 * partie à aujourd'hui (au plus `limit` jours), le premier de chaque mois marqué.
 * @param {Object<string, object[]>} rowsByGame - Les lignes de chaque jeu.
 * @param {string} today - Aujourd'hui.
 * @param {number} [limit] - Le nombre de jours au plus.
 * @returns {{value: number, label: string, title: string, mark?: string}[]}
 */
export const playBars = (rowsByGame, today, limit = 365) => {
  const seconds = new Map()
  for (const [game, rows] of Object.entries(rowsByGame)) {
    for (const row of rows) {
      const duration = number(row.Durée)
      if (isLong(row, game) || !Number.isFinite(duration)) { continue }
      const day = String(row.Fin).slice(0, 10)
      seconds.set(day, (seconds.get(day) ?? 0) + duration)
    }
  }
  const days = [...seconds.keys()].sort()
  if (days.length === 0) { return [] }
  let first = days[0] > addDays(today, 1 - limit) ? days[0] : addDays(today, 1 - limit)
  if (first > today) { first = today }
  const bars = []
  for (let day = first; day <= today; day = addDays(day, 1)) {
    const minutes = Math.round((seconds.get(day) ?? 0) / 60)
    const mark = day.endsWith('-01') || day === first ? `${MONTHS[Number(day.slice(5, 7)) - 1]}${day === first || day.slice(5, 7) === '01' ? ` ${day.slice(0, 4)}` : ''}` : undefined
    bars.push({value: minutes, label: '', title: `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)} : ${minutes} min`, ...(mark ? {mark} : {})})
  }
  return bars
}

// ================================================================== la vue

const TAB_ITEM = 'game-stats-tab'
const PERIOD_ITEM = 'game-stats-period'
const PERIOD_OPTIONS = 'Tout#all|12 derniers mois#year|30 derniers jours#month'

css(/* css */ `
game-stats .gst-body { padding: .5rem 1rem 1rem; }
/* un long graphique défile, sans élargir la vue (sa largeur ne compte pas dans celle de la page) */
game-stats rc-bar-chart { display: block; contain: inline-size; }
game-stats-settings { display: grid; gap: .3rem; min-width: 14rem; }
game-stats-settings > span { font-size: .85em; color: var(--rc-text-muted); }
game-stats rc-tabs { margin-top: .25rem; }
game-stats rc-tab { padding-top: .75rem; }
game-stats h4 { margin: 1rem 0 .4rem; }
game-stats .gst-summary { display: flex; flex-wrap: wrap; gap: .4rem 1.5rem; }
game-stats .gst-summary b { font-variant-numeric: tabular-nums; }
game-stats table { font-variant-numeric: tabular-nums; }
game-stats th, game-stats td { white-space: nowrap; }
game-stats td.gst-n { text-align: right; }
game-stats tr[data-game] { cursor: pointer; }
game-stats .gst-muted, game-stats .gst-empty { color: var(--rc-text-muted); }
game-stats .gst-empty table, game-stats .gst-empty .gst-summary { opacity: .55; }
game-stats .gst-table { overflow-x: auto; }
game-stats .gst-categories { display: flex; align-items: center; gap: .5rem; }
game-stats .gst-categories rc-select { width: 18rem; }
`)

const percent = (part, count) => count === 0 ? '' : ` <span class="gst-muted">(${Math.round(100 * part / count)} %)</span>`

/**
 * Les statistiques des jeux (route `#gam/gst/table`) : la période, l'onglet Général, un onglet par jeu.
 *
 * @item {in,out} game-stats-tab - L'onglet montré : `general` ou le nom d'un jeu.
 * @item {in,out} game-stats-period - La période : `all` (défaut), `year`, `month`.
 * @listens gameStatsChanged - `{game}` : une partie écrite ; ses lignes relues, la vue refaite ; `{game: null}` : tout
 *   est relu.
 * @listens gameStatsCategory - `{game, value}` : la catégorie choisie dans l'onglet d'un jeu.
 */
export class GameStats extends WComponent {
  attach () {
    this.phone = displayMode === 'phone'
    this.rows = null // jeu → lignes ; null : pas encore lues
    this.categories = new Map() // jeu → catégorie choisie
    this.items = {}
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title actions="gameStatsSettings"></view-title>
        <div class="gst-body"><p class="gst-muted">Lecture des statistiques…</p></div>
      </div>`)
    this.elBody = this.element.querySelector('.gst-body')
    this.observeDom(this.elBody, 'click', 'bodyClicked')
    this.listen(['gameStatsChanged', 'gameStatsCategory'])
    this.observeItems([TAB_ITEM, PERIOD_ITEM])
    this.#load()
  }

  itemsChanged (items) {
    const period = items[PERIOD_ITEM] !== this.items[PERIOD_ITEM]
    this.items = items
    if (period) { this.#render() } // l'onglet : suivi par rc-tabs
  }

  async gameStatsChangedDispatched ({game}) {
    if (game === null) { // tout est à relire (« Mettre à jour toutes les informations »)
      this.#load()
      return
    }
    if (this.rows === null || !(game in GAME_STATS)) { return }
    this.rows[game] = [...await gameStats.rows(game)]
    this.#render()
  }

  gameStatsCategoryDispatched ({game, value}) {
    this.categories.set(game, value)
    this.#render()
  }

  // une ligne de l'onglet Général : l'onglet de son jeu
  bodyClicked (event) {
    const game = event.target.closest('tr[data-game]')?.dataset.game
    if (game !== undefined) { this.setItem(TAB_ITEM, game) }
  }

  async #load () {
    const rows = {}
    for (const game of Object.keys(GAME_STATS)) { rows[game] = [...await gameStats.rows(game)] }
    this.rows = rows
    this.#render()
  }

  #render () {
    if (this.rows === null) { return }
    const period = this.items[PERIOD_ITEM] || 'all'
    const today = localDay()
    const shown = Object.fromEntries(Object.entries(this.rows).map(([game, rows]) => [game, periodRows(rows, period, today)]))
    const tab = (value, label, icon, html) => `<rc-tab value="${value}" ${this.phone && value !== 'general' ? `label="" title="${escapeHtml(label)}"` : `label="${escapeHtml(label)}"`} icon="${icon}">${html}</rc-tab>`
    this.elBody.innerHTML = /* html */ `
      <rc-tabs data-item="${TAB_ITEM}" value="${escapeHtml(this.items[TAB_ITEM] || 'general')}">
        ${tab('general', 'Général', 'gamestat', this.#general(shown, today))}
        ${Object.entries(GAME_STATS).map(([game, stats]) => tab(game, stats.label, universBricksIcon[stats.brick] ?? '', this.#game(game, shown[game]))).join('')}
      </rc-tabs>`
    queueMicrotask(() => {
      const chart = (selector, bars) => { const element = this.elBody.querySelector(selector); if (element?._component) { element._component.bars = bars } }
      chart('.gst-play', playBars(shown, today))
      for (const game of Object.keys(GAME_STATS)) { chart(`.gst-scores-${game}`, scoreBars(this.#categoryRows(game, shown[game]), game)) }
    })
  }

  #general (shown, today) {
    const total = {count: 0, won: 0, lost: 0, abandoned: 0, time: 0, excluded: 0, last: ''}
    const lines = Object.entries(GAME_STATS).map(([game, stats]) => {
      const summary = gameSummary(shown[game], game)
      for (const key of Object.keys(total)) { total[key] = key === 'last' ? (summary.last > total.last ? summary.last : total.last) : total[key] + summary[key] }
      return `<tr data-game="${game}"${summary.count === 0 ? ' class="gst-muted"' : ''} title="Les statistiques du jeu">` +
        `<td><rc-icon icon="${universBricksIcon[stats.brick] ?? ''}" size="18"></rc-icon> ${escapeHtml(stats.label)}</td>` + this.#cells(summary) + '</tr>'
    })
    return /* html */ `
      <div class="gst-table"><table class="rc-table rc-table-grid rc-table-striped">
        <thead><tr><th>Jeu</th><th>Parties</th><th>Gagnées</th><th>Perdues</th><th>Abandonnées</th><th>Temps</th><th>Dernière partie</th></tr></thead>
        <tbody>${lines.join('')}</tbody>
        <tfoot><tr><th>Total</th>${this.#cells(total)}</tr></tfoot>
      </table></div>
      ${total.excluded === 0 ? '' : `<p class="gst-muted">${total.excluded} partie${total.excluded > 1 ? 's' : ''} de plus de ${MAX_DURATION / 3600} h écartée${total.excluded > 1 ? 's' : ''} des temps.</p>`}
      <h4>Temps de jeu par jour (minutes)</h4>
      <rc-bar-chart class="gst-play" height="150" bar-width="12" label="Temps de jeu par jour, en minutes" empty="Aucune partie"></rc-bar-chart>`
  }

  #cells (summary) {
    const n = value => `<td class="gst-n">${value}</td>`
    return n(summary.count) + n(summary.won) + n(summary.lost) + n(summary.abandoned) + n(formatTime(summary.time)) + `<td>${formatEnd(summary.last)}</td>`
  }

  // les lignes de la catégorie choisie (toutes si le jeu n'en a pas, ou si la catégorie a disparu)
  #categoryRows (game, rows) {
    const categories = gameCategories(rows, game)
    const category = this.categories.get(game)
    if (categories.length === 0 || category === '*') { return rows }
    const chosen = categories.includes(category) ? category : categories[0]
    return rows.filter(row => categoryOf(row, game) === chosen)
  }

  #game (game, all) {
    const stats = GAME_STATS[game]
    const categories = gameCategories(all, game)
    const rows = this.#categoryRows(game, all)
    const summary = gameSummary(rows, game)
    const chosen = this.categories.get(game)
    const select = categories.length === 0 ? '' : /* html */ `
      <div class="gst-categories"><span>${escapeHtml(stats.groups.join(' · '))}</span>
        <rc-select data-event="gameStatsCategory" data-param='{"game": "${game}"}' label="Catégorie"
          value="${escapeHtml(categories.includes(chosen) || chosen === '*' ? chosen : categories[0])}"
          options="${[...categories.map(category => `${category.replaceAll('|', '/').replaceAll('#', '')}#${category.replaceAll('|', '/').replaceAll('#', '')}`), 'Toutes#*'].map(escapeHtml).join('|')}"></rc-select></div>`
    const headers = statsColumns(game).filter(header => header !== 'Autres' || rows.some(row => row.Autres))
    const recent = [...rows].sort((a, b) => String(b.Fin).localeCompare(String(a.Fin))).slice(0, 20)
    const cell = (row, header) => {
      if (header === 'Fin') { return formatEnd(row.Fin) }
      if (header === 'Score') { return formatScore(row.Score, game) }
      if (header === 'Durée') { return formatTime(number(row.Durée)) }
      return escapeHtml(String(row[header] ?? ''))
    }
    const table = (list, columns) => `<div class="gst-table"><table class="rc-table rc-table-grid rc-table-striped"><thead><tr>${
      columns.map(header => `<th>${escapeHtml(header)}</th>`).join('')}</tr></thead><tbody>${
      list.map(row => `<tr${isLong(row, game) ? ' class="gst-muted" title="Partie écartée : trop longue"' : ''}>${columns.map(header => `<td>${cell(row, header)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    const records = gameRecords(rows, game)
    const sense = stats.better === 'low' ? 'le plus petit est le meilleur' : 'le plus grand est le meilleur'
    return /* html */ `<div class="${all.length === 0 ? 'gst-empty' : ''}">
      ${select}
      ${all.length === 0 ? '<p>Aucune partie pour le moment.</p>' : ''}
      <h4>Résumé</h4>
      <div class="gst-summary">
        <span>Parties : <b>${summary.count}</b></span>
        <span>Gagnées : <b>${summary.won}</b>${percent(summary.won, summary.count)}</span>
        <span>Perdues : <b>${summary.lost}</b>${percent(summary.lost, summary.count)}</span>
        <span>Abandonnées : <b>${summary.abandoned}</b>${percent(summary.abandoned, summary.count)}</span>
        <span>Temps total : <b>${formatTime(summary.time)}</b></span>
        <span>Partie gagnée, en moyenne : <b>${formatTime(summary.average)}</b></span>
        ${summary.excluded === 0 ? '' : `<span class="gst-muted">${summary.excluded} écartée${summary.excluded > 1 ? 's' : ''} (plus de ${(stats.maxDuration ?? MAX_DURATION) / 3600} h)</span>`}
      </div>
      <h4>Meilleurs scores <span class="gst-muted">(${stats.unit === 's' ? 'temps' : escapeHtml(stats.unit)} : ${sense})</span></h4>
      ${records.length === 0 ? '<p class="gst-muted">Aucun score.</p>' : table(records, headers.filter(header => header !== 'Autres'))}
      <h4>Scores des dernières parties</h4>
      <rc-bar-chart class="gst-scores-${game}" height="140" bar-width="12" label="Scores des dernières parties" empty="Aucun score"></rc-bar-chart>
      <h4>Dernières parties</h4>
      ${recent.length === 0 ? '<p class="gst-muted">Aucune partie.</p>' : table(recent, headers)}
    </div>`
  }
}
WComponent.define('game-stats', GameStats)

/**
 * Les réglages des statistiques, dans le menu de l'engrenage de la barre de la vue : la période.
 *
 * @item {in,out} game-stats-period - La période : `all` (défaut), `year`, `month`.
 */
export class GameStatsSettings extends WComponent {
  attach () {
    this.innerHTML(/* html */ `<span>Période</span>
      <rc-select data-item="${PERIOD_ITEM}" options="${PERIOD_OPTIONS}" label="Période"></rc-select>`)
  }
}
WComponent.define('game-stats-settings', GameStatsSettings)
