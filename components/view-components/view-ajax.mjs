import {$global, WComponent, css, displayMode, escapeHtml} from 'ricochet/ricochet.mjs'
import '/components/view-components/view-shared.mjs'

const FILTER_ITEM = 'view-ajax-filter'

/**
 * La vue « Requêtes » : les dernières requêtes envoyées par l'application (journal `ajax` du débogage,
 * `$global.logs.ajax`, rempli par `logRequest` de Ricochet), les plus récentes en haut.
 *
 * | Colonne | Contenu |
 * | --- | --- |
 * | Time | l'heure de la réponse |
 * | Source | où la donnée a été cherchée : `serveur` (le serveur de SweetHome), `api` (un autre site) ; plus tard `drive`, `cache` |
 * | Url | l'adresse de la requête |
 * | Status | le statut de la réponse |
 * | Durée | la durée, en millisecondes |
 * | Detail | les données envoyées |
 *
 * Le filtre (item `view-ajax-filter`) garde les lignes dont la source, l'adresse ou les données contiennent le texte ;
 * un filtre qui commence par `!` les exclut. La liste n'est pas mise à jour toute seule : les actions « vider » et
 * « rafraîchir » sont dans l'en-tête de la vue et dans la zone de gauche de l'en-tête (PC). Sur téléphone, la source et
 * le statut ne sont pas affichés, pour que la table tienne dans la largeur.
 *
 * ```html
 * <view-ajax></view-ajax>
 * ```
 *
 * @item {in} view-ajax-filter - Le texte du filtre.
 * @listens viewAjaxClear - Vide la liste des requêtes.
 * @listens viewAjaxRefresh - Refait la liste.
 */
export class ViewAjax extends WComponent {
  attach () {
    this.phone = displayMode === 'phone'
    const head = this.phone
      ? '<th>Time</th><th>Url</th><th class="rc-right">ms</th><th>Detail</th>'
      : '<th>Time</th><th>Source</th><th>Url</th><th class="rc-right">Status</th><th class="rc-right">Durée (ms)</th><th>Detail</th>'
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="ajx" actions="ajaxClear ajaxRefresh ajaxFilter"></view-title>
        <table class="rc-table rc-table-grid rc-table-striped">
          <thead><tr>${head}</tr></thead>
          <tbody></tbody>
        </table>
      </div>`)
    this.elTitle = this.element.querySelector('view-title')
    this.elBody = this.element.querySelector('tbody')
    this.criteria = ''
    this.listen(['viewAjaxClear', 'viewAjaxRefresh'])
    this.observeItems([FILTER_ITEM])
  }

  itemsChanged (items) {
    this.criteria = items[FILTER_ITEM] ?? ''
    this.update()
  }

  viewAjaxClearDispatched () {
    const log = $global.logs.ajax
    if (Array.isArray(log)) { log.length = 0 }
    this.update()
  }

  viewAjaxRefreshDispatched () { this.update() }

  /** Refait la liste, filtrée, et le compteur de l'en-tête. */
  update () {
    const log = $global.logs.ajax ?? []
    const rows = log.map(record => ({
      time: record.time,
      source: String(record.source ?? 'serveur'),
      url: String(record.url ?? ''),
      status: record.status,
      duration: record.duration,
      body: String(record.body ?? '')
    })).filter(this.#filter())
    const cell = (value, attrs = '') => `<td${attrs}>${escapeHtml(value ?? '')}</td>`
    this.elBody.innerHTML = rows.map(row => '<tr>' + cell(row.time, ' class="rc-nowrap"') +
      (this.phone ? '' : cell(row.source)) + cell(row.url, ' class="rc-wrap"') +
      (this.phone ? '' : cell(row.status, ' class="rc-num"')) + cell(row.duration, ' class="rc-num"') +
      cell(row.body, ' class="rc-wrap"') + '</tr>').join('')
    this.elTitle.setAttribute('displayed', rows.length)
    this.elTitle.setAttribute('total', log.length)
  }

  // la fonction de filtrage : le texte dans la source, l'adresse ou les données ; '!' au début exclut
  #filter () {
    const inverse = this.criteria.startsWith('!')
    const text = inverse ? this.criteria.slice(1) : this.criteria
    if (text === '') { return () => true }
    return row => (row.source.includes(text) || row.url.includes(text) || row.body.includes(text)) !== inverse
  }
}
WComponent.define('view-ajax', ViewAjax)

css(`
view-ajax-header { align-items: center; gap: var(--spacing-2); }
`, {name: 'view-ajax-header'})

/**
 * La zone de gauche de l'en-tête (PC) pour la vue « Requêtes » : vider, rafraîchir, filtrer.
 *
 * ```html
 * <view-ajax-header></view-ajax-header>
 * ```
 *
 * @fires viewAjaxClear - Clic sur « vider ».
 * @fires viewAjaxRefresh - Clic sur « rafraîchir ».
 */
export class ViewAjaxHeader extends WComponent {
  static display = 'flex'

  attach () {
    this.innerHTML(/* html */ `
      <rc-icon-button flat icon="ban" size="28" title="Vider la liste des requêtes" data-event="viewAjaxClear"></rc-icon-button>
      <rc-icon-button flat icon="sync" size="28" title="Rafraîchir la liste des requêtes" data-event="viewAjaxRefresh"></rc-icon-button>
      <view-text-filter item="${FILTER_ITEM}"></view-text-filter>`)
  }
}
WComponent.define('view-ajax-header', ViewAjaxHeader)
