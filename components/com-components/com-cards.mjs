import {WController, defineTable, fieldsChanged, markdownTargets, markdownToText, pendingWrites} from 'ricochet/ricochet.mjs'
import {STOP_WORDS_FR, countWords, searchTerms} from 'ricochet/ricochet-utils.mjs'
import {googleAccount} from 'ricochet/adapters/google.mjs'
import {DriveSheet} from 'ricochet/adapters/drive-sheet.mjs'
import {DriveFiles} from 'ricochet/adapters/drive-files.mjs'
import {LOCAL_DATABASE, driveConfig} from '/components/com-components/com-google-drive.mjs'
import {forgetChapters, moveScene, orderScenes, readScene, removeScene, sceneOrder, syncChapters, writeScene} from '/components/com-components/com-chapters.mjs'
import {brickFields, cardBricks, cardScopes, sheetColumns} from '/components/config/com-param-fields.mjs'
import {brickHasLink, universArray, validationPattern} from '/components/config/com-param-brick.mjs'

/**
 * Les fiches, dans Google Drive : une table par univers et brique, gardée dans un
 * tableur (`SweetHome/data/<univers>/<brique>/<univers>-<brique>`, onglet `fiches`) par `DriveSheet` de Ricochet, avec
 * sa copie locale dans IndexedDB. La table entière est en mémoire ; les colonnes viennent de la définition de la brique
 * (`com-param-fields.mjs`).
 *
 * Les en-têtes des colonnes du tableur sont les libellés des champs (`label`), dans l'ordre de leur `column` ; en
 * mémoire, une fiche a une clé par nom de champ (`name`).
 *
 * Ouverture d'une table (`openCards(scope)`) :
 *
 * 1. la copie locale, tout de suite, si ce navigateur en a une (état `cache`) ;
 * 2. puis le tableur de Drive, si le compte Google est connecté (état `ready`), **toujours après les items de
 *    configuration** : une table attend que les items aient été lus dans Drive (`driveConfigPulled`), au lancement, à
 *    la connexion et au rafraîchissement ; sans connexion, la copie locale reste, ou l'état est `signed-out` (elle est
 *    lue à la connexion) ;
 * 3. le tableur n'existe pas : la table est `absent`, et l'utilisateur confirme la création d'un tableur vide.
 *
 * **Une table est lue une fois par page**, comme dans l'ancien SweetHome : ensuite la mémoire fait foi, et les vues qui
 * l'ouvrent de nouveau ne relisent rien (le quota de lecture de Sheets est de 60 lectures par minute). Les
 * changements faits ailleurs (autre fenêtre, autre ordinateur, à la main) ne sont pas perdus : avant chaque envoi,
 * Ricochet compare la version du tableur dans Drive, et relit et fusionne s'il a changé. Pour les voir ici : le bouton
 * « Mettre à jour toutes les informations » (`forgetCards`), qui vide les tables : celles déjà ouvertes dans la page
 * sont relues après les items, les autres à leur ouverture.
 *
 * Les états d'une table : `loading`, `cache`, `ready`, `absent` (pas de tableur : créé à la demande), `creating`,
 * `signed-out`, `error` (avec son message).
 *
 * La table des liens entre fiches (`LINK_SCOPE`, `lnk`) est une table comme les autres, sans univers : un tableur
 * `SweetHome/data/lnk/liens` (créé vide à la demande) ; ses colonnes calculées (`card`, `date` : la fiche liée) ne sont
 * pas dans le tableur.
 *
 * Chaque table est aussi une table de `data-field` de Ricochet (`defineTable`), au nom de son univers et de sa brique :
 * `data-field="prg-not/<id>/<champ>"` modifie un champ d'une fiche (la modification dans la liste). La valeur passe les
 * contrôles de la saisie pour ce champ (`fieldErrors`) ; acceptée, elle est enregistrée avec la date de modification
 * (`saveField`), sans redessiner la liste ; refusée, `cardsFieldRefused` donne les raisons.
 *
 * @module com-cards
 */

// ////////////////////////////////////////////
// 1. Les fonctions pures
// ////////////////////////////////////////////

/** L'onglet des fiches, dans le tableur d'une brique. */
export const SHEET_TAB = 'fiches'

/** La table des liens entre fiches (une table sans univers : tableur `SweetHome/data/lnk/liens`). */
export const LINK_SCOPE = 'lnk'

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'

/**
 * Un nouvel identifiant de fiche : l'univers et la brique (6 lettres), la date en base 36 (8 caractères, rangés par
 * date de création), et 2 caractères au hasard.
 * @param {string} scope - L'univers et la brique : `prg-not`.
 * @param {number} [now] - L'heure, en ms (pour les tests).
 * @param {Function} [random] - Le hasard, entre 0 et 1 (pour les tests).
 * @returns {string} L'identifiant : `prgnot` + 10 caractères.
 */
export const newCardId = (scope, now = Date.now(), random = Math.random) =>
  `${scope.replace('-', '')}${now.toString(36).padStart(8, '0')}${ALPHABET[Math.floor(random() * 36)]}${ALPHABET[Math.floor(random() * 36)]}`

/**
 * Si une valeur de case à cocher vaut `yes` (sans tenir compte des majuscules ni des espaces).
 * @param {*} value - La valeur.
 * @returns {boolean}
 */
export const isYes = value => String(value ?? '').trim().toLowerCase() === 'yes'

/**
 * Un texte pour comparer : en minuscules, sans les accents.
 * @param {*} text - Le texte.
 * @returns {string}
 */
export const fold = text => String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase()

/**
 * Compare deux textes pour un tri : sans la casse ni les accents (`fold`), les nombres dans l'ordre numérique
 * (« 2 mm » avant « 10 mm »).
 * @param {*} a - Le premier texte.
 * @param {*} b - Le second.
 * @returns {number} Négatif, nul ou positif.
 */
export const collate = (a, b) => fold(a).localeCompare(fold(b), 'fr', {numeric: true})

/**
 * Les valeurs d'un champ énuméré : celles des fiches, sans doublon (sans tenir compte des majuscules ni des accents :
 * la première écriture est gardée), triées, avec leur nombre de fiches. Un énuméré fixe : ses valeurs déclarées, dans
 * leur ordre, même sans fiche ; puis celles des fiches qui n'en sont pas (un tableur changé à la main).
 * @param {object[]} rows - Les fiches.
 * @param {object} field - Le champ.
 * @returns {{value: string, count: number}[]}
 */
export const enumValues = (rows, field) => {
  const values = new Map()
  for (const value of field.fixed ? field.labels : []) { values.set(fold(value), {value, count: 0}) }
  for (const row of rows) {
    const text = String(row[field.name] ?? '').trim()
    if (text === '') { continue }
    const key = fold(text)
    const known = values.get(key)
    if (known === undefined) { values.set(key, {value: text, count: 1}) } else { known.count += 1 }
  }
  const all = [...values.values()]
  return field.fixed ? all : all.sort((a, b) => collate(a.value, b.value))
}

/**
 * Les fiches où un énuméré a une valeur (sans tenir compte des majuscules ni des accents, ni des espaces autour), avec
 * la nouvelle valeur : celles à réécrire pour renommer la valeur. Une fiche qui a déjà exactement la nouvelle valeur
 * n'y est pas. Une nouvelle valeur déjà prise par d'autres fiches fusionne les deux valeurs.
 * @param {object[]} rows - Les fiches.
 * @param {object} field - Le champ énuméré.
 * @param {string} from - La valeur renommée.
 * @param {string} to - La nouvelle valeur (sans espaces autour) ; vide : aucune fiche.
 * @returns {object[]} Les fiches modifiées (des copies).
 */
export const renamedCards = (rows, field, from, to) => {
  const key = fold(String(from ?? '').trim())
  const value = String(to ?? '').trim()
  if (key === '' || value === '') { return [] }
  return rows.filter(row => fold(String(row[field.name] ?? '').trim()) === key && row[field.name] !== value)
    .map(row => ({...row, [field.name]: value}))
}

/**
 * Renomme une valeur d'un énuméré dans toutes les fiches d'une table (`renamedCards`) : tout de suite en mémoire, puis
 * dans Drive. La date de modification des fiches ne change pas. Il faut la table lue dans Drive (état `ready`) : une
 * copie locale peut ignorer des fiches changées ailleurs.
 * @param {string} scope - L'univers et la brique.
 * @param {string} name - Le nom du champ énuméré.
 * @param {string} from - La valeur renommée.
 * @param {string} to - La nouvelle valeur.
 * @returns {Promise<number>} Le nombre de fiches modifiées.
 */
export const renameEnumValue = async (scope, name, from, to) => {
  const table = cardTable(scope)
  if (table.state !== 'ready') { throw new Error('la liste n\'est pas encore lue dans Google Drive') }
  const field = table.fields.find(f => f.name === name && f.kind === 'enum')
  if (field === undefined) { throw new Error(`'${name}' n'est pas un énuméré de la brique`) }
  const cards = renamedCards(table.rows, field, from, to)
  await table.saveAll(cards)
  return cards.length
}

/**
 * Les fiches qui passent les filtres.
 * @param {object[]} rows - Les fiches.
 * @param {object[]} fields - Les champs de la brique.
 * @param {{text?: string, begin?: string, end?: string, values?: Object<string, string>}} settings - Le texte (`!` au
 *   début : exclut), les dates de début et de fin (`AAAA-MM-JJ`, `''` : sans), la valeur gardée de chaque champ
 *   énuméré ou case à cocher (`''` : tous ; `yes`/`no` pour une case).
 * @returns {object[]} Les fiches gardées, dans le même ordre.
 */
export const filterCards = (rows, fields, {text = '', begin = '', end = '', values = {}} = {}) => {
  const checks = []
  for (const field of fields.filter(f => f.filtrable)) {
    const value = values[field.name] ?? ''
    if (value === '') { continue }
    if (field.kind === 'checkbox') {
      const wanted = isYes(value)
      checks.push(row => isYes(row[field.name]) === wanted)
    } else if (field.kind === 'enum') {
      const wanted = fold(value)
      checks.push(row => fold(row[field.name]) === wanted)
    }
  }
  const dates = fields.filter(f => f.filtrable && f.kind === 'date').map(f => f.name)
  if (dates.length > 0 && (begin !== '' || end !== '')) {
    checks.push(row => dates.some(name => {
      const date = row[name] ?? ''
      return date !== '' && (begin === '' || date >= begin) && (end === '' || date <= end)
    }))
  }
  const words = fold(text).trim()
  const exclude = words.startsWith('!')
  const term = exclude ? words.slice(1).trim() : words
  if (term !== '') {
    const texts = fields.filter(f => f.filtrable && ['text', 'textarea', 'ref'].includes(f.kind))
    checks.push(row => texts.some(f => fold(f.kind === 'ref' ? refText(f, row[f.name]) : row[f.name]).includes(term)) !== exclude)
  }
  return checks.length === 0 ? [...rows] : rows.filter(row => checks.every(check => check(row)))
}

/**
 * Les fiches triées par un champ ; à égalité, par le tri de la brique, puis par identifiant.
 * @param {object[]} rows - Les fiches.
 * @param {object[]} fields - Les champs de la brique.
 * @param {string} sort - Le nom du champ, précédé de `-` pour l'ordre décroissant.
 * @param {string} [fallback] - Le tri de la brique.
 * @returns {object[]} Une nouvelle liste.
 */
export const sortCards = (rows, fields, sort, fallback = '') => {
  const compare = (name, a, b) => {
    const field = fields.find(f => f.name === name)
    if (field === undefined) { return 0 }
    const x = field.kind === 'ref' ? refText(field, a[name]) : a[name] ?? ''
    const y = field.kind === 'ref' ? refText(field, b[name]) : b[name] ?? ''
    if (field.kind === 'integer') { return (x === '' ? -Infinity : Number(x)) - (y === '' ? -Infinity : Number(y)) }
    if (field.kind === 'checkbox') { return Number(isYes(x)) - Number(isYes(y)) }
    if (field.kind === 'date') { return x < y ? -1 : x > y ? 1 : 0 }
    if (field.fixed) { // l'ordre déclaré ; une autre valeur après
      const rank = value => { const index = field.labels.findIndex(label => fold(label) === fold(value)); return index < 0 ? field.labels.length : index }
      return rank(x) - rank(y) || collate(x, y)
    }
    return collate(x, y)
  }
  const by = text => ({name: text.replace(/^-/, ''), sense: text.startsWith('-') ? -1 : 1})
  const first = by(sort)
  const second = by(fallback || sort)
  return [...rows].sort((a, b) => first.sense * compare(first.name, a, b) || second.sense * compare(second.name, a, b) ||
    String(a.id).localeCompare(String(b.id)))
}

// ////////////////////////////////////////////
// 2. Les items et les colonnes des listes
// ////////////////////////////////////////////

// les items d'une liste, d'après leur préfixe
const tableItems = prefix => ({
  sort: `${prefix}-$-sort`,
  filter: name => `${prefix}-$-filter-${name}`,
  begin: `${prefix}-$-begin`,
  end: `${prefix}-$-end`,
  text: `${prefix}-$-text`,
  bar: `${prefix}-$-bar`,
  enum: `${prefix}-$-enum`,
  columns: phone => `${prefix}-$-${phone ? 'phone' : 'pc'}-columns`
})

/**
 * Les items de configuration d'une liste de fiches (`$` : l'univers et la brique de la route). La liste des liens
 * d'une fiche a les mêmes, préfixés `view-links` (`LINK_ITEMS`) : le `$` reste l'univers et la brique de la fiche
 * affichée (des réglages par brique).
 *
 * | Item | Valeur |
 * | --- | --- |
 * | `view-cards-$-sort` | le tri : le nom d'un champ, précédé de `-` pour l'ordre décroissant |
 * | `view-cards-$-filter-<champ>` | la valeur gardée d'un énuméré, ou d'une case à cocher (`yes`, `no`) ; `''` : toutes |
 * | `view-cards-$-begin`, `view-cards-$-end` | les dates de début et de fin (`AAAA-MM-JJ`) |
 * | `view-cards-$-text` | le texte du filtre (`!` au début : exclut) |
 * | `view-cards-$-bar` | le champ dont l'en-tête montre les valeurs |
 * | `view-cards-$-enum` | l'énuméré choisi dans la gestion des valeurs des énumérés (`view-card-enums`) |
 * | `view-cards-$-pc-columns`, `view-cards-$-phone-columns` | les colonnes affichées, par appareil : leurs noms séparés par des virgules ; `''` : celles de la définition |
 */
export const CARD_ITEMS = tableItems('view-cards')

/** Les items de configuration de la liste des liens d'une fiche (voir `CARD_ITEMS`). */
export const LINK_ITEMS = tableItems('view-links')

/**
 * La table d'une liste : celle des fiches de la route, ou celle des liens (attribut `lien`).
 * @param {boolean} lien - La liste des liens.
 * @param {{scope: string, brick: string}} route - L'univers et la brique de la route.
 * @returns {{scope: string, brick: string, items: object, events: string}} La table (`cardTable`), sa brique (ses
 *   champs), ses items, le préfixe de ses événements (`cards`, `links`).
 */
export const listKind = (lien, {scope = '', brick = ''} = {}) => lien
  ? {scope: LINK_SCOPE, brick: LINK_SCOPE, items: LINK_ITEMS, events: 'links'}
  : {scope, brick, items: CARD_ITEMS, events: 'cards'}

/**
 * Les champs d'une brique qui filtrent par une valeur choisie : les énumérés (le groupe compris) et les cases à cocher.
 * @param {object[]} fields - Les champs de la brique.
 * @returns {object[]}
 */
export const choiceFields = fields => fields.filter(f => f.filtrable && (f.kind === 'enum' || f.kind === 'checkbox'))

/**
 * Tous les items des filtres d'une brique.
 * @param {object[]} fields - Les champs de la brique.
 * @param {object} [ITEMS] - Les items de la liste (par défaut `CARD_ITEMS`).
 * @returns {string[]}
 */
export const cardFilterItems = (fields, ITEMS = CARD_ITEMS) => [...choiceFields(fields).map(f => ITEMS.filter(f.name)),
  ...(fields.some(f => f.filtrable && f.kind === 'date') ? [ITEMS.begin, ITEMS.end] : []), ITEMS.text]

/**
 * Les colonnes affichées : celles de l'item, dans l'ordre de la définition ; sans item, celles que la définition
 * affiche (`visible`).
 * @param {object[]} fields - Les champs de la brique.
 * @param {string} value - La valeur de l'item des colonnes.
 * @returns {object[]} Les champs affichés.
 */
export const shownColumns = (fields, value) => {
  const listable = fields.filter(f => f.listable)
  if (value === undefined || value === null || value === '') { return listable.filter(f => f.visible) }
  const names = value.split(',')
  return listable.filter(f => names.includes(f.name))
}

/**
 * Les options du sélecteur d'un champ : les valeurs d'un énuméré (avec leur nombre de fiches), ou les deux libellés
 * d'une case à cocher.
 * @param {object} field - Le champ.
 * @param {object[]} rows - Les fiches.
 * @returns {{label: string, value: string}[]}
 */
export const choiceOptions = (field, rows) => field.kind === 'checkbox'
  ? [{label: field.labels[0], value: 'yes'}, {label: field.labels[1], value: 'no'}]
  : enumValues(rows, field).map(({value, count}) => ({label: `${value} (${count})`, value}))

/**
 * Le tri en vigueur d'une liste : celui de l'item, sinon celui de la brique.
 * @param {object} items - Les items de la liste (`CARD_ITEMS`).
 * @param {string} brick - La brique.
 * @param {object} [ITEMS] - Les items de la liste (par défaut `CARD_ITEMS`).
 * @returns {string}
 */
export const listSort = (items, brick, ITEMS = CARD_ITEMS) => items[ITEMS.sort] || cardBricks[brick]?.sort || ''

/**
 * Les fiches de la liste, filtrées et triées selon ses items : l'ordre de la liste, que suivent aussi les boutons
 * « précédente » et « suivante » de la fiche.
 * @param {object[]} rows - Les fiches.
 * @param {object[]} fields - Les champs de la brique.
 * @param {object} items - Les items de la liste (`CARD_ITEMS`).
 * @param {string} brick - La brique.
 * @param {object} [ITEMS] - Les items de la liste (par défaut `CARD_ITEMS`).
 * @returns {object[]}
 */
export const listedCards = (rows, fields, items, brick, ITEMS = CARD_ITEMS) => {
  const values = Object.fromEntries(choiceFields(fields).map(f => [f.name, items[ITEMS.filter(f.name)] ?? '']))
  const filtered = filterCards(rows, fields, {
    text: items[ITEMS.text] ?? '', begin: items[ITEMS.begin] ?? '', end: items[ITEMS.end] ?? '', values
  })
  return sortCards(filtered, fields, listSort(items, brick, ITEMS), cardBricks[brick]?.sort)
}

/**
 * Les items qui font l'ordre de la liste : le tri et les filtres.
 * @param {object[]} fields - Les champs de la brique.
 * @param {object} [ITEMS] - Les items de la liste (par défaut `CARD_ITEMS`).
 * @returns {string[]}
 */
export const listItems = (fields, ITEMS = CARD_ITEMS) => [ITEMS.sort, ...cardFilterItems(fields, ITEMS)]

/**
 * La disposition d'une fiche en visualisation, d'après le `layout` de ses champs (dans l'ordre de la définition) :
 * l'en-tête (`header-left`, `header-right`), les cellules sur deux colonnes (`short` : une colonne ; `long` : toute la
 * ligne, une cellule courte seule avant elle étant complétée par une cellule vide), et le pied (`footer-left`, montré
 * même pour un champ `cardable: false` : le nombre de mots, automatique). Les champs `layout: 'none'`, les autres champs
 * `cardable: false` et les champs vides sont omis.
 * @param {object[]} fields - Les champs de la brique.
 * @param {object} card - La fiche.
 * @returns {{headerLeft: object[], headerRight: object[], cells: {field: object|null, long: boolean}[], footer: object[]}}
 *   Les champs de chaque zone ; une cellule de `field` `null` est vide.
 */
export const cardLayout = (fields, card) => {
  const layout = {headerLeft: [], headerRight: [], cells: [], footer: []}
  let half = false // une cellule courte attend sa voisine
  for (const field of fields) {
    const [place] = field.layout.split('|')
    // le pied montre des informations (le nombre de mots, automatique), même hors des champs de la fiche
    if (place === 'none' || (!field.cardable && !place.startsWith('footer'))) { continue }
    const value = card[field.name]
    if (value === undefined || value === null || String(value).trim() === '') { continue }
    if (place === 'header-left') { layout.headerLeft.push(field) } else if (place === 'header-right') {
      layout.headerRight.push(field)
    } else if (place.startsWith('footer')) { layout.footer.push(field) } else if (place === 'long') {
      if (half) { layout.cells.push({field: null, long: false}) }
      layout.cells.push({field, long: true})
      half = false
    } else {
      layout.cells.push({field, long: false})
      half = !half
    }
  }
  if (half) { layout.cells.push({field: null, long: false}) }
  return layout
}

/** Le nombre de caractères au plus d'une cellule de Google Sheets. */
export const CELL_LIMIT = 50000

/**
 * Les champs modifiables d'une fiche, dans l'ordre de la définition : ceux de la fiche (`cardable`), modifiables
 * (`editable`), et placés (`layout` autre que `none`).
 * @param {object[]} fields - Les champs de la brique.
 * @returns {object[]}
 */
export const editableFields = fields => fields.filter(f => f.cardable && f.editable && f.layout !== 'none')

// une date AAAA-MM-JJ en JJ/MM/AAAA
const frenchDay = date => `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/**
 * L'étiquette d'une fiche datée (`datePrefix`) : la date (AAAAMMJJ), une espace, le texte de l'étiquette sans son
 * ancienne date (les chiffres du début, jusqu'à 8, suivis d'une espace) ; sans date valide : l'étiquette telle quelle.
 * @param {string} label - L'étiquette.
 * @param {string} date - La date (AAAA-MM-JJ).
 * @returns {string} L'étiquette ; réduite à la date si elle n'a pas de texte.
 */
export const datedLabel = (label, date) => {
  const text = String(label ?? '').trim()
  const value = String(date ?? '').trim()
  if (!ISO_DAY.test(value)) { return text }
  return `${value.replaceAll('-', '')} ${text.replace(/^\d{1,8}(\s+|$)/, '')}`.trim()
}

/**
 * Une étiquette qui n'est pas déjà prise : elle-même, sinon suivie de `_1`, `_2`…
 * @param {string} label - L'étiquette.
 * @param {Set<string>} taken - Les étiquettes prises, repliées (`fold`, sans espaces autour).
 * @returns {string}
 */
export const uniqueLabel = (label, taken) => {
  if (!taken.has(fold(label))) { return label }
  let count = 1
  while (taken.has(fold(`${label}_${count}`))) { count++ }
  return `${label}_${count}`
}

/**
 * Une fiche dont l'étiquette suit sa date (`datePrefix` du champ étiquette, `datedLabel`) : changée, l'étiquette est
 * rendue unique (`uniqueLabel`) parmi celles des autres fiches ; sans changement, la fiche elle-même.
 * @param {object} card - La fiche.
 * @param {object[]} fields - Les champs de la brique.
 * @param {object[]} rows - Les fiches de la table (la fiche elle-même, par son identifiant, est ignorée).
 * @returns {object}
 */
export const datedCard = (card, fields, rows) => {
  const field = fields.find(f => f.datePrefix !== undefined)
  if (field === undefined) { return card }
  const current = String(card[field.name] ?? '').trim()
  const label = datedLabel(current, card[field.datePrefix])
  if (label === current) { return card }
  const taken = new Set(rows.filter(row => row.id !== card.id).map(row => fold(String(row[field.name] ?? '').trim())))
  return {...card, [field.name]: uniqueLabel(label, taken)}
}

/**
 * Les contrôles entre champs d'une fiche : une date qui précède celle de son champ `after` ; une étiquette datée
 * (`datePrefix`) qui ne commence pas par sa date suivie d'un texte.
 * @param {object} card - La fiche.
 * @param {object[]} fields - Les champs contrôlés.
 * @param {object[]} [all] - Tous les champs de la brique (les libellés des champs cités).
 * @returns {string[]} Les erreurs.
 */
export const crossErrors = (card, fields, all = fields) => {
  const errors = []
  const labelOf = name => all.find(f => f.name === name)?.label ?? name
  for (const field of fields) {
    if (field.after !== undefined) {
      const value = String(card[field.name] ?? '').trim()
      const before = String(card[field.after] ?? '').trim()
      if (ISO_DAY.test(value) && ISO_DAY.test(before) && value < before) {
        errors.push(`${field.label} : pas avant « ${labelOf(field.after)} » (${frenchDay(before)}).`)
      }
    }
    if (field.datePrefix !== undefined) {
      const date = String(card[field.datePrefix] ?? '').trim()
      const value = String(card[field.name] ?? '').trim()
      if (ISO_DAY.test(date) && !value.startsWith(`${date.replaceAll('-', '')} `)) {
        errors.push(`${field.label} : la date de « ${labelOf(field.datePrefix)} » (${date.replaceAll('-', '')}), une espace, puis un texte.`)
      }
    }
  }
  return errors
}

/**
 * Les erreurs d'une fiche avant son enregistrement : un champ obligatoire vide, une valeur unique déjà prise (sans tenir
 * compte des majuscules ni des accents), un texte trop long pour une cellule du tableur (`textsInSheet`), une date
 * invalide, et (`cross`) les contrôles entre champs (`crossErrors`).
 * @param {object} card - La fiche.
 * @param {object[]} fields - Les champs de la brique.
 * @param {object[]} rows - Les fiches de la table.
 * @param {boolean} [textsInSheet] - Les textes sont dans le tableur.
 * @param {boolean} [cross] - Avec les contrôles entre champs (`true` par défaut).
 * @returns {string[]} Les messages ; `[]` : la fiche peut être enregistrée.
 */
export const checkCard = (card, fields, rows, textsInSheet = true, cross = true) => {
  const errors = []
  for (const field of editableFields(fields)) {
    const value = String(card[field.name] ?? '').trim()
    if (field.compulsory && value === '') { errors.push(`${field.label} : obligatoire.`) }
    if (field.uniq && value !== '' && rows.some(row => row.id !== card.id && fold(row[field.name]).trim() === fold(value))) {
      errors.push(`${field.label} : « ${value} » existe déjà.`)
    }
    if (field.kind === 'date' && value !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) { errors.push(`${field.label} : date invalide.`) }
    if (field.pattern !== undefined && value !== '' && validationPattern[field.pattern]?.test(value) === false) { errors.push(`${field.label} : « ${value} » n'est pas permis.`) }
    if (field.kind === 'ref' && value !== '' && cardScopes.includes(field.ref.scope) && cardTable(field.ref.scope).state === 'ready' &&
      refRow(field, value) === null) { errors.push(`${field.label} : la fiche citée n'existe plus.`) }
    if (field.fixed && value !== '' && !field.labels.some(label => fold(label) === fold(value))) { errors.push(`${field.label} : « ${value} » n'est pas une valeur permise (${field.labels.join(', ')}).`) }
    if (textsInSheet && value.length > CELL_LIMIT) {
      errors.push(`${field.label} : ${value.length} caractères, ${CELL_LIMIT} au plus dans une cellule du tableur.`)
    }
  }
  return cross ? [...errors, ...crossErrors(card, editableFields(fields))] : errors
}

/**
 * Les champs modifiables directement dans la liste (un clic) : affichés dans la liste, modifiables, case à cocher,
 * énuméré ou date.
 * @param {object[]} fields - Les champs de la brique.
 * @returns {object[]} Ces champs.
 */
export const listEditableFields = fields => fields.filter(f => f.listable && f.editable && ['checkbox', 'enum', 'date'].includes(f.kind))

/**
 * Pourquoi un champ d'une fiche ne peut pas recevoir une valeur par `data-field` (une modification dans la liste) : la
 * table pas encore lue dans Drive, une fiche inconnue, un champ non modifiable, une case ni `yes` ni `no`, et les
 * contrôles de la saisie de la fiche pour ce champ (`checkCard`).
 * @param {CardTable} table - La table.
 * @param {string} id - L'identifiant de la fiche.
 * @param {string} name - Le nom du champ.
 * @param {string} value - La nouvelle valeur.
 * @returns {string[]} Les raisons ; aucune : accepté.
 */
export const fieldErrors = (table, id, name, value) => {
  if (table.state !== 'ready') { return ['la liste n\'est pas encore lue dans Google Drive (compte Google à connecter ?).'] }
  const row = table.rows.find(r => r.id === id)
  if (row === undefined) { return ['cette fiche n\'existe plus.'] }
  const field = table.fields.find(f => f.name === name)
  if (field === undefined || !field.editable) { return [`le champ '${name}' n'est pas modifiable.`] }
  if (field.kind === 'checkbox' && value !== 'yes' && value !== 'no') { return [`${field.label} : « ${value} » n'est ni yes ni no.`] }
  const card = {...row, [name]: value}
  // les contrôles entre champs qui citent ce champ, ou qu'il cite ; l'étiquette datée est refaite à l'enregistrement
  const crossed = table.fields.filter(f => f.after === name || (f.name === name && f.after !== undefined))
  return [...checkCard(card, [field], table.rows, cardBricks[table.scope.split('-')[1]]?.textsInSheet !== false, false),
    ...crossErrors(card, crossed, table.fields)]
}

/**
 * La fiche prête à être enregistrée : les valeurs nettoyées (espaces aux bouts), la date de modification, le nombre de
 * mots des textes (`countword`, dans le champ `words`), ses références sortantes (`cardLinks`, colonne « Liens », une
 * par ligne) et ses termes de recherche (`cardTerms`, colonne « Termes », séparés par des espaces).
 * @param {object} card - La fiche saisie.
 * @param {object[]} fields - Les champs de la brique.
 * @param {string} today - La date du jour, `AAAA-MM-JJ`.
 * @returns {object} Une nouvelle fiche.
 */
export const finishCard = (card, fields, today) => {
  const done = {...card}
  for (const field of fields) {
    if (field.kind === 'textarea') {
      if (done[field.name] !== undefined) { done[field.name] = String(done[field.name]).replace(/\s+$/, '') }
    } else if (typeof done[field.name] === 'string') {
      done[field.name] = done[field.name].trim()
    }
  }
  if (fields.some(f => f.name === 'changed')) { done.changed = today }
  if (fields.some(f => f.name === 'created') && (done.created ?? '') === '') { done.created = today }
  const counted = fields.filter(f => f.countword)
  // un texte absent de la fiche (le texte d'une scène, hors du tableur, quand seul un champ change) : le compte gardé
  if (counted.length > 0 && fields.some(f => f.name === 'words') && counted.every(f => done[f.name] !== undefined)) {
    done.words = counted.reduce((sum, f) => sum + countWords(stripMarkdown(done[f.name] ?? '')), 0)
  }
  const texts = fields.filter(f => f.kind === 'textarea' && f.cardable && !f.chapterText) // le texte d'une scène n'a pas de liens
  if (fields.some(f => f.name === 'links')) {
    done.links = texts.flatMap(f => cardLinks(done[f.name], done.id)).filter((link, index, all) => all.indexOf(link) === index).sort().join('\n')
  }
  if (fields.some(f => f.name === 'terms')) { done.terms = cardTerms(done, fields).join(' ') }
  return done
}

/**
 * Les références sortantes d'un texte (colonne « Liens ») : les fiches citées (`#card/<id>`, ou un chemin
 * `#<univers>/<brique>/table/<id>…`) et les fichiers d'autres fiches (`<id>/<nom>`, nom décodé) ; ni la fiche
 * elle-même, ni ses propres fichiers (colonne « Fichiers »).
 * Elles disent, sans relire les textes, quelles fiches citent une fiche ou ses fichiers.
 * @param {string} text - Le texte (Markdown).
 * @param {string} [id] - L'identifiant de la fiche du texte.
 * @returns {string[]} Les identifiants et les `<id>/<nom>`, triés, sans doublon.
 */
export const cardLinks = (text, id = '') => {
  const links = new Set()
  for (const target of markdownTargets(text)) {
    const card = /^#(?:card\/|[a-z]{3}\/[a-z]{3}\/table\/)([^/?#]+)/.exec(target)?.[1]
    if (card !== undefined) {
      if (isCardId(card) && card !== id) { links.add(card) }
      continue
    }
    if (!target.includes('/')) { continue } // un fichier de la fiche
    const ref = cardFileRef(target, id)
    const owner = ref?.folder.split('/').pop()
    if (ref !== null && owner !== id) { links.add(`${owner}/${ref.name}`) }
  }
  return [...links].sort()
}

/**
 * Une fiche d'une brique à fiches, par son identifiant : `null` si elle n'existe pas (sa table est lue), `undefined` si
 * on ne peut pas le savoir (sa brique n'a pas de fiches, ou sa table n'est pas encore lue).
 * @param {string} id - L'identifiant.
 * @returns {object|null|undefined}
 */
export const cardRow = id => {
  if (!isCardId(id) || !cardScopes.includes(cardScope(id))) { return undefined }
  const table = cardTable(cardScope(id))
  if (table.state === 'loading') { return undefined }
  return table.rows.find(card => card.id === id) ?? null
}

/**
 * Si un lien d'un texte ne mène à rien : la fiche citée (`#card/<id>`, `#<univers>/<brique>/table/<id>…`) n'existe
 * pas, ou le fichier d'une autre fiche (`<id>/<nom>`) n'est pas dans sa colonne « Fichiers ». Un lien qu'on ne peut
 * pas vérifier (brique sans fiches, table pas lue, adresse ordinaire, fichier de la fiche elle-même) n'est pas cassé.
 * @param {string} href - L'adresse du lien ou de l'image.
 * @param {string} [id] - L'identifiant de la fiche du texte.
 * @param {function(string): (object|null|undefined)} [find] - Une fiche par son identifiant (`cardRow`).
 * @returns {boolean}
 */
export const brokenLink = (href, id = '', find = cardRow) => {
  const target = String(href ?? '')
  const card = /^#(?:card\/|[a-z]{3}\/[a-z]{3}\/table\/)([^/?#]+)/.exec(target)?.[1]
  let owner
  let file
  if (card !== undefined) {
    if (!isCardId(card)) { return false }
    owner = card
  } else {
    if (!target.includes('/')) { return false }
    const ref = cardFileRef(target, id)
    if (ref === null) { return false }
    owner = ref.folder.split('/').pop()
    file = ref.name
  }
  const row = find(owner)
  if (row === undefined) { return false }
  if (row === null) { return true }
  return file !== undefined && !fileNames(row.files).includes(file)
}

/**
 * Les liens d'un texte qui ne mènent à rien (`brokenLink`), une fois chacun.
 * @param {string} text - Le texte (Markdown).
 * @param {string} [id] - L'identifiant de la fiche du texte.
 * @param {function(string): (object|null|undefined)} [find] - Une fiche par son identifiant (`cardRow`).
 * @returns {string[]} Les adresses.
 */
export const brokenLinks = (text, id = '', find = cardRow) => markdownTargets(text).filter(href => brokenLink(href, id, find))

/**
 * Les fiches d'une liste qui citent une fiche ou ses fichiers, d'après leur colonne « Liens » (`cardLinks`) : sans
 * relire leurs textes.
 * @param {object[]} rows - Les fiches.
 * @param {string} id - L'identifiant de la fiche citée.
 * @returns {{card: object, files: string[]}[]} Les fiches qui la citent (pas elle-même), et les noms de ses fichiers
 *   qu'elles citent (aucun : elles citent la fiche).
 */
export const citingRows = (rows, id) => rows.flatMap(card => {
  if (card.id === id) { return [] }
  const links = fileNames(card.links)
  const files = links.filter(link => link.startsWith(`${id}/`)).map(link => link.slice(id.length + 1))
  return links.includes(id) || files.length > 0 ? [{card, files}] : []
})

/**
 * Les fiches des briques à fiches (tables ouvertes) qui citent une fiche ou ses fichiers (`citingRows`).
 * @param {string} id - L'identifiant de la fiche citée.
 * @param {string[]} [scopes] - Les univers-briques (par défaut : `cardScopes`).
 * @returns {{scope: string, card: object, files: string[]}[]}
 */
export const citingCards = (id, scopes = cardScopes) =>
  scopes.flatMap(scope => citingRows(cardTable(scope).rows, id).map(found => ({scope, ...found})))

/**
 * Supprime une fiche : son dossier dans Google Drive à la corbeille (avec tout ce qu'il contient ; Drive le garde 30
 * jours), puis sa ligne du tableur. Demande le compte Google connecté : sinon, rien n'est fait (une ligne retirée sans
 * son dossier le laisserait orphelin). Une erreur sur le dossier arrête tout : la fiche reste. Ses liens avec les
 * autres fiches sont supprimés aussi (la table des liens lue dans Drive).
 * @param {string} id - L'identifiant de la fiche.
 * @returns {Promise<void>}
 */
export const deleteCard = async id => {
  if (!googleAccount.connected) { throw new Error('le compte Google n\'est pas connecté') }
  const table = cardTable(cardScope(id))
  const card = table.rows.find(row => row.id === id) ?? {id}
  await cardFiles.trash(cardFolder(id))
  await table.remove(id)
  // ses liens avec les autres fiches (la table des liens, si elle est lue)
  await Promise.race([openCards(LINK_SCOPE).catch(() => {}), new Promise(resolve => setTimeout(resolve, 4000))])
  const links = cardTable(LINK_SCOPE)
  if (links.state === 'ready') { await links.removeAll(linkRows(links.rows, card).map(link => link.id)) }
}

// ////////////////////////////////////////////
// Le déplacement d'une fiche vers un autre univers
// ////////////////////////////////////////////

/**
 * Les univers vers lesquels une fiche peut être déplacée : ceux où sa brique a des fiches (`cardScopes`), sauf le sien,
 * dans l'ordre de `universArray`.
 * @param {string} id - L'identifiant de la fiche.
 * @returns {string[]} Les univers.
 */
export const moveUniverses = id => universArray.filter(univers =>
  univers !== id.slice(0, 3) && cardScopes.includes(`${univers}-${id.slice(3, 6)}`))

/**
 * L'identifiant d'une fiche déplacée dans un autre univers : seul l'univers change (`prgnotmw1abc2d4e` →
 * `gamnotmw1abc2d4e`) ; les 10 derniers caractères, uniques, restent.
 * @param {string} id - L'identifiant.
 * @param {string} univers - L'univers d'arrivée.
 * @returns {string}
 */
export const movedCardId = (id, univers) => `${univers}${id.slice(3)}`

/**
 * Réécrit les adresses des liens et des images d'un texte qui citent une fiche, pour son nouvel identifiant ; le
 * texte lui-même ne change pas.
 *
 * | Adresse | Réécrite |
 * | --- | --- |
 * | `#card/prgnotmw1abc2d4e` | `#card/gamnotmw1abc2d4e` |
 * | `#prg/not/table/prgnotmw1abc2d4e/card` | `#gam/not/table/gamnotmw1abc2d4e/card` |
 * | `prgnotmw1abc2d4e/plan.png` | `gamnotmw1abc2d4e/plan.png` |
 *
 * @param {string} text - Le texte (Markdown).
 * @param {string} from - L'ancien identifiant.
 * @param {string} to - Le nouveau.
 * @returns {string} Le texte.
 */
export const renameCardRefs = (text, from, to) => String(text ?? '').replace(/\]\(([^)\s]+)/g, (all, href) => {
  const rest = href.startsWith(`#card/${from}`) ? href.slice(`#card/${from}`.length) : null
  if (rest !== null && /^(?:$|[/?#])/.test(rest)) { return `](#card/${to}${rest}` }
  const path = /^#[a-z]{3}\/[a-z]{3}\/table\/([^/?#]+)(.*)$/.exec(href)
  if (path !== null && path[1] === from) { return `](#${to.slice(0, 3)}/${to.slice(3, 6)}/table/${to}${path[2]}` }
  if (href.startsWith(`${from}/`)) { return `](${to}${href.slice(from.length)}` }
  return all
})

/**
 * Une fiche dont les textes citent une fiche déplacée : ses textes réécrits (`renameCardRefs`), sa colonne « Liens »
 * refaite ; ses dates ne changent pas. La fiche déplacée elle-même aussi (son nouvel identifiant déjà mis).
 * @param {object} card - La fiche.
 * @param {object[]} fields - Les champs de sa brique.
 * @param {string} from - L'ancien identifiant de la fiche déplacée.
 * @param {string} to - Le nouveau.
 * @returns {object} Une copie de la fiche.
 */
export const renamedCard = (card, fields, from, to) => {
  const done = {...card}
  for (const field of fields.filter(f => f.kind === 'textarea')) { done[field.name] = renameCardRefs(done[field.name], from, to) }
  if (fields.some(f => f.name === 'links')) {
    done.links = fields.filter(f => f.kind === 'textarea' && f.cardable).flatMap(f => cardLinks(done[f.name], done.id))
      .filter((link, index, all) => all.indexOf(link) === index).sort().join('\n')
  }
  return done
}

/**
 * Les liens d'une fiche déplacée, avec son nouvel identifiant (des copies) ; leurs dates ne changent pas.
 * @param {object[]} links - Les liens (la table `LINK_SCOPE`).
 * @param {string} from - L'ancien identifiant.
 * @param {string} to - Le nouveau.
 * @returns {object[]} Les liens changés.
 */
export const renamedLinks = (links, from, to) => links.flatMap(link => {
  const fixed = {...link}
  for (const key of ['card1', 'card2']) { if (String(fixed[key]).trim() === from) { fixed[key] = to } }
  return fixed.card1 !== link.card1 || fixed.card2 !== link.card2 ? [fixed] : []
})

/**
 * Ouvre les tables touchées par le déplacement d'une fiche : celles des briques à fiches et celle des liens ; il les
 * faut lues dans Drive (`ready` ; la table des liens peut ne pas avoir de tableur), pas seulement dans la copie du
 * navigateur, qui pourrait écraser des changements plus récents.
 * @returns {Promise<void>} Une erreur si une table n'est pas lue.
 */
export const openMoveTables = async () => {
  if (!googleAccount.connected) { throw new Error('le compte Google n\'est pas connecté') }
  await Promise.all([...cardScopes, LINK_SCOPE].map(scope => openCards(scope).catch(() => {})))
  const missing = [...cardScopes, LINK_SCOPE].filter(scope => cardTable(scope).state !== 'ready' && !(scope === LINK_SCOPE && cardTable(scope).state === 'absent'))
  if (missing.length > 0) { throw new Error(`${missing.length === 1 ? 'la table' : 'les tables'} ${missing.join(', ')} ne ${missing.length === 1 ? 'peut' : 'peuvent'} pas être ${missing.length === 1 ? 'lue' : 'lues'} dans Google Drive`) }
}

/**
 * Déplace une fiche dans un autre univers, avec sa brique : elle prend un nouvel identifiant (`movedCardId`), et tout
 * ce qui la cite le suit ; aucune date ne change. Les étapes, dans cet ordre (l'ancienne fiche disparaît en dernier) :
 *
 * 1. la fiche ajoutée au tableur de l'univers d'arrivée (ses propres références réécrites) ;
 * 2. son dossier dans Drive déplacé et renommé (`<univers>/<brique>/<id>`) : ses fichiers gardent leurs identifiants ;
 * 3. les fiches qui la citent (colonne « Liens », `citingRows`) : leurs textes réécrits (`renamedCard`) ;
 * 4. ses liens avec les autres fiches (`renamedLinks`) ;
 * 5. l'ancienne ligne retirée du tableur de départ.
 *
 * Chaque étape refaite ne change rien de plus : après une erreur, relancer le déplacement depuis l'ancienne fiche (qui
 * existe encore) le termine.
 * @param {string} id - L'identifiant de la fiche.
 * @param {string} univers - L'univers d'arrivée (`moveUniverses`).
 * @param {function(number, string): void} [step] - Appelée avant chaque étape : son numéro (1 à 5) et son libellé.
 * @returns {Promise<string>} Le nouvel identifiant ; une erreur (avec l'étape) sinon.
 */
export const moveCard = async (id, univers, step = () => {}) => {
  if (!moveUniverses(id).includes(univers)) { throw new Error(`la fiche ne peut pas aller dans l'univers « ${univers} »`) }
  await openMoveTables()
  const source = cardTable(cardScope(id))
  const to = movedCardId(id, univers)
  const target = cardTable(cardScope(to))
  const card = source.rows.find(row => row.id === id)
  if (card === undefined) { throw new Error('cette fiche n\'existe plus') }
  const run = async (number, label, work) => {
    step(number, label)
    try { await work() } catch (error) { throw new Error(`${label} : ${error.message}`) }
  }
  await run(1, 'ajout de la fiche à son nouvel univers', () => target.save(renamedCard({...card, id: to}, source.fields, id, to)))
  await run(2, 'déplacement de son dossier dans Google Drive', () => cardFiles.move(cardFolder(id), cardFolder(to)))
  await run(3, 'mise à jour des fiches qui la citent', async () => {
    for (const scope of cardScopes) {
      const table = cardTable(scope)
      await table.saveAll(citingRows(table.rows, id).filter(({card: row}) => row.id !== to).map(({card: row}) => renamedCard(row, table.fields, id, to)))
    }
  })
  await run(4, 'mise à jour de ses liens', async () => {
    const links = cardTable(LINK_SCOPE)
    if (links.state === 'ready') { await links.saveAll(renamedLinks(links.rows, id, to)) }
  })
  await run(5, 'retrait de l\'ancienne fiche', () => source.remove(id))
  if (source.selected === id) { source.selected = '' }
  target.selected = to
  return to
}

/**
 * Les termes de recherche d'une fiche (colonne « Termes ») : ses champs de texte et ses textes affichés dans la fiche
 * (étiquette, titre, texte…), le Markdown réduit au texte visible (`markdownToText`), découpés par `searchTerms` de
 * Ricochet avec les mots vides français.
 * @param {object} card - La fiche.
 * @param {object[]} fields - Les champs de la brique.
 * @returns {string[]} Les termes, triés.
 */
export const cardTerms = (card, fields) => searchTerms(fields
  .filter(f => f.cardable && !f.chapterText && (f.kind === 'text' || f.kind === 'textarea'))
  .map(f => f.kind === 'textarea' ? markdownToText(card[f.name] ?? '') : String(card[f.name] ?? ''))
  .join('\n'), {stopWords: STOP_WORDS_FR})

/**
 * Les termes de recherche d'un texte rangé dans un fichier (le texte d'une scène, `chapterText`) : la colonne
 * `textTerms`, cherchée avec `terms`.
 * @param {string} text - Le texte (Markdown).
 * @returns {string} Les termes, séparés par des espaces.
 */
export const textTerms = text => searchTerms(markdownToText(String(text ?? '')), {stopWords: STOP_WORDS_FR}).join(' ')

// le texte sans les marques du Markdown, pour compter ses mots : les adresses des liens et des images ne comptent pas
const stripMarkdown = text => String(text).replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_~=+`#>|]/g, ' ')

// ////////////////////////////////////////////
// Les fichiers des fiches
// ////////////////////////////////////////////

/**
 * Les fichiers des fiches dans Google Drive (images du texte, pièces jointes) : un dossier par fiche,
 * `SweetHome/data/<univers>/<brique>/<id>/`, créé à l'envoi de son premier fichier (`cardFolder`). Le texte les cite
 * par leur nom (`![Plan](plan.png)`, `[Notice](notice.pdf)`), ou par l'identifiant et le nom pour le fichier d'une
 * autre fiche (`prgnotmw1abc2d4e/plan.png`) : voir `cardFileRef`. Un `DriveFiles` de Ricochet.
 */
export const cardFiles = new DriveFiles({account: googleAccount, root: ['SweetHome', 'data'], source: 'fichiers des fiches'})

const CARD_ID = /^[a-z]{6}[0-9a-z]{10}$/

// les plans en SVG lus dans Google Drive (`readPlan`) : un texte par fichier, lu une fois par page
const plans = new Map()

/**
 * Le texte d'un plan en SVG gardé dans Google Drive (`SweetHome/data/<dossier>/<nom>`), lu une fois par page (oublié
 * par `forgetCards`).
 * Les fichiers que l'application n'a pas envoyés ne sont pas vus (droit `drive.file`) : un plan se remplace par
 * `sendPlan`.
 * @param {string} folder - Le dossier (`inv/plv`).
 * @param {string} name - Le nom du fichier (`plan.svg`).
 * @returns {Promise<string|null>} Le texte du SVG ; `null` sans fichier.
 */
export const readPlan = (folder, name) => {
  const key = `${folder}/${name}`
  if (!plans.has(key)) {
    const promise = (async () => {
      if (!googleAccount.connected) { throw new Error('le compte Google n\'est pas connecté') }
      const file = await cardFiles.find(folder, name)
      return file === null ? null : (await cardFiles.read(file)).text()
    })()
    plans.set(key, promise)
    promise.catch(() => { if (plans.get(key) === promise) { plans.delete(key) } }) // une erreur : relu la prochaine fois
  }
  return plans.get(key)
}

/**
 * Remplace un plan en SVG dans Google Drive (le fichier du même nom, son identifiant gardé) ; la page le voit aussitôt.
 * @param {string} folder - Le dossier (`inv/plv`).
 * @param {string} name - Le nom du fichier (`plan.svg`).
 * @param {string} text - Le texte du SVG.
 * @returns {Promise<void>}
 */
export const sendPlan = async (folder, name, text) => {
  await cardFiles.upload(folder, new Blob([text], {type: 'image/svg+xml'}), {name, type: 'image/svg+xml'})
  plans.set(`${folder}/${name}`, Promise.resolve(text))
}


/**
 * Si un texte est un identifiant de fiche (univers et brique, puis 10 caractères : `prgnotmw1abc2d4e`).
 * @param {string} id - Le texte.
 * @returns {boolean}
 */
export const isCardId = id => CARD_ID.test(String(id))

/**
 * Le dossier d'une fiche, sous `SweetHome/data` : `<univers>/<brique>/<id>` (`prg/not/prgnotmw1abc2d4e`).
 * @param {string} id - L'identifiant de la fiche.
 * @returns {string}
 */
export const cardFolder = id => `${id.slice(0, 3)}/${id.slice(3, 6)}/${id}`

// un nom de fichier dans une adresse du Markdown : les espaces et les parenthèses codés
const encodeName = name => name.replace(/[ ()%]/g, c => ({' ': '%20', '(': '%28', ')': '%29', '%': '%25'})[c])
const decodeName = name => { try { return decodeURIComponent(name) } catch { return name } }

/**
 * L'adresse d'un fichier dans le Markdown d'une fiche : son nom, ou `<id>/<nom>` pour le fichier d'une autre fiche.
 * @param {string} name - Le nom du fichier.
 * @param {string} [id] - L'identifiant de l'autre fiche.
 * @returns {string}
 */
export const cardFileSrc = (name, id = '') => `${id === '' ? '' : `${id}/`}${encodeName(name)}`

/**
 * Le fichier de fiche cité par une adresse du Markdown d'une fiche, ou `null` pour une adresse ordinaire (avec un
 * schéma comme `https:`, ou commençant par `/`, `#`, `?`, `.`).
 *
 * | Adresse | Fichier |
 * | --- | --- |
 * | `plan.png` | `plan.png` dans le dossier de la fiche |
 * | `prgnotmw1abc2d4e/plan.png` | `plan.png` dans le dossier de la fiche `prgnotmw1abc2d4e` |
 * | `plan%20du%20salon.png` | `plan du salon.png` (les espaces et parenthèses sont codés dans l'adresse) |
 *
 * @param {string} src - L'adresse.
 * @param {string} id - L'identifiant de la fiche du texte.
 * @returns {{folder: string, name: string}|null} Le dossier (sous `SweetHome/data`) et le nom du fichier.
 */
export const cardFileRef = (src, id) => {
  const text = String(src ?? '').trim()
  if (text === '' || /^[a-z][a-z\d+.-]*:/i.test(text) || /^[/#?.]/.test(text)) { return null }
  const parts = text.split('/')
  if (parts.length === 1 && isCardId(id)) { return {folder: cardFolder(id), name: decodeName(parts[0])} }
  if (parts.length === 2 && isCardId(parts[0]) && parts[1] !== '') { return {folder: cardFolder(parts[0]), name: decodeName(parts[1])} }
  return null
}

/**
 * Les noms des fichiers d'une cellule « Fichiers » (un nom par ligne).
 * @param {string} cell - La cellule.
 * @returns {string[]}
 */
export const fileNames = cell => String(cell ?? '').split('\n').map(name => name.trim()).filter(name => name !== '')

/**
 * La cellule « Fichiers » d'une liste de noms : triés, sans doublon, un par ligne.
 * @param {Iterable<string>} names - Les noms.
 * @returns {string}
 */
export const filesCell = names => [...new Set([...names].map(name => String(name).trim()).filter(name => name !== ''))]
  .sort((a, b) => a.localeCompare(b)).join('\n')

/**
 * L'univers et la brique d'une fiche, d'après son identifiant : `prg-not` pour `prgnotmw1abc2d4e`.
 * @param {string} id - L'identifiant.
 * @returns {string}
 */
export const cardScope = id => `${id.slice(0, 3)}-${id.slice(3, 6)}`

/**
 * La fiche citée par un champ `ref` (son identifiant), dans sa table (`field.ref.scope`) ; `null` : aucune, table
 * pas encore lue, fiche absente.
 * @param {object} field - Le champ (`kind: 'ref'`).
 * @param {string} value - L'identifiant gardé.
 * @returns {object|null}
 */
export const refRow = (field, value) => {
  const id = String(value ?? '').trim()
  if (id === '' || !cardScopes.includes(field.ref?.scope)) { return null }
  return cardTable(field.ref.scope).rows.find(row => row.id === id) ?? null
}

/**
 * Le texte montré d'un champ `ref` : le champ `field.ref.field` de la fiche citée ; `''` sinon.
 * @param {object} field - Le champ.
 * @param {string} value - L'identifiant gardé.
 * @returns {string}
 */
export const refText = (field, value) => String(refRow(field, value)?.[field.ref.field] ?? '')

// ////////////////////////////////////////////
// Les livres : ISBN et Open Library
// ////////////////////////////////////////////

/**
 * Un ISBN tel qu'il est gardé : sans tirets ni espaces, `X` en majuscule.
 * @param {string} value - L'ISBN saisi.
 * @returns {string}
 */
export const cleanIsbn = value => String(value ?? '').replace(/[\s-]/g, '').toUpperCase()

/**
 * Un ISBN qu'Open Library peut connaître : ISBN-10 ou ISBN-13 (978, 979), pas un pseudo-ISBN 977.
 * @param {string} value - L'ISBN (saisi ou gardé).
 * @returns {boolean}
 */
export const realIsbn = value => /^(?:[0-9]{9}[0-9X]|97[89][0-9]{10})$/.test(cleanIsbn(value))

// les mois anglais (Open Library), pour les dates
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/**
 * La date de publication donnée par Open Library (`publish_date`, souvent incomplète) en `AAAA-MM-JJ` : le mois et
 * l'année seuls donnent le premier du mois ; l'année seule, le 1er janvier ; `''` si elle n'est pas comprise.
 * @param {string} text - « 1987 », « March 1987 », « Mar 05, 1987 », « 5 March 1987 », « 1987-03-05 »…
 * @returns {string}
 */
export const openLibraryDate = text => {
  const value = String(text ?? '').trim()
  const pad = n => String(n).padStart(2, '0')
  const month = name => MONTHS.indexOf(String(name).slice(0, 3).toLowerCase()) + 1
  let m = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/.exec(value)
  if (m !== null) { return `${m[1]}-${pad(m[2])}-${pad(m[3] ?? 1)}` }
  m = /^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(value) // Mar 05, 1987
  if (m !== null && month(m[1]) > 0) { return `${m[3]}-${pad(month(m[1]))}-${pad(m[2])}` }
  m = /^(\d{1,2})\s+([A-Za-z]+)\.?,?\s+(\d{4})$/.exec(value) // 5 March 1987
  if (m !== null && month(m[2]) > 0) { return `${m[3]}-${pad(month(m[2]))}-${pad(m[1])}` }
  m = /^([A-Za-z]+)\.?,?\s+(\d{4})$/.exec(value) // March 1987
  if (m !== null && month(m[1]) > 0) { return `${m[2]}-${pad(month(m[1]))}-01` }
  m = /^(?:c\.?\s*)?(\d{4})\.?$/.exec(value) // 1987
  if (m !== null) { return `${m[1]}-01-01` }
  return ''
}

/**
 * Le livre d'un ISBN sur Open Library (`api/books`) : titre, auteurs et éditeurs (séparés par des virgules), date de
 * publication (`openLibraryDate`) ; `null` : aucun livre.
 * @param {string} isbn - L'ISBN (réel, `realIsbn`).
 * @param {Function} [get] - La lecture (`fetch` ; les tests en donnent une autre).
 * @returns {Promise<{title: string, author: string, publisher: string, published: string}|null>} Une erreur si Open
 *   Library ne répond pas.
 */
export const openLibraryBook = async (isbn, get = fetch) => {
  const code = cleanIsbn(isbn)
  const response = await get(`https://openlibrary.org/api/books?bibkeys=ISBN:${code}&format=json&jscmd=data`)
  if (!response.ok) { throw new Error(`Open Library : ${response.status}`) }
  const book = (await response.json())[`ISBN:${code}`]
  if (book === undefined) { return null }
  const names = list => (Array.isArray(list) ? list : []).map(item => String(item?.name ?? '').trim()).filter(name => name !== '').join(', ')
  return {title: String(book.title ?? '').trim(), author: names(book.authors), publisher: names(book.publishers), published: openLibraryDate(book.publish_date)}
}

/**
 * Le nom affiché d'une fiche (liens, parcours, confirmations, navigation) : celui de sa brique (`caption` de
 * `cardBricks`), sinon son étiquette ; à défaut, son identifiant.
 * @param {object} row - La fiche.
 * @returns {string}
 */
export const cardCaption = row => {
  const caption = cardBricks[String(row?.id ?? '').slice(3, 6)]?.caption
  return String((caption === undefined ? row?.label : caption(row)) || row?.id || '')
}

/**
 * Ajoute des fichiers à la colonne « Fichiers » d'une fiche enregistrée (de n'importe quelle brique à fiches, sa table
 * ouverte) : ils viennent d'être placés dans son dossier par SweetHome. Rien pour une fiche pas (encore) dans sa table.
 * @param {string} id - L'identifiant de la fiche.
 * @param {string[]} names - Les noms des fichiers.
 * @returns {Promise<boolean>} Si la fiche a été trouvée (et sa ligne écrite, si la liste a changé).
 */
export const recordCardFiles = async (id, names) => {
  const table = cardTable(cardScope(id))
  const row = table.rows.find(card => card.id === id)
  if (row === undefined) { return false }
  const files = filesCell([...fileNames(row.files), ...names])
  if (files !== filesCell(fileNames(row.files))) { await table.save({...row, files}) }
  return true
}

/**
 * Si un nom de fichier est celui d'une image (montrée dans le texte, plutôt qu'un lien).
 * @param {string} name - Le nom.
 * @returns {boolean}
 */
export const isImageName = name => /\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i.test(name)

/**
 * Le Markdown qui cite un fichier de la fiche : une image (`![plan](plan.png)`), sinon un lien
 * (`[notice.pdf](notice.pdf)`).
 * @param {string} name - Le nom du fichier.
 * @returns {string}
 */
export const fileMarkdown = name => isImageName(name)
  ? `![${name.replace(/\.[^.]+$/, '').replace(/[[\]|]/g, ' ')}](${cardFileSrc(name)})`
  : `[${name.replace(/[[\]]/g, ' ')}](${cardFileSrc(name)})`

// ////////////////////////////////////////////
// Les liens entre fiches
// ////////////////////////////////////////////

/**
 * Les liens d'une fiche, chacun avec l'autre fiche (`other`) : un lien n'a pas de sens, la fiche peut être `card1` ou
 * `card2`.
 * @param {object[]} links - Les liens (la table `LINK_SCOPE`).
 * @param {{id: string}} card - La fiche.
 * @returns {object[]} Ses liens (des copies, avec `other`).
 */
export const linkRows = (links, card) => {
  const mine = ref => {
    const text = String(ref ?? '').trim()
    return text !== '' && text === card.id
  }
  return links.filter(link => mine(link.card1) || mine(link.card2)).map(link => ({...link, other: mine(link.card1) ? link.card2 : link.card1}))
}

/**
 * La fiche liée, telle que la liste des liens la montre : son étiquette, son titre (au survol), sa date (le champ
 * `linkDate` de sa brique), son chemin. Une table pas encore lue est ouverte (« Chargement… » en attendant).
 * @param {string} ref - L'identifiant de la fiche.
 * @param {Function} [find] - La table d'un univers-brique (par défaut `cardTable`, qui l'ouvre si besoin).
 * @returns {{state: string, label: string, title: string, date: string, brick: string, path: string}} `state` :
 *   `ok`, `loading`, `gone` (supprimée), `unknown`.
 */
export const linkedCard = (ref, find = scope => {
  const table = cardTable(scope)
  if (table.state === 'loading' && table.opening === null) { table.open() }
  return table
}) => {
  const text = String(ref ?? '').trim()
  const none = {title: '', date: '', brick: '', path: ''}
  if (!isCardId(text) || !cardScopes.includes(cardScope(text))) { return {...none, state: 'unknown', label: `Fiche inconnue (${text})`} }
  const scope = cardScope(text)
  const [univers, brick] = scope.split('-')
  const table = find(scope)
  const row = table.rows.find(r => r.id === text)
  const path = `${univers}/${brick}/table/${text}/card`
  if (row === undefined) {
    const waiting = table.state === 'loading' || table.state === 'cache'
    return {...none, brick, path, state: waiting ? 'loading' : 'gone', label: waiting ? 'Chargement…' : 'Fiche supprimée'}
  }
  const dateField = cardBricks[brick]?.linkDate
  return {state: 'ok', brick, path, label: cardCaption(row), title: String(row.title ?? ''), date: dateField === undefined ? '' : String(row[dateField] ?? '')}
}

/**
 * Les lignes de la liste des liens d'une fiche : ses liens, avec les colonnes calculées `card` (l'étiquette de la
 * fiche liée) et `date` (sa date), et la fiche liée (`linked`, `linkedCard`).
 * @param {object[]} links - Les liens.
 * @param {{id: string}} card - La fiche.
 * @param {Function} [find] - Voir `linkedCard`.
 * @returns {object[]}
 */
export const linkListRows = (links, card, find) => linkRows(links, card).map(link => {
  const linked = find === undefined ? linkedCard(link.other) : linkedCard(link.other, find)
  return {...link, card: linked.label, date: linked.date, linked}
})

/**
 * Pourquoi la fiche liée d'un lien (saisie : son identifiant collé) n'est pas acceptée : vide, pas un identifiant de
 * fiche, la fiche elle-même, une fiche inconnue (sa table lue), une fiche déjà liée (un autre lien que celui modifié).
 * @param {object[]} links - Les liens.
 * @param {{id: string}} card - La fiche dont on saisit le lien.
 * @param {string} ref - La fiche liée.
 * @param {string} [current] - Le lien modifié ('' : un nouveau lien).
 * @param {Function} [find] - Voir `linkedCard`.
 * @returns {string[]} Les raisons ; aucune : acceptée.
 */
export const linkTargetErrors = (links, card, ref, current = '', find) => {
  const text = String(ref ?? '').trim()
  if (text === '') { return ['la fiche liée est obligatoire (coller son identifiant).'] }
  if (!isCardId(text)) { return [`« ${text} » n'est pas un identifiant de fiche.`] }
  if (text === card.id) { return ['une fiche ne peut pas être liée à elle-même.'] }
  const linked = find === undefined ? linkedCard(text) : linkedCard(text, find)
  if (linked.state === 'unknown' || linked.state === 'gone') { return [`aucune fiche n'a l'identifiant « ${text} ».`] }
  if (linkRows(links, card).some(link => link.id !== current && String(link.other).trim() === text)) {
    return [`la fiche « ${linked.label} » est déjà liée à celle-ci.`]
  }
  return []
}

/**
 * Les listes du parcours en cascade qui choisit la fiche liée d'un lien : les univers (ceux qui ont une brique à fiches
 * avec des liens, dans l'ordre des univers), les briques de l'univers choisi, les groupes de la brique choisie (si elle
 * a un champ `group`), les fiches du groupe choisi (toutes, sans groupe), triées par étiquette. Seules les briques à
 * fiches (`cardScopes`) : les autres n'ont pas de fiches à lister.
 * @param {{univers?: string, brick?: string, group?: string}} [chosen] - Les choix faits.
 * @param {string} [exclude] - Une fiche à ne pas proposer (la fiche affichée).
 * @param {Function} [find] - La table d'un univers-brique (par défaut `cardTable`).
 * @returns {{universes: string[], bricks: string[], grouped: boolean, groups: string[], cards: {value: string,
 *   label: string}[], state: string}} Les listes, et l'état de la table de la brique choisie.
 */
export const linkPickLists = ({univers = '', brick = '', group = ''} = {}, exclude = '', find = cardTable) => {
  const linked = brickHasLink.split('|')
  const scopes = cardScopes.filter(scope => linked.includes(scope.split('-')[1]))
  const universes = universArray.filter(u => scopes.some(scope => scope.startsWith(`${u}-`)))
  const bricks = universes.includes(univers) ? scopes.filter(scope => scope.startsWith(`${univers}-`)).map(scope => scope.split('-')[1]) : []
  const none = {universes, bricks, grouped: false, groups: [], cards: [], state: ''}
  if (!bricks.includes(brick)) { return none }
  const table = find(`${univers}-${brick}`)
  const field = table.fields.find(f => f.name === 'group' && f.kind === 'enum')
  const rows = table.rows.filter(row => row.id !== exclude)
  const groups = field === undefined ? [] : enumValues(rows, field).map(({value}) => value)
  // les fiches du groupe, par leur nom affiché ; une brique qui a son nom affiché (`caption`) : dans l'ordre de sa liste
  const definition = cardBricks[brick] ?? {}
  const kept = field !== undefined && group === '' ? [] : rows.filter(row => field === undefined || fold(String(row.group ?? '').trim()) === fold(group))
  const cards = definition.caption === undefined
    ? kept.map(row => ({value: row.id, label: cardCaption(row)})).sort((a, b) => a.label.localeCompare(b.label, 'fr', {sensitivity: 'base', numeric: true}))
    : sortCards(kept, table.fields, definition.sort ?? '').map(row => ({value: row.id, label: cardCaption(row)}))
  return {...none, grouped: field !== undefined, groups, cards, state: table.state}
}

/**
 * Un nouveau lien entre deux fiches.
 * @param {string} id - L'identifiant de la fiche affichée.
 * @param {string} other - L'identifiant de la fiche liée.
 * @param {{note?: string, nature?: string, category?: string}} [values] - Ses valeurs.
 * @param {number} [now] - L'heure (identifiant).
 * @returns {object} Le lien.
 */
export const newLink = (id, other, {note = '', nature = '', category = ''} = {}, now = Date.now()) => ({
  id: newCardId('lnk-lnk', now),
  created: today(new Date(now)),
  changed: today(new Date(now)),
  card1: id,
  card2: String(other).trim(),
  note: note.trim(),
  nature: nature.trim(),
  category: category.trim()
})

/**
 * Une nouvelle fiche, pour sa création : un nouvel identifiant, les valeurs par défaut des champs (`default` de la
 * définition ; `-` : la date du jour pour une date), `no` pour une case à cocher sans défaut, rien sinon. Les dates de
 * création et de modification, et le nombre de mots, sont mis à l'enregistrement (`finishCard`).
 * @param {string} scope - L'univers et la brique (`prg-not`).
 * @param {object[]} fields - Les champs de la brique.
 * @param {string} day - La date du jour, `AAAA-MM-JJ`.
 * @param {string} [id] - L'identifiant (par défaut : `newCardId(scope)`).
 * @returns {object} La fiche.
 */
export const newCard = (scope, fields, day, id = newCardId(scope)) => {
  const card = {id}
  for (const field of fields) {
    if (field.name === 'id') { continue }
    const value = field.default ?? (field.kind === 'checkbox' ? 'no' : '')
    card[field.name] = field.kind === 'date' && value === '-' ? day : value
  }
  return card
}

/**
 * La copie d'une fiche, pour sa duplication : un nouvel identifiant, les mêmes valeurs, sauf les dates de création et
 * de modification et le nombre de mots (mis à l'enregistrement, `finishCard`), et les dates dont la valeur par défaut
 * est la date du jour (`default: '-'`), qui la prennent.
 * @param {object} card - La fiche copiée.
 * @param {string} scope - L'univers et la brique.
 * @param {string} [id] - L'identifiant (par défaut : `newCardId(scope)`).
 * @param {object[]} [fields] - Les champs de la brique (pour les dates du jour).
 * @param {string} [day] - La date du jour, `AAAA-MM-JJ`.
 * @returns {object} La copie.
 */
export const copyCard = (card, scope, id = newCardId(scope), fields = [], day = today()) => {
  const copy = {...card, id, created: '', changed: '', words: ''}
  for (const field of fields) { if (field.kind === 'date' && field.default === '-') { copy[field.name] = day } }
  return copy
}

/**
 * La date du jour, locale, `AAAA-MM-JJ`.
 * @param {Date} [date]
 * @returns {string}
 */
export const today = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

// ////////////////////////////////////////////
// 3. Les tables
// ////////////////////////////////////////////

/** L'univers des Livres : ses tables suivent le roman courant (`com-novels.mjs`). */
export const NOVELS = 'rom'

/**
 * La table des fiches d'un univers et d'une brique.
 */
class CardTable {
  constructor (scope) {
    const [univers, brick = univers] = scope.split('-') // la table des liens : 'lnk'
    this.scope = scope
    this.brick = brick
    this.definition = cardBricks[brick]
    this.lien = this.definition?.lien === true
    this.fields = brickFields(brick)
    this.sheetFields = sheetColumns(this.fields) // sans les colonnes calculées
    this.state = 'loading'
    this.error = ''
    this.opening = null
    this.opened = false
    this.selected = '' // la fiche choisie dans la liste, ou affichée : retrouvée au retour à la liste
    this.version = 0 // change à chaque changement de la table : les fiches en mémoire sont refaites
    this.made = -1
    this.cards = []
    const columns = this.sheetFields
    this.sheet = new DriveSheet({
      account: googleAccount,
      path: this.lien ? ['SweetHome', 'data', LINK_SCOPE] : ['SweetHome', 'data', univers, brick],
      file: this.lien ? 'liens' : scope,
      tab: SHEET_TAB,
      columns: columns.map(field => field.label),
      key: this.fields.find(field => field.name === 'id').label,
      name: `fiches/${scope}`,
      database: LOCAL_DATABASE,
      source: `fiches ${scope}`
    })
  }

  /** Les fiches en mémoire : une clé par nom de champ. */
  get rows () {
    if (this.made !== this.version) {
      this.made = this.version
      this.cards = (this.sheet.rows ?? []).map(row => this.fromSheet(row))
    }
    return this.cards
  }

  /** Une ligne du tableur (une clé par libellé) en fiche (une clé par nom). */
  fromSheet (row) { return Object.fromEntries(this.sheetFields.map(field => [field.name, row[field.label] ?? ''])) }

  /** Une fiche (une clé par nom) en ligne du tableur (une clé par libellé). */
  toSheet (card) { return Object.fromEntries(this.sheetFields.map(field => [field.label, card[field.name] ?? ''])) }

  /**
   * La copie locale, puis Drive ; une seule ouverture à la fois. Une table lue dans Drive (`ready`, `absent`) ne l'est
   * plus : la mémoire fait foi (les changements faits ailleurs sont fusionnés à l'envoi par Ricochet), jusqu'au
   * rafraîchissement de tout (`forgetCards`).
   * @returns {Promise<void>}
   */
  open () {
    if (this.opening === null && ['ready', 'absent', 'creating'].includes(this.state)) { return Promise.resolve() }
    this.opened = true // ouverte dans cette page : relue après le rafraîchissement de tout
    if (this.opening === null) {
      this.opening = (async () => {
        const cached = await this.sheet.load()
        if (cached !== null && this.state === 'loading') { this.#set('cache') }
        await this.refresh()
      })().finally(() => { this.opening = null })
    }
    return this.opening
  }

  /**
   * Relit le tableur de Drive, après les items. S'il n'existe pas, la table est `absent`, et l'utilisateur confirme la
   * création d'un tableur vide (`createSheet`).
   */
  async refresh () {
    if (googleAccount.connected) { await itemsRead() }
    if (!googleAccount.connected) {
      if (this.state === 'loading') { this.#set('signed-out') }
      return
    }
    try {
      const rows = await this.sheet.pull()
      this.#set(rows === null ? 'absent' : 'ready')
    } catch (error) {
      console.warn(`ComCards : la table '${this.scope}' ne peut pas être lue dans Drive`, error.message)
      this.#set(this.sheet.rows !== null && this.sheet.rows.length > 0 ? 'cache' : 'error', error.message)
    }
  }

  /** Crée le tableur, avec ses seuls en-têtes, d'une table `absent` (confirmé par l'utilisateur). */
  async createSheet () {
    if (this.state !== 'absent') { return }
    this.#set('creating')
    try {
      await this.sheet.create([])
      this.#set('ready')
    } catch (error) {
      console.warn(`ComCards : le tableur '${this.scope}' ne peut pas être créé`, error.message)
      this.#set('absent', error.message)
    }
  }

  /** La table oubliée (sa copie locale est effacée à part) : elle est relue à la prochaine ouverture. */
  reset () {
    this.opening = null
    this.selected = ''
    this.#set('loading')
  }

  /** Enregistre une fiche (nouvelle, ou remplacée : même identifiant) : tout de suite en mémoire, puis dans Drive. */
  async save (card) {
    await this.#saveText(card)
    await this.sheet.put(this.toSheet(card))
    this.#set(this.state)
  }

  /**
   * Enregistre un champ d'une fiche, avec la date de modification : tout de suite en mémoire, puis dans Drive. Pas de
   * `cardsChanged` (la liste n'est pas redessinée) : `fieldsChanged` pour la date de modification ; pour le champ
   * lui-même, `setField` de Ricochet l'émet. La date d'une étiquette datée (`datePrefix`) : l'étiquette suit
   * (`datedCard`), et la liste est redessinée (`cardsChanged`).
   * @param {string} id - L'identifiant de la fiche.
   * @param {string} name - Le nom du champ.
   * @param {string} value - La nouvelle valeur.
   */
  async saveField (id, name, value) {
    const row = this.rows.find(r => r.id === id)
    if (row === undefined) { return }
    // une date d'étiquette datée (datePrefix) : l'étiquette suit, ses termes de recherche aussi
    const card = datedCard({...row, [name]: value, changed: today()}, this.fields, this.rows)
    if (card.label !== row.label && this.fields.some(f => f.name === 'terms')) { card.terms = cardTerms(card, this.fields).join(' ') }
    await this.sheet.put(this.toSheet(card))
    if (card.label !== row.label) { // l'étiquette refaite : la liste est redessinée (son tri peut changer)
      this.#set(this.state)
      return
    }
    this.version += 1 // les fiches en mémoire, refaites à la prochaine lecture
    fieldsChanged(this.scope, id, 'changed')
  }

  /** Enregistre plusieurs fiches (`save`), puis un seul changement de la table. */
  async saveAll (cards) {
    if (cards.length === 0) { return }
    for (const card of cards) { await this.sheet.put(this.toSheet(card)) }
    this.#set(this.state)
  }

  /** Supprime une fiche : tout de suite en mémoire, puis dans Drive ; une scène : son texte retiré de son chapitre. */
  async remove (id) {
    await this.#removeText(id)
    await this.sheet.remove(id)
    this.#set(this.state)
  }

  /** Supprime plusieurs fiches (ou liens), puis un seul changement de la table. */
  async removeAll (ids) {
    if (ids.length === 0) { return }
    for (const id of ids) {
      await this.#removeText(id)
      await this.sheet.remove(id)
    }
    this.#set(this.state)
  }

  /**
   * Une fiche avec le texte qui n'est pas dans le tableur (`chapterText` : celui d'une scène, lu dans le fichier de son
   * chapitre) ; les autres fiches telles quelles.
   * @param {object} card - La fiche.
   * @returns {Promise<object>} Une nouvelle fiche.
   */
  async withText (card) {
    const field = this.fields.find(f => f.chapterText)
    if (field === undefined || (card.parent ?? '') === '') { return card }
    return {...card, [field.name]: await readScene(card.parent, card.id)}
  }

  // le texte d'une scène (chapterText), dans le fichier de son chapitre, à sa place (les rangs) ; changée de chapitre :
  // retiré de l'ancien (absent de la fiche : déplacé, avec son texte) ; absent de la fiche, le rang changé : le fichier
  // remis dans l'ordre ; le texte écrit : ses termes de recherche (textTerms), dans la fiche enregistrée
  async #saveText (card) {
    const field = this.fields.find(f => f.chapterText)
    if (field === undefined) { return }
    const old = this.rows.find(row => row.id === card.id)
    const others = this.rows.filter(row => row.id !== card.id)
    const parent = card.parent ?? ''
    const moved = (old?.parent ?? '') !== '' && old.parent !== parent
    const order = sceneOrder([...others, card], parent)
    if (card[field.name] === undefined) {
      if (moved && parent !== '') {
        await moveScene(old.parent, parent, card.id, sceneOrder(others, old.parent), order)
      } else if (!moved && parent !== '' && old !== undefined && Number(old.rank) !== Number(card.rank)) {
        await orderScenes(parent, order)
      }
      return
    }
    if (moved) { await removeScene(old.parent, card.id, sceneOrder(others, old.parent)) }
    if (parent !== '') { await writeScene(parent, card.id, card[field.name], order) }
    if (this.fields.some(f => f.name === 'textTerms')) { card.textTerms = textTerms(card[field.name]) } // cherché
  }

  // une scène supprimée : son texte retiré de son chapitre
  async #removeText (id) {
    if (!this.fields.some(f => f.chapterText)) { return }
    const row = this.rows.find(r => r.id === id)
    if ((row?.parent ?? '') === '') { return }
    await removeScene(row.parent, id, sceneOrder(this.rows.filter(r => r.id !== id), row.parent))
  }

  #set (state, error = '') {
    this.version += 1
    this.state = state
    this.error = error
    cardsController.emit('cardsChanged', {scope: this.scope, state})
  }
}

const tables = new Map()
const waiting = [] // les tables qui attendent les items de Drive

// les items de configuration lus dans Drive (ou Drive injoignable) : les tables les lisent après eux
const itemsRead = () => driveConfig.pulled || !googleAccount.connected
  ? Promise.resolve()
  : new Promise(resolve => waiting.push(resolve))

/**
 * La table d'un univers et d'une brique (créée au premier appel, sans rien lire).
 * @param {string} scope - L'univers et la brique : `prg-not`.
 * @returns {CardTable}
 */
export const cardTable = scope => {
  let table = tables.get(scope)
  if (table === undefined) {
    table = new CardTable(scope)
    tables.set(scope, table)
  }
  return table
}

/**
 * Envoie dans Drive les changements qui attendent, pour toutes les tables et les fichiers des chapitres des romans.
 * @returns {Promise<number>} Le nombre de changements qui attendent encore (envoi impossible) : ceux des tables, des
 *   chapitres et des items de configuration (`pendingWrites` de Ricochet).
 */
export const syncCards = async () => {
  await Promise.all([...tables.values()].map(table => table.sheet.sync()))
  await syncChapters()
  return pendingWrites.total
}

/**
 * Oublie les copies locales de toutes les tables (la base `sweethome`, magasin `tables`) et des chapitres des romans
 * (magasin `texts`), avec les changements qui attendent ; les tables de la page sont vidées, et les dossiers et listes de fichiers des fiches gardés
 * (`cardFiles`) oubliés, ainsi que les plans lus (`readPlan`). Avec `reload`, les tables ouvertes sont relues :
 * depuis Drive si le compte est connecté.
 * @param {{reload?: boolean}} [options]
 * @returns {Promise<void>}
 */
export const forgetCards = async ({reload = false} = {}) => {
  cardFiles.forget()
  plans.clear()
  await DriveSheet.forgetAll(LOCAL_DATABASE)
  await forgetChapters()
  for (const table of tables.values()) {
    table.reset()
    if (reload) { table.open() }
  }
}

/**
 * Rouvre les tables de la page : la copie locale, puis Drive, après les items (voir le module).
 */
export const reopenCards = () => { for (const table of tables.values()) { table.open() } }

/**
 * Ouvre la table d'un univers et d'une brique : la copie locale, puis Drive (voir le module).
 * @param {string} scope - L'univers et la brique.
 * @returns {Promise<void>}
 */
export const openCards = scope => cardTable(scope).open()

/**
 * Le contrôleur des tables : il relit Drive quand les items de configuration y ont été lus (au lancement, à la
 * connexion, au rafraîchissement), et annonce les changements.
 *
 * @listens {{ok: boolean}} driveConfigPulled - Les items ont été lus dans Drive (ou Drive est injoignable) : les tables
 *   qui les attendaient sont lues, les tables ouvertes sont relues.
 * @fires {{scope: string, state: string}} cardsChanged - Une table a changé : son état, ou ses fiches.
 * @fires {{scope: string, id: string, name: string, errors: string[]}} cardsFieldRefused - Une valeur refusée par la
 *   table d'un `data-field` (une modification dans la liste) : les raisons.
 */
class ComCardsController extends WController {
  constructor () {
    super()
    this.listen('driveConfigPulled')
  }

  driveConfigPulledDispatched () {
    // les tables qui attendaient les items continuent ; celles qui n'ont pas pu être lues dans Drive (copie locale
    // seule, sans compte, en erreur), et celles de la page vidées par le rafraîchissement de tout, sont lues ; les
    // tables lues ne sont pas relues ; celles jamais ouvertes le seront à la demande
    for (const resolve of waiting.splice(0)) { resolve() }
    for (const table of tables.values()) {
      const reset = table.state === 'loading' && table.opened // vidée par le rafraîchissement de tout (forgetCards)
      if (table.opening === null && (reset || ['cache', 'signed-out', 'error'].includes(table.state))) { table.open() }
    }
  }
}
const cardsController = new ComCardsController()

// (data-field de Ricochet) une table par univers-brique à fiches : `prg-not/<id>/<champ>` ; une valeur refusée est
// annoncée (`cardsFieldRefused {scope, id, name, errors}`), la vue le dit
for (const scope of [...cardScopes, LINK_SCOPE]) {
  defineTable(scope, {
    get: (id, name) => cardTable(scope).rows.find(row => row.id === id)?.[name],
    set: async (id, name, value) => {
      const table = cardTable(scope)
      const errors = fieldErrors(table, id, name, value)
      if (errors.length > 0) {
        cardsController.emit('cardsFieldRefused', {scope, id, name, errors})
        return false
      }
      await table.saveField(id, name, value)
    }
  })
}
