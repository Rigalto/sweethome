import {WComponent, css, escapeHtml, session, itemStore} from 'ricochet/ricochet.mjs'
import {theme, definedPalettes} from 'ricochet/ui/all.mjs'

const SESSION_NAME = 'mod-palette-attributes' // le jour ou la nuit de l'aperçu, choisi pour la durée de l'onglet
const STAGE_PALETTE = 'mod-palette-attributes-stage' // palette sans règle : le fond « page » reçoit ses nombres en style

// les éléments : la balise, les attributs fixes du résultat, le contenu du résultat et celui de l'aperçu
const ELEMENTS = {
  block: {label: 'Bloc', tag: 'div', content: '…', preview: '<b>Titre du bloc</b><br>Texte du bloc, <span class="pa-muted">aide</span>'},
  text: {label: 'Bouton texte', tag: 'rc-text-button', content: 'Texte'},
  icon: {label: 'Bouton icône', tag: 'rc-icon-button', fixed: 'title="…"', content: ''},
  input: {label: 'Champ', tag: 'rc-input', fixed: 'label="…"', content: '', preview: '', previewFixed: 'value="Texte"'},
  select: {label: 'Liste', tag: 'rc-select', fixed: 'options="Un|Deux" label="…"', content: ''},
  checkbox: {label: 'Case à cocher', tag: 'rc-checkbox', content: 'Choix'},
  slider: {label: 'Curseur', tag: 'rc-slider', fixed: 'label="…"', content: '', previewFixed: 'value="40"'},
  table: {
    label: 'Tableau',
    tag: 'table',
    classes: ['rc-table'],
    content: '…',
    preview: '<thead><tr><th>Nom</th><th class="rc-num">Valeur</th></tr></thead><tbody><tr><td>Un</td>' +
      '<td class="rc-num">1</td></tr><tr class="selected"><td>Deux</td><td class="rc-num">2</td></tr><tr><td>Trois</td>' +
      '<td class="rc-num">3</td></tr></tbody>'
  }
}

const COLORED = ['block', 'text', 'icon'] // les éléments qui peuvent avoir leur propre palette et leur ombre
// palette et nuance propres : pas pour un bouton texte plat ou lien, ni pour un bouton icône plat
const ownColors = v => !(v.element === 'text' && v.appearance !== '') && !(v.element === 'icon' && v.flat === 'yes')

// les réglages, dans l'ordre du résultat. `for` : les éléments concernés ; `visible(v)` : condition supplémentaire.
// Effet : `attr` (attribut avec la valeur), `flag` (attribut sans valeur, si 'yes'), `value` (attribut sans valeur
// nommé par la valeur), `cls` (classe nommée par la valeur, ou la classe donnée si 'yes').
const SETTINGS = [
  {key: 'palette', label: 'Palette', kind: 'palette', for: COLORED, visible: ownColors, attr: 'palette'},
  {key: 'shade', label: 'Nuance', kind: 'select', options: 'Hérite#|Light#light|Medium#medium|Deep#deep', for: COLORED, visible: ownColors, attr: 'shade'},
  {key: 'appearance', label: 'Apparence', kind: 'select', options: 'Normal#|Plat#flat|Lien#link', for: ['text'], value: true},
  {key: 'icon', label: 'Icône', kind: 'input', for: ['icon'], attr: 'icon', default: 'save'},
  {key: 'size', label: 'Taille', kind: 'select', options: '20 (défaut)#|18|24|32', for: ['icon'], attr: 'size'},
  {key: 'shadow', label: 'Ombre', kind: 'select', options: 'Aucune#|Niveau 1#rc-shadow-1|Niveau 2#rc-shadow-2|Niveau 3#rc-shadow-3|Intérieure#rc-shadow-inset', for: COLORED, cls: true},
  {key: 'panel', label: 'Panneau', kind: 'check', for: ['block'], cls: 'rc-panel'},
  {key: 'textshadow', label: 'Ombre du texte', kind: 'check', for: COLORED, cls: 'rc-text-shadow'},
  {key: 'flat', label: 'Plat', kind: 'check', for: ['icon'], flag: 'flat'},
  {key: 'checked', label: 'Cochée', kind: 'check', for: ['checkbox'], flag: 'checked'},
  {key: 'readonly', label: 'Lecture seule', kind: 'check', for: ['input'], flag: 'readonly'},
  {key: 'required', label: 'Obligatoire', kind: 'check', for: ['input', 'select'], flag: 'required'},
  {key: 'novalue', label: 'Sans valeur', kind: 'check', for: ['slider'], flag: 'no-value'},
  {key: 'disabled', label: 'Inactif', kind: 'check', for: ['text', 'icon', 'input', 'select', 'checkbox', 'slider'], flag: 'disabled'},
  {key: 'grid', label: 'Quadrillage', kind: 'check', for: ['table'], cls: 'rc-table-grid'},
  {key: 'striped', label: 'Rayures', kind: 'check', for: ['table'], cls: 'rc-table-striped'},
  {key: 'hover', label: 'Survol', kind: 'check', for: ['table'], cls: 'rc-table-hover'},
  {key: 'select', label: 'Sélection', kind: 'check', for: ['table'], cls: 'rc-table-select'},
  {key: 'sticky', label: 'En-tête fixe', kind: 'check', for: ['table'], cls: 'rc-table-sticky'}
]

const item = key => `modpaletteattr-${key}`
const ITEMS = {element: item('element'), bgPalette: item('bg-palette'), bgShade: item('bg-shade')}
const DEFAULTS = {element: 'text', bgPalette: 'view', bgShade: 'light', icon: 'save'}
// les attributs et classes que les réglages peuvent poser sur l'élément de l'aperçu
const MANAGED_ATTRS = [...new Set(SETTINGS.flatMap(s => s.attr ?? s.flag ?? (s.value ? ['flat', 'link'] : [])))]
const MANAGED_CLASSES = [...new Set(SETTINGS.flatMap(s => s.cls === true
  ? s.options.split('|').map(o => o.split('#')[1]).filter(Boolean)
  : typeof s.cls === 'string' ? [s.cls] : []))]

const PAGE = ':root' // la valeur, dans la liste du fond, de la palette de la page

// les valeurs des réglages, lues dans les items
const valuesOf = items => {
  const v = {element: ELEMENTS[items[ITEMS.element]] === undefined ? DEFAULTS.element : items[ITEMS.element]}
  for (const s of SETTINGS) { v[s.key] = items[item(s.key)] ?? (s.kind === 'check' ? 'no' : s.default ?? '') }
  return v
}

const applies = (s, v) => s.for.includes(v.element) && (s.visible?.(v) ?? true)

// les attributs (nom → valeur, '' pour un attribut sans valeur) et les classes de l'élément
const attributesOf = v => {
  const attrs = new Map()
  const classes = [...(ELEMENTS[v.element].classes ?? [])]
  for (const s of SETTINGS) {
    if (!applies(s, v)) { continue }
    const value = v[s.key]
    if (s.attr !== undefined && value !== '') { attrs.set(s.attr, value) }
    if (s.flag !== undefined && value === 'yes') { attrs.set(s.flag, '') }
    if (s.value && value !== '') { attrs.set(value, '') }
    if (s.cls === true && value !== '') { classes.push(value) }
    if (typeof s.cls === 'string' && value === 'yes') { classes.push(s.cls) }
  }
  return {attrs, classes}
}

// la balise à copier
const markupOf = v => {
  const {tag, fixed, content} = ELEMENTS[v.element]
  const {attrs, classes} = attributesOf(v)
  const parts = [tag]
  if (attrs.has('icon')) { parts.push(`icon="${escapeHtml(attrs.get('icon'))}"`) }
  if (fixed !== undefined) { parts.push(fixed) }
  for (const [name, value] of attrs) {
    if (name !== 'icon') { parts.push(value === '' ? name : `${name}="${escapeHtml(value)}"`) }
  }
  if (classes.length > 0) { parts.push(`class="${classes.join(' ')}"`) }
  return `<${parts.join(' ')}>${content}</${tag}>`
}

const elementOptions = Object.entries(ELEMENTS).map(([key, {label}]) => `${label}#${key}`).join('|')
// les palettes définies : pour l'élément (« Hérite » puis les palettes nommées), pour le fond (la page comprise)
const ownPaletteOptions = palettes => ['Hérite#', ...palettes.filter(p => p.name !== '').map(p => `${p.name}#${p.name}`)].join('|')
const stagePaletteOptions = palettes => palettes.map(p => p.name === '' ? `page#${PAGE}` : `${p.name}#${p.name}`).join('|')

const controlHtml = s => {
  if (s.kind === 'check') { return `<rc-checkbox data-item="${item(s.key)}" name="${s.key}">${s.label}</rc-checkbox>` }
  const control = s.kind === 'input'
    ? `<rc-input data-item="${item(s.key)}" required pattern="[a-z0-9]+" label="${s.label}"></rc-input>`
    : `<rc-select data-item="${item(s.key)}" label="${s.label}"${s.kind === 'palette' ? ' name="own-palette"' : ` options="${s.options}"`}></rc-select>`
  return `<div class="pa-row" name="${s.key}"><span>${s.label}</span>${control}</div>`
}

css(`
mod-palette-attributes { display: grid; gap: .5rem; }
mod-palette-attributes .pa-row { display: grid; grid-template-columns: 4.5rem 1fr; align-items: center; gap: .5rem; }
mod-palette-attributes .pa-row[hidden] { display: none; }
mod-palette-attributes .pa-row > span:first-child { color: var(--rc-text-muted); font-size: .85em; }
mod-palette-attributes .pa-pair { display: grid; grid-template-columns: 1fr 1fr; gap: .3rem; min-width: 0; }
mod-palette-attributes .pa-checks { display: flex; flex-wrap: wrap; gap: .1rem .6rem; }
mod-palette-attributes .pa-checks:not(:has(> :not([hidden]))) { display: none; }
mod-palette-attributes .pa-stage { display: grid; justify-items: start; padding: .75rem; border-radius: .5rem; }
mod-palette-attributes .pa-stage > :is(div, table) { justify-self: stretch; }
mod-palette-attributes .pa-stage > div:not(.rc-panel) { padding: .3rem 0; }
mod-palette-attributes .pa-muted { color: var(--rc-text-muted); }
mod-palette-attributes .pa-stage > :is(rc-input, rc-select, rc-slider) { justify-self: stretch; }
mod-palette-attributes .pa-result { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: .3rem; }
mod-palette-attributes .pa-result > code { overflow-wrap: anywhere; font-size: .8em; padding: .3rem .4rem; border-radius: .3rem;
  background: var(--rc-surface-raised); }
`, {name: 'mod-palette-attributes'})

/**
 * Le module « Attributs » : pour un élément de l'interface, choisir ses attributs et classes de Ricochet (palette,
 * nuance, apparence, ombres, états), le voir sur un fond donné, de jour ou de nuit, puis copier la balise.
 *
 * - **Élément** : bloc, bouton texte, bouton icône, champ, liste, case à cocher, curseur, tableau (item
 *   `modpaletteattr-element`).
 * - **Fond** : la palette et la nuance du bloc où l'élément est posé (`modpaletteattr-bg-palette`, `-bg-shade`) ; la
 *   page prend ses nombres en style, sur une palette sans règle.
 * - **Réglages** : des listes et des cases à cocher, un item `modpaletteattr-<réglage>` chacun, partagés par tous les
 *   éléments ; seuls ceux de l'élément choisi sont affichés (masqués, pas reconstruits). Palette et nuance propres
 *   seulement pour un bloc, un bouton texte normal ou un bouton icône non plat. Les listes de palettes viennent de
 *   `definedPalettes()` de Ricochet, relues à chaque ouverture.
 * - **Aperçu** : l'élément réel, recréé seulement au changement d'élément ; ensuite seuls ses attributs et classes
 *   changent. Jour / nuit par le bouton de l'en-tête, gardé dans la session (`mod-palette-attributes`), sinon le thème.
 * - **Résultat** : la balise complète, et l'icône qui la copie.
 *
 * ```html
 * <mod-container header="Attributs" module="palette-attributes" content="mod-palette-attributes"></mod-container>
 * ```
 *
 * @item {in,out} modpaletteattr-element - L'élément : `block`, `text`, `icon`, `input`, `select`, `checkbox`, `slider`, `table`.
 * @item {in,out} modpaletteattr-bg-palette - La palette du fond ; `:root` pour la page.
 * @item {in,out} modpaletteattr-bg-shade - La nuance du fond.
 * @item {in,out} modpaletteattr-<réglage> - Un réglage : palette, shade, appearance, icon, size, shadow, panel,
 *   textshadow, flat, checked, readonly, required, novalue, disabled, grid, striped, hover, select, sticky.
 * @listens modPaletteAttributesScheme - Bascule jour / nuit de l'aperçu.
 * @listens themeChanged - Le thème de l'application, suivi par l'aperçu tant que rien n'est choisi.
 */
export class ModPaletteAttributes extends WComponent {
  attach () {
    const rows = SETTINGS.filter(s => s.kind !== 'check').map(controlHtml).join('')
    const checks = SETTINGS.filter(s => s.kind === 'check').map(controlHtml).join('')
    this.innerHTML(/* html */ `
      <span slot="module-actions">
        <rc-icon-button flat size="18" name="scheme" data-event="modPaletteAttributesScheme"></rc-icon-button>
      </span>
      <div class="pa-row"><span>Élément</span><rc-select data-item="${ITEMS.element}" options="${elementOptions}" label="Élément"></rc-select></div>
      <div class="pa-row"><span>Fond</span><div class="pa-pair">
        <rc-select data-item="${ITEMS.bgPalette}" name="stage-palette" label="Palette du fond"></rc-select>
        <rc-select data-item="${ITEMS.bgShade}" options="Light#light|Medium#medium|Deep#deep" label="Nuance du fond"></rc-select>
      </div></div>
      <div class="pa-stage"></div>
      ${rows}
      <div class="pa-checks">${checks}</div>
      <div class="pa-result"><code></code><rc-icon-button flat size="18" icon="copy" title="Copier la balise"></rc-icon-button></div>`)
    const element = this.element
    this.elScheme = element.querySelector('[name="scheme"]')
    this.elStage = element.querySelector('.pa-stage')
    this.elOwnPalette = element.querySelector('[name="own-palette"]')
    this.elStagePalette = element.querySelector('[name="stage-palette"]')
    this.elCode = element.querySelector('.pa-result > code')
    this.elCopy = element.querySelector('.pa-result > rc-icon-button')
    this.elControls = new Map(SETTINGS.map(s => [s.key, element.querySelector(`[name="${s.key}"]`)]))
    this.elPreview = null
    this.shown = {element: null, markup: null, stage: null}
    this.palettesKey = null
    this.pagePalette = null
    this.#readPalettes()
    for (const select of [this.elOwnPalette, this.elStagePalette]) {
      this.observeDom(select, 'pointerdown', 'paletteListOpened')
      this.observeDom(select, 'focusin', 'paletteListOpened')
    }
    const missing = Object.entries({element: ITEMS.element, bgPalette: ITEMS.bgPalette, bgShade: ITEMS.bgShade, icon: item('icon')})
      .filter(([, name]) => itemStore().get(name) === undefined)
    if (missing.length > 0) { this.setItems(missing.map(([key, name]) => ({item: name, value: DEFAULTS[key]}))) }
    this.#showScheme()
    this.listen(['modPaletteAttributesScheme', 'themeChanged'])
    this.observeItems([...Object.values(ITEMS), ...SETTINGS.map(s => item(s.key))])
  }

  itemsChanged (items) {
    const v = valuesOf(items)
    this.#showStage(items[ITEMS.bgPalette] ?? DEFAULTS.bgPalette, items[ITEMS.bgShade] ?? DEFAULTS.bgShade)
    if (v.element !== this.shown.element) { this.#showElement(v.element) }
    // les réglages de l'élément : masqués ou affichés, sans reconstruction
    for (const s of SETTINGS) {
      const hidden = !applies(s, v)
      const control = this.elControls.get(s.key)
      if (control.hidden !== hidden) { control.hidden = hidden }
    }
    // l'aperçu : seuls les attributs et classes qui changent
    const {attrs, classes} = attributesOf(v)
    for (const name of MANAGED_ATTRS) {
      const value = attrs.get(name) ?? null
      if (this.elPreview.getAttribute(name) !== value) {
        if (value === null) { this.elPreview.removeAttribute(name) } else { this.elPreview.setAttribute(name, value) }
      }
    }
    for (const name of MANAGED_CLASSES) { this.elPreview.classList.toggle(name, classes.includes(name)) }
    const markup = markupOf(v)
    if (markup !== this.shown.markup) {
      this.shown.markup = markup
      this.elCode.textContent = markup
      this.elCopy.dataset.paste = markup
    }
  }

  // un nouvel élément : l'aperçu est recréé, avec ses attributs fixes
  #showElement (key) {
    this.shown.element = key
    const {tag, fixed, previewFixed, content, preview, classes} = ELEMENTS[key]
    const attributes = [previewFixed ?? fixed ?? '', classes === undefined ? '' : `class="${classes.join(' ')}"`].join(' ')
    this.elStage.innerHTML = `<${tag} ${attributes}>${preview ?? content}</${tag}>` // monté par le navigateur
    this.elPreview = this.elStage.firstElementChild
  }

  // le fond de l'aperçu : une palette nommée, ou la page (ses nombres en style)
  #showStage (palette, shade) {
    const key = `${palette} ${shade}`
    if (key === this.shown.stage) { return }
    this.shown.stage = key
    const stage = this.elStage
    if (palette === PAGE) {
      stage.setAttribute('palette', STAGE_PALETTE)
      stage.style.setProperty('--rc-hue', this.pagePalette.hue)
      stage.style.setProperty('--rc-chroma', this.pagePalette.chroma)
    } else {
      stage.setAttribute('palette', palette)
      stage.style.removeProperty('--rc-hue')
      stage.style.removeProperty('--rc-chroma')
    }
    stage.setAttribute('shade', shade)
  }

  // ////////////////////////////////////////////
  // Listes des palettes : relues à l'ouverture
  // ////////////////////////////////////////////

  paletteListOpened () { this.#readPalettes() }

  #readPalettes () {
    const palettes = definedPalettes()
    const key = JSON.stringify(palettes)
    if (key === this.palettesKey) { return }
    this.palettesKey = key
    this.pagePalette = palettes[0]
    this.elOwnPalette.setAttribute('options', ownPaletteOptions(palettes))
    this.elStagePalette.setAttribute('options', stagePaletteOptions(palettes))
  }

  // ////////////////////////////////////////////
  // Jour / nuit de l'aperçu
  // ////////////////////////////////////////////

  modPaletteAttributesSchemeDispatched () {
    session.set(SESSION_NAME, {scheme: this.#scheme() === 'night' ? 'day' : 'night'})
    this.#showScheme()
  }

  themeChangedDispatched () { this.#showScheme() }

  #scheme () { return session.get(SESSION_NAME, {}).scheme ?? theme.scheme }

  #showScheme () {
    const scheme = this.#scheme()
    if (scheme === this.scheme) { return }
    this.scheme = scheme
    this.elStage.setAttribute('scheme', scheme)
    this.elScheme.setAttribute('icon', scheme === 'night' ? 'homenight' : 'homeday')
    this.elScheme.setAttribute('title', scheme === 'night' ? 'Aperçu de nuit (passer au jour)' : 'Aperçu de jour (passer à la nuit)')
  }
}
WComponent.define('mod-palette-attributes', ModPaletteAttributes)
