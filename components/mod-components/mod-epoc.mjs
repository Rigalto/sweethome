import {WComponent, css, session} from 'ricochet/ricochet.mjs'
import {formatDuration} from 'ricochet/ricochet-utils.mjs'

const CONVERSION_ITEM = 'modepoc-conversion-$' // la conversion choisie, propre à chaque brique
const SESSION_NAME = 'mod-epoc' // le nombre en cours de conversion de chaque brique, dans la session de Ricochet
const LOCALE = 'fr-FR'
const QUARTER_ORIGIN = new Date(2019, 0, 1).getTime() // les 'quarters' : des quarts d'heure depuis le 01/01/2019

// les conversions : le libellé du nombre, du résultat, et le calcul (nombre → millisecondes) ; 'date' : le résultat
// est un instant (sinon une durée)
const CONVERSIONS = {
  epoc: {label: 'Epoc (s)', input: 'Secondes depuis le 01/01/1970', date: true, ms: n => n * 1000},
  epocms: {label: 'Epoc (ms)', input: 'Millisecondes depuis le 01/01/1970', date: true, ms: n => n},
  quarter: {label: 'Quarter', input: 'Quarts d\'heure depuis le 01/01/2019', date: true, ms: n => QUARTER_ORIGIN + n * 900000},
  time: {label: 'Durée (s)', input: 'Secondes', date: false, ms: n => n * 1000},
  timems: {label: 'Durée (ms)', input: 'Millisecondes', date: false, ms: n => n}
}
// « maintenant », dans l'unité de chaque conversion d'instant
const NOW = {
  epoc: now => Math.floor(now / 1000),
  epocms: now => now,
  quarter: now => Math.floor((now - QUARTER_ORIGIN) / 900000)
}

const DATE_TIME = new Intl.DateTimeFormat(LOCALE, {dateStyle: 'full', timeStyle: 'medium'})

// le résultat d'une conversion : le texte principal et une précision (UTC pour un instant, l'écriture courte pour une
// durée) ; null si le nombre n'est pas convertible
const convert = (conversion, text) => {
  const {date, ms} = CONVERSIONS[conversion]
  if (!/^\d+$/.test(text)) { return null }
  const value = ms(Number(text))
  if (date) {
    const instant = new Date(value)
    if (Number.isNaN(instant.getTime())) { return null }
    return {main: DATE_TIME.format(instant), detail: `UTC : ${instant.toISOString().replace('T', ' ').replace('Z', '')}`}
  }
  return {main: formatDuration(value, {locale: LOCALE}), detail: formatDuration(value, {locale: LOCALE, style: 'short'})}
}

css(`
mod-epoc { display: grid; gap: .5rem; }
mod-epoc .epoc-label { font-size: .85em; color: var(--rc-text-muted); }
mod-epoc .epoc-result {
  display: grid; grid-template-columns: 1fr auto; align-items: start; gap: .3rem; padding: .4rem .5rem;
  border-radius: .4rem; background: var(--rc-surface-raised);
}
mod-epoc .epoc-main { color: var(--rc-text-strong); font-weight: 600; overflow-wrap: anywhere; }
mod-epoc .epoc-detail { font-size: .85em; color: var(--rc-text-muted); font-variant-numeric: tabular-nums; }
mod-epoc .epoc-result[invalid] .epoc-main { color: var(--rc-text-faint); font-weight: normal; }
`, {name: 'mod-epoc'})

/**
 * Le module « Epoc » : un nombre converti en instant (epoc en secondes ou en millisecondes, « quarter » des données
 * historisées) ou en durée (en secondes ou en millisecondes, le temps depuis la mise sous tension par exemple).
 *
 * - **Conversion** : une liste ; le choix est l'item `modepoc-conversion-$`, propre à chaque brique.
 * - **Nombre** : un entier positif ; il est gardé dans la session de Ricochet (`mod-epoc`, un nombre par brique, comme
 *   la conversion : un nombre n'a de sens qu'avec son unité) ; il survit à un rechargement de la page.
 * - **Résultat** : un instant en heure locale (avec sa valeur UTC dessous), ou une durée en toutes lettres (avec son
 *   écriture courte) ; l'icône de droite le copie (`data-paste`).
 * - **Maintenant** : un bouton de l'en-tête du module met l'instant présent dans le nombre, dans l'unité de la
 *   conversion (masqué pour une durée).
 *
 * Seuls les nœuds qui changent sont réécrits.
 *
 * ```html
 * <mod-container header="Epoc" module="epoc" content="mod-epoc"></mod-container>
 * ```
 *
 * @item {in,out} modepoc-conversion-$ - La conversion : `epoc`, `epocms`, `quarter`, `time`, `timems`.
 * @listens modEpocValue - `{value}` : le nombre tapé, valide.
 * @listens modEpocNow - L'instant présent.
 * @listens routeChanged - La brique : son nombre.
 */
export class ModEpoc extends WComponent {
  attach () {
    const options = Object.entries(CONVERSIONS).map(([key, {label}]) => `${label}#${key}`).join('|')
    this.innerHTML(/* html */ `
      <span slot="module-actions">
        <rc-icon-button flat size="18" icon="clock" title="Maintenant" name="now" data-event="modEpocNow"></rc-icon-button>
      </span>
      <rc-select data-item="${CONVERSION_ITEM}" options="${options}" label="Conversion"></rc-select>
      <div class="epoc-label" name="input"></div>
      <rc-input pattern="\\d+" required data-event="modEpocValue" label="Nombre à convertir"></rc-input>
      <div class="epoc-result">
        <div>
          <div class="epoc-main"></div>
          <div class="epoc-detail"></div>
        </div>
        <rc-icon-button flat size="18" icon="copy" title="Copier le résultat"></rc-icon-button>
      </div>`)
    const element = this.element
    this.elInputLabel = element.querySelector('[name="input"]')
    this.elInput = element.querySelector('rc-input')
    this.elResult = element.querySelector('.epoc-result')
    this.elMain = element.querySelector('.epoc-main')
    this.elDetail = element.querySelector('.epoc-detail')
    this.elCopy = this.elResult.querySelector('rc-icon-button')
    this.elNow = element.querySelector('[name="now"]')
    this.scope = null // la brique (le scope de la route) : chacune a son nombre
    this.value = '0'
    this.conversion = null
    this.shown = {main: null, detail: null}
    this.listen(['modEpocValue', 'modEpocNow', 'routeChanged'])
    this.observeItems([CONVERSION_ITEM])
  }

  itemsChanged (items) {
    const conversion = CONVERSIONS[items[CONVERSION_ITEM]] === undefined ? 'epoc' : items[CONVERSION_ITEM]
    if (conversion === this.conversion) { return }
    this.conversion = conversion
    this.elInputLabel.textContent = CONVERSIONS[conversion].input
    this.elNow.hidden = NOW[conversion] === undefined
    this.#show()
  }

  routeChangedDispatched ({scope}) {
    if (scope === this.scope) { return }
    this.scope = scope
    const value = String(session.get(SESSION_NAME, {})[scope] ?? '0')
    this.elInput.setAttribute('value', value)
    this.#value(value)
  }

  modEpocValueDispatched ({value}) { this.#value(value) }

  modEpocNowDispatched () {
    const now = NOW[this.conversion]
    if (now === undefined) { return }
    const value = String(now(Date.now()))
    this.elInput.setAttribute('value', value)
    this.#value(value)
  }

  // un nouveau nombre : gardé dans la session, pour la brique
  #value (value) {
    if (value === this.value) { return }
    this.value = value
    const values = session.get(SESSION_NAME, {})
    values[this.scope ?? ''] = value
    session.set(SESSION_NAME, values)
    this.#show()
  }

  // le résultat : seuls les textes qui changent sont réécrits
  #show () {
    if (this.conversion === null) { return }
    const result = convert(this.conversion, this.value) ?? {main: 'Nombre à convertir invalide', detail: ''}
    if (result.main !== this.shown.main) {
      this.elMain.textContent = result.main
      this.shown.main = result.main
      this.elCopy.dataset.paste = result.main
    }
    if (result.detail !== this.shown.detail) {
      this.elDetail.textContent = result.detail
      this.shown.detail = result.detail
    }
    this.elResult.toggleAttribute('invalid', result.detail === '')
    this.elCopy.toggleAttribute('disabled', result.detail === '')
  }
}
WComponent.define('mod-epoc', ModEpoc)
