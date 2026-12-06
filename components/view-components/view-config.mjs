import {$global, WComponent, config, css, displayMode, escapeHtml} from 'ricochet/ricochet.mjs'
import '/components/view-components/view-shared.mjs'

const FILTER_ITEM = 'view-config-filter'
const STATIC_ITEM = 'view-config-static' // 'yes' : les valeurs ; 'no' : l'historique des changements

/**
 * La vue « Items de configuration », en deux modes (item `view-config-static`) :
 *
 * - **valeurs** (`yes`, par défaut) : chaque item et sa valeur, triés par nom. Une ligne se choisit d'un clic
 *   (événement `configRowSelected`) ; un bouton flottant (`rc-floating-button`, touche Suppr) permet alors de supprimer
 *   l'item (`viewConfigDelete`) ;
 * - **historique** (`no`) : les derniers changements d'items (`$global.logs.items`), les plus récents en haut, avec la
 *   valeur précédente et la nouvelle (sur téléphone, dans une seule colonne : avant ⇒ après) ; l'action « vider »
 *   efface cet historique.
 *
 * Le changement de mode est une action de l'en-tête, à droite des autres sur PC, toujours visible sur téléphone. Le
 * filtre (item `view-config-filter`) garde les items dont le nom contient le texte ; un filtre qui commence par `!`
 * les exclut. La liste est refaite par l'action « rafraîchir » et après un rechargement des items (`configRefreshed`).
 *
 * ```html
 * <view-config></view-config>
 * ```
 *
 * @item {in} view-config-static - Le mode : `yes` (valeurs) ou `no` (historique).
 * @item {in} view-config-filter - Le texte du filtre.
 * @listens {{selected: string}} configRowSelected - Une ligne est choisie (`''` : aucune) ; un second clic la libère.
 * @listens viewConfigDelete - Supprime l'item choisi.
 * @listens viewConfigClear - Vide l'historique des changements.
 * @listens viewConfigRefresh - Refait la liste.
 * @listens configRefreshed - Les items ont été rechargés : la liste est refaite.
 * @fires {{selected: string}} configRowSelected - Aucune ligne choisie : au montage, au démontage, au changement de mode.
 */
export class ViewConfig extends WComponent {
  attach () {
    const actions = 'configClear configRefresh configFilter configHistory configValues'
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="cnf" actions="${actions}"></view-title>
        <table class="rc-table rc-table-grid rc-table-striped">
          <thead><tr></tr></thead>
          <tbody></tbody>
        </table>
      </div>
      <rc-floating-bar${displayMode === 'phone' ? ' size="22"' : ''}>
        <rc-floating-group name="config-delete" side="right">
          <rc-floating-button name="delete" icon="shredder" key="Delete" data-event="viewConfigDelete" hidden></rc-floating-button>
        </rc-floating-group>
      </rc-floating-bar>`)
    this.elTitle = this.element.querySelector('view-title')
    this.elDelete = this.element.querySelector('rc-floating-button[name="delete"]')
    this.elTable = this.element.querySelector('table')
    this.elHeader = this.element.querySelector('thead tr')
    this.elBody = this.element.querySelector('tbody')
    this.criteria = ''
    this.nature = undefined
    this.selected = ''
    this.emit('configRowSelected', {selected: ''})
    this.listen(['configRowSelected', 'viewConfigDelete', 'viewConfigClear', 'viewConfigRefresh', 'configRefreshed'])
    this.observeItems([STATIC_ITEM, FILTER_ITEM])
  }

  detach () { this.emit('configRowSelected', {selected: ''}) }

  itemsChanged (items) {
    this.criteria = items[FILTER_ITEM] ?? ''
    const nature = items[STATIC_ITEM] === 'no' ? 'no' : 'yes'
    if (this.nature !== nature) {
      this.nature = nature
      const values = nature === 'yes'
      this.elTitle.setAttribute('label', values ? 'Valeurs des items de configuration' : 'Évolution des items de configuration')
      this.elTable.classList.toggle('rc-table-select', values) // seules les valeurs se choisissent
      this.elHeader.innerHTML = values
        ? '<th>Item</th><th>Valeur</th>'
        : displayMode === 'phone' // téléphone : avant et après dans une seule colonne
          ? '<th>Time</th><th>Item</th><th>Changement</th>'
          : '<th>Time</th><th>Item</th><th>Valeur précédente</th><th>Nouvelle valeur</th>'
      if (this.selected !== '') { this.emit('configRowSelected', {selected: ''}) }
    }
    this.update()
  }

  /**
   * Un clic sur une ligne : elle devient la ligne choisie ; un clic sur la ligne déjà choisie la libère.
   * @param {{selected: string}} payload - Le nom de l'item, `''` : aucun.
   */
  configRowSelectedDispatched ({selected}) {
    if (selected !== '' && selected === this.selected) {
      this.emit('configRowSelected', {selected: ''}) // second clic : libérée (le bouton flottant suit)
      return
    }
    this.selected = selected
    this.elDelete.hidden = selected === ''
    this.elDelete.setAttribute('title', selected === '' ? '' : `Supprimer l'item de configuration « ${selected} » (Suppr)`)
    for (const row of this.elBody.querySelectorAll('tr.selected')) { row.classList.remove('selected') }
    if (selected !== '') {
      [...this.elBody.rows].find(row => row.dataset.name === selected)?.classList.add('selected')
    }
  }

  // le bouton flottant « supprimer » : l'item choisi est supprimé en mémoire et sur le serveur
  viewConfigDeleteDispatched () {
    const item = this.selected
    if (item === '') { return }
    config.remove(item).catch(error => console.error('ViewConfig : item de configuration non supprimé', item, error))
    this.emit('configRowSelected', {selected: ''})
    this.update()
  }

  viewConfigClearDispatched () {
    $global.logs.items.length = 0
    this.update()
  }

  viewConfigRefreshDispatched () { this.update() }

  configRefreshedDispatched () { this.update() }

  /** Refait la liste du mode courant, filtrée, et le compteur de l'en-tête. */
  update () {
    if (this.nature === undefined) { return }
    const keep = this.#filter()
    let total
    let rows
    if (this.nature === 'yes') {
      const names = config.keys()
      total = names.length
      rows = names.filter(keep).sort().map(name => {
        const param = escapeHtml(JSON.stringify({selected: name}))
        return `<tr data-event="configRowSelected" data-param="${param}" data-name="${escapeHtml(name)}"` +
          `${name === this.selected ? ' class="selected"' : ''}>` +
          `<td${this.#wrap()}>${escapeHtml(name)}</td><td class="rc-wrap">${escapeHtml(config.get(name))}</td></tr>`
      })
    } else {
      const changes = $global.logs.items
      total = changes.length
      const phone = displayMode === 'phone'
      rows = changes.filter(change => keep(String(change.item))).map(change =>
        `<tr><td class="rc-nowrap">${escapeHtml(change.time)}</td><td${this.#wrap()}>${escapeHtml(change.item)}</td>` +
        (phone
          ? `<td class="rc-wrap">${escapeHtml(change.previous)} ⇒ ${escapeHtml(change.current)}</td></tr>`
          : `<td class="rc-wrap">${escapeHtml(change.previous)}</td><td class="rc-wrap">${escapeHtml(change.current)}</td></tr>`))
    }
    this.elBody.innerHTML = rows.join('')
    this.elTitle.setAttribute('displayed', rows.length)
    this.elTitle.setAttribute('total', total)
  }

  // téléphone : les noms longs sont coupés pour que la table tienne dans la largeur
  #wrap () { return displayMode === 'phone' ? ' class="rc-wrap"' : '' }

  // la fonction de filtrage d'un nom d'item ; '!' au début exclut
  #filter () {
    const inverse = this.criteria.startsWith('!')
    const text = inverse ? this.criteria.slice(1) : this.criteria
    if (text === '') { return () => true }
    return name => name.includes(text) !== inverse
  }
}
WComponent.define('view-config', ViewConfig)

css(`
view-config-header { align-items: center; gap: var(--spacing-2); }
view-config rc-floating-group[name="config-delete"] { --rc-floating: oklch(65% .18 25); }
`, {name: 'view-config-header'})

/**
 * La zone de gauche de l'en-tête (PC) pour la vue « Items de configuration » : vider l'historique (en mode historique
 * seulement), rafraîchir, filtrer.
 *
 * ```html
 * <view-config-header></view-config-header>
 * ```
 *
 * @item {in} view-config-static - Le mode : « vider » n'apparaît qu'en mode historique (`no`).
 * @fires viewConfigClear - Clic sur « vider ».
 * @fires viewConfigRefresh - Clic sur « rafraîchir ».
 */
export class ViewConfigHeader extends WComponent {
  static display = 'flex'

  attach () {
    this.innerHTML(/* html */ `
      <rc-icon-button flat icon="ban" size="28" title="Vider l'historique des changements" data-event="viewConfigClear" name="clear"></rc-icon-button>
      <rc-icon-button flat icon="sync" size="28" title="Rafraîchir la liste" data-event="viewConfigRefresh"></rc-icon-button>
      <view-text-filter item="${FILTER_ITEM}"></view-text-filter>`)
    this.elClear = this.element.querySelector('[name="clear"]')
    this.observeItems([STATIC_ITEM])
  }

  itemsChanged (items) { this.elClear.hidden = items[STATIC_ITEM] !== 'no' }
}
WComponent.define('view-config-header', ViewConfigHeader)
