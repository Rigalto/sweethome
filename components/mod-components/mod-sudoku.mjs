import {WComponent, css} from 'ricochet/ricochet.mjs'

const ITEMS = {
  sum: 'modsudoku-sum',
  length: 'modsudoku-length',
  exclude: 'modsudoku-exclude', // 9 valeurs 'yes' ou 'no' séparées par '|', une par chiffre
  include: 'modsudoku-include',
  duplicate: 'modsudoku-duplicate' // 'yes' : un chiffre peut se répéter
}
const NONE = 'no|no|no|no|no|no|no|no|no'
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9]
const LISTS = {exclude: 'Exclus', include: 'Inclus'}

// les chiffres cochés d'une liste 'yes|no|…'
const digitsOf = value => {
  const flags = (value ?? NONE).split('|')
  return DIGITS.filter(d => flags[d - 1] === 'yes')
}

/**
 * Les combinaisons de `length` chiffres (1 à 9, en ordre croissant, répétés ou non) dont la somme vaut `sum`, sans les
 * chiffres exclus et avec tous les chiffres inclus.
 * @param {{sum: number, length: number, exclude: number[], include: number[], duplicate: boolean}} params
 * @returns {string[]} Les combinaisons, chacune écrite comme '1259'.
 */
export const sudokuCombinations = ({sum, length, exclude, include, duplicate}) => {
  const results = []
  const digits = DIGITS.filter(d => !exclude.includes(d))
  const walk = (start, left, total, prefix) => {
    if (left === 0) {
      if (total === sum && include.every(d => prefix.includes(d))) { results.push(prefix.join('')) }
      return
    }
    for (let i = start; i < digits.length; i++) {
      const d = digits[i]
      if (total + d > sum) { break } // les chiffres suivants sont plus grands
      walk(duplicate ? i : i + 1, left - 1, total + d, [...prefix, d])
    }
  }
  if (length >= 1 && length <= 9 && sum >= 1) { walk(0, length, 0, []) }
  return results
}

css(`
mod-sudoku { display: grid; gap: .5rem; }
mod-sudoku .sdk-pair { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; }
mod-sudoku .sdk-pair > label { display: grid; gap: .15rem; font-size: .85em; color: var(--rc-text-muted); }
mod-sudoku .sdk-digits { display: grid; grid-template-columns: 3.2rem repeat(9, 1fr) auto; align-items: center; gap: .15rem; }
mod-sudoku .sdk-digits > span { font-size: .85em; color: var(--rc-text-muted); }
mod-sudoku .sdk-digits > button {
  min-width: 0; padding: .2rem 0; border: 1px solid var(--rc-border); border-radius: .3rem;
  background: var(--rc-surface-raised); color: var(--rc-text); font: inherit; font-variant-numeric: tabular-nums; cursor: pointer;
}
@media (hover: hover) { mod-sudoku .sdk-digits > button:hover { border-color: var(--rc-accent); } }
mod-sudoku .sdk-digits > button[aria-pressed="true"] { background: var(--rc-selected); border-color: var(--rc-selected); color: var(--rc-surface); font-weight: 600; }
mod-sudoku .sdk-digits[name="exclude"] > button[aria-pressed="true"] { background: var(--rc-danger); border-color: var(--rc-danger); }
mod-sudoku .sdk-count { font-size: .85em; color: var(--rc-text-muted); }
mod-sudoku .sdk-results {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(4.2rem, 1fr)); gap: .2rem; max-height: 18rem; overflow-y: auto;
  padding: .4rem; border-radius: .4rem; background: var(--rc-surface-raised);
}
mod-sudoku .sdk-results:empty { display: none; }
mod-sudoku .sdk-results > button {
  padding: .1rem .2rem; border: none; border-radius: .25rem; background: transparent; color: var(--rc-text-strong);
  font: inherit; font-variant-numeric: tabular-nums; letter-spacing: .08em; cursor: pointer;
}
@media (hover: hover) { mod-sudoku .sdk-results > button:hover { background: color-mix(in oklch, var(--rc-accent) 22%, transparent); } }
mod-sudoku .sdk-results > button[aria-pressed="true"] { color: var(--rc-selected); font-weight: 700; }
`, {name: 'mod-sudoku'})

/**
 * Le module « Sudoku » : les combinaisons de chiffres (1 à 9) qui atteignent une somme donnée avec un nombre de chiffres
 * donné, pour les cages des sudokus « killer ».
 *
 * - **Somme** (1 à 45) et **longueur** (1 à 9) : items `modsudoku-sum` et `modsudoku-length`.
 * - **Exclus**, **inclus** : une rangée de 9 boutons chacune (items `modsudoku-exclude`, `modsudoku-include`, au format
 *   `yes|no|…`), et une icône qui les décoche tous ; un chiffre exclu ne figure dans aucune combinaison, un chiffre
 *   inclus figure dans toutes.
 * - **Doublons** : une case à cocher (item `modsudoku-duplicate`) ; cochée, un chiffre peut se répéter.
 * - **Combinaisons** : leur nombre, et la liste ; un clic sur une combinaison la marque ou la démarque (pour suivre
 *   celles qu'on a éliminées) ; les marques disparaissent quand la liste change.
 *
 * Les combinaisons sont calculées par le composant (`sudokuCombinations`) : ce sont des résultats, pas des réglages
 * (l'ancien item `modsudoku-result` ne sert plus).
 *
 * ```html
 * <mod-container header="Sudoku" module="sudoku" content="mod-sudoku"></mod-container>
 * ```
 *
 * @item {in,out} modsudoku-sum - La somme.
 * @item {in,out} modsudoku-length - Le nombre de chiffres.
 * @item {in,out} modsudoku-exclude - Les chiffres exclus.
 * @item {in,out} modsudoku-include - Les chiffres inclus.
 * @item {in,out} modsudoku-duplicate - `yes` : doublons autorisés.
 * @listens modSudokuDigit - `{list, digit}` : un chiffre cliqué dans une rangée.
 */
export class ModSudoku extends WComponent {
  attach () {
    const row = list => `<div class="sdk-digits" name="${list}"><span>${LISTS[list]}</span>` +
      DIGITS.map(d => `<button type="button" aria-pressed="false" data-event="modSudokuDigit" data-param='{"list": "${list}", "digit": ${d}}'>${d}</button>`).join('') +
      `<rc-icon-button flat size="16" icon="eraser" title="Tout décocher" data-item="${ITEMS[list]}" data-value="${NONE}"></rc-icon-button></div>`
    this.innerHTML(/* html */ `
      <div class="sdk-pair">
        <label>Somme<rc-input type="number" min="1" max="45" required data-item="${ITEMS.sum}" label="Somme"></rc-input></label>
        <label>Longueur<rc-input type="number" min="1" max="9" required data-item="${ITEMS.length}" label="Longueur"></rc-input></label>
      </div>
      ${row('exclude')}
      ${row('include')}
      <rc-checkbox data-item="${ITEMS.duplicate}">Doublons autorisés</rc-checkbox>
      <div class="sdk-count"></div>
      <div class="sdk-results"></div>`)
    const element = this.element
    this.elRows = {exclude: element.querySelector('[name="exclude"]'), include: element.querySelector('[name="include"]')}
    this.elCount = element.querySelector('.sdk-count')
    this.elResults = element.querySelector('.sdk-results')
    this.items = {}
    this.shown = null
    this.observeDom(this.elResults, 'click', 'resultClicked')
    this.listen('modSudokuDigit')
    this.observeItems(Object.values(ITEMS))
  }

  itemsChanged (items) {
    this.items = items
    const params = {
      sum: Number(items[ITEMS.sum] ?? 0),
      length: Number(items[ITEMS.length] ?? 0),
      exclude: digitsOf(items[ITEMS.exclude]),
      include: digitsOf(items[ITEMS.include]),
      duplicate: items[ITEMS.duplicate] === 'yes'
    }
    // l'état des boutons des chiffres : seuls ceux qui changent
    for (const list of Object.keys(LISTS)) {
      for (const button of this.elRows[list].querySelectorAll('button')) {
        const pressed = String(params[list].includes(Number(button.textContent)))
        if (button.getAttribute('aria-pressed') !== pressed) { button.setAttribute('aria-pressed', pressed) }
      }
    }
    const combinations = sudokuCombinations(params)
    const key = combinations.join('|')
    if (key === this.shown) { return }
    this.shown = key
    this.elCount.textContent = combinations.length === 0
      ? 'Aucune combinaison'
      : `${combinations.length} combinaison${combinations.length > 1 ? 's' : ''}`
    this.elResults.innerHTML = combinations.map(c => `<button type="button" aria-pressed="false">${c}</button>`).join('')
  }

  // un chiffre d'une rangée : coché ou décoché dans l'item de la rangée
  modSudokuDigitDispatched ({list, digit}) {
    const flags = (this.items[ITEMS[list]] ?? NONE).split('|')
    flags[digit - 1] = flags[digit - 1] === 'yes' ? 'no' : 'yes'
    this.setItem(ITEMS[list], flags.join('|'))
  }

  // une combinaison : marquée ou démarquée (pas d'item : la marque ne vaut que pour la liste affichée)
  resultClicked (e) {
    const button = e.target.closest('button')
    if (button === null) { return }
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'))
  }
}
WComponent.define('mod-sudoku', ModSudoku)
