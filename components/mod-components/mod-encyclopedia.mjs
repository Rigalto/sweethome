import {WComponent, css} from 'ricochet/ricochet.mjs'
import {urlHost} from 'ricochet/ricochet-utils.mjs'

const TERM_ITEM = 'modencyclopedia-term-$' // le terme cherché, propre à chaque brique
const SITES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const labelItem = site => `modencyclopedia-label-${site}`
const linkItem = site => `modencyclopedia-link-${site}`
const SITE_ITEMS = SITES.flatMap(site => [labelItem(site), linkItem(site)])

// l'adresse d'un site pour un terme : '$$' est remplacé par le terme (encodé pour une URL)
const urlOf = (link, term) => link.replaceAll('$$', encodeURIComponent(term))

css(`
mod-encyclopedia { display: grid; gap: .5rem; }
mod-encyclopedia .enc-links { display: flex; flex-wrap: wrap; gap: .3rem; }
mod-encyclopedia .enc-links:not(:has(> :not([hidden])))::before { content: 'Aucun site : engrenage pour en ajouter';
  font-size: .85em; color: var(--rc-text-muted); }
mod-encyclopedia-config { display: grid; gap: .4rem; width: 17rem; }
mod-encyclopedia-config > label { display: grid; gap: .15rem; font-size: .85em; color: var(--rc-text-muted); }
mod-encyclopedia-config > .enc-help { font-size: .8em; color: var(--rc-text-muted); }
mod-encyclopedia-config > rc-text-button { justify-self: end; }
`, {name: 'mod-encyclopedia'})

/**
 * Le module « Encyclopédie » : des encyclopédies et dictionnaires ouverts directement sur un terme (dix sites au plus).
 *
 * - **Terme** : un champ (item `modencyclopedia-term-$`, propre à chaque brique).
 * - **Sites** : un bouton par site configuré ; il ouvre, dans un nouvel onglet, l'adresse du site où `$$` est remplacé
 *   par le terme. Les boutons sont inactifs tant que le terme est vide. Les dix boutons restent dans la page : un site
 *   sans nom est masqué.
 * - **Configuration** : l'engrenage de l'en-tête du module ouvre `<mod-encyclopedia-config>`, un site à la fois.
 *
 * ```html
 * <mod-container header="Encyclopédie" module="encyclopedia" content="mod-encyclopedia"></mod-container>
 * ```
 *
 * @item {in,out} modencyclopedia-term-$ - Le terme cherché.
 * @item {in} modencyclopedia-label-<n> - Le nom du site n (1 à 10) ; vide : pas de site.
 * @item {in} modencyclopedia-link-<n> - L'adresse du site n, où `$$` est remplacé par le terme.
 */
export class ModEncyclopedia extends WComponent {
  attach () {
    const buttons = SITES.map(site => `<rc-text-button name="site${site}" hidden></rc-text-button>`).join('')
    this.innerHTML(/* html */ `
      <span slot="module-actions">
        <rc-dropdown flat size="18" icon="cog" title="Configurer les sites"><mod-encyclopedia-config></mod-encyclopedia-config></rc-dropdown>
      </span>
      <rc-input data-item="${TERM_ITEM}" placeholder="Terme cherché" label="Terme cherché"></rc-input>
      <div class="enc-links">${buttons}</div>`)
    this.elButtons = SITES.map(site => this.element.querySelector(`[name="site${site}"]`))
    this.shown = SITES.map(() => ({label: null, url: null, title: null}))
    this.observeItems([TERM_ITEM, ...SITE_ITEMS])
  }

  itemsChanged (items) {
    const term = (items[TERM_ITEM] ?? '').trim()
    SITES.forEach((site, index) => {
      const label = items[labelItem(site)] ?? ''
      const link = items[linkItem(site)] ?? ''
      const button = this.elButtons[index]
      const shown = this.shown[index]
      const present = label !== '' && link !== ''
      if (button.hidden === present) { button.hidden = !present }
      if (!present) { return }
      if (label !== shown.label) {
        shown.label = label
        button.setAttribute('label', label)
      }
      const url = term === '' ? '' : urlOf(link, term)
      if (url !== shown.url) {
        shown.url = url
        button.toggleAttribute('disabled', url === '')
        button.dataset.url = url
      }
      const title = term === '' ? `Tapez un terme pour chercher avec ${urlHost(link)}` : `« ${term} » avec ${urlHost(link)}`
      if (title !== shown.title) {
        shown.title = title
        button.setAttribute('title', title)
      }
    })
  }
}
WComponent.define('mod-encyclopedia', ModEncyclopedia)

/**
 * La configuration du module « Encyclopédie », dans le menu de son en-tête : un site à la fois. On choisit le site (1 à
 * 10), on tape son nom et son adresse, puis `Entrée` ou « Appliquer » enregistre et ferme le menu. Un nom ou une adresse
 * vide retire le site.
 *
 * ```html
 * <rc-dropdown icon="cog"><mod-encyclopedia-config></mod-encyclopedia-config></rc-dropdown>
 * ```
 *
 * @item {in,out} modencyclopedia-label-<n> - Le nom du site n.
 * @item {in,out} modencyclopedia-link-<n> - L'adresse du site n.
 * @listens modEncyclopediaSite - `{value}` : le site choisi dans la liste.
 * @listens modEncyclopediaApply - Enregistrer le site affiché.
 * @fires dropdownClose - Le site est enregistré.
 */
export class ModEncyclopediaConfig extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <label>Site<rc-select label="Site" data-event="modEncyclopediaSite"></rc-select></label>
      <label>Nom<rc-input name="label" label="Nom du site" commit="enter" data-event="modEncyclopediaApply"></rc-input></label>
      <label>Adresse<rc-input name="link" label="Adresse du site" placeholder="https://…$$…" pattern="https?://\\S+" commit="enter" data-event="modEncyclopediaApply"></rc-input></label>
      <div class="enc-help">$$ dans l'adresse est remplacé par le terme. Nom ou adresse vide : le site est retiré.</div>
      <rc-text-button data-event="modEncyclopediaApply">Appliquer</rc-text-button>`)
    const element = this.element
    this.elSite = element.querySelector('rc-select')
    this.elLabel = element.querySelector('[name="label"]')
    this.elLink = element.querySelector('[name="link"]')
    this.site = 1
    this.items = {}
    this.listen(['modEncyclopediaSite', 'modEncyclopediaApply'])
    this.observeItems(SITE_ITEMS)
  }

  itemsChanged (items) {
    this.items = items
    const options = SITES.map(site => `${site}. ${(items[labelItem(site)] || '(libre)').replace(/[#|]/g, ' ')}#${site}`).join('|')
    if (this.elSite.getAttribute('options') !== options) { this.elSite.setAttribute('options', options) }
    this.#showSite()
  }

  modEncyclopediaSiteDispatched ({value}) {
    this.site = Number(value) || 1
    this.#showSite()
  }

  // les champs reprennent le nom et l'adresse du site choisi
  #showSite () {
    this.elSite.setAttribute('value', String(this.site))
    this.elLabel.setAttribute('value', this.items[labelItem(this.site)] ?? '')
    this.elLink.setAttribute('value', this.items[linkItem(this.site)] ?? '')
  }

  modEncyclopediaApplyDispatched () {
    const label = (this.elLabel._component.value ?? '').trim()
    const link = this.elLink._component.value
    if (link === null) { return } // adresse invalide : le champ le signale
    const empty = label === '' || link.trim() === ''
    this.setItems([
      {item: labelItem(this.site), value: empty ? '' : label},
      {item: linkItem(this.site), value: empty ? '' : link.trim()}
    ])
    this.emit('dropdownClose', {})
  }
}
WComponent.define('mod-encyclopedia-config', ModEncyclopediaConfig)
