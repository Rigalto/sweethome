import {WComponent, WController, css, escapeHtml, session} from 'ricochet/ricochet.mjs'
import {paramText} from '/components/config/com-param-text.mjs'
import {universBricksIcon} from '/components/config/com-param-brick.mjs'

const SESSION_NAME = 'mod-navigation-history' // l'historique, dans la session de Ricochet (sessionStorage)
const MAX_PAGES = 10

/**
 * L'historique des pages vues, pour le module « Navigation » : les dix dernières pages, de la plus récente à la plus
 * ancienne. Une page déjà dans la liste remonte en tête ; une page affichée exactement comme une autre (même libellé,
 * hors pages de fiches, dont l'étiquette peut changer) la remplace : `Pot/Plan` pour `#pot/pli/plan` et pour
 * `#pot/pli/<étiquette>` ; au-delà de dix, la plus ancienne sort.
 *
 * Le contrôleur est créé à l'import du module : il suit les pages dès le démarrage de l'application, que le module soit
 * affiché ou non. L'historique est gardé dans la session de Ricochet (`session`, `sessionStorage`) : il survit à un
 * rechargement de la page, un nouvel onglet commence vide.
 *
 * Une page est retenue à chaque route (`routeChanged`), sauf les pages de création, de duplication et de modification
 * d'une fiche. Une fiche (mode `cards-card`) est une page comme une autre : son étiquette vient de la vue de la fiche
 * (`cardLabel`). Elle a l'icône de sa brique, un libellé court (`Dom/Notes`, `Dom/Note/<étiquette de la fiche>`) et un
 * titre (l'infobulle).
 *
 * **Étiquette des fiches** : elle arrive par l'événement `cardLabel {entid, label}`, qui met à jour toutes les pages de
 * cette fiche (aussi après un renommage) ; la vue des fiches l'émet à l'affichage d'une fiche.
 *
 * Les événements émis disent exactement ce qui change, pour que le module ne touche qu'une ligne : la page qui arrive
 * en tête (avec son libellé et son titre), ou le libellé et le titre d'une page.
 *
 * @listens routeChanged - Une page de plus.
 * @listens cardLabel - L'étiquette d'une fiche.
 * @fires navigationPageAdded - `{page: {brick, path, label, title}, replaced}` : la page arrive en tête de la liste (si
 *   elle y était déjà, elle y remonte ; au-delà de dix, la dernière sort) ; `replaced` : le chemin de la page de même
 *   libellé qu'elle remplace, s'il y en a une.
 * @fires navigationPageLabel - `{path, label, title}` : le libellé et le titre d'une page changent.
 */
class NavigationHistory extends WController {
  constructor () {
    super()
    const pages = session.get(SESSION_NAME, [])
    this.pages = Array.isArray(pages) ? pages : []
    // les pages des fiches ont leur libellé et leur titre (aussi pour un historique d'une version précédente)
    for (const page of this.pages) { if (page.entid !== undefined) { this.#withLabel(page, page.cardLabel ?? '') } }
    // l'étiquette connue de chaque fiche
    this.labels = new Map(this.pages.filter(page => page.entid !== undefined).map(page => [page.entid, page.cardLabel]))
    this.listen(['routeChanged', 'cardLabel'])
  }

  routeChangedDispatched (route) {
    const {univers, brick, mode = '', entid} = route
    if (brick === undefined || brick === '' || mode === 'cards-edit') { return }
    const universe = paramText.universAbbr[univers] ?? univers
    if (mode === 'cards-card') { // l'étiquette arrive de la vue de la fiche (cardLabel)
      this.#add(this.#withLabel({
        brick,
        entid,
        path: `#${univers}/${brick}/table/${entid}/card`,
        prefix: `${universe}/${paramText.brickUpperSingularShort[brick]}/`,
        titlePrefix: `${paramText.universLong[univers]} - ${paramText.cardUpperSingularLong[brick]} d'étiquette : `
      }, this.labels.get(entid) ?? '…'))
    } else {
      this.#add({
        brick,
        path: `#${route.path}`,
        label: `${universe}/${paramText.brickUpperPluralShort[brick]}`,
        title: `${paramText.universLong[univers]} - ${paramText.viewUpperSingularLong[brick]}`
      })
    }
  }

  cardLabelDispatched ({entid, label}) {
    if (entid === undefined || typeof label !== 'string') { return }
    this.labels.set(entid, label)
    // une fiche n'a qu'une page dans l'historique (son chemin '…/card')
    const page = this.pages.find(p => p.entid === entid)
    if (page === undefined || page.cardLabel === label) { return }
    this.#withLabel(page, label)
    session.set(SESSION_NAME, this.pages)
    this.emit('navigationPageLabel', {path: page.path, label: page.label, title: page.title})
  }

  // le libellé et le titre d'une page de fiche, avec l'étiquette de la fiche
  #withLabel (page, label) {
    page.cardLabel = label
    page.label = page.prefix + label
    page.title = page.titlePrefix + label
    return page
  }

  // une page en tête de la liste ; déjà présente, elle y remonte ; déjà en tête, rien ne change ; une autre page
  // affichée de même (hors pages de fiches) est remplacée
  #add (page) {
    const index = this.pages.findIndex(p => p.path === page.path)
    if (index === 0) { return }
    if (index > 0) { this.pages.splice(index, 1) }
    const twin = page.entid === undefined ? this.pages.findIndex(p => p.entid === undefined && p.label === page.label) : -1
    const replaced = twin < 0 ? undefined : this.pages.splice(twin, 1)[0].path
    this.pages.unshift(page)
    this.pages.length = Math.min(this.pages.length, MAX_PAGES)
    session.set(SESSION_NAME, this.pages)
    const {brick, path, label, title} = page
    this.emit('navigationPageAdded', {page: {brick, path, label, title}, ...(replaced === undefined ? {} : {replaced})})
  }
}
export const navigationHistory = new NavigationHistory()

css(`
mod-navigation { display: grid; gap: .1rem; }
mod-navigation > rc-icon-button > button { width: 100%; justify-content: flex-start; gap: .5em; text-align: left; }
mod-navigation > rc-icon-button > button > span { min-width: 0; overflow-wrap: anywhere; }
/* la page courante est toujours la première : la dernière page vue */
mod-navigation > rc-icon-button:first-child > button { color: var(--rc-selected); }
mod-navigation:empty::before { content: 'Aucune page vue.'; color: var(--rc-text-muted); font-style: italic; }
`, {name: 'mod-navigation'})

/**
 * Le module « Navigation » : les dix dernières pages vues (voir `NavigationHistory`), de la plus récente à la plus
 * ancienne ; un clic y retourne. La première ligne, la page courante, est en évidence (`--rc-selected`, par CSS).
 *
 * La liste est construite une fois, au montage ; ensuite, chaque événement ne touche qu'une ligne :
 * - une page qui arrive : sa ligne, si elle existe, est déplacée en tête (le composant du bouton est gardé), sinon une
 *   ligne est créée en tête ; la ligne de la page qu'elle remplace (même libellé) est retirée ; au-delà de dix, la
 *   dernière est retirée ;
 * - un libellé qui change : les attributs `label` et `title` de cette seule ligne.
 *
 * ```html
 * <mod-container header="Navigation" module="navigation" content="mod-navigation"></mod-container>
 * ```
 *
 * @listens navigationPageAdded - Une page arrive en tête.
 * @listens navigationPageLabel - Le libellé d'une page change.
 */
export class ModNavigation extends WComponent {
  attach () {
    this.innerHTML(navigationHistory.pages.map(page => this.#line(page)).join(''))
    this.listen(['navigationPageAdded', 'navigationPageLabel'])
  }

  navigationPageAddedDispatched ({page, replaced}) {
    const element = this.element
    if (replaced !== undefined) { this.#find(replaced)?.remove() }
    const line = this.#find(page.path)
    if (line === null) {
      element.insertAdjacentHTML('afterbegin', this.#line(page))
    } else {
      element.prepend(line) // déplacé : son composant est gardé
    }
    while (element.children.length > MAX_PAGES) { element.lastElementChild.remove() }
  }

  navigationPageLabelDispatched ({path, label, title}) {
    const line = this.#find(path)
    if (line === null) { return }
    line.setAttribute('label', label)
    line.setAttribute('title', title)
  }

  // la ligne d'un chemin : seules les lignes portent data-path (querySelector est plus rapide qu'une boucle sur dataset)
  #find (path) { return this.element.querySelector(`[data-path="${CSS.escape(path)}"]`) }

  #line ({brick, path, label, title}) {
    return `<rc-icon-button flat size="16" icon="${universBricksIcon[brick] ?? 'add'}" label="${escapeHtml(label)}"` +
      ` title="${escapeHtml(title)}" data-path="${escapeHtml(path)}"></rc-icon-button>`
  }
}
WComponent.define('mod-navigation', ModNavigation)
