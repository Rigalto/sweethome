import {$global, WComponent, css, displayMode, escapeHtml} from 'ricochet/ricochet.mjs'
import '/components/view-components/view-shared.mjs'

const FILTER_ITEM = 'view-timeline-filter'

/**
 * La vue « Timeline » : les derniers enregistrements du débogage de Ricochet (`$global.logs.timeline`), les plus
 * récents en haut : événements du bus, changements d'items de configuration et requêtes Ajax de SweetHome.
 *
 * | Colonne | Contenu |
 * | --- | --- |
 * | Time | l'heure de l'enregistrement |
 * | Nature | `Event`, `Item` ou `Ajax` |
 * | Entité | le nom de l'événement, de l'item ou l'adresse de la requête |
 * | Detail | la charge de l'événement, le changement de l'item (avant ⇒ après) |
 *
 * Le filtre (item `view-timeline-filter`) garde les lignes dont l'entité ou le détail contient le texte ; un filtre
 * qui commence par `!` les exclut. Sur téléphone, les noms longs de la colonne « Entité » sont coupés pour que la table
 * tienne dans la largeur. La liste n'est pas mise à jour toute seule : les actions « vider » et « rafraîchir »
 * sont dans l'en-tête de la vue et dans la zone de gauche de l'en-tête (PC).
 *
 * ```html
 * <view-timeline></view-timeline>
 * ```
 *
 * @item {in} view-timeline-filter - Le texte du filtre.
 * @listens viewTimelineClear - Vide la liste des enregistrements.
 * @listens viewTimelineRefresh - Refait la liste.
 */
export class ViewTimeline extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="tml" actions="timelineClear timelineRefresh timelineFilter"></view-title>
        <table class="rc-table rc-table-grid rc-table-striped">
          <thead><tr><th>Time</th><th>Nature</th><th>Entité</th><th>Detail</th></tr></thead>
          <tbody></tbody>
        </table>
      </div>`)
    this.elTitle = this.element.querySelector('view-title')
    this.elBody = this.element.querySelector('tbody')
    this.criteria = ''
    this.listen(['viewTimelineClear', 'viewTimelineRefresh'])
    this.observeItems([FILTER_ITEM])
  }

  itemsChanged (items) {
    this.criteria = items[FILTER_ITEM] ?? ''
    this.update()
  }

  viewTimelineClearDispatched () {
    $global.logs.timeline.length = 0
    this.update()
  }

  viewTimelineRefreshDispatched () { this.update() }

  /** Refait la liste, filtrée, et le compteur de l'en-tête. */
  update () {
    const timeline = $global.logs.timeline
    const entityClass = displayMode === 'phone' ? ' class="rc-wrap"' : '' // téléphone : les noms longs sont coupés
    const rows = timeline.map(record => ({...ViewTimeline.#nature(record), time: record.time, detail: record.detail ?? ''}))
      .filter(this.#filter())
    this.elBody.innerHTML = rows.map(row => `<tr><td class="rc-nowrap">${escapeHtml(row.time)}</td>` +
      `<td>${row.nature}</td><td${entityClass}>${escapeHtml(row.entity)}</td><td class="rc-wrap">${escapeHtml(row.detail)}</td></tr>`).join('')
    this.elTitle.setAttribute('displayed', rows.length)
    this.elTitle.setAttribute('total', timeline.length)
  }

  // la nature et l'entité d'un enregistrement
  static #nature (record) {
    if (record.ajax !== undefined) { return {nature: 'Ajax', entity: String(record.ajax)} }
    if (record.item !== undefined) { return {nature: 'Item', entity: String(record.item)} }
    if (record.event !== undefined) { return {nature: 'Event', entity: String(record.event)} }
    return {nature: '', entity: ''}
  }

  // la fonction de filtrage : le texte dans l'entité ou le détail ; '!' au début exclut
  #filter () {
    const inverse = this.criteria.startsWith('!')
    const text = inverse ? this.criteria.slice(1) : this.criteria
    if (text === '') { return () => true }
    return row => (row.entity.includes(text) || row.detail.includes(text)) !== inverse
  }
}
WComponent.define('view-timeline', ViewTimeline)

css(`
view-timeline-header { align-items: center; gap: var(--spacing-2); }
`, {name: 'view-timeline-header'})

/**
 * La zone de gauche de l'en-tête (PC) pour la vue « Timeline » : vider, rafraîchir, filtrer.
 *
 * ```html
 * <view-timeline-header></view-timeline-header>
 * ```
 *
 * @fires viewTimelineClear - Clic sur « vider ».
 * @fires viewTimelineRefresh - Clic sur « rafraîchir ».
 */
export class ViewTimelineHeader extends WComponent {
  static display = 'flex'

  attach () {
    this.innerHTML(/* html */ `
      <rc-icon-button flat icon="ban" size="28" title="Vider la liste des enregistrements" data-event="viewTimelineClear"></rc-icon-button>
      <rc-icon-button flat icon="sync" size="28" title="Rafraîchir la liste des enregistrements" data-event="viewTimelineRefresh"></rc-icon-button>
      <view-text-filter item="${FILTER_ITEM}"></view-text-filter>`)
  }
}
WComponent.define('view-timeline-header', ViewTimelineHeader)
