import {WComponent, css, keyboard} from 'ricochet/ricochet.mjs'
import {today, parseDate, formatDate, addDays, addMonths, addYears, toIsoDate, upperFirst} from 'ricochet/ricochet-utils.mjs'

const ITEM = 'calendar-date' // la date courante de l'application, au format 'JJ/MM/AAAA'
const ITEM_FORMAT = 'dd/MM/yyyy'
const LOCALE = 'fr-FR'

// la date courante, en ISO (une valeur absente ou invalide de l'item : la date du jour)
const isoOf = value => parseDate(value ?? '', ITEM_FORMAT) ?? today()

// les noms des mois, de janvier à décembre, avec une majuscule : longs dans la liste, courts dans le bandeau (la place
// y est comptée)
const monthNames = format => Array.from({length: 12}, (_, i) => upperFirst(formatDate(toIsoDate(2026, i + 1, 1), format, LOCALE)))
const MONTHS = monthNames('MMMM')
const SHORT_MONTHS = monthNames('MMM')

css(`
mod-calendar { display: grid; gap: .5rem; min-width: 0; }
mod-calendar .cal-bar {
  display: flex; align-items: center; justify-content: space-between; gap: 0; padding: .1rem;
  border-radius: .4rem; background: var(--rc-surface-raised);
}
mod-calendar .cal-step { display: flex; align-items: center; }
mod-calendar .cal-bar rc-icon-button > button { padding: .15rem; }
mod-calendar .cal-step > rc-dropdown > rc-text-button > button { min-width: 2.9rem; justify-content: center;
  padding: .15rem .2rem; color: var(--rc-text-strong); font-weight: 600; }
mod-calendar .cal-months { display: grid; grid-template-columns: repeat(3, 1fr); gap: .15rem; }
mod-calendar .cal-months > rc-text-button[current] > button { color: var(--rc-selected); font-weight: 600; }
mod-calendar .cal-year { display: grid; gap: .3rem; width: 9rem; }
mod-calendar .cal-year > span { font-size: .85em; color: var(--rc-text-muted); }
mod-calendar .cal-footer { justify-content: center; position: relative; padding: .3rem 2rem; }
mod-calendar .cal-footer > [name="date"] { font-weight: 600; font-size: 1.1rem; color: var(--rc-text-strong);
  font-variant-numeric: tabular-nums; }
mod-calendar .cal-footer > rc-icon-button { position: absolute; right: .25rem; }
`, {name: 'mod-calendar'})

/**
 * Le module « Calendrier » : le mois de la date courante de l'application, et les moyens de la changer.
 *
 * **La date courante** est l'item de configuration `calendar-date` (`JJ/MM/AAAA`) : elle est partagée par toute
 * l'application (un champ de date la reprend avec le raccourci `+`, une table la change par un clic sur une date). Le
 * module ne fait que changer cet item ; tout son affichage suit l'item, quelle que soit la source du changement.
 *
 * - **Bandeau du haut** : mois précédent / suivant, la liste des mois, aujourd'hui, année précédente / suivante, le
 *   champ de l'année. Les calculs sont ceux des utilitaires de date de Ricochet (`addMonths`, `addYears` : le 31
 *   devient le dernier jour d'un mois plus court).
 * - **Le mois** : `<rc-month>` de Ricochet ; un clic sur un jour (événement `modCalendarDate {date}`) change l'item.
 * - **Bandeau du bas** : la date courante, et l'icône qui la copie (`data-paste`).
 * - **Clavier**, quand le module a le focus (clic sur son titre) : `←` `→` jour précédent / suivant, `↑` `↓` semaine,
 *   `Ctrl` + `←` `→` mois, `Maj` + `←` `→` année, `Début` aujourd'hui. Quand un jour de la grille a le focus (`Tab`),
 *   les flèches s'y déplacent et `Entrée` le choisit.
 *
 * Seuls les nœuds qui changent sont réécrits : le mois et l'année des boutons, les attributs `month` et `value` de la
 * grille (qui ne déplace que sa mise en évidence dans un même mois), la date du bas.
 *
 * ```html
 * <mod-container header="Calendrier" module="calendar" content="mod-calendar"></mod-container>
 * ```
 *
 * @attr {string} module - Le nom du module (ses touches du clavier).
 * @item {in,out} calendar-date - La date courante.
 * @listens modCalendarDate - `{date}` (ISO) : un jour cliqué dans la grille.
 * @listens modCalendarStep - `{unit, step}` : `unit` = `day`, `month` ou `year`, `step` positif ou négatif.
 * @listens modCalendarToday - La date du jour.
 * @listens modCalendarMonth - `{month}` (1 à 12) : un mois de la liste.
 * @listens modCalendarYear - `{value}` : l'année tapée.
 */
export class ModCalendar extends WComponent {
  attach () {
    const months = MONTHS.map((name, i) => `<rc-text-button flat name="m${i + 1}" data-event="modCalendarMonth"` +
      ` data-param='{"month": ${i + 1}}' data-close>${name}</rc-text-button>`).join('')
    this.innerHTML(/* html */ `
      <div class="cal-bar">
        <span class="cal-step" name="month">
          <rc-icon-button flat icon="caretleft" size="18" title="Mois précédent (Ctrl+←)" data-event="modCalendarStep" data-param='{"unit": "month", "step": -1}'></rc-icon-button>
          <rc-dropdown flat title="Choisir le mois" name="month"><div class="cal-months">${months}</div></rc-dropdown>
          <rc-icon-button flat icon="caretright" size="18" title="Mois suivant (Ctrl+→)" data-event="modCalendarStep" data-param='{"unit": "month", "step": 1}'></rc-icon-button>
        </span>
        <rc-icon-button flat icon="today" size="18" title="Aujourd'hui (Début)" data-event="modCalendarToday"></rc-icon-button>
        <span class="cal-step" name="year">
          <rc-icon-button flat icon="caretleft" size="18" title="Année précédente (Maj+←)" data-event="modCalendarStep" data-param='{"unit": "year", "step": -1}'></rc-icon-button>
          <rc-dropdown flat title="Choisir l'année" name="year">
            <div class="cal-year">
              <rc-input type="number" min="1" max="9999" required commit="enter" label="Année" data-event="modCalendarYear"></rc-input>
              <span>Entrée pour appliquer</span>
            </div>
          </rc-dropdown>
          <rc-icon-button flat icon="caretright" size="18" title="Année suivante (Maj+→)" data-event="modCalendarStep" data-param='{"unit": "year", "step": 1}'></rc-icon-button>
        </span>
      </div>
      <rc-month weeks="6" event="modCalendarDate" labels="Lu, Ma, Me, Je, Ve, Sa, Di"></rc-month>
      <div class="cal-bar cal-footer">
        <span name="date"></span>
        <rc-icon-button flat icon="copy" size="18" title="Copier la date"></rc-icon-button>
      </div>`)
    const element = this.element
    this.elMonth = element.querySelector('rc-dropdown[name="month"]')
    this.elYear = element.querySelector('rc-dropdown[name="year"]')
    this.elYearInput = element.querySelector('rc-input')
    this.elGrid = element.querySelector('rc-month')
    this.elDate = element.querySelector('.cal-footer > [name="date"]')
    this.elCopy = element.querySelector('.cal-footer > rc-icon-button')
    this.date = null // la date affichée, ISO
    const step = (key, unit, value) => ({key, action: {event: 'modCalendarStep', param: {unit, step: value}}})
    keyboard.setModuleKeys(element.getAttribute('module') ?? 'calendar', [
      step('ArrowLeft', 'day', -1), step('ArrowRight', 'day', 1), step('ArrowUp', 'day', -7), step('ArrowDown', 'day', 7),
      step('Ctrl-ArrowLeft', 'month', -1), step('Ctrl-ArrowRight', 'month', 1),
      step('Shift-ArrowLeft', 'year', -1), step('Shift-ArrowRight', 'year', 1),
      {key: 'Home', action: {event: 'modCalendarToday'}}
    ], this)
    this.listen(['modCalendarDate', 'modCalendarStep', 'modCalendarToday', 'modCalendarMonth', 'modCalendarYear'])
    this.observeItems([ITEM])
  }

  // ////////////////////////////////////////////
  // Changements de la date : ils passent tous par l'item
  // ////////////////////////////////////////////

  modCalendarDateDispatched ({date}) { this.#set(date) }

  modCalendarStepDispatched ({unit, step}) {
    const date = this.#current()
    this.#set(unit === 'year' ? addYears(date, step) : unit === 'month' ? addMonths(date, step) : addDays(date, step))
  }

  modCalendarTodayDispatched () { this.#set(today()) }

  modCalendarMonthDispatched ({month}) {
    const date = this.#current()
    this.#set(addMonths(date, month - Number(date.slice(5, 7))))
  }

  modCalendarYearDispatched ({value}) {
    const year = Number(value)
    if (!Number.isInteger(year) || year < 1 || year > 9999) { return }
    const date = this.#current()
    this.#set(addYears(date, year - Number(date.slice(0, 4))))
    this.emit('dropdownClose', {})
  }

  // la date courante, ISO : celle de l'item, reçue par itemsChanged
  #current () { return this.date ?? today() }

  #set (date) {
    if (date === null || date === undefined || date < '0001-01-01' || date > '9999-12-31') { return }
    this.setItem(ITEM, formatDate(date, ITEM_FORMAT))
  }

  // ////////////////////////////////////////////
  // Affichage : il suit l'item ; seuls les nœuds qui changent sont réécrits
  // ////////////////////////////////////////////

  itemsChanged (items) {
    const date = isoOf(items[ITEM])
    if (date === this.date) { return }
    const before = this.date ?? ''
    this.date = date
    const month = date.slice(0, 7)
    if (month !== before.slice(0, 7)) {
      this.elGrid.setAttribute('month', month)
      this.elMonth.setAttribute('label', SHORT_MONTHS[Number(date.slice(5, 7)) - 1])
      this.element.querySelector('.cal-months > [current]')?.removeAttribute('current')
      this.element.querySelector(`.cal-months > [name="m${Number(date.slice(5, 7))}"]`)?.setAttribute('current', '')
    }
    if (date.slice(0, 4) !== before.slice(0, 4)) {
      const year = String(Number(date.slice(0, 4)))
      this.elYear.setAttribute('label', year)
      this.elYearInput.setAttribute('value', year)
    }
    this.elGrid.setAttribute('value', date)
    const text = formatDate(date, ITEM_FORMAT)
    this.elDate.textContent = text
    this.elDate.title = formatDate(date, {dateStyle: 'full'}, LOCALE)
    this.elCopy.dataset.paste = text
  }
}
WComponent.define('mod-calendar', ModCalendar)
