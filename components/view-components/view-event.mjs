import {$global, WComponent, css, displayMode, escapeHtml} from 'ricochet/ricochet.mjs'
import '/components/view-components/view-shared.mjs'

const FILTER_ITEM = 'view-event-filter'

/**
 * La vue « Custom events » : les derniers événements émis sur le bus de Ricochet (`$global.logs.events`), les plus
 * récents en haut, avec leur charge.
 *
 * | Colonne | Contenu |
 * | --- | --- |
 * | Time | l'heure de l'émission |
 * | Event | le nom de l'événement |
 * | Detail | la charge de l'événement |
 *
 * Le filtre (item `view-event-filter`) garde les lignes dont le nom ou la charge contient le texte ; un filtre qui
 * commence par `!` les exclut. La liste n'est pas mise à jour toute seule : les actions « vider » et « rafraîchir »
 * sont dans l'en-tête de la vue et dans la zone de gauche de l'en-tête (PC). Sur téléphone, les noms longs sont
 * coupés pour que la table tienne dans la largeur.
 *
 * ```html
 * <view-event></view-event>
 * ```
 *
 * @item {in} view-event-filter - Le texte du filtre.
 * @listens viewEventClear - Vide la liste des événements.
 * @listens viewEventRefresh - Refait la liste.
 */
export class ViewEvent extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="cev" actions="eventClear eventRefresh eventFilter"></view-title>
        <table class="rc-table rc-table-grid rc-table-striped">
          <thead><tr><th>Time</th><th>Event</th><th>Detail</th></tr></thead>
          <tbody></tbody>
        </table>
      </div>`)
    this.elTitle = this.element.querySelector('view-title')
    this.elBody = this.element.querySelector('tbody')
    this.criteria = ''
    this.listen(['viewEventClear', 'viewEventRefresh'])
    this.observeItems([FILTER_ITEM])
  }

  itemsChanged (items) {
    this.criteria = items[FILTER_ITEM] ?? ''
    this.update()
  }

  viewEventClearDispatched () {
    $global.logs.events.length = 0
    this.update()
  }

  viewEventRefreshDispatched () { this.update() }

  /** Refait la liste, filtrée, et le compteur de l'en-tête. */
  update () {
    const events = $global.logs.events
    const rows = events.map(record => ({time: record.time, event: String(record.event ?? ''), detail: record.detail ?? ''}))
      .filter(this.#filter())
    const eventClass = displayMode === 'phone' ? ' class="rc-wrap"' : '' // téléphone : les noms longs sont coupés
    this.elBody.innerHTML = rows.map(row => `<tr><td class="rc-nowrap">${escapeHtml(row.time)}</td>` +
      `<td${eventClass}>${escapeHtml(row.event)}</td><td class="rc-wrap">${escapeHtml(row.detail)}</td></tr>`).join('')
    this.elTitle.setAttribute('displayed', rows.length)
    this.elTitle.setAttribute('total', events.length)
  }

  // la fonction de filtrage : le texte dans le nom ou la charge ; '!' au début exclut
  #filter () {
    const inverse = this.criteria.startsWith('!')
    const text = inverse ? this.criteria.slice(1) : this.criteria
    if (text === '') { return () => true }
    return row => (row.event.includes(text) || row.detail.includes(text)) !== inverse
  }
}
WComponent.define('view-event', ViewEvent)

css(`
view-event-header { align-items: center; gap: var(--spacing-2); }
`, {name: 'view-event-header'})

/**
 * La zone de gauche de l'en-tête (PC) pour la vue « Custom events » : vider, rafraîchir, filtrer.
 *
 * ```html
 * <view-event-header></view-event-header>
 * ```
 *
 * @fires viewEventClear - Clic sur « vider ».
 * @fires viewEventRefresh - Clic sur « rafraîchir ».
 */
export class ViewEventHeader extends WComponent {
  static display = 'flex'

  attach () {
    this.innerHTML(/* html */ `
      <rc-icon-button flat icon="ban" size="28" title="Vider la liste des événements" data-event="viewEventClear"></rc-icon-button>
      <rc-icon-button flat icon="sync" size="28" title="Rafraîchir la liste des événements" data-event="viewEventRefresh"></rc-icon-button>
      <view-text-filter item="${FILTER_ITEM}"></view-text-filter>`)
  }
}
WComponent.define('view-event-header', ViewEventHeader)
