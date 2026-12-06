import {WComponent, css, keyboard, session, writeClipboard} from 'ricochet/ricochet.mjs'

// ////////////////////////////////////////////
// Moteur de calcul
// ////////////////////////////////////////////

const MAX_DIGITS = 16 // chiffres d'un nombre tapé
const PRECISION = 15 // chiffres significatifs d'un résultat (0,1 + 0,2 = 0,3)
const SYMBOLS = {'+': '+', '-': '−', '*': '×', '/': '÷'}
const ERRORS = {
  zero: 'Impossible de diviser par zéro',
  undefined: 'Résultat non défini',
  invalid: 'Entrée non valide',
  overflow: 'Dépassement de capacité'
}

// le nombre affiché, arrondi à 15 chiffres significatifs, en texte brut (point décimal, sans espaces)
const toText = value => {
  const rounded = Number(value.toPrecision(PRECISION))
  if (Object.is(rounded, -0)) { return '0' }
  const size = Math.abs(rounded)
  if (size !== 0 && (size >= 1e16 || size < 1e-15)) { return rounded.toExponential(PRECISION - 1).replace(/\.?0+e/, 'e') }
  return String(rounded)
}

/**
 * Un nombre en texte brut (`-1234.5`, `1.2e+21`) mis en forme pour l'écran : chiffres groupés par milliers (espace
 * fine insécable), virgule décimale.
 * @param {string} text - Le nombre en texte brut.
 * @returns {string} Le nombre mis en forme.
 */
export const formatNumber = text => {
  const [mantissa, exponent] = text.split('e')
  const [whole, decimals] = mantissa.split('.')
  const sign = whole.startsWith('-') ? '-' : ''
  const digits = sign === '' ? whole : whole.slice(1)
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return sign + grouped + (decimals === undefined ? '' : `,${decimals}`) + (exponent === undefined ? '' : `e${exponent}`)
}

/**
 * Le moteur de la calculatrice, sur le modèle de la calculatrice standard de Windows : il reçoit des touches et tient
 * l'écran (la ligne du calcul et la valeur). Il ne connaît ni le DOM, ni les événements : le composant lui passe les
 * touches et affiche ce qu'il renvoie. Son état est un objet simple, que le composant garde dans la session.
 *
 * | Touche | Effet |
 * | --- | --- |
 * | `0` à `9`, `.` | le nombre tapé ; après un résultat, un nouveau nombre |
 * | `+`, `-`, `*`, `/` | l'opération ; une opération en attente est d'abord calculée |
 * | `=` | le résultat ; répété, refait la dernière opération (`2 + 3 = = =` : 5, 8, 11) |
 * | `%` | pour `+` et `−` : ce pourcentage de la première valeur ; pour `×` et `÷` : la valeur divisée par 100 |
 * | `inv`, `sqr`, `sqrt` | 1/x, x², √x de la valeur affichée |
 * | `neg` | change le signe de la valeur affichée |
 * | `back` | efface le dernier chiffre tapé (après un résultat : efface la ligne du calcul) |
 * | `ce` | efface la valeur affichée |
 * | `c` | efface tout |
 *
 * Les résultats sont arrondis à 15 chiffres significatifs. Une division par zéro, la racine d'un nombre négatif
 * affichent un message ; seuls un chiffre, `back`, `ce` et `c` sont alors acceptés, et repartent de zéro.
 */
export class Calculator {
  /**
   * @param {object} [state] - Un état gardé (voir `state`) ; par défaut, une calculatrice vide.
   */
  constructor (state = null) {
    this.state = {
      entry: '0', // la valeur affichée, en texte brut
      left: null, // la première valeur d'une opération en attente
      operator: null, // l'opération en attente
      expression: '', // la ligne du calcul
      fresh: true, // la prochaine touche de chiffre commence un nouveau nombre
      done: false, // la valeur affichée est le résultat de '='
      last: null, // la dernière opération de '=', {operator, right}, pour '=' répété
      error: null // le message d'erreur affiché
    }
    if (state !== null && typeof state === 'object') { Object.assign(this.state, state) }
  }

  /** La valeur affichée, mise en forme, ou le message d'erreur. */
  get display () { return this.state.error ?? formatNumber(this.state.entry) }

  /** La ligne du calcul. */
  get expression () { return this.state.expression }

  /** La valeur à copier : le nombre affiché, virgule décimale, sans espaces ; vide en cas d'erreur. */
  get copyText () { return this.state.error === null ? this.state.entry.replace('.', ',') : '' }

  /**
   * Traite une touche.
   * @param {string} key - La touche (voir le tableau).
   * @returns {boolean} Vrai si l'écran a pu changer.
   */
  press (key) {
    const s = this.state
    if (s.error !== null) {
      if (!/^([0-9.]|back|ce|c)$/.test(key)) { return false }
      this.#reset()
      if (key === 'back' || key === 'ce' || key === 'c') { return true }
    }
    if (/^[0-9]$/.test(key)) {
      this.#digit(key)
    } else if (key === '.') {
      this.#point()
    } else if (key in SYMBOLS) {
      this.#operator(key)
    } else if (key === '=') {
      this.#equals()
    } else if (key === '%') {
      this.#percent()
    } else if (key === 'inv' || key === 'sqr' || key === 'sqrt') {
      this.#unary(key)
    } else if (key === 'neg') {
      this.#negate()
    } else if (key === 'back') {
      this.#back()
    } else if (key === 'ce') {
      s.entry = '0'
      s.fresh = false
      if (s.done) { this.#reset() }
    } else if (key === 'c') {
      this.#reset()
    } else {
      return false
    }
    return true
  }

  #reset () {
    Object.assign(this.state, {entry: '0', left: null, operator: null, expression: '', fresh: true, done: false, last: null, error: null})
  }

  // un nombre neuf : après un résultat seul (sans opération en attente), la ligne du calcul s'efface
  #start (text) {
    const s = this.state
    if (s.done || s.operator === null) {
      s.expression = ''
      if (s.done) { s.last = null }
    }
    s.entry = text
    s.fresh = false
    s.done = false
  }

  #digit (digit) {
    const s = this.state
    if (s.fresh) {
      this.#start(digit)
    } else if (s.entry.replace(/[-.]/g, '').length < MAX_DIGITS) {
      s.entry = s.entry === '0' ? digit : s.entry === '-0' ? `-${digit}` : s.entry + digit
    }
  }

  #point () {
    const s = this.state
    if (s.fresh) {
      this.#start('0.')
    } else if (!s.entry.includes('.') && !s.entry.includes('e')) {
      s.entry += '.'
    }
  }

  #operator (operator) {
    const s = this.state
    if (s.operator !== null && !s.fresh) {
      // une opération en attente et un second nombre tapé : elle est calculée d'abord
      const result = this.#compute(s.left, s.operator, Number(s.entry))
      if (result === null) { return }
      s.entry = result
    }
    s.left = Number(s.entry)
    s.operator = operator
    s.expression = `${formatNumber(s.entry)} ${SYMBOLS[operator]}`
    s.fresh = true
    s.done = false
  }

  #equals () {
    const s = this.state
    let left
    let operator
    let right
    if (s.operator !== null) {
      left = s.left
      operator = s.operator
      right = Number(s.entry) // '5 + =' : 5 + 5, comme Windows
    } else if (s.done && s.last !== null) {
      left = Number(s.entry)
      operator = s.last.operator
      right = s.last.right
    } else {
      s.expression = `${formatNumber(s.entry)} =`
      s.fresh = true
      s.done = true
      return
    }
    const expression = `${formatNumber(toText(left))} ${SYMBOLS[operator]} ${formatNumber(toText(right))} =`
    const result = this.#compute(left, operator, right)
    if (result === null) {
      s.expression = expression
      return
    }
    Object.assign(s, {entry: result, left: null, operator: null, expression, fresh: true, done: true, last: {operator, right}})
  }

  #percent () {
    const s = this.state
    const value = Number(s.entry)
    let result = 0
    if (s.operator === '+' || s.operator === '-') {
      result = s.left * value / 100
    } else if (s.operator === '*' || s.operator === '/') {
      result = value / 100
    }
    s.entry = toText(result)
    s.expression = s.operator === null
      ? formatNumber(s.entry)
      : `${formatNumber(toText(s.left))} ${SYMBOLS[s.operator]} ${formatNumber(s.entry)}`
    s.fresh = true
    s.done = false
  }

  #unary (key) {
    const s = this.state
    const value = Number(s.entry)
    const name = {inv: '1/', sqr: 'sqr', sqrt: '√'}[key]
    const shown = `${name}(${formatNumber(s.entry)})`
    s.expression = s.operator === null ? shown : `${formatNumber(toText(s.left))} ${SYMBOLS[s.operator]} ${shown}`
    if (key === 'inv' && value === 0) { return this.#fail('zero') }
    if (key === 'sqrt' && value < 0) { return this.#fail('invalid') }
    const result = key === 'inv' ? 1 / value : key === 'sqr' ? value * value : Math.sqrt(value)
    if (!Number.isFinite(result)) { return this.#fail('overflow') }
    s.entry = toText(result)
    s.fresh = true
    s.done = false
  }

  #negate () {
    const s = this.state
    if (s.entry === '0') { return }
    s.entry = s.entry.startsWith('-') ? s.entry.slice(1) : `-${s.entry}`
  }

  #back () {
    const s = this.state
    if (s.fresh) {
      // sur un résultat, seule la ligne du calcul s'efface
      if (s.done) { s.expression = '' }
      return
    }
    const entry = s.entry.slice(0, -1)
    s.entry = entry === '' || entry === '-' ? '0' : entry
  }

  // une opération ; null en cas d'erreur (l'état est alors en erreur)
  #compute (left, operator, right) {
    if (operator === '/' && right === 0) { return this.#fail(left === 0 ? 'undefined' : 'zero') }
    const result = operator === '+'
      ? left + right
      : operator === '-' ? left - right : operator === '*' ? left * right : left / right
    if (!Number.isFinite(result)) { return this.#fail('overflow') }
    return toText(result)
  }

  #fail (error) {
    const s = this.state
    Object.assign(s, {error: ERRORS[error], left: null, operator: null, fresh: true, done: true, last: null})
    return null
  }
}

// ////////////////////////////////////////////
// Composant
// ////////////////////////////////////////////

const SESSION_NAME = 'mod-calculator' // l'état du moteur, dans la session de Ricochet

// les touches, rangée par rangée : [touche du moteur, texte, classe, infobulle]
const KEYS = [
  ['%', '%', 'function', 'Pourcentage (%)'],
  ['ce', 'CE', 'clear', 'Effacer la valeur (Suppr)'],
  ['c', 'C', 'clear', 'Tout effacer'],
  ['back', '⌫', 'clear', 'Effacer le dernier chiffre (Retour arrière)'],
  ['inv', '¹/x', 'function', 'Inverse (r)'],
  ['sqr', 'x²', 'function', 'Carré (q)'],
  ['sqrt', '²√x', 'function', 'Racine carrée (@)'],
  ['/', '÷', 'function', 'Division (/)'],
  ['7', '7', 'digit'], ['8', '8', 'digit'], ['9', '9', 'digit'],
  ['*', '×', 'function', 'Multiplication (*)'],
  ['4', '4', 'digit'], ['5', '5', 'digit'], ['6', '6', 'digit'],
  ['-', '−', 'function', 'Soustraction (-)'],
  ['1', '1', 'digit'], ['2', '2', 'digit'], ['3', '3', 'digit'],
  ['+', '+', 'function', 'Addition (+)'],
  ['neg', '+/−', 'digit', 'Changer le signe (F9)'],
  ['0', '0', 'digit'],
  ['.', ',', 'digit', 'Virgule (, ou .)'],
  ['=', '=', 'equals', 'Résultat (Entrée ou =)']
]

// une touche du clavier (écrite par Ricochet 'Shift-…') → touche du moteur
const KEYBOARD = {Enter: '=', '=': '=', ',': '.', '.': '.', Backspace: 'back', Delete: 'ce', r: 'inv', R: 'inv', q: 'sqr', Q: 'sqr', '@': 'sqrt', F9: 'neg'}
const keyOf = pressed => {
  const key = pressed.replace(/^Shift-/, '')
  return KEYBOARD[key] ?? key
}

css(`
mod-calculator { display: grid; gap: .5rem; }
mod-calculator .calc-screen {
  padding: .4rem .6rem; border-radius: .4rem; background: var(--rc-surface-raised); text-align: right; min-width: 0;
}
mod-calculator .calc-expression { min-height: 1.3em; font-size: .85em; color: var(--rc-text-muted); overflow-wrap: anywhere; }
mod-calculator .calc-display {
  font-size: 1.9rem; font-weight: 600; line-height: 1.2; color: var(--rc-text-strong);
  font-variant-numeric: tabular-nums; overflow-wrap: anywhere;
}
mod-calculator .calc-display.calc-long { font-size: 1.3rem; }
mod-calculator .calc-keys { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px; }
mod-calculator .calc-keys > button {
  height: 2.5rem; border: 1px solid color-mix(in oklch, var(--rc-border) 50%, transparent); border-radius: .3rem;
  font: inherit; font-size: 1.05rem; cursor: pointer; color: var(--rc-text-strong);
  background: color-mix(in oklch, var(--rc-surface) 60%, var(--rc-surface-raised));
}
mod-calculator .calc-keys > .calc-digit { background: var(--rc-surface-raised); font-weight: 600; }
mod-calculator .calc-keys > .calc-function { color: var(--rc-info); }
mod-calculator .calc-keys > .calc-clear { color: var(--rc-warning); font-weight: 600; }
mod-calculator .calc-keys > .calc-equals { background: var(--rc-info); color: light-dark(white, oklch(.2 0 0)); border-color: transparent; font-size: 1.3rem; }
@media (hover: hover) {
  mod-calculator .calc-keys > button:hover { background: color-mix(in oklch, var(--rc-accent) 18%, var(--rc-surface-raised)); }
  mod-calculator .calc-keys > .calc-equals:hover { background: color-mix(in oklch, var(--rc-info) 85%, black); }
}
mod-calculator .calc-keys > button:active { transform: scale(.96); }
mod-calculator .calc-keys > button:focus-visible { outline: 2px solid var(--rc-focus); outline-offset: 1px; }
`, {name: 'mod-calculator'})

/**
 * Le module « Calculatrice », sur le modèle de la calculatrice standard de Windows : un écran de deux lignes (le
 * calcul, la valeur) et 24 touches. Les calculs sont faits par le moteur `Calculator` ; le composant lui passe les
 * touches et ne réécrit que les lignes de l'écran qui ont changé.
 *
 * - **Touches** : un clic (événement `modCalculatorKey {key}`), ou le clavier quand le module a le focus (clic sur son
 *   titre) : chiffres, `,` ou `.`, `+ - * /`, `Entrée` ou `=`, `%`, `Retour arrière` (dernier chiffre), `Suppr` (CE),
 *   `r` (1/x), `q` (x²), `@` (√), `F9` (±), `Ctrl+C` (copier). `Escape` rend le clavier à la page.
 * - **Copier** : un bouton dans l'en-tête du module (`data-paste`, mis à jour à chaque valeur) et `Ctrl+C` copient la
 *   valeur affichée, avec la virgule décimale.
 * - **Session** : l'état du calcul est gardé dans la session de Ricochet (`mod-calculator`) : il survit à un
 *   rechargement de la page.
 *
 * ```html
 * <mod-container header="Calculatrice" module="calculator" content="mod-calculator"></mod-container>
 * ```
 *
 * @attr {string} module - Le nom du module (ses touches du clavier).
 * @listens modCalculatorKey - Une touche, cliquée ou tapée.
 * @listens modCalculatorCopy - `Ctrl+C` : copie la valeur affichée.
 */
export class ModCalculator extends WComponent {
  attach () {
    const keys = KEYS.map(([key, text, kind, title]) => `<button type="button" class="calc-${kind}"` +
      (title === undefined ? '' : ` title="${title}"`) + ` data-event="modCalculatorKey" data-param='{"key": "${key}"}'>${text}</button>`)
    this.innerHTML(/* html */ `
      <span slot="module-actions">
        <rc-icon-button flat size="18" icon="copy" title="Copier la valeur (Ctrl+C)" name="copy"></rc-icon-button>
      </span>
      <div class="calc-screen">
        <div class="calc-expression"></div>
        <div class="calc-display" aria-live="polite"></div>
      </div>
      <div class="calc-keys">${keys.join('')}</div>`)
    this.elExpression = this.element.querySelector('.calc-expression')
    this.elDisplay = this.element.querySelector('.calc-display')
    this.elCopy = this.element.querySelector('[name="copy"]')
    this.engine = new Calculator(session.get(SESSION_NAME))
    this.shown = {expression: null, display: null, copy: null}
    this.#show()
    keyboard.setModuleKeys(this.element.getAttribute('module') ?? 'calculator', [
      {key: /^(Shift-)?([0-9.,%+\-*/=@rRqQ]|Enter|Backspace|Delete|F9)$/, action: {event: 'modCalculatorKey'}},
      {key: ['Ctrl-c', 'Ctrl-C'], action: {event: 'modCalculatorCopy'}}
    ], this)
    this.listen(['modCalculatorKey', 'modCalculatorCopy'])
  }

  modCalculatorKeyDispatched ({key}) {
    if (!this.engine.press(keyOf(key))) { return }
    session.set(SESSION_NAME, this.engine.state)
    this.#show()
  }

  modCalculatorCopyDispatched () {
    const text = this.engine.copyText
    if (text !== '') { writeClipboard(text).catch(() => {}) }
  }

  // l'écran : seules les lignes qui ont changé sont réécrites
  #show () {
    const {expression, display, copyText} = this.engine
    if (expression !== this.shown.expression) {
      this.elExpression.textContent = expression
      this.shown.expression = expression
    }
    if (display !== this.shown.display) {
      this.elDisplay.textContent = display
      this.elDisplay.classList.toggle('calc-long', display.length > 12)
      this.shown.display = display
    }
    if (copyText !== this.shown.copy) {
      this.elCopy.dataset.paste = copyText
      this.elCopy.toggleAttribute('disabled', copyText === '')
      this.shown.copy = copyText
    }
  }
}
WComponent.define('mod-calculator', ModCalculator)
