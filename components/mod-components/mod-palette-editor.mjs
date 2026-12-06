import {WComponent, css, session, itemStore} from 'ricochet/ricochet.mjs'
import {theme, definedPalettes} from 'ricochet/ui/all.mjs'

const ITEMS = {hue: 'modpaletteeditor-hue', chroma: 'modpaletteeditor-chroma', name: 'modpaletteeditor-name'}
const DEFAULTS = {hue: '140', chroma: '0.07', name: 'game'}
const SESSION_NAME = 'mod-palette-editor' // le jour ou la nuit de l'aperçu, choisi pour la durée de l'onglet
const SHADES = ['light', 'medium', 'deep']
const PAGE = ':root' // la valeur, dans la liste, de la palette de la page (son nom est '')

// une bande de l'aperçu : la palette dans une nuance, avec quelques éléments de l'interface
const bandHtml = shade => /* html */ `
  <div class="pe-band" shade="${shade}">
    <div class="pe-head"><b>Titre du bloc</b><span>${shade}</span></div>
    <div>Texte du bloc, <a>un lien</a>. <span class="pe-muted">Texte d'aide</span></div>
    <div class="pe-line">
      <rc-text-button>Bouton</rc-text-button>
      <rc-checkbox checked>Choix</rc-checkbox>
      <rc-input value="Champ" label="Champ"></rc-input>
    </div>
  </div>`

// la liste des palettes définies (celles de Ricochet, de SweetHome et des modules chargés), au format de rc-select
const paletteOptions = () => definedPalettes().map(({name, hue, chroma}) =>
  `${name === '' ? 'page' : name} — ${hue} / ${chroma}#${name === '' ? PAGE : name}`).join('|')

css(`
mod-palette-editor { display: grid; gap: .6rem; }
mod-palette-editor .pe-row { display: grid; grid-template-columns: 4.5rem 1fr; align-items: center; gap: .5rem; }
mod-palette-editor .pe-row > span:first-child { color: var(--rc-text-muted); font-size: .85em; }
mod-palette-editor .pe-preview { display: grid; gap: .3rem; padding: .3rem; border-radius: .5rem; }
mod-palette-editor .pe-band { display: grid; gap: .3rem; padding: .4rem .5rem; border-radius: .4rem; font-size: .9em; }
mod-palette-editor .pe-head { display: flex; justify-content: space-between; align-items: baseline; }
mod-palette-editor .pe-head > b { color: var(--rc-text-strong); }
mod-palette-editor .pe-head > span, mod-palette-editor .pe-muted { color: var(--rc-text-muted); font-size: .85em; }
mod-palette-editor .pe-band a { color: var(--rc-link); text-decoration: underline; cursor: pointer; }
mod-palette-editor .pe-line { display: grid; grid-template-columns: auto auto 1fr; align-items: center; gap: .4rem; }
mod-palette-editor .pe-line > rc-input { min-width: 0; }
mod-palette-editor .pe-rule { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: .3rem; }
mod-palette-editor .pe-rule > code { overflow-wrap: anywhere; font-size: .8em; padding: .3rem .4rem; border-radius: .3rem;
  background: var(--rc-surface-raised); }
`, {name: 'mod-palette-editor'})

/**
 * Le module « Éditeur de palette » : trouver les deux nombres d'une palette de Ricochet (teinte et intensité), en
 * voyant ses trois nuances, de jour ou de nuit, puis copier la règle CSS de la palette.
 *
 * - **Réglages** : la teinte (0 à 360) et l'intensité (0 à 0,15), items `modpaletteeditor-hue` et
 *   `modpaletteeditor-chroma`, communs à toute l'application. La liste « Partir de » reprend les nombres d'une palette
 *   définie dans la page (`definedPalettes()` de Ricochet : la page, `header`, `view`, `module`, et celles du CSS
 *   des modules chargés), et son nom ; elle est relue à chaque ouverture.
 * - **Aperçu** : trois bandes, `light`, `medium` et `deep`, avec un titre, du texte, un lien, un texte d'aide, un
 *   bouton, une case cochée et un champ. Le bloc de l'aperçu a un attribut `palette` qu'aucune règle ne définit, et
 *   les deux nombres en style : les jetons y sont calculés comme pour toute palette.
 * - **Jour / nuit** : un bouton de l'en-tête du module bascule l'aperçu seul ; le choix est gardé dans la session
 *   (`mod-palette-editor`). Sans choix, l'aperçu suit le thème de l'application.
 * - **Règle CSS** : le nom de la palette (item `modpaletteeditor-name`), la règle, et l'icône qui la copie.
 *
 * ```html
 * <mod-container header="Éditeur de palette" module="palette-editor" content="mod-palette-editor"></mod-container>
 * ```
 *
 * @item {in,out} modpaletteeditor-hue - La teinte, de 0 à 360.
 * @item {in,out} modpaletteeditor-chroma - L'intensité, de 0 à 0,15.
 * @item {in,out} modpaletteeditor-name - Le nom de la palette, dans la règle CSS.
 * @listens modPaletteEditorFrom - `{value}` : la palette choisie dans « Partir de ».
 * @listens modPaletteEditorScheme - Bascule jour / nuit de l'aperçu.
 * @listens themeChanged - Le thème de l'application, suivi par l'aperçu tant que rien n'est choisi.
 */
export class ModPaletteEditor extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <span slot="module-actions">
        <rc-icon-button flat size="18" name="scheme" data-event="modPaletteEditorScheme"></rc-icon-button>
      </span>
      <div class="pe-row"><span>Teinte</span><rc-slider data-item="${ITEMS.hue}" min="0" max="360" step="1" label="Teinte"></rc-slider></div>
      <div class="pe-row"><span>Intensité</span><rc-slider data-item="${ITEMS.chroma}" min="0" max="0.15" step="0.005" label="Intensité"></rc-slider></div>
      <div class="pe-row"><span>Partir de</span><rc-select none="Palette existante…" label="Partir d'une palette existante" data-event="modPaletteEditorFrom"></rc-select></div>
      <div class="pe-preview" palette="mod-palette-editor-preview">${SHADES.map(bandHtml).join('')}</div>
      <div class="pe-row"><span>Nom</span><rc-input data-item="${ITEMS.name}" required pattern="[a-z][a-z0-9-]*" label="Nom de la palette"></rc-input></div>
      <div class="pe-rule"><code></code><rc-icon-button flat size="18" icon="copy" title="Copier la règle CSS"></rc-icon-button></div>`)
    const element = this.element
    this.elScheme = element.querySelector('[name="scheme"]')
    this.elFrom = element.querySelector('rc-select')
    this.elPreview = element.querySelector('.pe-preview')
    this.elRule = element.querySelector('.pe-rule > code')
    this.elCopy = element.querySelector('.pe-rule > rc-icon-button')
    this.options = null
    this.rule = null
    this.palettes = new Map() // valeur de la liste → {hue, chroma, name}
    this.#readPalettes()
    // la liste est relue quand on l'ouvre : des modules ont pu définir des palettes depuis
    this.observeDom(this.elFrom, 'pointerdown', 'paletteListOpened')
    this.observeDom(this.elFrom, 'focusin', 'paletteListOpened')
    this.#showScheme()
    this.listen(['modPaletteEditorFrom', 'modPaletteEditorScheme', 'themeChanged'])
    // les items encore absents prennent leur valeur par défaut : les réglages la montrent
    const missing = Object.keys(ITEMS).filter(key => itemStore().get(ITEMS[key]) === undefined)
    if (missing.length > 0) { this.setItems(missing.map(key => ({item: ITEMS[key], value: DEFAULTS[key]}))) }
    this.observeItems(Object.values(ITEMS))
  }

  itemsChanged (items) {
    const value = key => items[ITEMS[key]] ?? DEFAULTS[key]
    const hue = value('hue')
    const chroma = value('chroma')
    this.elPreview.style.setProperty('--rc-hue', hue)
    this.elPreview.style.setProperty('--rc-chroma', chroma)
    const name = /^[a-z][a-z0-9-]*$/.test(value('name')) ? value('name') : DEFAULTS.name
    const rule = `[palette="${name}"] { --rc-hue: ${Number(hue)}; --rc-chroma: ${Number(chroma)}; font-family: var(--rc-font-sans); }`
    if (rule === this.rule) { return }
    this.rule = rule
    this.elRule.textContent = rule
    this.elCopy.dataset.paste = rule
  }

  // ////////////////////////////////////////////
  // Partir d'une palette existante
  // ////////////////////////////////////////////

  paletteListOpened () { this.#readPalettes() }

  #readPalettes () {
    const options = paletteOptions()
    if (options === this.options) { return }
    this.options = options
    this.palettes = new Map(definedPalettes().map(p => [p.name === '' ? PAGE : p.name, p]))
    this.elFrom.setAttribute('options', options)
  }

  modPaletteEditorFromDispatched ({value}) {
    const palette = this.palettes.get(value)
    if (palette === undefined) { return }
    const items = [{item: ITEMS.hue, value: String(palette.hue)}, {item: ITEMS.chroma, value: String(palette.chroma)}]
    if (palette.name !== '') { items.push({item: ITEMS.name, value: palette.name}) }
    this.setItems(items)
    this.elFrom._component.value = '' // la liste est une action : elle revient à « Palette existante… »
  }

  // ////////////////////////////////////////////
  // Jour / nuit de l'aperçu
  // ////////////////////////////////////////////

  modPaletteEditorSchemeDispatched () {
    session.set(SESSION_NAME, {scheme: this.#scheme() === 'night' ? 'day' : 'night'})
    this.#showScheme()
  }

  themeChangedDispatched () { this.#showScheme() }

  // le choix de la session, sinon le thème de l'application
  #scheme () { return session.get(SESSION_NAME, {}).scheme ?? theme.scheme }

  #showScheme () {
    const scheme = this.#scheme()
    if (scheme === this.scheme) { return }
    this.scheme = scheme
    this.elPreview.setAttribute('scheme', scheme)
    this.elScheme.setAttribute('icon', scheme === 'night' ? 'homenight' : 'homeday')
    this.elScheme.setAttribute('title', scheme === 'night' ? 'Aperçu de nuit (passer au jour)' : 'Aperçu de jour (passer à la nuit)')
  }
}
WComponent.define('mod-palette-editor', ModPaletteEditor)
