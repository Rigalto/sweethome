/**
 * La recherche dans tous les univers : une fenêtre déroulante ouverte par l'icône « Rechercher dans tous les univers »
 * de la partie droite de l'en-tête (`AppHeaderRight`). On y cherche des mots dans les fiches des briques à fiches
 * (leur colonne « Termes ») et dans la documentation générée de Ricochet et de SweetHome (leurs fichiers
 * `search.json`, écrits par `tools/doc.mjs --search`).
 *
 * - **Les critères** : une section par univers qui a des briques à fiches cherchables (`cardScopes`, sans
 *   `searchable: false`) : le nom de l'univers en gras, puis ses briques côte à côte, une case par brique ; la section Documentation (Ricochet, SweetHome) ; « tout cocher »,
 *   « tout décocher » ; le texte cherché ; la flèche plie ou déplie les critères. Ils sont gardés dans des items.
 * - **La recherche** : au bouton « Rechercher » ou à la touche `Entrée`. Les tableurs des briques cochées sont ouverts
 *   (leur copie locale, puis Drive), la documentation est lue une fois par page ; une fiche ou une page est trouvée
 *   quand chaque mot cherché commence l'un de ses termes (`SearchIndex` de Ricochet). Les mots de moins de 3 lettres
 *   et les mots vides sont ignorés.
 * - **Les résultats** : la table des fiches (Univers, Brique, Groupe, Étiquette, Intitulé), puis une table par
 *   documentation (Nom, Type, Groupe, Élément), chacune avec son nombre de lignes, triée par un clic sur l'en-tête
 *   d'une colonne. Un clic sur une ligne ouvre la fiche ou la page, et ferme la fenêtre ; rouverte, elle montre les
 *   mêmes résultats, jusqu'à la recherche suivante.
 *
 * @module app-search
 */
import {WComponent, css, escapeHtml} from 'ricochet/ricochet.mjs'
import {STOP_WORDS_EN, STOP_WORDS_FR, SearchIndex, searchTerms} from 'ricochet/ricochet-utils.mjs'
import {brickOfUnivers, universArray} from '/components/config/com-param-brick.mjs'
import {cardBricks, cardScopes} from '/components/config/com-param-fields.mjs'
import {paramText} from '/components/config/com-param-text.mjs'
import {cardTable, openCards} from '/components/com-components/com-cards.mjs'

/** Les items de la recherche : le texte cherché, les critères pliés (`yes`). */
export const SEARCH_ITEMS = {text: 'app-search-text', folded: 'app-search-folded'}

/**
 * L'item d'une case des critères : `app-search-hom-dev`, `app-search-doc-rco`… (`no` : décochée ; cochée tant qu'il
 * n'est pas réglé).
 * @param {string} scope - Une brique (`hom-dev`) ou une documentation (`doc-rco`).
 * @returns {string}
 */
export const scopeItem = scope => `app-search-${scope}`

/**
 * Les documentations cherchées : la clé de leur case (`doc-<brique>`), leur nom, leur dossier (celui de `view-apidoc`),
 * la route de leurs pages, les mots vides de leur langue.
 */
export const SEARCH_DOCS = [
  {scope: 'doc-rco', label: 'Ricochet', docs: 'ricochet-docs/api/', base: 'prg/rco', stopWords: STOP_WORDS_EN},
  {scope: 'doc-doc', label: 'SweetHome', docs: '/docs/api/', base: 'prg/doc', stopWords: STOP_WORDS_FR}
]

/**
 * Les briques cherchables, par univers : les briques à fiches (`cardScopes`) dont la définition n'a pas
 * `searchable: false`, dans l'ordre des univers puis de leurs briques.
 * @returns {{univers: string, scopes: string[]}[]} Les univers qui en ont.
 */
export const searchScopes = () => universArray.map(univers => ({
  univers,
  scopes: (brickOfUnivers[univers] ?? []).map(brick => `${univers}-${brick}`)
    .filter(scope => cardScopes.includes(scope) && cardBricks[scope.split('-')[1]]?.searchable !== false)
})).filter(({scopes}) => scopes.length > 0)

/**
 * Le texte cherché a-t-il des mots ? (Au moins un mot de 3 lettres qui n'est pas un mot vide.)
 * @param {string} text - Le texte tapé.
 * @returns {boolean}
 */
export const hasSearchWords = text => searchTerms(text, {stopWords: STOP_WORDS_FR}).length > 0

// les index des fiches, refaits quand les fiches de la table changent (un autre tableau)
const cardIndexes = new WeakMap()

/**
 * Les fiches qui ont tous les mots cherchés (chacun commence l'un de leurs termes, colonnes « Termes » et, pour les
 * scènes, « Termes du texte »).
 * @param {object[]} rows - Les fiches d'une table.
 * @param {string} text - Le texte cherché.
 * @returns {object[]} Les fiches trouvées, dans l'ordre de la table.
 */
export const findCards = (rows, text) => {
  let entry = cardIndexes.get(rows)
  if (entry === undefined) {
    const index = new SearchIndex({stopWords: STOP_WORDS_FR})
    for (const row of rows) { index.set(row.id, `${row.terms ?? ''} ${row.textTerms ?? ''}`) }
    entry = {index, byId: new Map(rows.map(row => [row.id, row]))}
    cardIndexes.set(rows, entry)
  }
  return entry.index.query(text).map(id => entry.byId.get(id)).filter(Boolean)
}

/**
 * Les pages d'une documentation qui ont tous les mots cherchés.
 * @param {object[]} entries - Les entrées de son index (`index.json` : `n`, `k`, `g`, `t`, `p`).
 * @param {object} terms - Ses termes (`search.json` : page → termes séparés par des espaces).
 * @param {string} text - Le texte cherché.
 * @param {string[]} [stopWords] - Les mots vides de sa langue.
 * @returns {object[]} Les entrées trouvées.
 */
export const findPages = (entries, terms, text, stopWords) => {
  const index = new SearchIndex({stopWords})
  for (const [page, words] of Object.entries(terms ?? {})) { index.set(page, words) }
  const found = new Set(index.query(text))
  return entries.filter(entry => found.has(entry.p))
}

/** Les colonnes de la table des fiches : la clé, le titre. */
export const CARD_COLUMNS = [
  {key: 'univers', label: 'Univers'},
  {key: 'brick', label: 'Brique'},
  {key: 'group', label: 'Groupe'},
  {key: 'label', label: 'Étiquette'},
  {key: 'title', label: 'Intitulé'}
]

/** Les colonnes d'une table de documentation (celles de la liste de `view-apidoc`). */
export const DOC_COLUMNS = [
  {key: 'name', label: 'Nom'},
  {key: 'kind', label: 'Type'},
  {key: 'group', label: 'Groupe'},
  {key: 'element', label: 'Élément'}
]

const KINDS = {c: 'Classe', m: 'Module', g: 'Guide'}

/**
 * Une ligne de la table des fiches.
 * @param {object} row - La fiche.
 * @param {string} scope - Sa brique (`hom-dev`).
 * @returns {{univers: string, brick: string, group: string, label: string, title: string, path: string, order: number}}
 *   `order` : la place de la brique dans les critères (le tri par défaut).
 */
export const cardLine = (row, scope) => {
  const [univers, brick] = scope.split('-')
  return {
    univers: paramText.universShort[univers] ?? univers,
    brick: paramText.brickUpperSingularShort[brick] ?? brick,
    group: String(row.group ?? ''),
    label: String(row.label ?? ''),
    title: String(row.title ?? ''),
    path: `#${univers}/${brick}/table/${row.id}/card`,
    order: universArray.indexOf(univers) * 100 + (brickOfUnivers[univers] ?? []).indexOf(brick)
  }
}

/**
 * Une ligne d'une table de documentation.
 * @param {object} entry - L'entrée de l'index (`n`, `k`, `g`, `t`, `p`).
 * @param {string} base - La route des pages (`prg/rco`).
 * @returns {{name: string, kind: string, group: string, element: string, path: string}}
 */
export const docLine = (entry, base) => ({
  name: entry.n ?? '',
  kind: KINDS[entry.k] ?? entry.k ?? '',
  group: String(entry.g ?? '').replace(/-components$/, ''),
  element: entry.t ?? '',
  path: `#${base}/page/${String(entry.p ?? '').split('/').pop().replace(/\.md$/, '')}`
})

/**
 * Des lignes triées : par une colonne (`-` devant : l'ordre inverse), puis par étiquette ou nom ; sans tri, la table
 * des fiches suit l'ordre des briques des critères.
 * @param {object[]} lines - Les lignes.
 * @param {string} sort - La clé de la colonne, `''` : l'ordre par défaut.
 * @returns {object[]} Un nouveau tableau.
 */
export const sortLines = (lines, sort) => {
  const descending = sort.startsWith('-')
  const key = descending ? sort.slice(1) : sort
  const text = (a, b, name) => String(a[name] ?? '').localeCompare(String(b[name] ?? ''), 'fr', {numeric: true, sensitivity: 'base'})
  const then = (a, b) => text(a, b, 'label') || text(a, b, 'name')
  return [...lines].sort((a, b) => {
    if (key === '') { return (a.order ?? 0) - (b.order ?? 0) || then(a, b) }
    const order = text(a, b, key) || then(a, b)
    return descending ? -order : order
  })
}

// la documentation lue : dossier → promesse de {entries, terms} (ou d'une erreur), une seule fois par page
const docs = new Map()

const readJson = url => fetch(url).then(response => {
  if (!response.ok) { throw new Error(`${response.status} ${response.statusText}`) }
  return response.json()
})

// l'index et les termes d'une documentation
const loadDocs = folder => {
  if (!docs.has(folder)) {
    const promise = Promise.all([readJson(import.meta.resolve(`${folder}index.json`)), readJson(import.meta.resolve(`${folder}search.json`))])
      .then(([entries, terms]) => ({entries, terms}))
    promise.catch(() => docs.delete(folder)) // une erreur : relue à la recherche suivante
    docs.set(folder, promise)
  }
  return docs.get(folder)
}

css(/* css */ `
app-search > rc-dropdown > [popover] { width: min(52rem, calc(100vw - 1rem)); padding: .5rem .7rem; text-shadow: none; }
app-search-panel { display: grid; gap: .4rem; }
app-search-panel .as-head { display: flex; align-items: center; gap: .3rem; }
app-search-panel .as-head > strong { flex: 1; }
app-search-panel .as-criteria { display: grid; gap: .35rem; }
app-search-panel[folded] .as-criteria { display: none; }
app-search-panel .as-section > span { display: block; font-weight: bold; }
app-search-panel .as-section > div { display: flex; flex-wrap: wrap; gap: .1rem 1.2rem; }
app-search-panel .as-query { display: flex; gap: .4rem; align-items: center; }
app-search-panel .as-query > rc-input { flex: 1; }
app-search-panel .as-status { color: var(--rc-text-muted); font-style: italic; min-height: 1.2em; }
app-search-panel .as-results { display: grid; gap: .6rem; }
app-search-panel .as-results h3 { margin: 0; font-size: 1rem; }
app-search-panel .as-results th { cursor: pointer; white-space: nowrap; }
app-search-panel .as-results tbody tr { cursor: pointer; }
`)

let panelCount = 0

/**
 * Le bouton de la recherche : l'icône `search`, qui ouvre la fenêtre (`app-search-panel`). Dans la liste du téléphone,
 * avec son libellé (`label`).
 *
 * ```html
 * <app-search></app-search>
 * <app-search label="Rechercher dans tous les univers"></app-search>
 * ```
 *
 * @attr {string} [label] - Le libellé écrit à côté de l'icône (la liste du téléphone).
 */
export class AppSearch extends WComponent {
  attach () {
    const label = this.element.getAttribute('label')
    this.innerHTML(`<rc-dropdown flat icon="search" size="24" title="Rechercher dans tous les univers" name="menu"${label === null ? '' : ` label="${escapeHtml(label)}"`}>` +
      '<app-search-panel></app-search-panel></rc-dropdown>')
  }
}
WComponent.define('app-search', AppSearch)

/**
 * Le contenu de la fenêtre de la recherche : les critères, le texte, les résultats (voir le module). Il reste dans la
 * page quand la fenêtre est fermée : ses résultats aussi.
 *
 * @listens {{id: number}} appSearchRun - Le bouton « Rechercher » ou `Entrée` dans le texte.
 * @listens {{id: number, value: string}} appSearchAll - Tout cocher (`yes`) ou tout décocher (`no`).
 * @listens {{id: number, table: string, key: string}} appSearchSort - Un clic sur l'en-tête d'une colonne.
 * @item {in/out} app-search-text - Le texte cherché.
 * @item {in/out} app-search-folded - `yes` : les critères sont pliés.
 * @item {in/out} app-search-hom-dev - Une case des critères (`no` : décochée ; voir `scopeItem`).
 */
export class AppSearchPanel extends WComponent {
  attach () {
    this.id = ++panelCount
    this.sections = searchScopes()
    this.scopes = [...this.sections.flatMap(section => section.scopes), ...SEARCH_DOCS.map(doc => doc.scope)]
    this.items = {}
    this.results = null // {cards: [...], docs: [{label, lines, error}]}
    this.sorts = {} // table → tri
    this.running = false
    this.status = ''
    const box = (scope, label) => `<rc-checkbox data-item="${scopeItem(scope)}" checked>${escapeHtml(label)}</rc-checkbox>`
    const param = extra => escapeHtml(JSON.stringify({id: this.id, ...extra}))
    // une ligne par univers, en gras ; dessous, ses briques côte à côte
    const section = (title, boxes) => `<div class="as-section"><span>${escapeHtml(title)}</span><div>${boxes.join('')}</div></div>`
    const sections = this.sections.map(({univers, scopes}) => section(paramText.universShort[univers] ?? univers,
      scopes.map(scope => box(scope, paramText.brickUpperPluralLong[scope.split('-')[1]] ?? scope))))
    sections.push(section('Documentation', SEARCH_DOCS.map(({scope, label}) => box(scope, label))))
    this.innerHTML(/* html */ `
      <div class="as-head">
        <rc-icon-button flat icon="caretup" size="20" name="fold" data-item="${SEARCH_ITEMS.folded}" data-value="yes" title="Plier les critères"></rc-icon-button>
        <strong>Critères</strong>
        <rc-icon-button flat icon="checksquare" size="20" title="Tout cocher" data-event="appSearchAll" data-param="${param({value: 'yes'})}"></rc-icon-button>
        <rc-icon-button flat icon="square" size="20" title="Tout décocher" data-event="appSearchAll" data-param="${param({value: 'no'})}"></rc-icon-button>
      </div>
      <div class="as-criteria">${sections.join('')}</div>
      <div class="as-query">
        <rc-input type="search" name="text" commit="enter" data-item="${SEARCH_ITEMS.text}" data-event="appSearchRun" data-param="${param({})}"
          placeholder="Les mots cherchés (3 lettres au moins)"></rc-input>
        <rc-text-button name="run" data-event="appSearchRun" data-param="${param({})}">Rechercher</rc-text-button>
      </div>
      <div class="as-status" name="status"></div>
      <div class="as-results" name="results"></div>`)
    this.elFold = this.element.querySelector('[name="fold"]')
    this.elText = this.element.querySelector('[name="text"]')
    this.elStatus = this.element.querySelector('[name="status"]')
    this.elResults = this.element.querySelector('[name="results"]')
    this.listen(['appSearchRun', 'appSearchAll', 'appSearchSort'])
    this.observeItems([SEARCH_ITEMS.text, SEARCH_ITEMS.folded, ...this.scopes.map(scopeItem)])
  }

  itemsChanged (items) {
    this.items = items
    const folded = items[SEARCH_ITEMS.folded] === 'yes'
    this.element.toggleAttribute('folded', folded)
    this.elFold.setAttribute('icon', folded ? 'caretdown' : 'caretup')
    this.elFold.setAttribute('title', folded ? 'Déplier les critères' : 'Plier les critères')
    this.elFold.dataset.value = folded ? 'no' : 'yes'
  }

  appSearchAllDispatched ({id, value}) {
    if (id !== this.id) { return }
    for (const scope of this.scopes) { this.setItem(scopeItem(scope), value) }
  }

  appSearchSortDispatched ({id, table, key}) {
    if (id !== this.id) { return }
    const sort = this.sorts[table] ?? ''
    this.sorts[table] = sort === key ? `-${key}` : key
    this.#renderResults()
  }

  async appSearchRunDispatched ({id}) {
    if (id !== this.id || this.running) { return }
    const text = String(this.elText._component?.value ?? this.items[SEARCH_ITEMS.text] ?? '').trim()
    this.setItem(SEARCH_ITEMS.text, text)
    if (!hasSearchWords(text)) {
      this.#status('Aucun mot à chercher : il faut au moins un mot de 3 lettres, qui ne soit pas un mot vide (« les », « pour »…).')
      return
    }
    const chosen = this.scopes.filter(scope => this.items[scopeItem(scope)] !== 'no')
    if (chosen.length === 0) {
      this.#status('Aucune brique ni documentation cochée.')
      return
    }
    this.running = true
    try {
      await this.#run(text, chosen)
    } finally {
      this.running = false
    }
  }

  async #run (text, chosen) {
    const cardsScopes = chosen.filter(scope => !scope.startsWith('doc-'))
    const docsChosen = SEARCH_DOCS.filter(doc => chosen.includes(doc.scope))
    let done = 0
    const total = cardsScopes.length + docsChosen.length
    const step = () => this.#status(`Lecture… ${++done} sur ${total}`)
    this.#status(`Lecture… 0 sur ${total}`)
    const unread = []
    const cardsFound = await Promise.all(cardsScopes.map(async scope => {
      await openCards(scope).catch(error => console.error('AppSearch : table non ouverte', scope, error))
      step()
      const table = cardTable(scope)
      if (!['ready', 'cache'].includes(table.state)) {
        const [univers, brick] = scope.split('-')
        unread.push(`${paramText.universShort[univers] ?? univers} · ${paramText.brickUpperPluralLong[brick] ?? brick}`)
        return []
      }
      return findCards(table.rows, text).map(row => cardLine(row, scope))
    }))
    const docsFound = await Promise.all(docsChosen.map(async doc => {
      try {
        const {entries, terms} = await loadDocs(doc.docs)
        return {doc, lines: findPages(entries, terms, text, doc.stopWords).map(entry => docLine(entry, doc.base)), error: ''}
      } catch (error) {
        console.error('AppSearch : documentation non lue', doc.docs, error)
        return {doc, lines: [], error: error.message}
      } finally {
        step()
      }
    }))
    this.results = {cards: cardsScopes.length === 0 ? null : cardsFound.flat(), docs: docsFound}
    this.sorts = {}
    this.#status(unread.length === 0 ? '' : `Non lues (non connecté, ou tableur absent) : ${unread.join(', ')}.`)
    this.#renderResults()
  }

  #status (text) {
    this.status = text
    this.elStatus.textContent = text
  }

  #table (name, title, columns, lines, empty) {
    const sort = this.sorts[name] ?? ''
    const key = sort.replace(/^-/, '')
    const head = columns.map(column => {
      const arrow = column.key === key ? (sort.startsWith('-') ? ' ▼' : ' ▲') : ''
      const param = escapeHtml(JSON.stringify({id: this.id, table: name, key: column.key}))
      return `<th data-event="appSearchSort" data-param="${param}">${escapeHtml(column.label)}${arrow}</th>`
    }).join('')
    const rows = sortLines(lines, sort).map(line => `<tr data-path="${escapeHtml(line.path)}" data-close>` +
      columns.map(column => `<td>${escapeHtml(line[column.key])}</td>`).join('') + '</tr>').join('')
    const count = lines.length === 0 ? empty : `${lines.length} résultat${lines.length > 1 ? 's' : ''}`
    return `<section><h3>${escapeHtml(title)} — ${escapeHtml(count)}</h3>` + (lines.length === 0
      ? ''
      : `<table class="rc-table rc-table-grid rc-table-striped rc-table-select"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`) + '</section>'
  }

  #renderResults () {
    const results = this.results
    if (results === null) { return }
    const parts = []
    if (results.cards !== null) { parts.push(this.#table('cards', 'Fiches', CARD_COLUMNS, results.cards, 'aucune fiche trouvée')) }
    for (const {doc, lines, error} of results.docs) {
      parts.push(this.#table(doc.scope, `Documentation ${doc.label}`, DOC_COLUMNS, lines, error === '' ? 'aucune page trouvée' : `non lue (${error})`))
    }
    this.elResults.innerHTML = parts.join('')
  }
}
WComponent.define('app-search-panel', AppSearchPanel)
