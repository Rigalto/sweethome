import {WComponent, WController, css, displayMode, escapeHtml} from 'ricochet/ricochet.mjs'
import {convertDate, parseDate, today} from 'ricochet/ricochet-utils.mjs'
import {RcInput} from 'ricochet/ui/all.mjs'
import {universBricksIcon, viewActions} from '/components/config/com-param-brick.mjs'
import {brickFields, cardScopes} from '/components/config/com-param-fields.mjs'
import {CARD_ITEMS, cardFilterItems, cardTable, choiceFields, choiceOptions, enumValues, fold, listKind, renameEnumValue, renamedCards, shownColumns} from '/components/com-components/com-cards.mjs'
import {paramText} from '/components/config/com-param-text.mjs'

// Les composants communs aux vues :
// * <view-title> : l'en-tête d'une vue (icône de la brique, titre, compteur, actions décrites dans 'viewActions' de
//   com-param-brick.mjs) ;
// * <view-text-filter> : le filtre texte d'une liste, dans l'en-tête ;
// * les filtres, la barre des valeurs, les colonnes et les énumérés des listes de fiches (Google Drive) ;
// * <view-date-input> : la saisie d'une date.

// ////////////////////////////////////////////
// ViewTitle : l'en-tête des vues
// ////////////////////////////////////////////

css(`
view-title { align-items: center; gap: var(--spacing-2); padding: var(--spacing-1) var(--spacing-2);
  border-radius: var(--spacing-2) var(--spacing-2) 0 0; background: var(--rc-surface); color: var(--rc-text-strong);
  font-size: var(--font-size-base); line-height: var(--line-height-base); }
/* le cadre d'une vue : l'en-tête et le contenu, une seule ombre et les mêmes coins arrondis */
.view-frame { border-radius: var(--spacing-2); box-shadow: var(--rc-elevation-2); --rc-table-radius: var(--spacing-2); }
view-title > [name="label"] { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
view-title > [name="count"] { color: var(--rc-text-muted); white-space: nowrap; }
view-title > [name="actions"] { margin-left: auto; display: flex; align-items: center; gap: var(--spacing-1); }
/* téléphone : les actions dans un menu, une ligne par action */
view-title [name="more"] > [popover]:popover-open { display: grid; gap: .1rem; min-width: 14rem; }
view-title [name="more"] > [popover] :is(rc-icon-button, rc-dropdown):not([hidden]) { display: block; }
view-title [name="more"] > [popover] :is(rc-icon-button, rc-dropdown > rc-icon-button) > button { width: 100%;
  justify-content: flex-start; gap: .6em; min-height: 44px; }
@media print { view-title > [name="actions"] { display: none; } }
`, {name: 'view-title'})

// le nom d'un attribut data-xxx à partir de sa clé : dataEvent → data-event, dataContentAttr → data-content-attr
const dataAttribute = key => key.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)

/**
 * L'en-tête d'une vue : l'icône de la brique, le titre, le nombre de lignes affichées sur le total, et les actions de
 * la vue à droite. Il est dans la palette `view` de Ricochet, nuance `deep` : il suit le jour et la nuit.
 *
 * | Attribut | Rôle |
 * | --- | --- |
 * | `brick` | la brique dont l'icône est affichée ; par défaut, celle de la route |
 * | `label` | le titre ; par défaut, celui de la brique (`paramText.viewUpperSingularLong`) |
 * | `displayed`, `total` | le compteur « (affichées/total) », affiché quand les deux sont donnés |
 * | `actions` | les noms des actions, séparés par des espaces : voir `viewActions` dans `com-param-brick.mjs` |
 * | `disabled` | toutes les actions inactives (la vue charge ses données, par exemple) |
 *
 * Une action est affichée si sa fonction `visible({route, items, phone})` le permet, inactive si sa fonction
 * `disabled({route, items, phone})` le dit (le bouton de la page courante, par exemple) ; l'en-tête refait ses boutons quand la
 * route ou un item dont elles dépendent change. Ses clics passent par les actions `data-*` de Ricochet ; une action
 * avec `content` ouvre ce composant dans un menu déroulant.
 *
 * Sur téléphone (`displayMode` de Ricochet), les actions sont dans un menu (⋮), chacune avec son titre, sauf les
 * actions épinglées (`pinned: true`, un changement de mode de la vue par exemple), qui restent visibles à gauche du menu ; le titre de
 * la vue est coupé (…) quand la place manque. Les actions ne sont pas imprimées.
 *
 * Une vue place son en-tête et son contenu dans un cadre `<div class="view-frame" palette="view">` (la palette des
 * tables `rc-table` de Ricochet, qui prennent les coins arrondis du cadre) : une seule ombre pour les deux,
 * les mêmes coins arrondis (le contenu ne porte pas d'ombre). La police est celle de la palette `view`.
 *
 * ```html
 * <div class="view-frame" palette="view">
 *   <view-title brick="tml"></view-title>
 *   <table class="rc-table rc-table-grid rc-table-striped">…</table>
 * </div>
 * <view-title actions="columns filter enums"></view-title>
 * ```
 *
 * @attr {string} [brick] - Brique de l'icône.
 * @attr {string} [icon] - Icône, à la place de celle de la brique.
 * @attr {string} [label] - Titre.
 * @attr {number} [displayed] - Nombre de lignes affichées.
 * @attr {number} [total] - Nombre total de lignes.
 * @attr {string} [actions] - Noms des actions.
 * @attr {boolean} [disabled] - Toutes les actions inactives.
 * @listens routeChanged - La brique et les actions visibles en dépendent.
 */
export class ViewTitle extends WComponent {
  static observedAttributes = ['brick', 'icon', 'label', 'displayed', 'total', 'actions', 'disabled']
  static display = 'flex'

  attach () {
    this.element.setAttribute('palette', 'view')
    this.element.setAttribute('shade', 'deep')
    this.phone = displayMode === 'phone'
    this.innerHTML(/* html */ `
      <rc-icon size="24"></rc-icon>
      <span name="label"></span>
      <span name="count"></span>
      <span name="actions"></span>`)
    this.elIcon = this.element.querySelector('rc-icon')
    this.elLabel = this.element.querySelector('[name="label"]')
    this.elCount = this.element.querySelector('[name="count"]')
    this.elActions = this.element.querySelector('[name="actions"]')
    this.route = null
    this.items = {}
    this.html = null
    this.listen('routeChanged')
  }

  routeChangedDispatched (route) {
    this.route = route
    this.#heading()
    this.#actions()
  }

  itemsChanged (items) {
    this.items = items
    this.#actions()
  }

  brickChanged () { this.#heading() }

  iconChanged () { this.#heading() }

  labelChanged () { this.#heading() }

  displayedChanged () { this.#count() }

  totalChanged () { this.#count() }

  disabledChanged () {
    this.html = null // les boutons sont refaits
    this.#actions()
  }

  actionsChanged (actions) {
    this.names = (actions ?? '').split(/\s+/).filter(name => name !== '')
    for (const name of this.names) {
      if (viewActions[name] === undefined) { console.error(`ViewTitle : action inconnue '${name}'`) }
    }
    // les items dont dépendent les actions
    const items = [...new Set(this.names.flatMap(name => viewActions[name]?.items ?? []))]
    this.unobserveItems()
    if (items.length > 0) { this.observeItems(items) }
    this.#actions()
  }

  // l'icône et le titre, d'après les attributs ou la brique de la route
  #heading () {
    const brick = this.element.getAttribute('brick') ?? this.route?.brick
    const icon = this.element.getAttribute('icon')
    if (brick === undefined && icon === null) { return }
    this.elIcon.setAttribute('icon', icon ?? universBricksIcon[brick] ?? '')
    this.elLabel.textContent = this.element.getAttribute('label') ?? paramText.viewUpperSingularLong[brick] ?? ''
  }

  #count () {
    const displayed = this.element.getAttribute('displayed')
    const total = this.element.getAttribute('total')
    this.elCount.textContent = displayed === null || total === null ? '' : `(${displayed}/${total})`
  }

  // les boutons des actions visibles ; refaits seulement s'ils changent
  #actions () {
    if (this.route === null || this.names === undefined) { return }
    const context = {route: this.route, items: this.items, phone: this.phone}
    const actions = this.names.map(name => viewActions[name]).filter(action => action !== undefined &&
      (action.visible === undefined || action.visible(context)))
    let html
    if (this.phone) {
      // téléphone : les actions épinglées restent visibles, les autres sont dans le menu
      const inMenu = actions.filter(action => action.pinned !== true)
      html = actions.filter(action => action.pinned === true).map(action => this.#button(action, false, context)).join('') +
        (inMenu.length === 0
          ? ''
          : `<rc-dropdown flat icon="ellipsisver" size="24" title="Actions" name="more">${
          inMenu.map(action => this.#button(action, true, context)).join('')}</rc-dropdown>`)
    } else {
      html = actions.map(action => this.#button(action, false, context)).join('')
    }
    if (html === this.html) { return }
    this.html = html
    this.elActions.innerHTML = html
  }

  // un bouton ; dans le menu du téléphone, avec son titre comme libellé, et il ferme le menu ; une valeur 'dataXxx'
  // peut être une fonction du contexte (un chemin qui dépend de l'univers courant, par exemple)
  #button ({icon, title, content, contentAttr, disabled, ...rest}, inMenu, context) {
    const label = inMenu ? ` label="${escapeHtml(title)}"` : ''
    const off = this.element.hasAttribute('disabled') || (disabled !== undefined && disabled(context)) ? ' disabled' : ''
    if (content !== undefined) {
      const attr = contentAttr === undefined ? '' : ` content-attr="${escapeHtml(contentAttr)}"`
      return `<rc-dropdown flat icon="${icon}" size="22" title="${escapeHtml(title)}"${label} content="${content}"${attr}${off}></rc-dropdown>`
    }
    const data = Object.entries(rest).filter(([key]) => /^data[A-Z]/.test(key)).map(([key, value]) => {
      if (typeof value === 'function') { value = value(context) }
      return ` ${dataAttribute(key)}="${escapeHtml(typeof value === 'string' ? value : JSON.stringify(value))}"`
    }).join('')
    const close = inMenu ? ' data-close' : ''
    return `<rc-icon-button flat icon="${icon}" size="22" title="${escapeHtml(title)}"${label}${data}${close}${off}></rc-icon-button>`
  }
}
WComponent.define('view-title', ViewTitle)

css(`
view-text-filter { min-width: 12rem; }
view-text-filter > rc-input { width: 100%; }
`, {name: 'view-text-filter'})

/**
 * Le champ de filtrage d'une liste par un texte : la valeur est un item de configuration, que la vue observe. Placé
 * dans la zone de gauche de l'en-tête (PC) et dans le menu des actions de la vue (action `content: 'view-text-filter'`,
 * avec `contentAttr: 'item="…"'`), les deux restent synchronisés par l'item.
 *
 * Par convention, un filtre qui commence par `!` exclut les lignes qui contiennent le texte. Dans un menu déroulant,
 * `Enter` ferme les menus (`dropdownClose`) : le filtre est déjà appliqué à chaque frappe.
 *
 * ```html
 * <view-text-filter item="view-timeline-filter"></view-text-filter>
 * ```
 *
 * @attr {string} item - L'item de configuration du filtre.
 * @fires dropdownClose - `Enter` dans un menu déroulant.
 */
export class ViewTextFilter extends WComponent {
  attach () {
    const item = this.element.getAttribute('item') ?? ''
    this.innerHTML(`<rc-input type="search" data-item="${escapeHtml(item)}" placeholder="Filtre (! pour exclure)"
      label="Filtre"></rc-input>`)
    this.observeDom(this.element, 'keydown', 'keyPressed')
  }

  // Enter dans un menu déroulant : le menu se ferme (et celui des actions du téléphone qui le contient)
  keyPressed (e) {
    if (e.key !== 'Enter' || this.element.closest('[popover]') === null) { return }
    e.preventDefault()
    this.emit('dropdownClose', {})
  }
}
WComponent.define('view-text-filter', ViewTextFilter)

// ////////////////////////////////////////////
// Les listes des fiches : filtres et colonnes
// ////////////////////////////////////////////

// les options d'un sélecteur, une fois monté
const setOptions = (select, options) => queueMicrotask(() => {
  if (select?._component) { select._component.options = options } // monté, et pas déjà retiré
})

// la valeur d'un champ, une fois monté
const setValue = (element, value) => queueMicrotask(() => {
  if (element?._component) { element._component.value = value ?? '' }
})

// les fiches de la table d'un univers et d'une brique
const scopeRows = scope => scope === '' ? [] : cardTable(scope).rows

/**
 * Vide les filtres d'une brique (`cardsFiltersClear`), pour tous les composants qui les montrent.
 *
 * @listens {{brick: string}} cardsFiltersClear - Vider les filtres de la liste de la brique.
 */
class ViewCardsFiltersController extends WController {
  constructor () {
    super()
    this.listen('cardsFiltersClear')
  }

  cardsFiltersClearDispatched ({brick}) {
    this.setItems(cardFilterItems(brickFields(brick)).map(item => ({item, value: ''})))
  }
}
// eslint-disable-next-line no-new
new ViewCardsFiltersController()

css(`
view-card-filters { display: grid; gap: .25rem; min-width: 18rem; padding: .4rem; }
view-card-filters > label { margin-top: .35rem; font-size: .85rem; color: var(--rc-text-muted); }
view-card-filters > :is(rc-select, rc-input) { width: 100%; }
view-card-filters > .vcf-dates { display: grid; grid-template-columns: 1fr 1fr; gap: .4rem; }
view-card-filters > .vcf-buttons { display: flex; justify-content: center; gap: .6rem; margin-top: .6rem; }
view-card-filter-bar { display: flex; align-items: center; gap: var(--spacing-2); }
view-card-filter-bar > rc-select { min-width: 9rem; }
view-card-columns { display: grid; gap: .1rem; min-width: 12rem; padding: .4rem; }
`, {name: 'view-card-filters'})

/**
 * Le panneau des filtres de la liste des fiches de la brique courante, ouvert par l'action `cardsFilter` de l'en-tête
 * de la vue : une valeur par énuméré et par case à cocher filtrables, deux dates (une fiche est gardée si une de ses
 * dates filtrables est entre les deux ; saisies comme dans une fiche, `view-date-input`, avec les raccourcis `-` et
 * `+`), le texte (dans les champs texte filtrables ; `!` au début exclut). Les choix ne filtrent la liste qu'avec le
 * bouton « Appliquer », qui les écrit dans les items de configuration (`CARD_ITEMS`) ; le bouton « Supprimer le
 * filtrage » remet les choix du panneau à vide, sans toucher à la liste (« Appliquer » la refiltre ; fermer le panneau
 * sans appliquer garde les filtres en vigueur). Le panneau montre les filtres en vigueur, y compris ceux choisis dans
 * le filtre rapide de l'en-tête de l'application. « Appliquer » ferme le panneau.
 *
 * ```html
 * <view-card-filters></view-card-filters>
 * <view-card-filters lien></view-card-filters>
 * ```
 *
 * Avec `lien` : les filtres de la liste des liens d'une fiche (table des liens, items `view-links-$-…`, bouton
 * « Appliquer » : `linksFiltersApply`).
 *
 * @listens routeChanged - La brique (ses champs : `com-param-fields.mjs`) et l'univers de la table.
 * @listens {{scope: string}} cardsChanged - Les fiches ont changé : les valeurs des énumérés sont refaites.
 * @listens {{table: string}} fieldsChanged - Un champ d'une fiche modifié dans la liste (sans `cardsChanged`) : les
 *   valeurs des énumérés et leur nombre de fiches sont refaits.
 * @listens cardsFiltersApply - Le bouton « Appliquer » (`linksFiltersApply` avec `lien`).
 * @listens cardsFiltersReset - Le bouton « Supprimer le filtrage » : les choix du panneau à vide.
 */
export class ViewCardFilters extends WComponent {
  attach () {
    this.brick = ''
    this.scope = ''
    this.fields = []
    this.items = {}
    this.lien = this.element.hasAttribute('lien')
    const {items, events} = listKind(this.lien)
    this.ITEMS = items
    this.ev = events
    this.listen(['routeChanged', 'cardsChanged', 'fieldsChanged', `${events}FiltersApply`, 'cardsFiltersReset'])
  }

  routeChangedDispatched (route) {
    if (!cardScopes.includes(route.scope ?? '')) { return } // une route d'une autre brique, reçue avant que la vue soit retirée
    const {scope, brick} = listKind(this.lien, route)
    this.scope = scope
    if (brick !== this.brick) {
      this.brick = brick
      this.fields = brickFields(brick)
      const dates = this.fields.some(f => f.filtrable && f.kind === 'date')
      const texts = this.fields.filter(f => f.filtrable && (f.kind === 'text' || f.kind === 'textarea')).map(f => f.label)
      this.innerHTML(/* html */ `
        ${choiceFields(this.fields).map(f => `<label>Filtre sur ${escapeHtml(f.label)}</label>
          <rc-select name="${this.ITEMS.filter(f.name)}" none="Tous" label="${escapeHtml(f.label)}"></rc-select>`).join('')}
        ${dates
? `<label>Filtre sur date (début, fin ; - : aujourd'hui, + : date du calendrier)</label>
          <div class="vcf-dates"><view-date-input name="${this.ITEMS.begin}" label="Date de début" placeholder="JJ/MM/AAAA"></view-date-input>
          <view-date-input name="${this.ITEMS.end}" label="Date de fin" placeholder="JJ/MM/AAAA"></view-date-input></div>`
: ''}
        ${texts.length > 0
? `<label>Filtre sur texte (${escapeHtml(texts.join(', '))})</label>
          <rc-input name="${this.ITEMS.text}" placeholder="Texte cherché (! au début : exclut)" label="Filtre sur texte"></rc-input>`
: ''}
        <div class="vcf-buttons">
          <rc-text-button data-event="${this.ev}FiltersApply" data-close>Appliquer</rc-text-button>
          <rc-text-button data-event="cardsFiltersReset">Supprimer le filtrage</rc-text-button>
        </div>`)
      this.unobserveItems()
      this.observeItems(cardFilterItems(this.fields, this.ITEMS))
    }
    this.#options()
  }

  // les filtres en vigueur, montrés dans le panneau (une date : gardée AAAA-MM-JJ, montrée JJ/MM/AAAA)
  itemsChanged (items) {
    this.items = items
    for (const item of cardFilterItems(this.fields, this.ITEMS)) {
      const element = this.element.querySelector(`[name="${item}"]`)
      queueMicrotask(() => {
        const field = element?._component
        if (field) { field.value = field.fromKept?.(items[item] ?? '') ?? items[item] ?? '' }
      })
    }
  }

  cardsChangedDispatched ({scope}) { if (scope === this.scope) { this.#options() } }

  // une valeur changée dans une cellule de la liste : le nombre de fiches de chaque valeur, les valeurs disparues
  fieldsChangedDispatched ({table}) { if (table === this.scope) { this.#options() } }

  // les choix du panneau deviennent les filtres
  linksFiltersApplyDispatched () { this.cardsFiltersApplyDispatched() }

  // une date invalide ne filtre pas
  cardsFiltersApplyDispatched () {
    this.setItems(cardFilterItems(this.fields, this.ITEMS).map(item => {
      const field = this.element.querySelector(`[name="${item}"]`)?._component
      const value = field?.value ?? ''
      return {item, value: field?.toKept?.(value) ?? value}
    }))
  }

  // les choix du panneau à vide, sans les appliquer
  cardsFiltersResetDispatched () {
    for (const item of cardFilterItems(this.fields, this.ITEMS)) { setValue(this.element.querySelector(`[name="${item}"]`), '') }
  }

  #options () {
    const rows = scopeRows(this.scope)
    for (const field of choiceFields(this.fields)) {
      const item = this.ITEMS.filter(field.name)
      const select = this.element.querySelector(`rc-select[name="${item}"]`)
      setOptions(select, choiceOptions(field, rows))
      setValue(select, this.items[item]) // la valeur choisie, parmi les nouvelles options
    }
  }
}
WComponent.define('view-card-filters', ViewCardFilters)

/**
 * Le filtre rapide de la liste des fiches de la brique courante, dans la zone de gauche de l'en-tête de l'application
 * (PC) : un bouton qui vide tous les filtres, le choix d'un champ (énuméré ou case à cocher filtrable), et sa valeur
 * gardée, appliquée aussitôt. La valeur est le même item que celle du panneau des filtres (`view-card-filters`).
 *
 * ```html
 * <view-card-filter-bar></view-card-filter-bar>
 * ```
 *
 * @item {in/out} view-cards-$-bar - Le champ choisi (par défaut, le premier).
 * @listens routeChanged - La brique et l'univers de la table.
 * @listens {{scope: string}} cardsChanged - Les fiches ont changé : les valeurs du champ sont refaites.
 * @listens {{table: string}} fieldsChanged - Un champ d'une fiche modifié dans la liste (sans `cardsChanged`) : les
 *   valeurs du champ et leur nombre de fiches sont refaits.
 * @fires {{brick: string}} cardsFiltersClear - Le bouton qui vide les filtres.
 */
export class ViewCardFilterBar extends WComponent {
  attach () {
    this.brick = ''
    this.scope = ''
    this.choices = []
    this.field = null
    this.listen(['routeChanged', 'cardsChanged', 'fieldsChanged'])
  }

  routeChangedDispatched ({brick = '', scope = ''}) {
    if (!cardScopes.includes(scope)) { return } // une route d'une autre brique, reçue avant que la vue soit retirée
    this.scope = scope
    if (brick !== this.brick) {
      this.brick = brick
      this.choices = choiceFields(brickFields(brick))
      this.field = null
      const fields = this.choices.map(f => `${f.label.replaceAll(/[|#]/g, ' ')}#${f.name}`).join('|')
      this.innerHTML(/* html */ `
        <rc-icon-button flat icon="filterclear" size="22" title="Supprimer tous les filtres" data-event="cardsFiltersClear"
          data-param='${escapeHtml(JSON.stringify({brick}))}'></rc-icon-button>
        <rc-select name="field" data-item="${CARD_ITEMS.bar}" options="${escapeHtml(fields)}" label="Champ filtré"></rc-select>
        <span name="value"></span>`)
      this.elValue = this.element.querySelector('[name="value"]')
      this.unobserveItems()
      if (this.choices.length > 0) { this.observeItems([CARD_ITEMS.bar]) }
    }
    this.#options()
  }

  itemsChanged (items) {
    const field = this.choices.find(f => f.name === items[CARD_ITEMS.bar]) ?? this.choices[0]
    if (field === this.field) { return }
    this.field = field
    // le sélecteur de la valeur, lié à l'item du champ choisi
    this.elementInnerHTML(this.elValue, `<rc-select data-item="${CARD_ITEMS.filter(field.name)}" none="Tous"
      label="${escapeHtml(field.label)}"></rc-select>`)
    this.#options()
  }

  cardsChangedDispatched ({scope}) { if (scope === this.scope) { this.#options() } }

  // une valeur changée dans une cellule de la liste : le nombre de fiches de chaque valeur, les valeurs disparues
  fieldsChangedDispatched ({table}) { if (table === this.scope) { this.#options() } }

  #options () {
    if (this.field !== null) { setOptions(this.elValue.querySelector('rc-select'), choiceOptions(this.field, scopeRows(this.scope))) }
  }
}
WComponent.define('view-card-filter-bar', ViewCardFilterBar)

/**
 * Le choix des colonnes de la liste des fiches de la brique courante, ouvert par l'action `cardsColumns` de l'en-tête
 * de la vue : une case par champ de la liste, appliquée aussitôt. Le choix est gardé par appareil (PC, téléphone) ;
 * tant que l'utilisateur n'a rien choisi, les colonnes sont celles de la définition (`visible`).
 *
 * ```html
 * <view-card-columns></view-card-columns>
 * <view-card-columns lien></view-card-columns>
 * ```
 *
 * Avec `lien` : les colonnes de la liste des liens d'une fiche (items `view-links-$-…`).
 *
 * @item {in/out} view-cards-$-pc-columns - Les colonnes affichées sur PC (`view-cards-$-phone-columns` sur téléphone).
 * @listens routeChanged - La brique de la table.
 * @listens {{name: string}} cardsColumnToggled - Une case cochée ou décochée.
 */
export class ViewCardColumns extends WComponent {
  attach () {
    this.brick = ''
    this.fields = []
    this.lien = this.element.hasAttribute('lien')
    this.item = listKind(this.lien).items.columns(displayMode === 'phone')
    this.shown = []
    this.listen(['routeChanged', 'cardsColumnToggled'])
  }

  routeChangedDispatched (route) {
    if (!cardScopes.includes(route.scope ?? '')) { return } // une route d'une autre brique, reçue avant que la vue soit retirée
    const {brick} = listKind(this.lien, route)
    if (brick === this.brick) { return }
    this.brick = brick
    this.fields = brickFields(brick)
    this.innerHTML(this.fields.filter(f => f.listable).map(f => `<rc-checkbox name="${f.name}" label="${escapeHtml(f.label)}"
      data-event="cardsColumnToggled" data-param='${escapeHtml(JSON.stringify({name: f.name}))}'></rc-checkbox>`).join(''))
    this.unobserveItems()
    this.observeItems([this.item])
  }

  itemsChanged (items) {
    this.shown = shownColumns(this.fields, items[this.item]).map(f => f.name)
    for (const box of this.element.querySelectorAll('rc-checkbox')) {
      box.toggleAttribute('checked', this.shown.includes(box.getAttribute('name')))
    }
  }

  // la colonne ajoutée ou retirée ; au moins une colonne reste
  cardsColumnToggledDispatched ({name}) {
    const shown = this.shown.includes(name) ? this.shown.filter(n => n !== name) : [...this.shown, name]
    if (shown.length === 0) { return this.itemsChanged({[this.item]: this.shown.join(',')}) }
    this.setItem(this.item, this.fields.filter(f => shown.includes(f.name)).map(f => f.name).join(','))
  }
}
WComponent.define('view-card-columns', ViewCardColumns)

css(`
view-card-enums { display: grid; gap: .25rem; width: 22rem; max-width: calc(100vw - 2rem); padding: .4rem; }
view-card-enums > label { margin-top: .35rem; font-size: .85rem; color: var(--rc-text-muted); }
view-card-enums > :is(rc-select, rc-combobox) { width: 100%; }
view-card-enums .vcn-values { max-height: 15rem; overflow-y: auto; border: 1px solid var(--rc-border); border-radius: .3rem; }
view-card-enums .vcn-value { display: flex; justify-content: space-between; gap: .6rem; padding: .2rem .5rem; cursor: pointer; }
view-card-enums .vcn-value:hover { background: var(--rc-hover, color-mix(in oklch, currentColor 8%, transparent)); }
view-card-enums .vcn-value.selected { background: var(--rc-selected, color-mix(in oklch, var(--rc-link) 22%, transparent)); font-weight: 600; }
view-card-enums .vcn-count { color: var(--rc-text-muted); }
view-card-enums .vcn-note { font-size: .85rem; color: var(--rc-text-muted); }
view-card-enums .vcn-note.vcn-error { color: oklch(60% .18 25); }
view-card-enums > .vcn-buttons { display: flex; justify-content: center; margin-top: .4rem; }
`, {name: 'view-card-enums'})

/**
 * La gestion des valeurs des énumérés de la brique courante, ouverte par l'action `cardsEnums` de l'en-tête de la vue
 * (le groupe compris) : le choix de l'énuméré, ses valeurs avec leur nombre de fiches, et, pour la valeur choisie d'un
 * clic, sa nouvelle valeur. « Remplacer » l'écrit dans toutes les fiches qui ont la valeur (`renameEnumValue`) ; une
 * nouvelle valeur déjà prise par d'autres fiches fusionne les deux valeurs, avec l'écriture de ces fiches (le bouton
 * devient « Fusionner », sans retour possible). Une valeur qui ne diffère que par les majuscules ou les accents unifie l'écriture des fiches. Les
 * valeurs sont refaites après chaque changement de la table ; le panneau reste ouvert. Il faut la liste lue dans
 * Google Drive (pas seulement sa copie locale). Pas de confirmation par une fenêtre : elle fermerait le panneau.
 * L'énuméré choisi est gardé dans un item, par univers et brique : il est repris à la prochaine ouverture.
 *
 * ```html
 * <view-card-enums></view-card-enums>
 * <view-card-enums lien></view-card-enums>
 * ```
 *
 * Avec `lien` : les énumérés de la table des liens (Nature, Catégorie), communs à tous les liens ; l'énuméré choisi
 * dans `view-links-$-enum`.
 *
 * @item {in/out} view-cards-$-enum - L'énuméré choisi (son nom ; inconnu ou absent : le premier de la brique).
 * @listens routeChanged - La brique (ses énumérés : `com-param-fields.mjs`) et l'univers de la table.
 * @listens {{scope: string}} cardsChanged - Les fiches ont changé : les valeurs sont refaites.
 * @listens {{value: string}} cardsEnumPicked - Un clic sur une valeur.
 * @listens {{value: string}} cardsEnumTyped - La nouvelle valeur, à chaque frappe.
 * @listens cardsEnumRename - Le bouton « Remplacer » (ou « Fusionner »).
 */
export class ViewCardEnums extends WComponent {
  attach () {
    this.brick = ''
    this.scope = ''
    this.fields = []
    this.field = null
    this.from = '' // la valeur choisie
    this.to = '' // sa nouvelle valeur
    this.busy = false
    this.message = {text: '', error: false} // le compte rendu du dernier remplacement
    this.lien = this.element.hasAttribute('lien')
    this.ITEMS = listKind(this.lien).items
    this.listen(['routeChanged', 'cardsChanged', 'cardsEnumPicked', 'cardsEnumTyped', 'cardsEnumRename'])
  }

  routeChangedDispatched (route) {
    if (!cardScopes.includes(route.scope ?? '')) { return } // une route d'une autre brique, reçue avant que la vue soit retirée
    const {scope, brick} = listKind(this.lien, route)
    if (brick === this.brick && scope === this.scope) { return }
    this.brick = brick
    this.scope = scope
    this.fields = brickFields(brick).filter(f => f.kind === 'enum' && f.editable && !f.fixed) // un énuméré fixe : ses valeurs ne se renomment pas
    this.field = this.fields[0] ?? null
    this.from = ''
    if (this.field === null) {
      this.innerHTML('<div class="vcn-note">Cette brique n\'a pas d\'énuméré.</div>')
      return
    }
    const options = this.fields.map(f => `${f.label.replaceAll(/[|#]/g, ' ')}#${f.name}`).join('|')
    this.innerHTML(/* html */ `
      <label>Énuméré</label>
      <rc-select name="field" options="${escapeHtml(options)}" value="${this.field.name}" data-item="${this.ITEMS.enum}" label="Énuméré"></rc-select>
      <label>Valeurs (un clic : la valeur à modifier)</label>
      <div class="vcn-values"></div>
      <label name="to-label" hidden></label>
      <rc-combobox name="to" keep-on-focus commit="input" data-event="cardsEnumTyped" label="Nouvelle valeur" hidden></rc-combobox>
      <div class="vcn-note"></div>
      <div class="vcn-buttons"><rc-text-button name="apply" data-event="cardsEnumRename" hidden>Remplacer</rc-text-button></div>`)
    this.elValues = this.element.querySelector('.vcn-values')
    this.elToLabel = this.element.querySelector('[name="to-label"]')
    this.elTo = this.element.querySelector('[name="to"]')
    this.elNote = this.element.querySelector('.vcn-note')
    this.elApply = this.element.querySelector('[name="apply"]')
    this.#values()
    this.unobserveItems()
    this.observeItems([this.ITEMS.enum])
  }

  cardsChangedDispatched ({scope}) { if (scope === this.scope && this.field !== null) { this.#values() } }

  // l'énuméré choisi, gardé dans l'item (le choix du panneau l'écrit) ; inconnu : le premier
  itemsChanged (items) {
    if (this.fields.length === 0) { return }
    const field = this.fields.find(f => f.name === items[this.ITEMS.enum]) ?? this.fields[0]
    if (field === this.field) { return }
    this.field = field
    this.from = ''
    this.message = {text: '', error: false}
    this.#values()
  }

  cardsEnumPickedDispatched ({value}) {
    this.from = value
    this.to = value
    this.message = {text: '', error: false}
    setValue(this.elTo, value)
    this.#values()
  }

  cardsEnumTypedDispatched ({value}) {
    this.to = String(value ?? '')
    this.#form()
  }

  async cardsEnumRenameDispatched () {
    const {from, to, count, merged} = this.#change()
    if (this.busy || count === 0) { return }
    this.busy = true
    this.#form()
    try {
      const changed = await renameEnumValue(this.scope, this.field.name, from, to)
      this.message = {text: `« ${from} » ${merged ? 'fusionné avec' : 'remplacé par'} « ${to} » dans ${changed} ${changed === 1 ? 'fiche' : 'fiches'}.`, error: false}
      this.from = to
      this.to = to
      setValue(this.elTo, to)
    } catch (error) {
      this.message = {text: `Le remplacement a échoué : ${error.message}`, error: true}
    }
    this.busy = false
    this.#values()
  }

  // les valeurs de l'énuméré choisi, avec leur nombre de fiches ; la valeur choisie, si elle est encore là
  #values () {
    this.list = enumValues(scopeRows(this.scope), this.field)
    const chosen = this.list.find(({value}) => fold(value) === fold(this.from))
    this.from = chosen?.value ?? ''
    this.elValues.innerHTML = this.list.length === 0
      ? '<div class="vcn-value">Aucune valeur.</div>'
      : this.list.map(({value, count}) => `<div class="vcn-value${value === this.from ? ' selected' : ''}" data-event="cardsEnumPicked"` +
        ` data-param='${escapeHtml(JSON.stringify({value}))}'><span>${escapeHtml(value)}</span><span class="vcn-count">${count}</span></div>`).join('')
    // les autres valeurs en suggestions (la valeur choisie n'y est pas : une nouvelle écriture d'elle-même est gardée)
    setOptions(this.elTo, this.list.filter(({value}) => value !== this.from).map(({value}) => value))
    this.#form()
  }

  // le changement demandé : les fiches modifiées, et si la nouvelle valeur est celle d'autres fiches (elle prend alors
  // leur écriture : une seule écriture après la fusion)
  #change () {
    const from = this.from
    const typed = this.to.trim().replace(/\s+/g, ' ')
    const other = typed === '' || fold(typed) === fold(from) ? undefined : this.list.find(({value}) => fold(value) === fold(typed))
    const to = other?.value ?? typed
    const count = from === '' || this.field === null ? 0 : renamedCards(scopeRows(this.scope), this.field, from, to).length
    return {from, to, count, merged: other !== undefined, other}
  }

  // la nouvelle valeur, le bouton et la note, selon la valeur choisie et l'état de la table
  #form () {
    const ready = cardTable(this.scope).state === 'ready'
    const picked = this.from !== ''
    const {to, count, merged, other} = this.#change()
    const total = this.list.find(({value}) => value === this.from)?.count ?? 0
    this.elToLabel.hidden = !picked
    this.elTo.hidden = !picked
    this.elApply.hidden = !picked
    this.elToLabel.textContent = picked ? `Nouvelle valeur de « ${this.from} » (${total} ${total === 1 ? 'fiche' : 'fiches'})` : ''
    this.elApply.setAttribute('label', merged ? 'Fusionner' : 'Remplacer')
    this.elApply.toggleAttribute('disabled', this.busy || !ready || count === 0)
    const note = !ready
      ? 'La liste n\'est pas encore lue dans Google Drive (compte Google à connecter ?) : les valeurs ne peuvent pas être modifiées.'
      : this.busy
        ? 'Remplacement en cours…'
        : merged
          ? `« ${other.value} » est déjà la valeur de ${other.count} ${other.count === 1 ? 'fiche' : 'fiches'} : les deux valeurs seront fusionnées, sans retour possible.`
          : picked && to === '' ? 'Une valeur vide n\'est pas permise.' : this.message.text
    this.elNote.textContent = note
    this.elNote.classList.toggle('vcn-error', ready && !this.busy && !merged && note === this.message.text && this.message.error)
  }
}
WComponent.define('view-card-enums', ViewCardEnums)

// ////////////////////////////////////////////
// Le champ de saisie d'une date
// ////////////////////////////////////////////

/**
 * Un champ de saisie d'une date au format `JJ/MM/AAAA` (un `rc-input` de Ricochet), avec les raccourcis de l'ancien
 * champ de date de SweetHome : le champ ne contenant que le caractère tapé est remplacé par une date.
 *
 * | Tapé | Date |
 * | --- | --- |
 * | `-` | la date du jour |
 * | `+` | la date courante du module Calendrier (item `calendar-date`) |
 * | `*` | la date de l'attribut `datemin`, s'il est donné |
 *
 * Une date qui n'existe pas (`31/02/2026`) est invalide ; un champ vide est valide, sauf avec `required`. Les autres
 * attributs et la valeur (`element._component.value`, `null` si elle est invalide) sont ceux de `rc-input`.
 *
 * Avec `data-item` ou `data-field` (une date du tableur, modifiée dans la liste), la date gardée est au format
 * `AAAA-MM-JJ` : montrée `JJ/MM/AAAA` (`fromKept`), gardée `AAAA-MM-JJ` (`toKept`, aussi la valeur de `data-event`).
 *
 * ```html
 * <view-date-input name="date" label="Date" required></view-date-input>
 * ```
 *
 * @attr {string} [datemin] - La date (`JJ/MM/AAAA`) mise par le raccourci `*`.
 * @item {in} calendar-date - La date courante du module Calendrier (raccourci `+`).
 */
export class ViewDateInput extends RcInput {
  attach () {
    super.attach()
    this.calendarDate = ''
    this.observeItems(['calendar-date'], 'calendarDateChanged')
    if (!this.element.hasAttribute('placeholder')) {
      this.element.setAttribute('placeholder', 'JJ/MM/AAAA (- : aujourd\'hui, + : date du calendrier)')
    }
  }

  calendarDateChanged (items) { this.calendarDate = items['calendar-date'] ?? '' }

  transform (value) {
    if (value === '-') { return convertDate(today(), 'yyyy-MM-dd', 'dd/MM/yyyy') }
    if (value === '+' && this.calendarDate !== '') { return this.calendarDate }
    if (value === '*') { return this.element.getAttribute('datemin') || value }
    return value
  }

  // une date vide est valide (le champ `required` la refuse)
  validate (value) { return super.validate(value) && (value === '' || parseDate(value, 'dd/MM/yyyy') !== null) }

  // la date gardée (item, champ d'une fiche) : AAAA-MM-JJ
  fromKept (value) { return /^\d{4}-\d{2}-\d{2}$/.test(value) ? convertDate(value, 'yyyy-MM-dd', 'dd/MM/yyyy') : value }

  toKept (value) { return value === '' ? '' : convertDate(value, 'dd/MM/yyyy', 'yyyy-MM-dd') }
}
WComponent.define('view-date-input', ViewDateInput)
