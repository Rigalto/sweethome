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
 * - **Pour la vue** : `GAME_STATS` (nom, brique pour l'icône, sens et unité du score, colonnes), `gameStats.rows(game)`
 *   (les lignes d'un jeu), et l'événement `gameStatsChanged {game}` après chaque partie écrite.
 *
 * @module game-stats
 */

import {WController} from 'ricochet/ricochet.mjs'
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
 * (les colonnes propres au jeu : `[clé de details, en-tête, valeurs en français]`). Un jeu ajouté : une entrée.
 */
export const GAME_STATS = {
  wordle: {label: 'Wordle', brick: 'wrd', better: 'low', unit: 'essais', columns: [['word', 'Mot']]},
  421: {label: '421', brick: 'fto', better: 'low', unit: 's', columns: [['lines', 'Suites'], ['found', 'Trouvées'], ['errors', 'Erreurs']]},
  takuzu: {
    label: 'Takuzu',
    brick: 'tkz',
    better: 'low',
    unit: 's',
    columns: [['size', 'Taille'], ['origin', 'Origine', ORIGINS], ['hints', 'Indices'], ['solves', 'Solutions']]
  },
  sudoku: {
    label: 'Sudoku',
    brick: 'sdk',
    better: 'low',
    unit: 's',
    columns: [['level', 'Niveau', SUDOKU_LEVELS], ['origin', 'Origine', ORIGINS], ['givens', 'Données'], ['hints', 'Indices'],
      ['checks', 'Vérifications'], ['autoNotes', 'Notes auto'], ['assists', 'Aides']]
  },
  mines: {
    label: 'Démineur',
    brick: 'min',
    better: 'low',
    unit: 's',
    columns: [['level', 'Niveau', LEVELS], ['width', 'Largeur'], ['height', 'Hauteur'], ['bombs', 'Bombes'],
      ['revealed', 'Découvertes'], ['safe', 'Sûres']]
  },
  puzzle: {
    label: 'Puzzle',
    brick: 'puz',
    better: 'low',
    unit: 's',
    columns: [['level', 'Niveau', LEVELS], ['rows', 'Lignes'], ['columns', 'Colonnes'], ['images', 'Images'],
      ['cleared', 'Dégagées'], ['moves', 'Coups'], ['shuffles', 'Mélanges']]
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
 * @fires gameStatsChanged - `{game}` : une partie écrite dans la copie locale.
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
