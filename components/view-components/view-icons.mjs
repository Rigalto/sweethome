import {WComponent, WController, config, css, escapeHtml, keyboard, router, session, writeClipboard} from 'ricochet/ricochet.mjs'
import {
  parsePath, serializePath, pathPoints, toAbsolute, toRelative, roundPath, translatePath, scalePath, rotatePath, flipPath,
  reversePath, cleanPath, checkIconsetPath
} from 'ricochet/ricochet-utils.mjs'
import {iconset, iconcategory, iconsetCount, iconPrivate} from 'ricochet/icons/iconset.mjs'
import '/components/view-components/view-shared.mjs'

// ////////////////////////////////////////////
// Visualisation (Ricochet)
// ////////////////////////////////////////////

// la page, d'après le mode de la route : 'visu' (…/icn/table), 'icon' (…/icn/edit) ; la vue est
// refaite à chaque changement de mode (AppView), le mode est donc lu une fois, au montage
const ICONS_PAGES = {icon: 'visu', 'icon-edit': 'icon'}
const iconsPage = () => ICONS_PAGES[router.current?.mode] ?? 'visu'

// les raccourcis de l'éditeur d'icône (le clavier les laisse aux champs de saisie)
const EDIT_KEYS = [
  {key: ['Ctrl-z', 'Ctrl-Z'], action: {event: 'iconEditUndo'}},
  {key: ['Ctrl-y', 'Ctrl-Y', 'Ctrl-Shift-Z', 'Ctrl-Shift-z'], action: {event: 'iconEditRedo'}},
  {key: 'ArrowUp', action: {event: 'iconEditMove', param: {dx: 0, dy: -1}}},
  {key: 'ArrowDown', action: {event: 'iconEditMove', param: {dx: 0, dy: 1}}},
  {key: 'ArrowLeft', action: {event: 'iconEditMove', param: {dx: -1, dy: 0}}},
  {key: 'ArrowRight', action: {event: 'iconEditMove', param: {dx: 1, dy: 0}}}
]

const VIEW_ICONS_TITLE = {
  visu: 'Liste des icônes',
  icon: 'Éditeur d\'icône'
}

const MAGNIFY_ITEM = 'view-icon-magnify' // l'icône choisie, affichée en grand
const GRID_ITEM = 'view-icon-edit-grid' // 'yes' : la grille par-dessus l'icône en grand
const ZONE_ITEM = 'view-icon-edit-visible' // 'no' : la première zone (l'icône en grand, l'éditeur) est cachée
const DEFAULT_ICON = 'add'

// la grille de 2 en 2 par-dessus une icône de 24 × 24 (trait du milieu plus épais)
const viewIconsGridHtml = Array.from({length: 11}, (_, k) => {
  const i = k + 1
  const width = i === 6 ? 0.12 : 0.08
  return `<line stroke="tomato" stroke-width="${width}" x1="${i * 2}" y1="0" x2="${i * 2}" y2="24"></line>` +
    `<line stroke="tomato" stroke-width="${width}" y1="${i * 2}" x1="0" y2="${i * 2}" x2="24"></line>`
}).join('')

// les liens d'aide, sous la liste
const ICONS_LINKS = [
  {url: 'https://icons8.com/', label: 'Bibliothèque d\'icônes', title: 'Bibliothèque d\'icônes dont beaucoup sont au format Material Design'},
  {url: 'https://tablericons.com/', label: 'Bibliothèque d\'icônes', title: 'Autre bibliothèque d\'icônes, source d\'inspiration'},
  {url: 'https://icones.js.org/', label: 'Toutes les bibliothèques d\'icônes', title: 'Toutes les bibliothèques d\'icônes en un seul site'}
]

css(`
view-icons { display: block; }
view-icons view-title { margin-bottom: var(--spacing-2); }
view-icons [name="zone"].visu { display: grid; justify-items: center; width: 16rem; }
view-icons [name="zone"].icon { display: grid; gap: var(--spacing-4); grid-template-columns: auto 1fr; align-items: start; }
view-icons [name="zone"].icon > [name="right"] { display: grid; gap: var(--spacing-2); min-width: 0; align-content: start; }
/* min-width: 0 : un panneau ne s'élargit pas à son contenu (la table défile aussi en largeur quand la vue rétrécit,
   zone des modules affichée par exemple) */
view-icons [name="right"] > details {
  min-width: 0; border: 1px solid var(--rc-border); border-radius: var(--radius-md, 6px); padding: 0 var(--spacing-2);
}
view-icons [name="right"] > details[open] { padding-bottom: var(--spacing-2); }
/* le bandeau d'un panneau, plus foncé que le panneau (celui d'une forme l'est moins) */
view-icons [name="right"] > details > summary {
  cursor: pointer; padding: var(--spacing-1) var(--spacing-2); margin: 0 calc(-1 * var(--spacing-2));
  border-radius: var(--radius-md, 6px) var(--radius-md, 6px) 0 0; font-size: .9rem; font-weight: 600;
  background: color-mix(in oklch, var(--rc-text) 14%, transparent);
}
view-icons [name="right"] > details:not([open]) > summary { border-radius: var(--radius-md, 6px); }
view-icons [name="right"] > details[open] > summary { margin-bottom: var(--spacing-2); }
view-icons [name="right"] > details > view-icons-edit-issues { margin-top: var(--spacing-3); }
view-icons [name="zone"][hidden], view-icons hr[hidden], view-icons [name="help"][hidden] { display: none; }
view-icons hr { border: none; border-top: 1px solid var(--rc-border); margin: var(--spacing-2) 0; }
view-icons [name="help"] { display: grid; justify-items: start; gap: var(--spacing-1); padding: var(--spacing-2); color: var(--rc-text-muted); font-size: .85rem; }
/* téléphone : l'icône choisie reste visible en bas de l'écran pendant que la liste défile (pas 'sticky' : la page
   défile, pas la zone de la vue) */
[display-mode="phone"] view-icons [name="zone"].visu {
  width: auto; position: fixed; left: 0; right: 0; bottom: 0; z-index: 2; padding: var(--spacing-1);
  background: var(--rc-surface); border-top: 1px solid var(--rc-border); box-shadow: var(--rc-elevation-2);
}
[display-mode="phone"] view-icons { padding-bottom: 6rem; }
[display-mode="phone"] view-icons > hr { display: none; }
@media print { view-icons [name="help"] { display: none; } }

view-icons-magnify { display: grid; justify-items: center; gap: var(--spacing-1); }
view-icons-magnify > svg {
  width: 246px; height: 246px; border: 3px solid oklch(50% .2 275); fill: currentColor;
  pointer-events: none; vertical-align: middle;
}
[display-mode="phone"] view-icons-magnify { grid-auto-flow: column; align-items: center; gap: var(--spacing-3); }
[display-mode="phone"] view-icons-magnify > svg { width: 72px; height: 72px; border-width: 2px; }
view-icons-magnify > [name="name"] { font-family: var(--rc-font-mono, monospace); }

view-icons-list { display: flex; flex-wrap: wrap; gap: var(--spacing-1); }
view-icons-list > span { display: inline-flex; padding: var(--spacing-1\\.5); cursor: pointer; border-radius: var(--radius-sm, 4px); }
view-icons-list > span:hover { background: color-mix(in oklch, var(--rc-text) 12%, transparent); }
view-icons-list svg { width: 24px; height: 24px; fill: currentColor; pointer-events: none; }
view-icons-list > span.todo { color: light-dark(oklch(68% .17 55), oklch(78% .15 60)); }
view-icons-list > span.error { color: light-dark(oklch(55% .22 25), oklch(68% .2 25)); }
view-icons-list > span.selected { color: var(--rc-selected); background: color-mix(in oklch, var(--rc-selected) 18%, transparent); }
[display-mode="phone"] view-icons-list { justify-content: center; }
`, {name: 'view-icons'})

/**
 * La vue de la brique `icn` (le jeu d'icônes de Ricochet) : deux pages, d'après le chemin, dans l'univers courant
 * (les boutons de l'en-tête passent de l'une à l'autre) :
 *
 * | Chemin | Mode | Page |
 * | --- | --- | --- |
 * | `…/icn/table` | `icon` | la liste : l'icône choisie en grand, puis toutes les icônes filtrées |
 * | `…/icn/edit` | `icon-edit` | l'éditeur d'icône : une copie de travail (`IconDraft`), son dessin, ses commandes, son chemin |
 *
 * Sur téléphone, seule la liste existe (l'autre chemin y mène) ; l'icône choisie, plus petite, reste en bas de
 * l'écran pendant que la liste défile. L'en-tête (`<view-title>`) : le titre de la
 * page, le nombre d'icônes affichées sur le total, et les actions (`viewActions` de `com-param-brick.mjs`) : les deux
 * pages, les filtres, la grille, cacher ou montrer la première zone (item `view-icon-edit-visible`).
 *
 * ```html
 * <view-icons></view-icons>
 * ```
 *
 * @item {in} view-icon-edit-visible - `no` : la première zone est cachée, l'aide sous la liste aussi.
 * @listens viewIconsDisplayed - Le nombre d'icônes affichées, pour l'en-tête.
 */
export class ViewIcons extends WComponent {
  attach () {
    this.page = iconsPage()
    // la liste : combien d'icônes sont déjà redessinées selon les règles (iconPrivate), combien restent à convertir
    const converted = this.page === 'visu'
      ? ` — ${iconPrivate.length} converties, ${iconsetCount - iconPrivate.length} à convertir`
      : ''
    const total = this.page === 'visu' ? ` total="${iconsetCount}"` : ''
    const title = `<view-title brick="icn" label="${escapeHtml(VIEW_ICONS_TITLE[this.page] + converted)}"${total}
      actions="iconsTable iconsEdit iconsCategories iconsFilter iconsGridShow iconsGridHide iconsPointsShow iconsPointsHide iconsZoneHide iconsZoneShow"></view-title>`
    this.listen('viewIconsDisplayed') // avant la liste, qui l'annonce dès son montage
    const list = /* html */ `
      <hr>
      <view-icons-list></view-icons-list>
      <div name="help">
        <span>Cliquer sur une icône pour l'agrandir</span>
        ${ICONS_LINKS.map(({url, label, title}) =>
          `<rc-text-button link data-url="${url}" title="${escapeHtml(title)}">${escapeHtml(label)}</rc-text-button>`).join('')}
      </div>`
    if (this.page === 'visu') {
      this.innerHTML(`${title}<div name="zone" class="visu" palette="view"><view-icons-magnify></view-icons-magnify></div>${list}`)
    } else {
      // l'éditeur : la copie de travail, sans la liste (trop lourde ici) ; l'icône à copier se choisit dans la liste
      this.innerHTML(/* html */ `${title}
        <div name="zone" class="icon">
          <view-icons-edit-drawing></view-icons-edit-drawing>
          <div name="right">
            <details name="tools"${panelOpen('tools')}><summary>Actions</summary>
              <view-icons-edit-tools></view-icons-edit-tools>
            </details>
            <details name="text"${panelOpen('text')}><summary>Nom, chemin et règles de l'iconset</summary>
              <view-icons-edit-text></view-icons-edit-text>
              <view-icons-edit-issues></view-icons-edit-issues>
            </details>
            <details name="commands"${panelOpen('commands')}><summary>Commandes</summary>
              <view-icons-edit-commands></view-icons-edit-commands>
            </details>
          </div>
        </div>`)
      // un panneau ouvert ou fermé est retenu ; la table des commandes se recale alors sur le bas de la vue
      for (const details of this.element.querySelectorAll('[name="right"] > details')) {
        this.observeDom(details, 'toggle', 'panelToggled')
      }
    }
    this.elTitle = this.element.querySelector('view-title')
    this.elZone = this.element.querySelector('[name="zone"]')
    this.elHr = this.element.querySelector('hr')
    this.elHelp = this.element.querySelector('[name="help"]')
    if (this.page === 'visu') { this.observeItems([ZONE_ITEM]) }
    // l'éditeur : Ctrl+Z, Ctrl+Y (ou Ctrl+Maj+Z) et les flèches, hors des champs de saisie
    if (this.page === 'icon') { keyboard.setViewKeys(EDIT_KEYS, this) }
  }

  itemsChanged (items) {
    const hidden = items[ZONE_ITEM] === 'no'
    this.elZone.hidden = hidden
    this.elHr.hidden = hidden
    this.elHelp.hidden = hidden // l'aide parle de l'icône en grand : sans objet quand elle est cachée
  }

  viewIconsDisplayedDispatched ({count}) { this.elTitle.setAttribute('displayed', count) }

  panelToggled (e) {
    const details = e.currentTarget ?? e.target
    const value = details.open ? 'open' : 'closed'
    const item = `${PANEL_ITEM}-${details.getAttribute('name')}`
    if (config.get(item) !== value) { this.setItem(item, value) }
    this.emit('iconEditLayout', {})
  }
}
WComponent.define('view-icons', ViewIcons)

/**
 * L'icône choisie (item `view-icon-magnify`, `add` par défaut), en grand, avec son nom ; la grille par-dessus si
 * l'item `view-icon-edit-grid` vaut `yes`. Redessinée quand une icône est modifiée (`iconsetChanged`).
 *
 * ```html
 * <view-icons-magnify></view-icons-magnify>
 * ```
 *
 * @item {in} view-icon-magnify - L'icône.
 * @item {in} view-icon-edit-grid - `yes` : la grille.
 * @listens iconsetChanged - Une icône a été modifiée.
 */
export class ViewIconsMagnify extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <svg viewBox="0 0 24 24" preserveAspectRatio="xMidYMid meet" focusable="false" aria-hidden="true">
        <path></path><g></g>
      </svg>
      <span name="name"></span>`)
    this.elPath = this.element.querySelector('path')
    this.elGrid = this.element.querySelector('g')
    this.elName = this.element.querySelector('[name="name"]')
    this.icon = DEFAULT_ICON
    this.observeItems([MAGNIFY_ITEM, GRID_ITEM])
    this.listen('iconsetChanged')
  }

  itemsChanged (items) {
    this.icon = items[MAGNIFY_ITEM] || DEFAULT_ICON
    this.elGrid.innerHTML = items[GRID_ITEM] === 'yes' ? viewIconsGridHtml : ''
    this.iconsetChangedDispatched()
  }

  iconsetChangedDispatched () {
    this.elPath.setAttribute('d', iconset[this.icon] ?? '')
    this.elName.textContent = this.icon
  }
}
WComponent.define('view-icons-magnify', ViewIconsMagnify)

// le nombre d'erreurs aux règles de l'iconset d'une icône, gardé tant que son chemin ne change pas
const iconErrorCache = new Map()
const iconErrors = (icon) => {
  const d = iconset[icon]
  const cached = iconErrorCache.get(icon)
  if (cached?.d === d) { return cached.errors }
  const errors = checkIconsetPath(d).filter(issue => issue.level === 'error').length
  iconErrorCache.set(icon, {d, errors})
  return errors
}

// les icônes redessinées qui enfreignent une règle de l'iconset : signalées en console (le but est qu'il n'y en ait
// aucune), une fois par état de l'iconset
let reported = null
const reportIconErrors = () => {
  const wrong = iconPrivate.filter(icon => iconErrors(icon) > 0)
  const key = wrong.join(' ')
  if (key === reported) { return }
  reported = key
  if (wrong.length > 0) {
    console.error(`Icônes : ${wrong.length} icône${wrong.length > 1 ? 's' : ''} redessinée${wrong.length > 1 ? 's' : ''}` +
      ` enfreigne${wrong.length > 1 ? 'nt' : ''} les règles de l'iconset : ${wrong.join(', ')}`)
  }
}

/**
 * Toutes les icônes filtrées (catégories et texte : `filterIcons`), triées ; un clic en choisit une (item
 * `view-icon-magnify`), affichée en vert. Les icônes pas encore redessinées selon les règles du jeu d'icônes
 * (absentes d'`iconPrivate`) sont en orange, les icônes redessinées qui enfreignent une règle (erreur de
 * `checkIconsetPath`) en rouge ; le survol donne le nom. La liste est refaite quand un filtre change ou
 * qu'une icône est modifiée, et annonce le nombre d'icônes affichées.
 *
 * ```html
 * <view-icons-list></view-icons-list>
 * ```
 *
 * @item {in/out} view-icon-magnify - L'icône choisie.
 * @item {in} icon-filter-category - Les catégories affichées.
 * @item {in} icon-filter-term - Le texte du filtre.
 * @listens iconsetChanged - Une icône a été modifiée.
 * @fires viewIconsDisplayed - `{count}` : le nombre d'icônes affichées.
 */
export class ViewIconsList extends WComponent {
  attach () {
    this.selected = null
    this.observeItems([MAGNIFY_ITEM, CATEGORY_ITEM, TERM_ITEM])
    this.listen('iconsetChanged')
  }

  itemsChanged (items) {
    const term = items[TERM_ITEM] ?? ''
    const categories = items[CATEGORY_ITEM] // par défaut (undefined) : toutes les catégories
    this.magnify = items[MAGNIFY_ITEM] || DEFAULT_ICON
    if (term !== this.term || categories !== this.categories || this.icons === undefined) {
      this.term = term
      this.categories = categories
      this.iconsetChangedDispatched()
    } else {
      this.#select()
    }
  }

  iconsetChangedDispatched () {
    const done = new Set(iconPrivate)
    reportIconErrors()
    this.icons = filterIcons(chosenCategories(this.categories), this.term)
    // du HTML simple (pas un composant par icône) : plus de 2000 icônes
    this.element.innerHTML = this.icons.map(icon => {
      const name = escapeHtml(icon)
      // redessinée : en rouge si elle enfreint une règle de l'iconset (erreur) ; pas encore redessinée : en orange
      const errors = done.has(icon) ? iconErrors(icon) : 0
      const state = !done.has(icon) ? ' class="todo"' : errors > 0 ? ' class="error"' : ''
      const title = errors > 0 ? `${name} — ${errors} erreur${errors > 1 ? 's' : ''} aux règles de l'iconset` : name
      return `<span data-item="${MAGNIFY_ITEM}" data-value="${name}" title="${title}"${state}>` +
        `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${iconset[icon]}"></path></svg></span>`
    }).join('')
    this.selected = null
    this.#select()
    this.emit('viewIconsDisplayed', {count: this.icons.length})
  }

  // l'icône choisie, en vert
  #select () {
    if (this.selected?.dataset.value === this.magnify) { return }
    this.selected?.classList.remove('selected')
    this.selected = this.element.querySelector(`[data-value="${CSS.escape(this.magnify)}"]`)
    this.selected?.classList.add('selected')
  }
}
WComponent.define('view-icons-list', ViewIconsList)

// ////////////////////////////////////////////
// Filtres de la liste (Ricochet)
// ////////////////////////////////////////////

// le filtrage de la liste des icônes (brique 'icn') : par catégorie et par texte
const CATEGORY_ITEM = 'icon-filter-category' // les catégories affichées, séparées par des espaces
const TERM_ITEM = 'icon-filter-term' // le texte du filtre

/** Les catégories d'icônes, dans l'ordre alphabétique. */
export const iconCategories = Object.keys(iconcategory).sort((a, b) => a.localeCompare(b, 'fr'))

/**
 * Les catégories choisies, d'après la valeur de l'item `icon-filter-category` : sans valeur (item jamais écrit),
 * toutes ; une chaîne vide, aucune.
 * @param {string|undefined} value - La valeur de l'item.
 * @returns {string[]}
 */
export const chosenCategories = (value) => value === undefined || value === null
  ? [...iconCategories]
  : value.split(/\s+/).filter(name => iconcategory[name] !== undefined)

/**
 * Les icônes à afficher, triées et sans doublon : celles des catégories choisies, dont le nom contient le texte ; un
 * texte qui commence par `!` exclut les icônes dont le nom le contient (la convention des filtres de SweetHome).
 * @param {string[]} categories - Les catégories choisies.
 * @param {string} [term] - Le texte du filtre.
 * @returns {string[]}
 */
export const filterIcons = (categories, term = '') => {
  const icons = new Set(categories.flatMap(name => iconcategory[name] ?? []))
  let list = [...icons]
  const exclude = term.startsWith('!')
  const text = exclude ? term.slice(1) : term
  if (text !== '') { list = list.filter(icon => icon.includes(text) !== exclude) }
  return list.sort()
}

css(`
view-icons-header { align-items: center; gap: var(--spacing-2); }
view-icons-categories { display: grid; gap: var(--spacing-2); padding: var(--spacing-1); width: min(58rem, 100vw - 3.5rem); }
/* la liste défile dans un bloc à part : une hauteur limitée sur les colonnes en ajouterait à droite */
view-icons-categories > [name="scroll"] { max-height: calc(100dvh - 10rem); overflow-y: auto; overscroll-behavior: contain; }
/* téléphone : ouvert depuis le menu ⋮, plus bas ; le menu doit tenir dans l'écran, sinon il est mal placé */
[display-mode="phone"] view-icons-categories > [name="scroll"] { max-height: calc(100dvh - 17rem); }
view-icons-categories [name="list"] { columns: 5 9.5rem; column-gap: var(--spacing-3); }
view-icons-categories [name="list"] > rc-checkbox { display: flex; break-inside: avoid; }
view-icons-categories > [name="buttons"] { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--spacing-2); }
`, {name: 'view-icons-header'})

/**
 * La zone de gauche de l'en-tête (PC) des pages « liste » et « éditeur d'icône » de la brique `icn` : le choix des
 * catégories (menu déroulant `view-icons-categories`) et le filtre par texte. Sur téléphone, les mêmes sont dans le
 * menu des actions de la vue (`iconsCategories`, `iconsFilter`).
 *
 * ```html
 * <view-icons-header></view-icons-header>
 * ```
 */
export class ViewIconsHeader extends WComponent {
  static display = 'flex'

  attach () {
    this.innerHTML(/* html */ `
      <rc-dropdown flat icon="tags" size="28" title="Filtrer par catégorie" content="view-icons-categories"></rc-dropdown>
      <view-text-filter item="${TERM_ITEM}"></view-text-filter>`)
  }
}
WComponent.define('view-icons-header', ViewIconsHeader)

/**
 * Le contenu du menu déroulant des catégories d'icônes : une case par catégorie, dans l'ordre alphabétique, de haut en
 * bas puis de gauche à droite, en colonnes de même largeur (cinq au plus sur PC, sans défilement ; deux sur téléphone, la liste défile), et
 * trois boutons : « Cocher tout » et « Décocher tout » changent les cases, « Appliquer » (ou `Enter`, hors d'une case)
 * enregistre le choix et ferme le menu. Un clic hors du menu, ou `Escape`, le ferme sans rien changer.
 *
 * ```html
 * <rc-dropdown icon="tags" content="view-icons-categories"></rc-dropdown>
 * ```
 *
 * @item {in/out} icon-filter-category - Les catégories affichées, séparées par des espaces.
 * @fires dropdownClose - Après « Appliquer ».
 */
export class ViewIconsCategories extends WComponent {
  attach () {
    const boxes = iconCategories.map(name =>
      `<rc-checkbox name="${escapeHtml(name)}" label="${escapeHtml(name)}"></rc-checkbox>`).join('')
    this.innerHTML(/* html */ `
      <div name="scroll"><div name="list">${boxes}</div></div>
      <div name="buttons">
        <rc-text-button name="all">Cocher tout</rc-text-button>
        <rc-text-button name="none">Décocher tout</rc-text-button>
        <rc-text-button name="apply">Appliquer</rc-text-button>
      </div>`)
    this.boxes = [...this.element.querySelectorAll('rc-checkbox')]
    this.loaded = false
    this.observeDom(this.element, 'click', 'clicked')
    this.observeDom(this.element, 'keydown', 'keyPressed')
    this.observeItems([CATEGORY_ITEM])
  }

  // le choix enregistré, à l'ouverture seulement (les cases changées ensuite ne sont pas écrasées)
  itemsChanged (items) {
    if (this.loaded) { return }
    this.loaded = true
    const chosen = new Set(chosenCategories(items[CATEGORY_ITEM]))
    for (const box of this.boxes) { box.toggleAttribute('checked', chosen.has(box.getAttribute('name'))) }
  }

  clicked (e) {
    const name = e.target.closest('rc-text-button')?.getAttribute('name')
    if (name === 'all' || name === 'none') {
      for (const box of this.boxes) { box.toggleAttribute('checked', name === 'all') }
    } else if (name === 'apply') {
      this.#apply()
    }
  }

  // Enter applique, sauf sur une case ou un bouton (qu'Enter actionne)
  keyPressed (e) {
    if (e.key !== 'Enter' || e.target.closest('rc-checkbox, rc-text-button') !== null) { return }
    e.preventDefault()
    this.#apply()
  }

  #apply () {
    const list = this.boxes.filter(box => box.hasAttribute('checked')).map(box => box.getAttribute('name'))
    this.setItem(CATEGORY_ITEM, list.join(' '))
    this.emit('dropdownClose', {})
  }
}
WComponent.define('view-icons-categories', ViewIconsCategories)

// ////////////////////////////////////////////
// Éditeur d'icône (Ricochet)
// ////////////////////////////////////////////

const STEP_ITEM = 'view-icon-edit-step' // le pas des déplacements
const PANEL_ITEM = 'view-icon-edit-panel' // + '-tools', '-text' ou '-commands' : 'open' (par défaut) ou 'closed'
const panelOpen = (name) => config.get(`${PANEL_ITEM}-${name}`) === 'closed' ? '' : ' open'
const POINTS_ITEM = 'view-icon-display-points' // 'on' : les points des commandes sur le dessin
const SAVED_ITEM = 'view-icon-edit-saved' // la copie de travail sauvegardée : JSON {name, d}
const SESSION_KEY = 'icon-edit' // la copie de travail et son historique, gardés le temps de l'onglet
const SHAPES_KEY = 'icon-edit-shapes' // l'état d'affichage des formes (cachées, en texte, repliées), en session
const HISTORY_SIZE = 100

// les erreurs de lecture d'un chemin (parsePath), en français
const PATH_ERRORS = {
  start: () => 'le chemin doit commencer par M ou m',
  character: ({index}, d) => `caractère inattendu « ${d[index]} » en position ${index + 1}`,
  number: ({index, command}) => `nombre attendu après ${command} en position ${index + 1}`,
  flag: ({index}) => `indicateur d'arc (0 ou 1) attendu en position ${index + 1}`
}
export const pathErrorText = (error, d) => PATH_ERRORS[error.code]?.(error, d) ?? error.code

// les écarts aux règles de l'iconset (checkIconsetPath), en français
const ICONSET_ISSUES = {
  empty: 'le chemin est vide',
  'shape-start': 'la forme ne commence pas par M',
  'shape-end': 'la dernière forme n\'est pas fermée par z',
  command: 'commande interdite dans une forme : seules h, v, l et a',
  decimals: 'plus de deux décimales',
  bounds: 'sort du carré 24 × 24',
  writing: 'écriture non normalisée (espaces, zéros) : « Écriture en clair » ou « compacte » la corrige',
  slope: 'pente sans rapport simple entre X et Y, p/q avec q de 1 à 6 (consigne)'
}
export const iconsetIssueText = (issue) => ICONSET_ISSUES[issue.code] ?? issue.code

// un chemin écrit en compact (un nombre commence par un point) reste compact après une transformation
const isCompact = (d) => /(^|[^\d])\.\d/.test(d)

/**
 * Les formes d'un chemin : de chaque déplacement (M ou m) à la commande qui précède le suivant.
 * @param {Array<{command: string}>} segments - Les segments.
 * @returns {Array<{start: number, end: number}>} Les indices de la première et de la dernière commande de chaque forme.
 */
export const shapeRanges = (segments) => {
  const ranges = []
  segments.forEach(({command}, index) => {
    if (command.toLowerCase() === 'm' || ranges.length === 0) {
      ranges.push({start: index, end: index})
    } else {
      ranges.at(-1).end = index
    }
  })
  return ranges
}

// le chemin dessiné sans les formes cachées (en absolu : une forme relative ne dépend plus de celle qu'on retire)
export const visibleSegments = (segments, hidden) => {
  if (hidden.size === 0) { return segments }
  const absolute = toAbsolute(segments)
  return shapeRanges(segments).filter((_, shape) => !hidden.has(shape))
    .flatMap(({start, end}) => absolute.slice(start, end + 1))
}

// une nouvelle commande, sans effet sur le dessin tant qu'elle n'est pas modifiée : relative, de longueur nulle ;
// absolue, au point courant ; un arc de rayon 1 ; M, un déplacement au point courant (une nouvelle forme)
const newSegment = (command, {x, y}) => {
  const values = {
    l: [0, 0],
    h: [0],
    v: [0],
    a: [1, 1, 0, 0, 1, 0, 0],
    z: [],
    L: [x, y],
    H: [x],
    V: [y],
    A: [1, 1, 0, 0, 1, x, y],
    M: [x, y],
    m: [0, 0]
  }[command]
  return values === undefined ? null : {command, values}
}

// les opérations sur une forme entière (segments => segments), pour IconDraft.apply ; chaque forme commence d'abord
// par un M absolu, pour qu'aucune ne dépende de la place de celle qui la précède
const absoluteStarts = (segments) => toAbsolute(segments, shapeRanges(segments).map(({start}) => start))
const NEW_SHAPE = [{command: 'M', values: [12, 12]}, {command: 'z', values: []}] // au centre, à modifier
export const shapeEdits = {
  // la forme échangée avec la suivante (delta 1) ou la précédente (delta -1)
  move: (shape, delta) => (segments) => {
    const all = absoluteStarts(segments)
    const parts = shapeRanges(all).map(({start, end}) => all.slice(start, end + 1))
    const other = shape + delta
    if (parts[shape] === undefined || parts[other] === undefined) { return segments }
    [parts[shape], parts[other]] = [parts[other], parts[shape]]
    return parts.flat()
  },
  remove: (shape) => (segments) => {
    const all = absoluteStarts(segments)
    const range = shapeRanges(all)[shape]
    return range === undefined ? segments : [...all.slice(0, range.start), ...all.slice(range.end + 1)]
  },
  // une nouvelle forme (M12 12 z) juste après
  add: (shape) => (segments) => {
    const all = absoluteStarts(segments)
    const range = shapeRanges(all)[shape]
    if (range === undefined) { return segments }
    return [...all.slice(0, range.end + 1), ...NEW_SHAPE.map(({command, values}) => ({command, values: [...values]})),
      ...all.slice(range.end + 1)]
  },
  // une transformation (déplacer, tourner…) appliquée à une seule forme
  transform: (shape, fn) => (segments) => {
    const all = absoluteStarts(segments)
    const range = shapeRanges(all)[shape]
    if (range === undefined) { return segments }
    return [...all.slice(0, range.start), ...fn(all.slice(range.start, range.end + 1)), ...all.slice(range.end + 1)]
  },
  // le sens du tracé inversé (un trou se trace dans le sens contraire de son contour)
  reverse: (shape) => (segments) => {
    const all = absoluteStarts(segments)
    const range = shapeRanges(all)[shape]
    if (range === undefined) { return segments }
    return [...all.slice(0, range.start), ...reversePath(all.slice(range.start, range.end + 1)), ...all.slice(range.end + 1)]
  }
}

// les opérations sur une commande (segments => segments), pour IconDraft.apply
export const segmentEdits = {
  // les valeurs d'une commande
  values: (index, values) => (segments) => segments.map((segment, i) => i === index ? {command: segment.command, values} : segment),
  // absolue <-> relative (le dessin ne change pas)
  toggle: (index) => (segments) => {
    const relative = segments[index].command === segments[index].command.toLowerCase()
    return relative ? toAbsolute(segments, index) : toRelative(segments, index)
  },
  // une copie de la commande, juste après elle
  duplicate: (index) => (segments) => [...segments.slice(0, index + 1),
    {command: segments[index].command, values: [...segments[index].values]}, ...segments.slice(index + 1)],
  // la commande supprimée (une commande relative suivante part alors d'ailleurs)
  remove: (index) => (segments) => segments.filter((_, i) => i !== index),
  // une nouvelle commande juste après (voir newSegment)
  insert: (index, command = 'l') => (segments) => {
    const segment = newSegment(command, pathPoints(segments)[index]?.end ?? {x: 0, y: 0})
    return segment === null ? segments : [...segments.slice(0, index + 1), segment, ...segments.slice(index + 1)]
  },
  // une forme remplacée par le texte saisi (lu sans erreur, sinon rien ne change)
  shape: (shape, text) => (segments) => {
    const {segments: read, errors} = parsePath(text)
    const range = shapeRanges(segments)[shape]
    if (errors.length > 0 || read.length === 0 || range === undefined) { return segments }
    return [...segments.slice(0, range.start), ...read, ...segments.slice(range.end + 1)]
  }
}

/**
 * La copie de travail de l'éditeur d'icône : un nom et un chemin (`d`), avec l'historique pour annuler et refaire.
 * Sans DOM (testée sous Node). Les transformations ne s'appliquent qu'à un chemin sans erreur de lecture ; le chemin
 * garde son écriture, compacte ou non. Une frappe dans le champ du chemin modifie l'état courant tant qu'aucune
 * autre action n'intervient : annuler revient avant toute la saisie.
 */
export class IconDraft {
  constructor ({name = '', d = ''} = {}, history = null) {
    this.name = name
    this.d = d
    this.past = history?.past ?? [] // les états précédents {name, d}
    this.future = history?.future ?? [] // les états annulés
    this.typing = false
  }

  /** Les erreurs de lecture du chemin. */
  get errors () { return parsePath(this.d).errors }
  get canUndo () { return this.past.length > 0 }
  get canRedo () { return this.future.length > 0 }

  #push () {
    this.past.push({name: this.name, d: this.d})
    if (this.past.length > HISTORY_SIZE) { this.past.shift() }
    this.future = []
  }

  /** Remplace le nom et le chemin (copie d'une icône, restauration). */
  replace ({name, d}) {
    if (name === this.name && d === this.d) { return false }
    this.#push()
    this.name = name
    this.d = d
    this.typing = false
    return true
  }

  /** Le chemin saisi dans le champ : une suite de frappes ne fait qu'un pas d'historique. */
  type (d) {
    if (d === this.d) { return false }
    if (!this.typing) { this.#push() }
    this.d = d
    this.typing = true
    return true
  }

  rename (name) {
    if (name === this.name) { return false }
    this.#push()
    this.name = name
    this.typing = false
    return true
  }

  /**
   * Applique une transformation aux segments du chemin (fonction segments => segments) ; rien si le chemin a une
   * erreur de lecture ou ne change pas.
   */
  apply (transform) {
    const {segments, errors} = parsePath(this.d)
    if (errors.length > 0) { return false }
    const d = serializePath(transform(segments), {compact: isCompact(this.d)})
    if (d === this.d) { return false }
    this.#push()
    this.d = d
    this.typing = false
    return true
  }

  /** Réécrit le chemin en compact (`.28`, `1.5.5`), ou en clair. */
  write (compact) {
    const {segments, errors} = parsePath(this.d)
    if (errors.length > 0) { return false }
    const d = serializePath(segments, {compact})
    if (d === this.d) { return false }
    this.#push()
    this.d = d
    this.typing = false
    return true
  }

  undo () {
    if (!this.canUndo) { return false }
    this.future.push({name: this.name, d: this.d})
    Object.assign(this, this.past.pop())
    this.typing = false
    return true
  }

  redo () {
    if (!this.canRedo) { return false }
    this.past.push({name: this.name, d: this.d})
    Object.assign(this, this.future.pop())
    this.typing = false
    return true
  }

  /** La ligne à coller dans `iconset.mjs` de Ricochet. */
  get iconsetLine () { return `  ${this.name}: '${this.d}',` }

  toJSON () { return {name: this.name, d: this.d, past: this.past, future: this.future} }
}

/**
 * Le contrôleur de l'éditeur d'icône : la copie de travail (`IconDraft`), gardée en session (un rechargement de la
 * page la retrouve), et les actions des boutons. Au premier usage sans copie en session, l'icône choisie dans la
 * liste. Chaque changement est annoncé par `iconEditChanged`.
 *
 * | Événement | Action |
 * | --- | --- |
 * | `iconEditCopy` | remplace la copie par l'icône choisie dans la liste (nom et chemin) |
 * | `iconEditSave` / `iconEditRestore` | écrit la copie dans l'item `view-icon-edit-saved` / l'en relit |
 * | `iconEditUndo` / `iconEditRedo` | annule / refait |
 * | `iconEditMove {dx, dy}` | déplace, en pas (item `view-icon-edit-step`) |
 * | `iconEditRotate`, `iconEditFlip {axis}` | quart de tour horaire, miroir (`x` : gauche-droite, `y` : haut-bas) |
 * | `iconEditScale {factor, center}` | met à l'échelle autour de `12 12` (`center`) ou de `0 0` (`origin`) |
 * | `iconEditRound`, `iconEditWrite {compact}` | arrondit à deux décimales, réécrit en compact ou en clair |
 * | `iconEditClean` | nettoie le chemin à l'écriture de l'iconset (`cleanPath` de Ricochet) |
 * | `iconEditPath {value}`, `iconEditName {value}` | le chemin, le nom saisis |
 * | `iconEditCopyPath`, `iconEditCopyLine` | copie dans le presse-papiers le chemin, la ligne pour `iconset.mjs` |
 * | `iconEditSelect {segment}` | choisit une commande (mise en évidence sur le dessin), ou la libère |
 * | `iconEditSegment {index, values}` | les valeurs d'une commande |
 * | `iconEditToggle {index}`, `iconEditAll {relative}` | une commande, tout le chemin, en absolu ou en relatif |
 * | `iconEditDuplicate {index}`, `iconEditDelete {index}` | une copie de la commande juste après elle, sa suppression |
 * | `iconEditInsert {index, command}` | une nouvelle commande juste après, sans effet tant qu'elle n'est pas modifiée |
 * | `iconEditShape {shape, state}` | une forme cachée/affichée (`hidden`), en texte/en table (`text`), repliée/dépliée (`folded`) |
 * | `iconEditShapeText {shape, value}` | une forme remplacée par son texte saisi |
 * | `iconEditShapeAction {shape, action}` | une forme : `up`, `down`, `remove`, `add` (une forme `M12 12 z` après), `reverse` (sens du tracé), `rotate`, `flipx`, `flipy` |
 */
class IconEditController extends WController {
  constructor () {
    super()
    const stored = session.get(SESSION_KEY)
    this.draft = stored === null
      ? new IconDraft(this.#selected())
      : new IconDraft(stored, stored)
    this.listen('iconEditCopy')
    this.listen('iconEditSave')
    this.listen('iconEditRestore')
    this.listen('iconEditUndo')
    this.listen('iconEditRedo')
    this.listen('iconEditMove')
    this.listen('iconEditRotate')
    this.listen('iconEditFlip')
    this.listen('iconEditScale')
    this.listen('iconEditRound')
    this.listen('iconEditClean')
    this.listen('iconEditWrite')
    this.listen('iconEditPath')
    this.listen('iconEditName')
    this.listen('iconEditCopyPath')
    this.listen('iconEditCopyLine')
    this.listen('iconEditSelect')
    this.listen('iconEditSegment')
    this.listen('iconEditToggle')
    this.listen('iconEditDuplicate')
    this.listen('iconEditDelete')
    this.listen('iconEditAll')
    this.listen('iconEditInsert')
    this.listen('iconEditShape')
    this.listen('iconEditShapeText')
    this.listen('iconEditShapeAction')
    this.selected = null // la commande choisie (indice du segment), hors historique
    // l'état d'affichage des formes, hors historique, gardé en session : cachées (dessin), en texte, repliées (table)
    const shapes = session.get(SHAPES_KEY) ?? {}
    this.hidden = new Set(shapes.hidden ?? [])
    this.textShapes = new Set(shapes.text ?? [])
    this.folded = new Set(shapes.folded ?? [])
  }

  #saveShapes () {
    session.set(SHAPES_KEY, {hidden: [...this.hidden], text: [...this.textShapes], folded: [...this.folded]})
  }

  // l'icône choisie dans la liste
  #selected () {
    const name = config.get(MAGNIFY_ITEM) || DEFAULT_ICON
    return {name, d: iconset[name] ?? ''}
  }

  #changed (done) {
    if (!done) { return }
    // la commande choisie disparaît avec le chemin qui la contenait
    if (this.selected !== null && this.selected >= parsePath(this.draft.d).segments.length) { this.selected = null }
    session.set(SESSION_KEY, this.draft.toJSON())
    this.#saveShapes()
    this.emit('iconEditChanged', {})
  }

  #step () {
    const step = Number(config.get(STEP_ITEM) ?? 1)
    return Number.isFinite(step) && step > 0 ? step : 1
  }

  iconEditCopyDispatched () { this.#changed(this.draft.replace(this.#selected())) }
  iconEditSaveDispatched () { this.setItem(SAVED_ITEM, JSON.stringify({name: this.draft.name, d: this.draft.d})) }
  iconEditRestoreDispatched () {
    try {
      const saved = JSON.parse(config.get(SAVED_ITEM) ?? 'null')
      if (saved !== null) { this.#changed(this.draft.replace({name: `${saved.name ?? ''}`, d: `${saved.d ?? ''}`})) }
    } catch { /* item illisible : rien à restaurer */ }
  }

  iconEditUndoDispatched () { this.#changed(this.draft.undo()) }
  iconEditRedoDispatched () { this.#changed(this.draft.redo()) }
  iconEditMoveDispatched ({dx, dy}) {
    const step = this.#step()
    this.#changed(this.draft.apply(segments => translatePath(segments, dx * step, dy * step)))
  }

  iconEditRotateDispatched () { this.#changed(this.draft.apply(segments => rotatePath(segments))) }
  iconEditFlipDispatched ({axis}) { this.#changed(this.draft.apply(segments => flipPath(segments, axis))) }
  iconEditScaleDispatched ({factor, center}) {
    if (!(factor > 0)) { return }
    const c = center === 'origin' ? 0 : 12
    this.#changed(this.draft.apply(segments => scalePath(segments, factor, c, c)))
  }

  iconEditRoundDispatched () { this.#changed(this.draft.apply(segments => roundPath(segments))) }
  iconEditCleanDispatched () { this.#changed(this.draft.apply(segments => cleanPath(segments))) }
  iconEditWriteDispatched ({compact}) { this.#changed(this.draft.write(compact)) }
  iconEditPathDispatched ({value}) { this.#changed(this.draft.type(`${value ?? ''}`)) }
  iconEditNameDispatched ({value}) { this.#changed(this.draft.rename(`${value ?? ''}`.trim())) }
  iconEditCopyPathDispatched () { writeClipboard(this.draft.d) }
  iconEditCopyLineDispatched () { writeClipboard(this.draft.iconsetLine) }
  // choisir la commande déjà choisie la libère
  iconEditSelectDispatched ({segment}) {
    this.selected = segment === this.selected ? null : segment
    this.emit('iconEditChanged', {})
  }

  // une commande du tableau : ses valeurs, absolue/relative, dupliquée (la copie est choisie), supprimée
  iconEditSegmentDispatched ({index, values}) { this.#changed(this.draft.apply(segmentEdits.values(index, values))) }
  iconEditToggleDispatched ({index}) { this.#changed(this.draft.apply(segmentEdits.toggle(index))) }
  iconEditDuplicateDispatched ({index}) {
    if (this.draft.apply(segmentEdits.duplicate(index))) { this.selected = index + 1 }
    this.#changed(true)
  }

  iconEditDeleteDispatched ({index}) {
    if (this.draft.apply(segmentEdits.remove(index))) {
      if (this.selected === index) { this.selected = null } else if (this.selected > index) { this.selected-- }
    }
    this.#changed(true)
  }

  iconEditInsertDispatched ({index, command}) {
    if (this.draft.apply(segmentEdits.insert(index, command))) { this.selected = index + 1 }
    this.#changed(true)
  }

  // une forme : cachée/affichée sur le dessin, en texte/en table, repliée/dépliée dans la table
  iconEditShapeDispatched ({shape, state}) {
    const set = {hidden: this.hidden, text: this.textShapes, folded: this.folded}[state]
    if (set === undefined) { return }
    if (set.has(shape)) { set.delete(shape) } else { set.add(shape) }
    this.#saveShapes()
    this.emit('iconEditChanged', {})
  }

  // une forme entière : monter, descendre, supprimer, ajouter une forme après, inverser le sens du tracé ; l'état
  // d'affichage des formes (cachée, texte, repliée) suit leur nouvelle place
  iconEditShapeActionDispatched ({shape, action}) {
    const edit = {
      up: shapeEdits.move(shape, -1),
      down: shapeEdits.move(shape, 1),
      remove: shapeEdits.remove(shape),
      add: shapeEdits.add(shape),
      reverse: shapeEdits.reverse(shape),
      rotate: shapeEdits.transform(shape, segments => rotatePath(segments)),
      flipx: shapeEdits.transform(shape, segments => flipPath(segments, 'x')),
      flipy: shapeEdits.transform(shape, segments => flipPath(segments, 'y'))
    }[action]
    if (edit === undefined || !this.draft.apply(edit)) { return }
    const place = {
      up: (k) => k === shape ? shape - 1 : k === shape - 1 ? shape : k,
      down: (k) => k === shape ? shape + 1 : k === shape + 1 ? shape : k,
      remove: (k) => k === shape ? null : k > shape ? k - 1 : k,
      add: (k) => k > shape ? k + 1 : k,
      reverse: (k) => k,
      rotate: (k) => k,
      flipx: (k) => k,
      flipy: (k) => k
    }[action]
    for (const set of [this.hidden, this.textShapes, this.folded]) {
      const moved = [...set].map(place).filter(k => k !== null)
      set.clear()
      moved.forEach(k => set.add(k))
    }
    this.selected = null
    if (action === 'add') {
      // la nouvelle forme : son M choisi (le curseur va dans son premier champ)
      const {segments} = parsePath(this.draft.d)
      this.selected = shapeRanges(segments)[shape + 1]?.start ?? null
      this.textShapes.delete(shape + 1)
      this.folded.delete(shape + 1)
    }
    this.#changed(true)
  }

  iconEditShapeTextDispatched ({shape, value}) {
    this.#changed(this.draft.apply(segmentEdits.shape(shape, `${value ?? ''}`)))
  }

  // tout le chemin en absolu, ou en relatif sauf les déplacements, qui restent M (une forme de l'iconset commence par M)
  iconEditAllDispatched ({relative}) {
    this.#changed(this.draft.apply(segments => {
      if (!relative) { return toAbsolute(segments) }
      const moves = []
      const others = []
      segments.forEach(({command}, index) => (command.toLowerCase() === 'm' ? moves : others).push(index))
      return toAbsolute(toRelative(segments, others), moves)
    }))
  }
}

// créé au premier affichage de l'éditeur
let iconEditController = null
const iconEdit = () => {
  iconEditController ??= new IconEditController()
  return iconEditController
}

css(`
view-icons-edit-drawing { display: grid; justify-items: center; gap: var(--spacing-1); }
view-icons-edit-drawing > svg {
  width: 492px; height: 492px; border: 3px solid oklch(50% .2 275); fill: currentColor; pointer-events: none;
}
/* seuls les points réagissent à la souris */
view-icons-edit-drawing [name="points"] [data-segment] { pointer-events: all; cursor: pointer; }
view-icons-edit-drawing [name="points"] circle[data-segment]:hover { stroke: currentColor; stroke-width: .06;
}
view-icons-edit-drawing > [name="name"] { font-family: var(--rc-font-mono, monospace); }
view-icons-edit-drawing > [name="sizes"] { display: flex; align-items: end; gap: var(--spacing-3); }
view-icons-edit-drawing > [name="sizes"] svg { fill: currentColor; }

/* les groupes d'actions côte à côte, autant de colonnes égales que la largeur le permet */
view-icons-edit-tools { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: var(--spacing-2); align-items: stretch; }
view-icons-edit-tools fieldset { min-width: 0; align-content: start; }
view-icons-edit-tools fieldset {
  display: flex; flex-wrap: wrap; align-items: center; gap: var(--spacing-1);
  border: 1px solid var(--rc-border); border-radius: var(--radius-md, 6px); padding: var(--spacing-1) var(--spacing-2) var(--spacing-2);
}
view-icons-edit-tools legend { padding: 0 var(--spacing-1); font-size: .8rem; color: var(--rc-text-muted); }
/* les quatre flèches autour du pas, comme sur un clavier */
view-icons-edit-tools [name="arrows"] {
  display: grid; grid-template-columns: auto 4rem auto; align-items: center; justify-items: center; gap: 2px;
  flex-basis: 100%; justify-content: center; margin-bottom: var(--spacing-1);
  grid-template-areas: ". up ." "left step right" ". down .";
}
view-icons-edit-tools [name="arrows"] > [icon="caretup"] { grid-area: up; }
view-icons-edit-tools [name="arrows"] > [icon="caretleft"] { grid-area: left; }
view-icons-edit-tools [name="arrows"] > rc-input { grid-area: step; width: 100%; }
view-icons-edit-tools [name="arrows"] > rc-input input { text-align: center; }
view-icons-edit-tools [name="arrows"] > [icon="caretright"] { grid-area: right; }
view-icons-edit-tools [name="arrows"] > [icon="caretdown"] { grid-area: down; }
view-icons-edit-tools rc-input { width: 5rem; }
view-icons-edit-tools rc-select { width: 7rem; }

view-icons-edit-text { display: grid; gap: var(--spacing-2); align-content: start; }
view-icons-edit-text label { display: grid; gap: var(--spacing-0\\.5, 2px); font-size: .85rem; color: var(--rc-text-muted); }
view-icons-edit-text rc-textarea { font-family: var(--rc-font-mono, monospace); }
view-icons-edit-text [name="error"] { color: var(--rc-danger, oklch(55% .2 25)); font-size: .9rem; min-height: 1.3em; }
view-icons-edit-text [name="infos"] { color: var(--rc-text-muted); font-size: .85rem; }

view-icons-edit-issues { display: grid; gap: var(--spacing-1); }
view-icons-edit-issues > [name="summary"] { font-size: .9rem; }
view-icons-edit-issues > [name="summary"].ok { color: var(--rc-success, oklch(55% .15 150)); }
view-icons-edit-issues ul { list-style: none; margin: 0; padding: 0; max-height: 18rem; overflow-y: auto; }
view-icons-edit-issues li {
  display: grid; grid-template-columns: 1.2rem 12rem 1fr; gap: var(--spacing-2); align-items: center;
  padding: 2px var(--spacing-1); border-radius: 4px; font-size: .85rem;
}
view-icons-edit-issues li[data-segment] { cursor: pointer; }
view-icons-edit-issues li[data-segment]:hover { background: color-mix(in oklch, var(--rc-text) 10%, transparent); }
view-icons-edit-issues li.selected { background: color-mix(in oklch, red 15%, transparent); }
view-icons-edit-issues li.error > rc-icon { color: var(--rc-danger, oklch(55% .2 25)); }
view-icons-edit-issues li.warning > rc-icon { color: light-dark(oklch(65% .17 60), oklch(78% .15 70)); }
view-icons-edit-issues li > span:nth-of-type(1) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
view-icons-edit-issues li code { font-family: var(--rc-font-mono, monospace); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
`, {name: 'view-icons-edit'})

/**
 * Le dessin de la copie de travail de l'éditeur d'icône, en grand (grille si l'item `view-icon-edit-grid` vaut
 * `yes`), avec son nom et l'icône à ses tailles réelles (24 et 48 px).
 *
 * ```html
 * <view-icons-edit-drawing></view-icons-edit-drawing>
 * ```
 *
 * @item {in} view-icon-edit-grid - `yes` : la grille.
 * @item {in} view-icon-display-points - `on` : les points de chaque commande (voir `pointsHtml`) ; le survol d'un point
 *   donne ses coordonnées et sa commande, un clic choisit la commande.
 * @listens iconEditChanged - La copie de travail a changé.
 */
export class ViewIconsEditDrawing extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path></path><g></g><g name="points"></g><g name="selected"></g></svg>
      <span name="name"></span>
      <div name="sizes" title="Tailles réelles">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path></path></svg>
        <svg viewBox="0 0 24 24" width="48" height="48" aria-hidden="true"><path></path></svg>
      </div>`)
    this.elPaths = [...this.element.querySelectorAll('path')]
    this.elGrid = this.element.querySelector('g')
    this.elSelected = this.element.querySelector('[name="selected"]')
    this.elPoints = this.element.querySelector('[name="points"]')
    this.elName = this.element.querySelector('[name="name"]')
    this.observeItems([GRID_ITEM, POINTS_ITEM])
    this.observeDom(this.elPoints, 'click', 'pointClicked')
    this.listen('iconEditChanged')
    this.iconEditChangedDispatched()
  }

  itemsChanged (items) {
    this.elGrid.innerHTML = items[GRID_ITEM] === 'yes' ? viewIconsGridHtml : ''
    this.points = items[POINTS_ITEM] === 'on'
    this.iconEditChangedDispatched()
  }

  pointClicked (e) {
    const segment = e.target.closest('[data-segment]')?.dataset.segment
    if (segment !== undefined) { this.emit('iconEditSelect', {segment: Number(segment)}) }
  }

  iconEditChangedDispatched () {
    if (this.elPaths === undefined) { return }
    const {name, d} = iconEdit().draft
    // un chemin avec une erreur : dessiné jusqu'à l'erreur, comme le ferait le navigateur, mais sans erreur en console
    const {segments, errors} = parsePath(d)
    const hidden = iconEdit().hidden
    const drawn = errors.length === 0 && hidden.size === 0 ? d : serializePath(visibleSegments(segments, errors.length === 0 ? hidden : new Set()))
    for (const path of this.elPaths) { path.setAttribute('d', drawn) }
    this.elName.textContent = name || '(sans nom)'
    this.elSelected.innerHTML = selectedHtml(segments, iconEdit().selected)
    // les points des formes cachées ne sont pas montrés
    const shown = new Set()
    shapeRanges(segments).forEach(({start, end}, shape) => {
      if (!hidden.has(shape)) { for (let i = start; i <= end; i++) { shown.add(i) } }
    })
    this.elPoints.innerHTML = this.points ? pointsHtml(segments, shown) : ''
  }
}
WComponent.define('view-icons-edit-drawing', ViewIconsEditDrawing)

// la commande choisie, par-dessus le dessin : son tracé en rouge, son point de départ en vert, son point d'arrivée en
// rouge
const selectedHtml = (segments, index) => {
  if (index === null || segments[index] === undefined) { return '' }
  const {start, end} = pathPoints(segments)[index]
  const [segment] = toAbsolute(segments, index).slice(index, index + 1)
  const command = segment.command === 'Z' ? `L${end.x} ${end.y}` : serializePath([segment])
  return `<path d="M${start.x} ${start.y}${command}" fill="none" stroke="red" stroke-width=".25" stroke-linecap="round"></path>` +
    `<circle cx="${start.x}" cy="${start.y}" r=".45" fill="limegreen"></circle>` +
    `<circle cx="${end.x}" cy="${end.y}" r=".35" fill="red"></circle>`
}

// les points des commandes, colorés : départ d'une forme (M) en vert, fin d'une ligne en bleu, fin d'un arc en
// orange et son centre en croix violette, points de contrôle des courbes en gris
const POINT_COLORS = {m: 'limegreen', l: 'dodgerblue', h: 'dodgerblue', v: 'dodgerblue', a: 'darkorange'}
// le survol d'un point donne ses coordonnées (deux décimales) et sa commande ; un clic choisit la commande
const pointsHtml = (segments, shown) => pathPoints(segments).map(({end, controls, center}, index) => {
  const lower = segments[index].command.toLowerCase()
  if (lower === 'z' || !shown.has(index)) { return '' }
  const command = `n° ${index + 1} ${escapeHtml(serializePath([segments[index]]))}`
  const point = (p, label) => `<title>${formatPoint(p)} — ${label}, ${command}</title>`
  let html = `<circle data-segment="${index}" cx="${end.x}" cy="${end.y}" r=".22" fill="${POINT_COLORS[lower] ?? 'gray'}">` +
    `${point(end, lower === 'm' ? 'départ' : 'arrivée')}</circle>`
  for (const p of controls) {
    html += `<circle data-segment="${index}" cx="${p.x}" cy="${p.y}" r=".15" fill="gray">${point(p, 'contrôle')}</circle>`
  }
  if (center !== undefined) {
    const {x, y} = center
    html += `<g data-segment="${index}"><path d="M${x - 0.25} ${y - 0.25}l.5 .5m0-.5l-.5 .5" stroke="darkviolet" stroke-width=".08"></path>` +
      `<circle cx="${x}" cy="${y}" r=".25" fill="transparent">${point(center, 'centre de l\'arc')}</circle></g>`
  }
  return html
}).join('')

const toolButton = (icon, title, event, param) =>
  `<rc-icon-button icon="${icon}" size="26" title="${escapeHtml(title)}" data-event="${event}"` +
  `${param === undefined ? '' : ` data-param='${JSON.stringify(param)}'`}></rc-icon-button>`

/**
 * Les commandes de l'éditeur d'icône, par groupes : remplir la copie de travail (l'icône choisie dans la liste, la
 * sauvegarde), annuler et refaire, déplacer (le pas : item `view-icon-edit-step`), tourner et mirer, mettre à
 * l'échelle (facteur et centre) — l'icône entière ; une forme se transforme depuis son en-tête dans la table —,
 * nettoyer (arrondir, compacter, écrire en clair, nettoyer), écrire (copier, tout en absolu ou en relatif). Les transformations sont inactives quand le
 * chemin a une erreur.
 *
 * ```html
 * <view-icons-edit-tools></view-icons-edit-tools>
 * ```
 *
 * @item {in} view-icon-magnify - L'icône choisie dans la liste (le bouton « Copier »).
 * @item {in/out} view-icon-edit-step - Le pas des déplacements.
 * @listens iconEditChanged - La copie de travail a changé.
 */
export class ViewIconsEditTools extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <fieldset name="sources"><legend>Copie de travail</legend>
        <rc-text-button name="copy" data-event="iconEditCopy" title="Remplace la copie de travail par l'icône choisie dans la liste"></rc-text-button>
        <rc-text-button data-event="iconEditSave" title="Sauvegarde la copie de travail dans la configuration">Sauvegarder</rc-text-button>
        <rc-text-button data-event="iconEditRestore" title="Remplace la copie de travail par celle sauvegardée">Restaurer</rc-text-button>
        ${toolButton('undo', 'Annuler (Ctrl+Z)', 'iconEditUndo')}
        ${toolButton('redo', 'Refaire (Ctrl+Y ou Ctrl+Maj+Z)', 'iconEditRedo')}
      </fieldset>
      <fieldset name="moves" class="transform"><legend>Déplacer, tourner</legend>
        <div name="arrows">
          ${toolButton('caretup', 'Vers le haut, d\'un pas', 'iconEditMove', {dx: 0, dy: -1})}
          ${toolButton('caretleft', 'Vers la gauche, d\'un pas', 'iconEditMove', {dx: -1, dy: 0})}
          ${toolButton('caretright', 'Vers la droite, d\'un pas', 'iconEditMove', {dx: 1, dy: 0})}
          ${toolButton('caretdown', 'Vers le bas, d\'un pas', 'iconEditMove', {dx: 0, dy: 1})}
          <rc-input data-item="${STEP_ITEM}" check="float" min="0.01" commit="change" placeholder="1" title="Le pas des déplacements"></rc-input>
        </div>
        ${toolButton('rotate', 'Tourne d\'un quart de tour vers la droite', 'iconEditRotate')}
        ${toolButton('flipv', 'Miroir : la gauche passe à droite', 'iconEditFlip', {axis: 'x'})}
        ${toolButton('fliph', 'Miroir : le haut passe en bas', 'iconEditFlip', {axis: 'y'})}
      </fieldset>
      <fieldset name="scale" class="transform"><legend>Mettre à l'échelle</legend>
        <rc-input name="factor" check="float" min="0.01" value="0.5" title="Le facteur (0.5 : moitié de la taille)"></rc-input>
        <rc-select name="center" options="Centre#center|Origine#origin" title="Le point fixe : le centre (12, 12) ou l'origine (0, 0)"></rc-select>
        <rc-icon-button name="apply-scale" icon="scale" size="26" title="Met à l'échelle"></rc-icon-button>
      </fieldset>
      <fieldset name="cleaning" class="transform"><legend>Nettoyage</legend>
        ${toolButton('twodecimals', 'Arrondit les nombres à deux décimales', 'iconEditRound')}
        ${toolButton('compress', 'Écriture compacte (.28 au lieu de 0.28)', 'iconEditWrite', {compact: true})}
        ${toolButton('expandwide', 'Écriture en clair (0.28 au lieu de .28)', 'iconEditWrite', {compact: false})}
        ${toolButton('broom', 'Nettoie : formes commencées par M, autres commandes relatives, h et v quand c\'est possible, commandes inutiles supprimées, h (ou v) successifs fusionnés', 'iconEditClean')}
      </fieldset>
      <fieldset name="writing" class="transform"><legend>Écriture</legend>
        ${toolButton('copy', 'Copie le chemin dans le presse-papiers', 'iconEditCopyPath')}
        ${toolButton('chevroncode', 'Copie la ligne pour iconset.mjs (nom et chemin) dans le presse-papiers', 'iconEditCopyLine')}
        <rc-text-button data-event="iconEditAll" data-param='{"relative":false}' title="Toutes les commandes en absolu (majuscules)">ABS</rc-text-button>
        <rc-text-button data-event="iconEditAll" data-param='{"relative":true}' title="Toutes les commandes en relatif (minuscules), sauf les M qui commencent les formes">REL</rc-text-button>
      </fieldset>`)
    this.elCopy = this.element.querySelector('[name="copy"]')
    this.elUndo = this.element.querySelector('[icon="undo"]')
    this.elRedo = this.element.querySelector('[icon="redo"]')
    this.elTransforms = [...this.element.querySelectorAll('.transform rc-icon-button, .transform rc-text-button')]
    this.elFactor = this.element.querySelector('[name="factor"]')
    this.elCenter = this.element.querySelector('[name="center"]')
    this.elCenter._component.value = 'center'
    this.observeDom(this.element.querySelector('[name="apply-scale"]'), 'click', 'scaleClicked')
    this.observeItems([MAGNIFY_ITEM])
    this.listen('iconEditChanged')
    this.iconEditChangedDispatched()
  }

  // le libellé par l'attribut 'label' (remplacer le texte détruirait le <button> de rc-text-button)
  itemsChanged (items) {
    this.elCopy.setAttribute('label', `Copier « ${items[MAGNIFY_ITEM] || DEFAULT_ICON} »`)
  }

  scaleClicked () {
    const value = this.elFactor._component.value // null quand le champ est invalide
    const factor = Number(value)
    if (value !== null && factor > 0) {
      this.emit('iconEditScale', {factor, center: this.elCenter._component.value ?? 'center'})
    }
  }

  iconEditChangedDispatched () {
    const draft = iconEdit().draft
    this.elUndo.toggleAttribute('disabled', !draft.canUndo)
    this.elRedo.toggleAttribute('disabled', !draft.canRedo)
    const broken = draft.errors.length > 0
    for (const button of this.elTransforms) {
      if (button.getAttribute('icon') !== 'copy') { button.toggleAttribute('disabled', broken) }
    }
  }
}
WComponent.define('view-icons-edit-tools', ViewIconsEditTools)

/**
 * Le nom et le chemin de la copie de travail, modifiables : le dessin suit la saisie ; l'erreur de lecture du chemin
 * s'affiche dessous. Coller dans le champ (le navigateur) ajoute un morceau copié d'une autre icône.
 *
 * ```html
 * <view-icons-edit-text></view-icons-edit-text>
 * ```
 *
 * @listens iconEditChanged - La copie de travail a changé.
 * @fires iconEditName - Le nom saisi.
 * @fires iconEditPath - Le chemin saisi.
 */
export class ViewIconsEditText extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <label>Nom<rc-input name="name" commit="change" pattern="[a-z]+" data-event="iconEditName" placeholder="lettres minuscules"></rc-input></label>
      <label>Chemin (attribut d)<rc-textarea name="d" rows="4" max-rows="16" data-event="iconEditPath" spellcheck="false"></rc-textarea></label>
      <div name="error" role="status"></div>
      <div name="infos"></div>`)
    this.elName = this.element.querySelector('[name="name"]')
    this.elPath = this.element.querySelector('[name="d"]')
    this.elError = this.element.querySelector('[name="error"]')
    this.elInfos = this.element.querySelector('[name="infos"]')
    this.listen('iconEditChanged')
    this.iconEditChangedDispatched()
  }

  iconEditChangedDispatched () {
    const draft = iconEdit().draft
    // pendant la frappe, le champ a déjà la bonne valeur : il n'est pas réécrit (le curseur reste en place)
    const path = this.elPath._component
    const name = this.elName._component
    if (path.elField.value !== draft.d) { path.value = draft.d }
    if (name.elField.value !== draft.name) { name.value = draft.name }
    const [error] = draft.errors
    this.elError.textContent = error === undefined ? '' : `Erreur : ${pathErrorText(error, draft.d)}`
    const {segments} = parsePath(draft.d)
    this.elInfos.textContent = `${draft.d.length} caractères, ${segments.length} commandes` +
      (iconset[draft.name] === undefined ? ' — nouvelle icône' : '')
  }
}
WComponent.define('view-icons-edit-text', ViewIconsEditText)

/**
 * Les écarts de la copie de travail aux règles de l'iconset (`checkIconsetPath` de Ricochet), en français : erreurs
 * puis avertissements (consignes), chacun avec le numéro et le texte de la commande en cause. Un clic sur une ligne
 * choisit la commande, mise en évidence sur le dessin ; un second clic la libère. L'erreur de lecture du chemin est
 * affichée sous le champ du chemin, pas ici.
 *
 * ```html
 * <view-icons-edit-issues></view-icons-edit-issues>
 * ```
 *
 * @listens iconEditChanged - La copie de travail a changé.
 * @fires iconEditSelect - `{segment}` : la commande choisie.
 */
export class ViewIconsEditIssues extends WComponent {
  attach () {
    this.innerHTML('<div name="summary"></div><ul></ul>')
    this.elSummary = this.element.querySelector('[name="summary"]')
    this.elList = this.element.querySelector('ul')
    this.observeDom(this.elList, 'click', 'clicked')
    this.listen('iconEditChanged')
    this.iconEditChangedDispatched()
  }

  clicked (e) {
    const segment = e.target.closest('li[data-segment]')?.dataset.segment
    if (segment !== undefined) { this.emit('iconEditSelect', {segment: Number(segment)}) }
  }

  iconEditChangedDispatched () {
    const {d} = iconEdit().draft
    const selected = iconEdit().selected
    const issues = checkIconsetPath(d).filter(issue => issue.code !== 'syntax')
    const {segments, errors} = parsePath(d)
    if (errors.length > 0) {
      this.elSummary.className = ''
      this.elSummary.textContent = 'Règles de l\'iconset : vérifiées une fois l\'erreur du chemin corrigée'
      this.elList.innerHTML = ''
      return
    }
    const count = (level) => issues.filter(issue => issue.level === level).length
    const errorCount = count('error')
    const warningCount = count('warning')
    this.elSummary.className = issues.length === 0 ? 'ok' : ''
    this.elSummary.textContent = issues.length === 0
      ? 'Conforme aux règles de l\'iconset'
      : `Règles de l'iconset : ${errorCount} erreur${errorCount > 1 ? 's' : ''}, ${warningCount} avertissement${warningCount > 1 ? 's' : ''}`
    // les erreurs d'abord, puis l'ordre du chemin
    issues.sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1) || (a.segment ?? -1) - (b.segment ?? -1))
    this.elList.innerHTML = issues.map(issue => {
      const has = issue.segment !== undefined
      const where = has ? `n° ${issue.segment + 1}` : 'tout le chemin'
      const command = has ? escapeHtml(serializePath([segments[issue.segment]])) : ''
      return `<li class="${issue.level}${has && issue.segment === selected ? ' selected' : ''}"` +
        `${has ? ` data-segment="${issue.segment}" title="Clic : met la commande en évidence sur le dessin"` : ''}>` +
        `<rc-icon icon="${issue.level === 'error' ? 'timescircle' : 'exclamationtriangle'}" size="16"></rc-icon>` +
        `<span>${where} <code>${command}</code></span>` +
        `<span>${escapeHtml(iconsetIssueText(issue))}</span></li>`
    }).join('')
  }
}
WComponent.define('view-icons-edit-issues', ViewIconsEditIssues)

// les noms des valeurs de chaque commande (infobulles du tableau)
const VALUE_NAMES = {
  m: ['x', 'y'],
  l: ['x', 'y'],
  t: ['x', 'y'],
  h: ['x'],
  v: ['y'],
  c: ['x1', 'y1', 'x2', 'y2', 'x', 'y'],
  s: ['x2', 'y2', 'x', 'y'],
  q: ['x1', 'y1', 'x', 'y'],
  a: ['rayon x', 'rayon y', 'rotation', 'grand arc (0/1)', 'sens horaire (0/1)', 'x', 'y'],
  z: []
}
const COMMAND_NAMES = {m: 'déplacement', l: 'ligne', h: 'horizontale', v: 'verticale', c: 'courbe', s: 'courbe', q: 'courbe', t: 'courbe', a: 'arc', z: 'fermeture'}
// la hauteur du champ texte d'une forme : environ 80 caractères par ligne (field-sizing la remplace s'il est connu)
const textRows = (text) => Math.max(1, text.split('\n').reduce((rows, line) => rows + Math.ceil((line.length || 1) / 80), 0))
const FIT_MARGIN = 16 // la marge sous la table des commandes (px)
const FIT_MIN = 160 // sa hauteur minimale (px)
const formatPoint = ({x, y}) => `${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`

css(`
view-icons-edit-commands { display: block; }
view-icons-edit-commands > [name="empty"] { color: var(--rc-text-muted); font-size: .9rem; }
view-icons-edit-commands > [name="scroll"] { overflow: auto; overscroll-behavior: contain; }
view-icons-edit-commands table { border-collapse: collapse; font-size: .85rem; }
view-icons-edit-commands thead th { position: sticky; top: 0; z-index: 1; background: var(--rc-surface, Canvas); }
view-icons-edit-commands th { text-align: left; font-weight: normal; color: var(--rc-text-muted); padding: 2px var(--spacing-2); }
view-icons-edit-commands td { padding: 1px var(--spacing-1.5, 6px); white-space: nowrap; }
view-icons-edit-commands tr.shape td {
  padding-top: 2px; padding-bottom: 2px; border-top: 2px solid var(--rc-border);
  background: color-mix(in oklch, var(--rc-selected, oklch(55% .15 250)) 12%, transparent);
}
view-icons-edit-commands tr.shape > td > div { display: flex; align-items: center; gap: var(--spacing-1); font-weight: 600; }
view-icons-edit-commands tr.shape .spacer { flex: 1; }
view-icons-edit-commands tr.shape small { font-weight: normal; color: var(--rc-text-muted); }
view-icons-edit-commands tr.shape.masked > td > div > span { opacity: .5; text-decoration: line-through; }
view-icons-edit-commands tbody tr.shape { cursor: default; }
view-icons-edit-commands tbody tr.shape:hover { background: none; }
view-icons-edit-commands textarea[name="shape-text"] {
  width: 100%; box-sizing: border-box; resize: none; field-sizing: content; min-height: 1.6em; overflow: hidden;
  font: inherit; font-family: var(--rc-font-mono, monospace); padding: 2px 4px;
  border: 1px solid var(--rc-border); border-radius: 4px; background: var(--rc-surface, Canvas); color: inherit;
}
view-icons-edit-commands textarea[name="shape-text"]:invalid { border-color: var(--rc-danger, red); }
view-icons-edit-commands tbody tr { cursor: pointer; }
view-icons-edit-commands tbody tr:hover { background: color-mix(in oklch, var(--rc-text) 8%, transparent); }
view-icons-edit-commands tbody tr.selected { background: color-mix(in oklch, red 14%, transparent); }
view-icons-edit-commands button[name="toggle"] {
  font-family: var(--rc-font-mono, monospace); font-weight: bold; width: 1.8rem; cursor: pointer;
  border: 1px solid var(--rc-border); border-radius: 4px; background: transparent; color: inherit;
}
view-icons-edit-commands input {
  width: 3rem; font: inherit; font-family: var(--rc-font-mono, monospace); padding: 1px 4px; margin-right: 2px;
  border: 1px solid var(--rc-border); border-radius: 4px; background: var(--rc-surface, Canvas); color: inherit;
}
view-icons-edit-commands input.flag { width: 2rem; text-align: center; }
view-icons-edit-commands input:invalid { border-color: var(--rc-danger, red); }
view-icons-edit-commands td.points { font-family: var(--rc-font-mono, monospace); color: var(--rc-text-muted); }
`, {name: 'view-icons-edit-commands'})

/**
 * Le tableau des commandes de la copie de travail, forme par forme. L'en-tête d'une forme la monte ou la descend,
 * la tourne d'un quart de tour ou la retourne en miroir (autour du centre de l'icône), inverse son sens de tracé, ajoute une nouvelle forme juste après (le curseur va dans son M), la supprime, la replie
 * ou la déplie,
 * la cache ou l'affiche sur le dessin (sans la supprimer), et l'édite en table ou en texte (une zone de texte à hauteur
 * automatique avec le chemin de la forme, validée par `Enter` ou en quittant le champ, `Maj+Enter` va à la ligne ; un
 * texte illisible est signalé et ne change rien). En table,
 * une ligne par commande :
 * le numéro, la lettre (un clic passe la commande d'absolue à relative et inversement, sans changer le dessin), ses
 * valeurs modifiables (validées par `Enter` ou en quittant le champ), son point d'arrivée en absolu (pour placer les
 * suivantes), et trois boutons : insérer une commande juste après (menu `view-icons-edit-insert` : la commande au
 * choix), dupliquer (la copie est insérée juste après) et supprimer. La table défile dans sa
 * zone, calée sur le bas de la fenêtre (recalée quand la fenêtre ou la largeur de la vue change, ou qu'un panneau
 * s'ouvre : `iconEditLayout`). Un clic sur une ligne choisit
 * la commande (mise en évidence sur le dessin), un second la libère. Vide tant que le chemin a une erreur de lecture.
 *
 * ```html
 * <view-icons-edit-commands></view-icons-edit-commands>
 * ```
 *
 * @listens iconEditChanged - La copie de travail a changé.
 * @fires iconEditSelect - `{segment}` : la commande choisie.
 * @fires iconEditSegment - `{index, values}` : les valeurs modifiées.
 * @fires iconEditToggle, iconEditDuplicate, iconEditDelete - `{index}`.
 * @fires iconEditShape - `{shape, state}` : une bascule de l'en-tête d'une forme.
 * @fires iconEditShapeText - `{shape, value}` : le texte d'une forme.
 */
export class ViewIconsEditCommands extends WComponent {
  attach () {
    this.observeDom(this.element, 'click', 'clicked')
    this.observeDom(this.element, 'change', 'changed')
    this.observeDom(this.element, 'keydown', 'keyPressed')
    this.observeDom(this.element, 'input', 'typed')
    this.observeDom(window, 'resize', 'fit')
    // la largeur de la vue change aussi sans la fenêtre (les modules de droite affichés ou cachés) : le texte du premier
    // panneau se replie autrement et la table commence plus haut ou plus bas
    this.resizeObserver = new ResizeObserver(() => this.fit())
    this.resizeObserver.observe(this.element)
    const panel = this.element.closest('[name="right"]')?.querySelector('details[name="text"]')
    if (panel) { this.resizeObserver.observe(panel) }
    this.listen('iconEditChanged')
    this.listen('iconEditLayout')
    this.listen('iconEditInsert')
    this.listen('iconEditShapeAction')
    this.iconEditChangedDispatched()
  }

  detach () { this.resizeObserver.disconnect() }

  iconEditLayoutDispatched () { this.fit() }

  // une forme ajoutée : le curseur dans le premier champ de son M (la commande choisie), une fois la table redessinée
  iconEditShapeActionDispatched ({action}) {
    if (action !== 'add') { return }
    requestAnimationFrame(() => this.element.querySelector('tr.selected input')?.focus())
  }

  // une commande insérée : le curseur dans son premier champ, une fois la table redessinée
  iconEditInsertDispatched ({index}) {
    requestAnimationFrame(() => this.element.querySelector(`tr[data-index="${index + 1}"] input`)?.focus())
  }

  // la table défile dans sa zone, dont le bas est celui de la fenêtre (la page en haut), avec une marge
  fit () {
    const scroll = this.element.querySelector('[name="scroll"]')
    if (scroll === null || scroll.offsetParent === null) { return }
    const top = scroll.getBoundingClientRect().top + window.scrollY
    const height = `${Math.max(window.innerHeight - top - FIT_MARGIN, FIT_MIN)}px`
    if (scroll.style.maxHeight !== height) { scroll.style.maxHeight = height } // pas de boucle avec ResizeObserver
  }

  clicked (e) {
    if (e.target.closest('rc-dropdown') !== null) { return } // le menu d'insertion agit seul
    // l'en-tête d'une forme : ses trois bascules
    const head = e.target.closest('tr[data-shape]')
    if (head !== null) {
      const state = e.target.closest('rc-icon-button')?.dataset.state
      const shape = Number(head.dataset.shape)
      if (state !== undefined) { this.emit('iconEditShape', {shape, state}) }
      const action = e.target.closest('rc-icon-button')?.dataset.action
      if (action !== undefined) { this.emit('iconEditShapeAction', {shape, action}) }
      return
    }
    const row = e.target.closest('tr[data-index]')
    if (row === null) { return }
    const index = Number(row.dataset.index)
    const action = e.target.closest('[name="toggle"], rc-icon-button')
    if (action?.getAttribute('name') === 'toggle') {
      this.emit('iconEditToggle', {index})
    } else if (action !== null) {
      this.emit(action.getAttribute('icon') === 'trash' ? 'iconEditDelete' : 'iconEditDuplicate', {index})
    } else if (e.target.closest('input') === null) {
      this.emit('iconEditSelect', {segment: index})
    }
  }

  // une valeur modifiée : toutes celles de la ligne, si elles sont des nombres (sinon la ligne est redessinée) ; le
  // texte d'une forme : relu, il la remplace (sinon il est signalé)
  changed (e) {
    const text = e.target.closest('[name="shape-text"]')
    if (text !== null) {
      const shape = Number(text.dataset.shape)
      if (parsePath(text.value).errors.length > 0 || text.value.trim() === '') {
        text.setCustomValidity('chemin illisible')
        text.title = 'Chemin illisible : la forme n\'est pas modifiée'
        return
      }
      this.emit('iconEditShapeText', {shape, value: text.value})
      return
    }
    const row = e.target.closest('tr[data-index]')
    if (row === null) { return }
    const inputs = [...row.querySelectorAll('input')]
    const values = inputs.map(input => input.value.trim() === '' ? NaN : Number(input.value))
    const flagsOk = inputs.every((input, k) => !input.classList.contains('flag') || values[k] === 0 || values[k] === 1)
    if (values.every(Number.isFinite) && flagsOk) {
      this.focus = {index: Number(row.dataset.index), k: inputs.indexOf(e.target)}
      this.emit('iconEditSegment', {index: Number(row.dataset.index), values})
    } else {
      this.iconEditChangedDispatched()
    }
  }

  // le texte d'une forme : Enter le valide (en quittant le champ), Maj+Enter va à la ligne
  keyPressed (e) {
    if (e.key !== 'Enter' || e.shiftKey || e.target.getAttribute('name') !== 'shape-text') { return }
    e.preventDefault()
    e.target.blur()
  }

  // le texte d'une forme : la hauteur suit le texte
  typed (e) {
    if (e.target.getAttribute('name') !== 'shape-text') { return }
    e.target.rows = textRows(e.target.value)
    e.target.setCustomValidity('') // l'erreur signalée est revue à la validation
  }

  // une commande : n°, lettre, valeurs, arrivée, boutons
  #row (segments, points, index, selected) {
    const {command, values} = segments[index]
    const lower = command.toLowerCase()
    const relative = command === lower
    const names = VALUE_NAMES[lower]
    const inputs = values.map((value, k) => {
      const flag = lower === 'a' && (k === 3 || k === 4)
      return `<input${flag ? ' class="flag"' : ''} value="${Number(value.toFixed(6))}" title="${names[k]}${relative && !flag && k >= (lower === 'a' ? 5 : 0) ? ' (relatif)' : ''}"` +
        ` inputmode="decimal" pattern="${flag ? '[01]' : '-?[0-9]*[.]?[0-9]+'}" aria-label="${names[k]}">`
    }).join('')
    return `<tr data-index="${index}"${index === selected ? ' class="selected"' : ''}>` +
      `<td>${index + 1}</td>` +
      `<td><button name="toggle" title="${COMMAND_NAMES[lower]} ${relative ? 'relative' : 'absolue'} — clic : en ${relative ? 'absolu' : 'relatif'}">${command}</button></td>` +
      `<td>${inputs}</td>` +
      `<td class="points">${formatPoint(points[index].end)}</td>` +
      `<td><rc-dropdown flat icon="add" size="18" title="Insérer une commande juste après" content="view-icons-edit-insert" content-attr='index="${index}"'></rc-dropdown>` +
      '<rc-icon-button flat icon="copy" size="18" title="Dupliquer (la copie est insérée juste après)"></rc-icon-button>' +
      '<rc-icon-button flat icon="trash" size="18" title="Supprimer"></rc-icon-button></td></tr>'
  }

  // l'en-tête d'une forme : son numéro, ses commandes, et les bascules affichée/cachée, table/texte, dépliée/repliée
  #head (shape, {start, end}, controller, count) {
    const hidden = controller.hidden.has(shape)
    const text = controller.textShapes.has(shape)
    const folded = controller.folded.has(shape)
    const button = (state, icon, title) =>
      `<rc-icon-button flat icon="${icon}" size="18" data-state="${state}" title="${title}"></rc-icon-button>`
    const action = (name, icon, title) =>
      `<rc-icon-button flat icon="${icon}" size="18" data-action="${name}" title="${title}"></rc-icon-button>`
    // 'masked' et non 'hidden' : la classe globale .hidden de SweetHome cacherait l'en-tête
    return `<tr data-shape="${shape}" class="shape${hidden ? ' masked' : ''}"><td colspan="5"><div>` +
      button('folded', folded ? 'chevronright' : 'chevrondown', folded ? 'Déplier la forme' : 'Replier la forme') +
      `<span>Forme ${shape + 1} <small>(n° ${start + 1} à ${end + 1})</small></span>` +
      button('hidden', hidden ? 'eyeslash' : 'eye', hidden ? 'Forme cachée sur le dessin — clic : l\'afficher' : 'Forme affichée — clic : la cacher sur le dessin') +
      button('text', text ? 'table' : 'textsize', text ? 'Éditer la forme en table' : 'Éditer la forme en texte') +
      '<span class="spacer"></span>' +
      (shape > 0 ? action('up', 'arrowlongup', 'Monter la forme') : '') +
      (shape < count - 1 ? action('down', 'arrowlongdown', 'Descendre la forme') : '') +
      action('rotate', 'rotate', 'Tourner la forme d\'un quart de tour vers la droite (autour du centre 12, 12)') +
      action('flipx', 'flipv', 'Miroir de la forme : la gauche passe à droite (autour de x = 12)') +
      action('flipy', 'fliph', 'Miroir de la forme : le haut passe en bas (autour de y = 12)') +
      action('reverse', 'sync', 'Inverser le sens du tracé (un trou se trace dans le sens contraire de son contour)') +
      action('add', 'plussquare', 'Ajouter une nouvelle forme juste après (M et z)') +
      action('remove', 'trash', 'Supprimer la forme') +
      '</div></td></tr>'
  }

  iconEditChangedDispatched () {
    const controller = iconEdit()
    const {d} = controller.draft
    const selected = controller.selected
    const {segments, errors} = parsePath(d)
    if (errors.length > 0 || segments.length === 0) {
      this.element.innerHTML = '<div name="empty">Le tableau des commandes s\'affiche quand le chemin se lit sans erreur.</div>'
      return
    }
    const points = pathPoints(segments)
    const ranges = shapeRanges(segments)
    const rows = ranges.map((range, shape) => {
      let html = this.#head(shape, range, controller, ranges.length)
      if (controller.folded.has(shape)) { return html }
      if (controller.textShapes.has(shape)) {
        const text = escapeHtml(serializePath(segments.slice(range.start, range.end + 1), {compact: isCompact(d)}))
        return html + `<tr><td colspan="5"><textarea name="shape-text" data-shape="${shape}" rows="${textRows(text)}" spellcheck="false"` +
          ` title="La forme en texte : validée par Enter ou en quittant le champ (Maj+Enter : à la ligne)">${text}</textarea></td></tr>`
      }
      for (let index = range.start; index <= range.end; index++) { html += this.#row(segments, points, index, selected) }
      return html
    }).join('')
    const scrollTop = this.element.querySelector('[name="scroll"]')?.scrollTop ?? 0
    this.element.innerHTML = /* html */ `<div name="scroll"><table>
      <thead><tr><th>n°</th><th>Cmd</th><th>Valeurs</th><th>Arrivée</th><th></th></tr></thead>
      <tbody>${rows}</tbody></table></div>`
    const scroll = this.element.querySelector('[name="scroll"]')
    this.fit()
    scroll.scrollTop = scrollTop // la position dans la table est gardée
    // après une modification, le curseur revient dans le champ suivant de la même ligne (le premier après insertion)
    if (this.focus !== undefined) {
      const inputs = this.element.querySelectorAll(`tr[data-index="${this.focus.index}"] input`)
      inputs[Math.min(this.focus.k + 1, inputs.length - 1)]?.focus()
      this.focus = undefined
    }
  }
}
WComponent.define('view-icons-edit-commands', ViewIconsEditCommands)

// le menu d'insertion : les commandes de l'iconset en relatif, en absolu, une nouvelle forme et la fermeture
const INSERT_COMMANDS = [
  ['l', 'ligne relative'], ['h', 'horizontale relative'], ['v', 'verticale relative'], ['a', 'arc relatif'],
  ['L', 'ligne absolue'], ['H', 'horizontale absolue'], ['V', 'verticale absolue'], ['A', 'arc absolu'],
  ['M', 'nouvelle forme (déplacement absolu)'], ['z', 'fermeture de la forme']
]

css(`
view-icons-edit-insert { display: grid; grid-template-columns: repeat(4, auto); gap: 2px; padding: var(--spacing-1); }
view-icons-edit-insert > rc-text-button { font-family: var(--rc-font-mono, monospace); }
view-icons-edit-insert > p { grid-column: 1 / -1; margin: 0 0 var(--spacing-1); font-size: .8rem; color: var(--rc-text-muted); }
`, {name: 'view-icons-edit-insert'})

/**
 * Le menu d'insertion d'une commande, ouvert par le bouton « + » d'une ligne de la table : une commande au choix
 * (`l`, `h`, `v`, `a` relatives, `L`, `H`, `V`, `A` absolues, `M`, `z`), insérée juste après la ligne, sans effet sur
 * le dessin tant qu'elle n'est pas modifiée (longueur nulle, ou point courant).
 *
 * ```html
 * <rc-dropdown icon="add" content="view-icons-edit-insert" content-attr='index="3"'></rc-dropdown>
 * ```
 *
 * @attr {number} index - La ligne après laquelle insérer.
 * @fires iconEditInsert - `{index, command}`.
 */
export class ViewIconsEditInsert extends WComponent {
  attach () {
    const index = Number(this.element.getAttribute('index'))
    this.innerHTML('<p>Insérer après la commande n° ' + (index + 1) + '</p>' + INSERT_COMMANDS.map(([command, title]) =>
      `<rc-text-button data-event="iconEditInsert" data-param='${JSON.stringify({index, command})}' data-close` +
      ` title="${title}">${command}</rc-text-button>`).join(''))
  }
}
WComponent.define('view-icons-edit-insert', ViewIconsEditInsert)
