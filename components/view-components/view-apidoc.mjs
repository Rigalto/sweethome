import {WComponent, css, displayMode, escapeHtml, keyboard, markdownToHtml, router} from 'ricochet/ricochet.mjs'
import '/components/view-components/view-shared.mjs'

// La documentation générée (les briques « Ricochet » et, plus tard, « Documentation ») : la liste des classes, des
// modules et des guides, lue dans le fichier 'index.json' produit par 'tools/doc.mjs' de Ricochet, triée et filtrée,
// et la page de chacun (son fichier Markdown).
// Les chemins : '#<univers>/<brique>/table' (la liste), '#<univers>/<brique>/page/<page>' (une page : le nom de son
// fichier, sans '.md' : 'WComponent', 'scheduler.module', 'GUIDE').
// En quatre parties :
// 1. le cœur, sans DOM (testé sous Node) : les items, le filtre, le tri, les libellés, les pages et leurs liens ;
// 2. les index et les pages chargés, partagés par la vue et par les filtres de l'en-tête ;
// 3. la vue (<view-apidoc>) : la table, la ligne choisie, la page ouverte ;
// 4. les filtres (<view-apidoc-filters>), dans la zone de gauche de l'en-tête (PC, <view-apidoc-header>) et dans le
//    menu des actions de la vue.
// La même vue sert aux deux briques : seuls changent ses deux attributs (où lire la documentation, où lire les sources).

// ////////////////////////////////////////////
// 1. Le cœur
// ////////////////////////////////////////////

/**
 * Les items de la liste : le texte du filtre, le type (`''` : tous, `c`, `m`, `g`), le groupe (`''` : tous), le tri (le
 * nom d'une colonne, précédé de `-` pour l'ordre inverse). Le `$` est remplacé par l'univers et la brique de la route
 * (`prg-rco`) : chaque brique a ses propres valeurs.
 */
export const APIDOC_ITEMS = {
  filter: 'view-apidoc-$-filter',
  kind: 'view-apidoc-$-kind',
  group: 'view-apidoc-$-group',
  sort: 'view-apidoc-$-sort'
}

/** Le nom de chaque type d'entrée de l'index. */
export const APIDOC_KINDS = {c: 'Classe', m: 'Module', g: 'Guide'}

/** Les colonnes de la table : la clé de tri, le titre, le champ de l'index ; `phone` : affichée sur téléphone. */
export const APIDOC_COLUMNS = [
  {key: 'name', label: 'Nom', field: 'n', phone: true},
  {key: 'kind', label: 'Type', field: 'k', phone: true},
  {key: 'group', label: 'Groupe', field: 'g'},
  {key: 'extends', label: 'Hérite de', field: 'e'},
  {key: 'element', label: 'Élément', field: 't'},
  {key: 'description', label: 'Description', field: 'd', unsorted: true}
]

/** Le tri par défaut : par groupe (puis par nom). */
export const APIDOC_SORT = 'group'

/**
 * Le nom affiché d'un groupe : sans le suffixe `-components` des dossiers de SweetHome (`view-components` → `view`).
 * @param {string} group - Le groupe de l'index.
 */
export const groupLabel = group => (group ?? '').replace(/-components$/, '')

/**
 * Les groupes d'un index, sans doublon, dans l'ordre alphabétique de leur nom affiché.
 * @param {object[]} entries - Les entrées de l'index.
 * @returns {{label: string, value: string}[]} Les options d'un sélecteur.
 */
export const apidocGroups = entries => [...new Set(entries.map(e => e.g))]
  .map(group => ({label: groupLabel(group), value: group}))
  .sort((a, b) => a.label.localeCompare(b.label))

/**
 * Les entrées gardées par les filtres, triées.
 *
 * Le texte est cherché, sans tenir compte des majuscules, dans le nom, le groupe, la classe parente, l'élément et la
 * description ; un texte qui commence par `!` exclut les entrées qui le contiennent.
 * @param {object[]} entries - Les entrées de l'index (`n`, `k`, `e`, `g`, `s`, `p`, `t`, `d`).
 * @param {{filter: string, kind: string, group: string, sort: string}} settings - Les valeurs des items.
 * @returns {object[]} Les entrées affichées.
 */
export const apidocRows = (entries, {filter = '', kind = '', group = '', sort = APIDOC_SORT}) => {
  const inverse = filter.startsWith('!')
  const text = (inverse ? filter.slice(1) : filter).trim().toLowerCase()
  const kept = entries.filter(e => (kind === '' || e.k === kind) && (group === '' || e.g === group) &&
    (text === '' || [e.n, groupLabel(e.g), e.e, e.t, e.d].some(value => (value ?? '').toLowerCase().includes(text)) !== inverse))
  const descending = sort.startsWith('-')
  const column = APIDOC_COLUMNS.find(c => c.key === (descending ? sort.slice(1) : sort) && !c.unsorted) ??
    APIDOC_COLUMNS.find(c => c.key === APIDOC_SORT)
  const valueOf = e => column.key === 'kind'
    ? APIDOC_KINDS[e.k] ?? e.k
    : column.key === 'group' ? groupLabel(e.g) : e[column.field] ?? ''
  const sign = descending ? -1 : 1
  return kept.sort((a, b) => {
    const va = valueOf(a)
    const vb = valueOf(b)
    if (va === '' && vb !== '') { return 1 } // les cases vides à la fin, dans les deux ordres
    if (vb === '' && va !== '') { return -1 }
    return sign * va.localeCompare(vb, 'fr', {sensitivity: 'base'}) || a.n.localeCompare(b.n, 'fr', {sensitivity: 'base'})
  })
}

/**
 * Le tri après un clic sur le titre d'une colonne : cette colonne, dans l'ordre inverse si elle est déjà la colonne du
 * tri.
 * @param {string} sort - Le tri courant.
 * @param {string} key - La colonne cliquée.
 */
export const nextSort = (sort, key) => sort === key ? `-${key}` : key

/**
 * Le nom d'une page dans le chemin : le nom de son fichier, sans `.md` (`WComponent`, `scheduler.module`, `GUIDE`).
 * @param {object} entry - L'entrée de l'index.
 */
export const pageKey = entry => entry.p.split('/').pop().replace(/\.md$/, '')

// un dépôt fictif, pour résoudre les chemins relatifs des pages comme le ferait GitHub
const REPOSITORY = 'https://repository.invalid/'
const API = `${REPOSITORY}docs/api/`

/**
 * Où mène un lien d'une page :
 * - vers une autre page de l'index (`X.md`, `../GUIDE.md`, `api/X.md` depuis un guide) : `{page}`, son nom ;
 * - vers un autre fichier du dépôt (une source, une démo) : `{url}`, son adresse sur GitHub ;
 * - vers un autre site : `null` (le lien reste tel quel, ouvert dans un autre onglet) ;
 * - vers une ancre de la page (`#…`) : `{text: true}` (le texte seul : un chemin en `#` est un chemin de l'application).
 * @param {string} href - La cible du lien, telle qu'écrite dans la page.
 * @param {object} entry - L'entrée de la page qui contient le lien.
 * @param {object[]} entries - Les entrées de l'index.
 * @param {string} source - L'adresse des fichiers du dépôt sur GitHub (`https://github.com/<compte>/<dépôt>/blob/main/`).
 * @returns {{page: string}|{url: string}|{text: true}|null} La cible.
 */
export const apidocTarget = (href, entry, entries, source) => {
  if (href.startsWith('#')) { return {text: true} }
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) { return null }
  const target = new URL(href, new URL(entry.p, API))
  if (!target.href.startsWith(REPOSITORY)) { return null }
  const found = entries.find(e => new URL(e.p, API).pathname === target.pathname)
  if (found !== undefined) { return {page: pageKey(found)} }
  return {url: `${source}${target.pathname.slice(1)}${target.hash}`}
}

/**
 * Les pages voisines d'une page dans la liste affichée (filtrée, triée) : pour les boutons « précédente » et
 * « suivante ».
 * @param {object[]} rows - Les entrées affichées.
 * @param {string} key - Le nom de la page.
 * @returns {{previous: string, next: string}} Les noms des voisines (`''` : aucune, au bout de la liste ou si la page
 *   n'y est pas).
 */
export const apidocNeighbours = (rows, key) => {
  const index = rows.findIndex(e => pageKey(e) === key)
  if (index < 0) { return {previous: '', next: ''} }
  return {previous: index > 0 ? pageKey(rows[index - 1]) : '', next: index < rows.length - 1 ? pageKey(rows[index + 1]) : ''}
}

// ////////////////////////////////////////////
// 2. Les index chargés
// ////////////////////////////////////////////

// par dossier de documentation : {entries (null tant qu'il n'est pas chargé), error, promise}
const libraries = new Map()

// les groupes de la liste affichée, pour les filtres (qui peuvent naître avant ou après le chargement)
let shownGroups = []

// les pages lues : adresse → promesse du texte (ou d'une erreur)
const pages = new Map()

/**
 * L'index d'une documentation, chargé une seule fois par session.
 * @param {string} docs - Le dossier de la documentation (une adresse, ou un chemin résolu par la carte des imports :
 *   `ricochet-docs/api/`).
 * @returns {Promise<object>} `{entries, error}`.
 */
export const loadApidoc = docs => {
  let library = libraries.get(docs)
  if (library === undefined) {
    library = {entries: null, error: '', promise: null}
    const url = import.meta.resolve(`${docs}index.json`)
    library.promise = fetch(url)
      .then(response => {
        if (!response.ok) { throw new Error(`${response.status} ${response.statusText}`) }
        return response.json()
      })
      .then(entries => { library.entries = entries })
      .catch(error => {
        library.error = `${url} : ${error.message}`
        console.error('ViewApidoc : index de la documentation non lu', url, error)
      })
      .then(() => library)
    libraries.set(docs, library)
  }
  return library.promise
}

/**
 * Le texte d'une page, lu une seule fois par session.
 * @param {string} docs - Le dossier de la documentation.
 * @param {object} entry - L'entrée de la page.
 * @returns {Promise<{text: string, error: string}>} Son texte Markdown, ou l'erreur.
 */
const loadPage = (docs, entry) => {
  const url = new URL(entry.p, import.meta.resolve(`${docs}index.json`)).href
  if (!pages.has(url)) {
    pages.set(url, fetch(url)
      .then(response => {
        if (!response.ok) { throw new Error(`${response.status} ${response.statusText}`) }
        return response.text()
      })
      .then(text => ({text, error: ''}))
      .catch(error => {
        console.error('ViewApidoc : page non lue', url, error)
        pages.delete(url) // une autre tentative à la prochaine ouverture
        return {text: '', error: `${url} : ${error.message}`}
      }))
  }
  return pages.get(url)
}

// ////////////////////////////////////////////
// 3. La vue
// ////////////////////////////////////////////

css(`
view-apidoc { display: block; }
view-apidoc .va-table th[data-event] { cursor: pointer; user-select: none; }
view-apidoc .va-table th .va-arrow { margin-left: .3em; font-size: .8em; }
view-apidoc .va-table td.va-name { font-weight: 600; white-space: nowrap; }
view-apidoc .va-table td.va-message { padding: 1rem; text-align: center; color: var(--rc-text-muted); }
[display-mode="phone"] view-apidoc .va-table td.va-name { white-space: normal; overflow-wrap: anywhere; }
view-apidoc .va-page { max-width: 64rem; padding: .2rem .6rem 4rem; line-height: 1.5; overflow-wrap: anywhere; }
view-apidoc .va-page :is(h1, h2, h3, h4) { text-decoration: none; }
view-apidoc .va-page p { margin: .4rem 0; }
view-apidoc .va-page h1 { font-size: 1.6rem; margin: .4rem 0 .6rem; }
view-apidoc .va-page h2 { font-size: 1.3rem; margin: 1.4rem 0 .5rem; }
view-apidoc .va-page h3 { font-size: 1.1rem; margin: 1.1rem 0 .4rem; }
view-apidoc .va-page h4 { font-size: 1rem; margin: .9rem 0 .3rem; }
view-apidoc .va-page table { display: block; max-width: 100%; overflow-x: auto; margin: .5rem 0 1rem; }
view-apidoc .va-page :is(th, td) { overflow-wrap: normal; }
view-apidoc .va-page td:last-child { min-width: 14rem; }
view-apidoc .va-page pre { padding: .5rem .7rem; border-radius: .3rem; background: var(--rc-surface-2, rgb(0 0 0 / .05));
  overflow-x: auto; overflow-wrap: normal; }
view-apidoc .va-page code { font-size: .92em; }
view-apidoc .va-page blockquote { margin: .6rem 0; padding: .2rem .8rem; border-left: .25rem solid var(--rc-border, #8888); }
view-apidoc .va-page .va-message { padding: 1rem; color: var(--rc-text-muted); }
view-apidoc rc-floating-group[name="apidoc-arrows"] { --rc-floating: oklch(70% .15 10); }
view-apidoc rc-floating-group[name="apidoc"] { --rc-floating: light-dark(oklch(78% .1 275), oklch(62% .12 275)); }
`, {name: 'view-apidoc'})

/**
 * La liste de la documentation générée d'un dépôt : ses classes, ses modules et ses guides, lus dans
 * `<docs>index.json`.
 *
 * - **Tri** : un clic sur le titre d'une colonne trie par cette colonne ; un second clic inverse l'ordre ; les entrées
 *   de même valeur sont rangées par nom.
 * - **Filtres** : un texte (`!` au début exclut), le type, le groupe ; dans la zone de gauche de l'en-tête (PC) et dans
 *   le menu des actions de la vue.
 * - **Ligne choisie** : un clic la choisit, un second clic ou `Échap` la libère ; un double-clic, ou le bouton flottant
 *   (`Ctrl-Entrée`), ouvre sa page.
 * - **Page** (chemin `…/page/<page>`) : le fichier Markdown, converti ; ses liens vers les autres pages restent dans
 *   l'application, les autres (sources, démos) mènent à GitHub. Boutons flottants : retour à la liste (`Retour
 *   arrière`, à droite), où la ligne de la page est choisie et visible ; page précédente et suivante de la liste
 *   affichée (`Ctrl-←`, `Ctrl-→`, à gauche).
 *
 * Sur téléphone, seules les colonnes du nom et du type sont affichées.
 *
 * ```html
 * <view-apidoc docs="ricochet-docs/api/" source="https://github.com/Rigalto/ricochet/blob/main/"></view-apidoc>
 * ```
 *
 * @attr {string} docs - Le dossier de la documentation générée : une adresse, ou un chemin résolu par la carte des
 *   imports (`ricochet-docs/api/`).
 * @attr {string} source - L'adresse des fichiers du dépôt sur GitHub.
 * @item {in/out} view-apidoc-$-sort - Le tri (`$` : l'univers et la brique de la route).
 * @item {in} view-apidoc-$-filter - Le texte du filtre.
 * @item {in} view-apidoc-$-kind - Le type gardé (`''` : tous).
 * @item {in} view-apidoc-$-group - Le groupe gardé (`''` : tous).
 * @listens routeChanged - La liste ou une page (`rest` : `['table']`, `['page', <page>]`).
 * @listens {{selected: string}} apidocRowSelected - Une ligne est choisie (`''` : aucune) ; un second clic la libère.
 * @listens {{key: string}} apidocSort - Un clic sur le titre d'une colonne.
 * @listens {{selected: string}} apidocRowOpened - Un double-clic sur une ligne : elle est choisie et sa page ouverte.
 * @listens apidocOpen - Ouvre la page de la ligne choisie.
 * @listens apidocBack - Revient à la liste.
 * @listens {{page: string}} apidocGo - Ouvre une autre page (précédente, suivante).
 * @fires {{groups: object[]}} apidocLoaded - L'index est chargé : ses groupes, pour les filtres.
 */
export class ViewApidoc extends WComponent {
  attach () {
    this.phone = displayMode === 'phone'
    this.columns = APIDOC_COLUMNS.filter(c => !this.phone || c.phone)
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title actions="apidocFilter"></view-title>
        <table class="rc-table rc-table-grid rc-table-striped rc-table-select rc-table-sticky va-table">
          <thead><tr></tr></thead>
          <tbody></tbody>
        </table>
        <article class="va-page" hidden></article>
      </div>
      <rc-floating-bar${this.phone ? ' size="22"' : ''}>
        <rc-floating-group name="apidoc-arrows">
          <rc-floating-button name="previous" icon="caretleft" key="Ctrl-ArrowLeft" title="Page précédente de la liste (Ctrl + flèche gauche)" data-event="apidocGo" hidden></rc-floating-button>
          <rc-floating-button name="next" icon="caretright" key="Ctrl-ArrowRight" title="Page suivante de la liste (Ctrl + flèche droite)" data-event="apidocGo" hidden></rc-floating-button>
        </rc-floating-group>
        <rc-floating-group name="apidoc" side="right">
          <rc-floating-button name="open" icon="eye" key="Ctrl-Enter" title="Ouvrir la page de la ligne choisie (Ctrl + Entrée)" data-event="apidocOpen" hidden></rc-floating-button>
          <rc-floating-button name="back" icon="undo" key="Backspace" title="Retour à la liste (Retour arrière)" data-event="apidocBack" hidden></rc-floating-button>
        </rc-floating-group>
      </rc-floating-bar>`)
    this.elTitle = this.element.querySelector('view-title')
    this.elTable = this.element.querySelector('table')
    this.elHeader = this.element.querySelector('thead tr')
    this.elBody = this.element.querySelector('tbody')
    this.elPage = this.element.querySelector('.va-page')
    const button = name => this.element.querySelector(`rc-floating-button[name="${name}"]`)
    this.elOpen = button('open')
    this.elBack = button('back')
    this.elPrevious = button('previous')
    this.elNext = button('next')
    this.docs = this.element.getAttribute('docs') ?? ''
    this.source = this.element.getAttribute('source') ?? ''
    this.base = '' // le début du chemin : '<univers>/<brique>'
    this.page = '' // la page affichée ('' : la liste)
    this.settings = {filter: '', kind: '', group: '', sort: APIDOC_SORT}
    this.selected = ''
    this.rows = []
    shownGroups = []
    this.listen(['routeChanged', 'apidocRowSelected', 'apidocRowOpened', 'apidocSort', 'apidocOpen', 'apidocBack', 'apidocGo'])
    keyboard.setViewKeys([{key: 'Escape', action: {event: 'apidocRowSelected', param: {selected: ''}}}], this)
    this.observeItems(Object.values(APIDOC_ITEMS))
    this.#load()
  }

  // la liste ou une page, selon la fin du chemin
  routeChangedDispatched ({terms = [], rest = []}) {
    this.base = terms.slice(0, 2).join('/')
    this.page = rest[0] === 'page' ? rest[1] ?? '' : ''
    this.#show()
  }

  async #load () {
    this.#message('Chargement de la documentation…')
    const {entries, error} = await loadApidoc(this.docs)
    if (this.element === null) { return }
    shownGroups = apidocGroups(entries ?? [])
    this.emit('apidocLoaded', {groups: shownGroups})
    if (error !== '') {
      this.#message(`Documentation introuvable : ${error}`)
      return
    }
    this.update()
    this.#show()
  }

  /** L'entrée d'une page (par son nom dans le chemin), si l'index est chargé. */
  entryOf (key) { return libraries.get(this.docs)?.entries?.find(e => pageKey(e) === key) }

  // la liste, ou la page du chemin
  async #show () {
    const library = libraries.get(this.docs)
    const page = this.page
    const reading = page !== ''
    this.elTable.hidden = reading
    this.elPage.hidden = !reading
    this.elOpen.hidden = reading || this.selected === ''
    this.elBack.hidden = !reading
    this.elTitle.setAttribute('actions', reading ? '' : 'apidocFilter')
    if (!reading) {
      this.elTitle.removeAttribute('label')
      this.elPrevious.hidden = true
      this.elNext.hidden = true
      if (library?.entries) { this.update() }
      // la ligne de la page qu'on vient de quitter : choisie et visible
      const row = [...this.elBody.rows].find(r => r.dataset.page === this.selected)
      row?.scrollIntoView({block: 'center'})
      return
    }
    this.elTitle.removeAttribute('displayed')
    this.elTitle.removeAttribute('total')
    if (!library?.entries) { return } // la page sera montrée une fois l'index chargé
    const entry = this.entryOf(page)
    if (entry === undefined) {
      this.elTitle.removeAttribute('label')
      this.#pageMessage(`Page introuvable : ${page}`)
      this.#neighbours('')
      return
    }
    this.#select(entry.p)
    this.elTitle.setAttribute('label', entry.n)
    this.#neighbours(page)
    this.#pageMessage('Chargement de la page…')
    const {text, error} = await loadPage(this.docs, entry)
    if (this.element === null || this.page !== page) { return } // une autre page entre-temps
    if (error !== '') {
      this.#pageMessage(`Page introuvable : ${error}`)
      return
    }
    this.elementInnerHTML(this.elPage, markdownToHtml(text, {link: (href, html) => this.#link(href, html, entry)}))
    for (const table of this.elPage.querySelectorAll('table')) { table.classList.add('rc-table', 'rc-table-grid', 'rc-table-striped') }
    window.scrollTo(0, 0)
    this.element.closest('app-view')?.scrollTo(0, 0) // téléphone : la vue défile dans sa zone
  }

  // un lien de la page : vers une autre page (dans l'application), vers GitHub, ou tel quel
  #link (href, html, entry) {
    const target = apidocTarget(href, entry, libraries.get(this.docs).entries, this.source)
    if (target === null) { return undefined }
    if (target.text) { return html }
    if (target.page !== undefined) { return `<a href="#${escapeHtml(`${this.base}/page/${target.page}`)}">${html}</a>` }
    return `<a href="${escapeHtml(target.url)}" target="_blank" rel="noopener">${html}</a>`
  }

  #pageMessage (text) { this.elPage.innerHTML = `<p class="va-message">${escapeHtml(text)}</p>` }

  // les boutons « précédente » et « suivante » : les voisines dans la liste affichée
  #neighbours (key) {
    const {previous, next} = apidocNeighbours(this.rows, key)
    for (const [element, neighbour] of [[this.elPrevious, previous], [this.elNext, next]]) {
      element.hidden = neighbour === ''
      element.dataset.param = JSON.stringify({page: neighbour})
    }
  }

  itemsChanged (items) {
    this.settings = {
      filter: items[APIDOC_ITEMS.filter] ?? '',
      kind: items[APIDOC_ITEMS.kind] ?? '',
      group: items[APIDOC_ITEMS.group] ?? '',
      sort: items[APIDOC_ITEMS.sort] || APIDOC_SORT
    }
    this.#header()
    this.update()
  }

  // les titres des colonnes, avec la flèche du tri
  #header () {
    const sort = this.settings.sort
    const key = sort.replace(/^-/, '')
    this.elHeader.innerHTML = this.columns.map(column => {
      if (column.unsorted) { return `<th>${column.label}</th>` }
      const arrow = column.key === key ? `<span class="va-arrow">${sort.startsWith('-') ? '▼' : '▲'}</span>` : ''
      const title = `Trier par ${column.label.toLowerCase()}${column.key === key ? ' (un clic : l\'ordre inverse)' : ''}`
      return `<th data-event="apidocSort" data-param='{"key": "${column.key}"}' title="${escapeHtml(title)}">${column.label}${arrow}</th>`
    }).join('')
  }

  /** Refait les lignes, filtrées et triées, et le compteur de l'en-tête. */
  update () {
    const library = libraries.get(this.docs)
    if (library?.entries === null || library === undefined || library.error !== '') { return }
    const entries = library.entries
    this.rows = apidocRows(entries, this.settings)
    if (this.page === '' && this.selected !== '' && !this.rows.some(e => e.p === this.selected)) { this.#select('') }
    this.elBody.innerHTML = this.rows.length === 0
      ? `<tr><td class="va-message" colspan="${this.columns.length}">Aucune entrée ne correspond aux filtres.</td></tr>`
      : this.rows.map(entry => this.#row(entry)).join('')
    if (this.page === '') {
      this.elTitle.setAttribute('displayed', this.rows.length)
      this.elTitle.setAttribute('total', entries.length)
    } else {
      this.#neighbours(this.page) // les filtres ont changé pendant la lecture d'une page
    }
  }

  #row (entry) {
    const param = escapeHtml(JSON.stringify({selected: entry.p}))
    const cells = this.columns.map(column => {
      switch (column.key) {
        case 'name': return `<td class="va-name">${escapeHtml(entry.n)}</td>`
        case 'kind': return `<td>${APIDOC_KINDS[entry.k] ?? escapeHtml(entry.k)}</td>`
        case 'group': return `<td class="rc-nowrap">${escapeHtml(groupLabel(entry.g))}</td>`
        case 'element': return `<td class="rc-nowrap">${entry.t ? `&lt;${escapeHtml(entry.t)}&gt;` : ''}</td>`
        default: return `<td>${escapeHtml(entry[column.field] ?? '')}</td>`
      }
    }).join('')
    return `<tr data-event="apidocRowSelected" data-dblclick="apidocRowOpened" data-param="${param}" data-page="${escapeHtml(entry.p)}"` +
      `${entry.p === this.selected ? ' class="selected"' : ''}>${cells}</tr>`
  }

  // un message à la place des lignes (chargement, erreur)
  #message (text) {
    this.elBody.innerHTML = `<tr><td class="va-message" colspan="${this.columns.length}">${escapeHtml(text)}</td></tr>`
    this.elTitle.removeAttribute('displayed')
    this.elTitle.removeAttribute('total')
  }

  // la ligne choisie (`''` : aucune), et le bouton flottant qui l'ouvre
  #select (page) {
    this.selected = page
    for (const row of this.elBody.querySelectorAll('tr.selected')) { row.classList.remove('selected') }
    if (page !== '') { [...this.elBody.rows].find(row => row.dataset.page === page)?.classList.add('selected') }
    this.elOpen.hidden = page === '' || this.page !== ''
  }

  apidocRowSelectedDispatched ({selected}) {
    this.#select(selected !== '' && selected === this.selected ? '' : selected) // second clic : libérée
  }

  apidocSortDispatched ({key}) {
    this.setItem(APIDOC_ITEMS.sort, nextSort(this.settings.sort, key))
  }

  // un double-clic sur une ligne : elle est choisie et sa page ouverte (le second clic l'avait libérée)
  apidocRowOpenedDispatched ({selected}) {
    this.#select(selected)
    this.#open(selected)
  }

  apidocOpenDispatched () { if (this.selected !== '' && this.page === '') { this.#open(this.selected) } }

  apidocBackDispatched () { if (this.page !== '') { router.navigate(`${this.base}/table`) } }

  apidocGoDispatched ({page}) { if (page) { router.navigate(`${this.base}/page/${page}`) } }

  // la page d'une entrée (son fichier, `p`), par le chemin
  #open (file) {
    const entry = this.rows.find(e => e.p === file)
    if (entry !== undefined) { router.navigate(`${this.base}/page/${pageKey(entry)}`) }
  }
}
WComponent.define('view-apidoc', ViewApidoc)

// ////////////////////////////////////////////
// 4. Les filtres
// ////////////////////////////////////////////

css(`
view-apidoc-filters { display: flex; align-items: center; gap: var(--spacing-2); flex-wrap: wrap; }
view-apidoc-filters > rc-select { min-width: 9rem; }
[popover] view-apidoc-filters { flex-direction: column; align-items: stretch; padding: .4rem; }
view-apidoc-header { display: flex; align-items: center; }
`, {name: 'view-apidoc-filters'})

/**
 * Les filtres de la liste : le texte, le type, le groupe (les groupes de l'index affiché). Dans la zone de gauche de
 * l'en-tête (PC) et dans le menu des actions de la vue (action `apidocFilter`) : les deux restent d'accord par les
 * items.
 *
 * ```html
 * <view-apidoc-filters></view-apidoc-filters>
 * ```
 *
 * @item {in/out} view-apidoc-$-filter - Le texte du filtre (`$` : l'univers et la brique de la route).
 * @item {in/out} view-apidoc-$-kind - Le type.
 * @item {in/out} view-apidoc-$-group - Le groupe.
 * @listens {{groups: object[]}} apidocLoaded - Les groupes de l'index chargé.
 */
export class ViewApidocFilters extends WComponent {
  attach () {
    const kinds = Object.entries(APIDOC_KINDS).map(([value, label]) => `${label}s#${value}`).join('|')
    this.innerHTML(/* html */ `
      <view-text-filter item="${APIDOC_ITEMS.filter}"></view-text-filter>
      <rc-select data-item="${APIDOC_ITEMS.kind}" none="Tous les types" options="${kinds}" label="Type"></rc-select>
      <rc-select data-item="${APIDOC_ITEMS.group}" name="group" none="Tous les groupes" label="Groupe"></rc-select>`)
    this.listen('apidocLoaded')
    this.#groups(shownGroups)
  }

  apidocLoadedDispatched ({groups}) { this.#groups(groups) }

  // les groupes de l'index, une fois le sélecteur monté
  #groups (groups) {
    const select = this.element.querySelector('rc-select[name="group"]')
    queueMicrotask(() => {
      if (select?._component !== undefined) { select._component.options = groups }
    })
  }
}
WComponent.define('view-apidoc-filters', ViewApidocFilters)

/**
 * La zone de gauche de l'en-tête (PC) pour la documentation : les filtres.
 *
 * ```html
 * <view-apidoc-header></view-apidoc-header>
 * ```
 */
export class ViewApidocHeader extends WComponent {
  attach () { this.innerHTML('<view-apidoc-filters></view-apidoc-filters>') }
}
WComponent.define('view-apidoc-header', ViewApidocHeader)
