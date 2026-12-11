import {$global, WComponent, WController, config, css, declareTasks, displayMode, pendingWrites, quietEvents, router} from 'ricochet/ricochet.mjs'
import {THEME_ITEM, showConfirm} from 'ricochet/ui/all.mjs'
import {googleAccount, GOOGLE_DRIVE_FILE} from 'ricochet/adapters/google.mjs'
import '/components/app-components/app-search.mjs'
import {GOOGLE_CLIENT_ID} from '/components/config/com-param-brick.mjs'
import {driveConfig} from '/components/com-components/com-google-drive.mjs'
import {forgetCards, reopenCards, syncCards} from '/components/com-components/com-cards.mjs'
import {gameStats} from '/components/game-components/game-stats.mjs'
import {MODULES_ITEM} from '/components/app-components/app-modules.mjs'

const PINNED_ITEM = 'header-right-pinned'
const PINNED_DEFAULT = 'history'

// les actions de la zone, dans l'ordre de la liste du téléphone ; la grille du PC suit GRID
const ACTIONS = {
  history: {icon: 'history', label: 'Retourner à la page précédente', attrs: 'data-event="appHeaderRightHistory"'},
  search: {tag: 'app-search', label: 'Rechercher dans tous les univers'},
  print: {icon: 'print', label: 'Imprimer cette page', attrs: 'data-event="appHeaderRightPrint"'},
  refresh: {icon: 'sync', label: 'Mettre à jour toutes les informations', attrs: 'data-event="appHeaderRightRefresh"'},
  modules: {icon: 'tableplus', label: 'Afficher les modules', attrs: `data-item="${MODULES_ITEM}"`},
  theme: {tag: 'app-theme-button', label: 'Affichage'},
  card: {tag: 'app-card-goto', label: 'Afficher une fiche par son identifiant'}
}
// la grille du PC, 5 × 2 : le compte Google à droite de la première ligne, les modules dessous ; 'gap' : une case vide
const GRID = ['search', 'print', 'debug', 'theme', 'account', 'refresh', 'history', 'gap', 'card', 'modules']

css(`
app-header-right { font-size: var(--font-size-base); line-height: var(--line-height-base); }
app-header-right > .rc-panel { align-items: center; padding: var(--spacing-1); display: grid; gap: var(--spacing-1);
  justify-items: center; }
app-header-right > .rc-panel[mode="pc"] { grid-template-columns: repeat(5, min-content); grid-template-rows: repeat(2, min-content); }
app-header-right > .rc-panel[mode="phone"] { grid-template-columns: repeat(3, min-content); }
app-header-right [name="pinned"] { display: contents; }
/* la flèche du menu devient orange quand il y a une erreur */
app-header-right:has(app-subscription-count[error]) rc-dropdown[name="more"] > rc-icon-button > button { color: var(--rc-warning); }
/* la liste du téléphone : une ligne par action, assez haute pour le doigt, la punaise à droite */
app-header-right [name="more"] > [popover] { padding: .3rem; text-shadow: none; line-height: 1.5; }
app-header-right [name="more"] > [popover]:popover-open { display: grid; gap: .1rem; min-width: 17rem; }
app-header-right .row { display: flex; align-items: center; gap: .25rem; }
app-header-right .row > :first-child { flex: 1; }
app-header-right .row rc-icon-button > button, app-header-right .row rc-text-button > button { min-height: 44px; }
app-header-right .row:not(.debug) > :first-child > button,
app-header-right .row:not(.debug) > :first-child rc-dropdown > :is(rc-icon-button, rc-text-button) > button { width: 100%; justify-content: flex-start; gap: .6em; }
app-header-right .row:not(.debug) > :first-child rc-dropdown { display: block; }
app-header-right .row:not(.debug) > :first-child rc-dropdown > :is(rc-icon-button, rc-text-button) { display: block; }
app-header-right .row .pin > button { color: var(--rc-text-faint); }
app-header-right .row .pin[pinned] > button { color: var(--rc-selected); }
app-header-right .row.debug { padding-left: .55em; min-height: 44px; }
`)

/**
 * La partie droite de l'en-tête. Deux versions, selon le mode d'affichage choisi au démarrage (`displayMode` de
 * Ricochet) :
 *
 * - **PC** : toutes les actions, en grille de 5 × 2 ; le compte Google à droite de la première ligne, le bouton des
 *   modules dessous ;
 * - **téléphone** : l'action épinglée (item `header-right-pinned`, « page précédente » par défaut), le compte Google
 *   (toujours visible) et une flèche qui ouvre la liste des autres actions, chacune avec son libellé et une punaise pour
 *   l'épingler. La flèche devient orange quand il y a une erreur ; la dernière ligne de la liste est le compteur de
 *   débogage.
 *
 * | Action | Effet |
 * | --- | --- |
 * | recherche | la recherche dans les fiches de tous les univers et dans la documentation (voir `AppSearch`) |
 * | impression | `appHeaderRightPrint`, traité par `AppHeaderRightController` |
 * | débogage | erreurs et abonnements (voir `AppSubscriptionCount`) |
 * | affichage | le mode jour, nuit ou automatique (voir `AppThemeButton`) |
 * | rafraîchissement | `appHeaderRightRefresh`, traité par `AppHeaderRightController` |
 * | page précédente | `appHeaderRightHistory`, traité par `AppHeaderHistoryController` ; désactivée quand l'historique est vide |
 * | compte Google | se connecter, se déconnecter, se reconnecter (voir `AppGoogleAccount`) |
 * | modules | affiche ou cache la zone des modules |
 * | fiche | affiche une fiche dont on connaît l'identifiant (voir `AppCardGoto`) |
 *
 * Les boutons sont des `rc-icon-button` : leurs clics passent par les actions `data-*` de Ricochet. Le panneau est un
 * `rc-panel` dans la palette `header` de Ricochet (posée sur l'en-tête), nuance `medium` : il suit le jour et la nuit.
 * Une action épinglée qui est désactivée reste affichée, grisée.
 *
 * ```html
 * <app-header-right></app-header-right>
 * ```
 *
 * @listens {{empty: string}} historyEmpty - L'historique devient vide (`yes`) ou non (`no`).
 * @fires appHeaderRightPrint - Clic sur l'impression.
 * @fires appHeaderRightRefresh - Clic sur le rafraîchissement.
 * @fires appHeaderRightHistory - Clic sur la page précédente.
 * @item {in/out} modules-pc-visible - PC : `yes`, la zone des modules est affichée.
 * @item {in/out} modules-phone-visible - Téléphone : `yes`, la zone des modules est affichée.
 * @item {in/out} header-right-pinned - Téléphone : l'action épinglée (`history`, `search`, `print`, `refresh`,
 *   `modules`, `theme` ou `card`).
 */
export class AppHeaderRight extends WComponent {
  attach () {
    const elComponent = this.element
    this.phone = displayMode === 'phone'
    this.pinned = null

    if (this.phone) {
      const rows = Object.keys(ACTIONS).map(key => `
        <div class="row">${this.#button(key, true)}<rc-icon-button flat class="pin" icon="thumbtack" size="20"
          title="Épingler dans l'en-tête" data-item="${PINNED_ITEM}" data-value="${key}" data-close name="pin-${key}"></rc-icon-button></div>`).join('')
      this.innerHTML(/* html */ `
        <div class="rc-panel rc-shadow-2" shade="medium" mode="phone">
          <span name="pinned"></span>
          <app-google-account></app-google-account>
          <rc-dropdown flat icon="caretdown" size="24" title="Toutes les actions" name="more">
            ${rows}
            <div class="row debug">Débogage :&nbsp;<app-subscription-count></app-subscription-count></div>
          </rc-dropdown>
        </div>`)
      this.elPinned = elComponent.querySelector('[name="pinned"]')
    } else {
      this.innerHTML(/* html */ `
        <div class="rc-panel rc-shadow-2" shade="medium" mode="pc">
          ${GRID.map(key => key === 'debug'
            ? '<app-subscription-count></app-subscription-count>'
            : key === 'account' ? '<app-google-account></app-google-account>' : key === 'gap' ? '<span></span>' : this.#button(key, false)).join('')}
        </div>`)
    }
    this.listen(['historyEmpty'])
    this.observeItems(this.phone ? [MODULES_ITEM, PINNED_ITEM] : [MODULES_ITEM])
    this.#refresh()
    // les clics des rc-icon-button sont traités par les actions data-* de Ricochet : pas de gestionnaire de clic
  }

  // le HTML d'une action ; dans la liste du téléphone, avec son libellé et la fermeture du menu
  #button (key, inList) {
    const {icon, label, attrs, tag} = ACTIONS[key]
    if (tag !== undefined) { return inList ? `<${tag} label="${label}" name="${key}"></${tag}>` : `<${tag} name="${key}"></${tag}>` }
    const text = inList ? ` label="${label}" data-close` : ''
    return `<rc-icon-button flat icon="${icon}" size="24" title="${label}" ${attrs}${text} name="${key}"></rc-icon-button>`
  }

  // l'état des actions, sur tous leurs exemplaires (grille, épinglée, liste)
  #refresh () {
    const all = name => this.element.querySelectorAll(`[name="${name}"]`)
    for (const el of all('history')) { el.toggleAttribute('disabled', appHeaderHistoryController.empty() === 'yes') }
    const visible = this.modulesVisible === 'yes'
    for (const el of all('modules')) {
      const label = (visible ? 'Cacher' : 'Afficher') + ' les modules'
      el.dataset.value = visible ? 'no' : 'yes'
      el.setAttribute('icon', visible ? 'tabletimes' : 'tableplus')
      el.setAttribute('title', label)
      if (el.hasAttribute('label')) { el.setAttribute('label', label) }
    }
  }

  historyEmptyDispatched () { this.#refresh() }

  itemsChanged (items) {
    this.modulesVisible = items[MODULES_ITEM] || 'no'
    if (this.phone) {
      const pinned = ACTIONS[items[PINNED_ITEM]] === undefined ? PINNED_DEFAULT : items[PINNED_ITEM]
      if (pinned !== this.pinned) {
        this.pinned = pinned
        this.elPinned.innerHTML = this.#button(pinned, false) // ses composants sont montés à leur entrée dans la page
        for (const key of Object.keys(ACTIONS)) { this.element.querySelector(`[name="pin-${key}"]`).toggleAttribute('pinned', key === pinned) }
      }
    }
    this.#refresh()
  }
}
WComponent.define('app-header-right', AppHeaderRight)

// les changements qui n'ont pas pu partir dans Drive, et seraient perdus
const unsent = count => count > 1
  ? `${count} modifications n'ont pas pu être envoyées dans Google Drive et seront perdues`
  : 'Une modification n\'a pas pu être envoyée dans Google Drive et sera perdue'

/**
 * Les actions de l'en-tête qui ne dépendent pas de son affichage.
 *
 * - **Impression** : `window.print()`.
 * - **Rafraîchissement** : relit les items de configuration dans Drive (si connecté), les recharge, puis applique de nouveau la
 *   route courante (`router.resolve()`, qui émet `routeChanged`) pour que les vues se redessinent ; remet à 0 les compteurs d'erreurs (`$global.errors`).
 *   Les tables des fiches et les statistiques des jeux : les changements qui attendent partent dans Drive ; s'il en reste, une
 *   confirmation ; puis la mémoire et les copies locales sont vidées, et les tables ouvertes relues depuis Drive, après
 *   les items (toujours les items d'abord) ; les statistiques des jeux sont relues dans Drive (`gameStats.forget()`).
 *
 * Une seule instance, `appHeaderRightController`, créée au chargement du module.
 *
 * @listens appHeaderRightPrint - Imprime la page.
 * @listens appHeaderRightRefresh - Recharge les items de configuration et les tables des fiches.
 * @listens appHeaderRightRefreshConfirmed - La réponse de la confirmation (changements qui n'ont pas pu partir).
 * @fires appHeaderRightRefreshConfirmed - Par la fenêtre de confirmation.
 * @fires routeChanged - Après le rechargement des items (par le routeur).
 */
class AppHeaderRightController extends WController {
  constructor () {
    super()
    this.listen(['appHeaderRightPrint', 'appHeaderRightRefresh', 'appHeaderRightRefreshConfirmed'])
  }

  appHeaderRightPrintDispatched () { window.print() }

  async appHeaderRightRefreshDispatched () {
    // les tables des fiches et les statistiques des jeux : les changements qui attendent partent d'abord dans Drive
    await gameStats.sync().catch(error => console.error('AppHeaderRight : envoi des statistiques des jeux impossible', error))
    const left = await syncCards()
    if (left > 0) {
      showConfirm({
        title: 'Mise à jour',
        message: `${unsent(left)}. Tout relire quand même ?`,
        ok: 'Tout relire',
        cancel: 'Annuler',
        event: 'appHeaderRightRefreshConfirmed'
      })
      return
    }
    this.#refresh()
  }

  appHeaderRightRefreshConfirmedDispatched ({value}) { if (value === 'ok') { this.#refresh() } }

  // tout est relu, les items d'abord, puis les tables des briques à fiches (mémoire et copies locales vidées) : connecté,
  // la lecture des items dans Drive (driveConfigPulled) relance celle des tables ; sans compte, elles sont rouvertes
  // après le chargement des items
  async #refresh () {
    await forgetCards().catch(error => console.error('AppHeaderRight : effacement des copies des tableurs impossible', error))
    gameStats.forget() // les statistiques des jeux : relues dans Drive (DriveSheet.forgetAll a vidé leurs copies)
    // comMqtt.disconnect()
    // setTimeout(comMqtt.connect, 100)
    driveConfig.pull() // connecté : les items changés dans Drive (ailleurs) reviennent
      .then(() => config.load())
      .then(() => { if (!googleAccount.connected) { reopenCards() } })
      .then(() => router.resolve()) // la route courante est appliquée de nouveau : les vues se redessinent
      .catch(error => console.error('AppHeaderRight : rechargement des items de configuration impossible', error))
    // on remet à zéro le nombre d'erreurs
    $global.errors.assert = 0
    $global.errors.error = 0
  }
}
export const appHeaderRightController = new AppHeaderRightController()

/**
 * L'historique des pages affichées, pour le bouton « page précédente » de l'en-tête. Les pages qui ne sont qu'une
 * redirection (adresse de 7 caractères, `#univers`) et les fiches (`#card/…`) n'y entrent pas.
 *
 * `empty()` dit si l'historique est vide (`yes`) ou non (`no`) : le bouton est alors désactivé.
 *
 * Une seule instance, `appHeaderHistoryController`, créée au chargement du module.
 *
 * @listens window:popstate - Une nouvelle page est affichée : elle entre dans l'historique.
 * @listens appHeaderRightHistory - Retour à la page précédente.
 * @fires {{empty: string}} historyEmpty - L'historique devient vide (`yes`) ou ne l'est plus (`no`).
 */
class AppHeaderHistoryController extends WController {
  constructor () {
    super()
    this.history = [window.location.hash]
    this.observeWindowEvents('popstate', 'popstate')
    this.listen('appHeaderRightHistory')
  }

  /**
   * L'état de l'historique.
   * @returns {string} `yes` s'il est vide (seulement la page courante), `no` sinon.
   */
  empty () { return this.history.length === 1 ? 'yes' : 'no' }

  // ajout dans l'historique
  popstate () {
    const location = window.location.hash
    if ((location.length !== 8) && (this.history[0] !== location) && (location.slice(0, 6) !== '#card/')) {
      this.history.unshift(location)
      if (this.history.length === 2) {
        this.emit('historyEmpty', {empty: 'no'})
      }
    }
  }

  // suppression de l'historique
  appHeaderRightHistoryDispatched () {
    if (this.history.length > 1) {
      this.history.shift() // suppression de la page courante
      window.location.hash = this.history[0] // affichage de la page précédente
      if (this.history.length === 1) {
        this.emit('historyEmpty', {empty: 'yes'})
      }
    }
  }
}
export const appHeaderHistoryController = new AppHeaderHistoryController()

const SUBSCRIPTION_COUNT_TICK = 'appSubscriptionCountTick'
const SUBSCRIPTION_COUNT_DELAY = 1000 // ms
quietEvents.add(SUBSCRIPTION_COUNT_TICK) // une fois par seconde : pas dans les journaux
declareTasks({[SUBSCRIPTION_COUNT_TICK]: {priority: 0, cost: 0.25}})

css(`
app-subscription-count { user-select: none; line-height: 0; }
app-subscription-count rc-dropdown > rc-text-button > button { padding: 0 .2em; min-width: 1.5em; justify-content: center; }
app-subscription-count[error] rc-dropdown > rc-text-button > button { color: var(--rc-warning); }
app-subscription-count [popover] { text-shadow: none; line-height: 1.5; font-family: ui-monospace, monospace; font-size: .85rem; }
app-subscription-count [popover] strong { font-family: system-ui, sans-serif; }
`)

/**
 * Le compteur de débogage de l'en-tête : toutes les secondes, il affiche le nombre d'erreurs, ou, s'il n'y en a pas,
 * le nombre d'abonnements vivants, pour repérer les fuites (voir `docs/DEBUG.md` de Ricochet).
 *
 * - **Erreurs** : `console.error`, `console.assert` en échec et erreurs non capturées (`$global.errors`). Le nombre
 *   devient orange ; le bouton de rafraîchissement de l'en-tête remet les compteurs à 0.
 * - **Abonnements** : la somme des compteurs de `$global.memoryLeak`, sauf `attached` (les composants). Un compteur
 *   ajouté par l'application avec `countLeak()` serait compté comme ceux du kernel.
 *
 * Un clic sur le nombre ouvre le détail, un compteur par ligne (le même texte est aussi le titre du bouton, au survol).
 *
 * ```html
 * <app-subscription-count></app-subscription-count>
 * ```
 *
 * @attr {boolean} [error] (out) - Il y a au moins une erreur.
 * @listens appSubscriptionCountTick - Toutes les secondes (tâche programmée par le composant lui-même).
 */
export class AppSubscriptionCount extends WComponent {
  attach () {
    this.innerHTML('<rc-dropdown flat label="0" name="menu"><div name="details"></div></rc-dropdown>')
    this.elMenu = this.element.querySelector('[name="menu"]')
    this.elDetails = this.element.querySelector('[name="details"]')
    this.listen(SUBSCRIPTION_COUNT_TICK, 'update')
    this.update()
  }

  /** Met à jour le nombre et le détail, puis programme la mise à jour suivante. */
  update () {
    const {error, assert} = $global.errors
    const leaks = $global.memoryLeak
    const errors = error + assert > 0
    let count
    let lines
    if (errors) {
      count = error + assert
      lines = ['Erreurs', `console.assert = ${assert}`, `console.error = ${error}`]
    } else {
      const names = Object.keys(leaks).filter(name => name !== 'attached')
      count = names.reduce((sum, name) => sum + leaks[name], 0)
      lines = ['Abonnements', ...['attached', ...names].map(name => `${name} = ${leaks[name]}`)]
    }
    const title = lines.join('\n')
    // le DOM n'est touché que si quelque chose a changé
    if (this.title !== title) {
      this.title = title
      this.elMenu.setAttribute('title', title)
      this.elDetails.innerHTML = `<strong>${lines[0]}</strong>` + lines.slice(1).map(line => `<div>${line}</div>`).join('')
    }
    if (this.elMenu.getAttribute('label') !== `${count}`) { this.elMenu.setAttribute('label', `${count}`) }
    this.element.toggleAttribute('error', errors)
    this.schedule(SUBSCRIPTION_COUNT_TICK, {}, SUBSCRIPTION_COUNT_DELAY, {id: SUBSCRIPTION_COUNT_TICK, mode: 'once'})
  }
}
WComponent.define('app-subscription-count', AppSubscriptionCount)

const THEMES = [
  {value: 'system', icon: 'computerclassic', label: 'Automatique', help: "suit le réglage jour / nuit de l'ordinateur"},
  {value: 'day', icon: 'homeday', label: 'Jour', help: 'couleurs claires'},
  {value: 'night', icon: 'homenight', label: 'Nuit', help: 'couleurs sombres'}
]

css(`
app-theme-button { line-height: 0; }
app-theme-button [popover] { padding: .35rem; text-shadow: none; line-height: 1.5; } /* pas l'ombre du texte de l'en-tête */
app-theme-button [popover]:popover-open { display: grid; gap: .15rem; }
app-theme-button [popover] rc-icon-button > button { width: 100%; justify-content: flex-start; gap: .6em; padding: .4em .6em; white-space: nowrap; }
app-theme-button [popover] rc-icon-button[current] > button { background: color-mix(in oklch, var(--rc-selected) 35%, transparent); }
app-theme-button .help { color: var(--rc-text-muted); }
`)

/**
 * Le bouton du mode d'affichage, jour, nuit ou automatique (item `ricochet-theme` de Ricochet). Son icône montre le
 * mode choisi ; un clic ouvre, sous le bouton, un menu des trois modes, chacun sur une ligne avec son icône et son
 * explication (`rc-dropdown`). Un clic sur une ligne choisit le mode et ferme le menu ; un clic hors du menu ou
 * `Escape` le ferment sans rien changer.
 *
 * ```html
 * <app-theme-button></app-theme-button>
 * <app-theme-button label="Affichage"></app-theme-button>
 * ```
 *
 * Avec `label`, le bouton porte aussi un texte, suivi du mode : « Affichage : jour » (dans la liste du téléphone).
 * Un choix ferme tous les menus ouverts (`dropdownClose`).
 *
 * @attr {string} [label] - Texte du bouton, avant le mode.
 * @fires dropdownClose - Après un choix.
 * @item {in/out} ricochet-theme - `system`, `day` ou `night`.
 */
export class AppThemeButton extends WComponent {
  attach () {
    // un choix ferme tous les menus ouverts : celui-ci, et la liste du téléphone qui le contient
    const rows = THEMES.map(({value, icon, label, help}) =>
      `<rc-icon-button flat icon="${icon}" data-item="${THEME_ITEM}" data-value="${value}" data-event="dropdownClose">` +
      `<strong>${label}</strong>&nbsp;<span class="help">— ${help}</span></rc-icon-button>`).join('')
    const label = this.element.getAttribute('label')
    this.innerHTML(`<rc-dropdown flat icon="homeday" size="24" name="menu"${label === null ? '' : ` label="${label}"`}>${rows}</rc-dropdown>`)
    this.label = label
    this.elMenu = this.element.querySelector('[name="menu"]')
    this.observeItems([THEME_ITEM])
  }

  itemsChanged (items) {
    const theme = THEMES.find(t => t.value === items[THEME_ITEM]) ?? THEMES[0]
    this.elMenu.setAttribute('icon', theme.icon)
    this.elMenu.setAttribute('title', `Affichage : ${theme.label.toLowerCase()}`)
    if (this.label !== null) { this.elMenu.setAttribute('label', `${this.label} : ${theme.label.toLowerCase()}`) }
    for (const row of this.elMenu.querySelectorAll('[popover] rc-icon-button')) {
      row.toggleAttribute('current', row.dataset.value === theme.value)
    }
  }
}
WComponent.define('app-theme-button', AppThemeButton)

const CARD_GOTO_EVENT = 'appCardGoto'
let cardGotoCount = 0

css(`
app-card-goto { line-height: 0; }
app-card-goto [popover] { text-shadow: none; line-height: 1.5; } /* pas l'ombre du texte de l'en-tête */
app-card-goto rc-input { width: 13rem; }
`)

/**
 * Le bouton qui affiche une fiche dont on connaît l'identifiant : un clic ouvre, sous le bouton, un champ ; un
 * identifiant (`prgnotmwl2xaagx2`) suivi d'`Entrée` affiche la fiche (`#card/<id>`) et ferme le menu. Un clic hors du menu ou `Escape` le ferment.
 *
 * ```html
 * <app-card-goto></app-card-goto>
 * <app-card-goto label="Afficher une fiche par son identifiant"></app-card-goto>
 * ```
 *
 * @attr {string} [label] - Texte du bouton (dans la liste du téléphone).
 * @listens {{from: number, value: string}} appCardGoto - L'identifiant tapé, validé par `Entrée`, et l'exemplaire du
 *   composant qui l'a reçu.
 * @fires dropdownClose - Ferme tous les menus ouverts après le choix.
 */
export class AppCardGoto extends WComponent {
  attach () {
    const label = this.element.getAttribute('label')
    this.number = ++cardGotoCount // plusieurs exemplaires (grille, épinglé, liste) : chacun ne traite que son champ
    this.innerHTML(`
      <rc-dropdown flat icon="idcard" size="24" title="Afficher une fiche par son identifiant" name="menu"${label === null ? '' : ` label="${label}"`}>
        <rc-input pattern="[a-z]{6}[0-9a-z]{10}" commit="enter" placeholder="Identifiant" label="Identifiant de la fiche"
          data-event="${CARD_GOTO_EVENT}" data-param='{"from": ${this.number}}' name="field"></rc-input>
      </rc-dropdown>`)
    this.elMenu = this.element.querySelector('[name="menu"]')
    this.elField = this.element.querySelector('[name="field"]')
    this.listen(CARD_GOTO_EVENT, 'cardChosen')
  }

  cardChosen ({from, value}) {
    if (from !== this.number) { return }
    const id = String(value ?? '').trim()
    if (!/^[a-z]{6}[0-9a-z]{10}$/.test(id)) { return } // l'identifiant d'une fiche : univers, brique, 10 caractères
    this.elField._component.value = ''
    this.emit('dropdownClose', {}) // ce menu, et la liste du téléphone qui le contient
    window.location.hash = `#card/${id}`
  }
}
WComponent.define('app-card-goto', AppCardGoto)

// ////////////////////////////////////////////
// Le compte Google
// ////////////////////////////////////////////

// l'aspect du bouton selon l'état de la connexion (état 'unavailable' : la bibliothèque de Google n'a pas pu être
// chargée, hors ligne par exemple ; 'loading' : pendant son chargement)
const ACCOUNT_LOOK = {
  loading: {icon: 'userslash', title: () => 'Connexion à Google : chargement…'},
  unavailable: {icon: 'userslash', title: () => 'Google est inaccessible (hors ligne ?) : rechargez la page plus tard'},
  'signed-out': {icon: 'userslash', title: () => 'Se connecter à Google'},
  connected: {icon: 'usercheck', title: email => `Connecté à Google : ${email}`},
  expired: {icon: 'userclock', title: () => 'La connexion à Google a expiré : cliquer pour se reconnecter'}
}

const timeOf = ms => new Date(ms).toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'}).replace(':', ' h ')

// ce qui attend d'être envoyé dans Drive (pendingWrites de Ricochet), en une phrase
const pendingText = () => {
  const {total, state, savedAt} = pendingWrites
  const changes = `${total} modification${total > 1 ? 's' : ''}`
  switch (state) {
    case 'queued': return `${changes} ${total > 1 ? 'partent' : 'part'} vers Drive dans un instant`
    case 'saving': return `Envoi de ${changes} vers Drive…`
    case 'offline': return `${changes} ${total > 1 ? 'attendent' : 'attend'} la connexion à Google`
    case 'error': return `Google est injoignable : ${changes} ${total > 1 ? 'attendent' : 'attend'}, nouvel essai dans 30 s`
    default: return savedAt > 0 ? `Tout est enregistré dans Drive (dernier envoi à ${timeOf(savedAt)})` : 'Tout est enregistré dans Drive'
  }
}

css(`
/* pas connecté : la couleur du bandeau ; connecté : vert ; expiré : orange */
app-google-account { position: relative; display: inline-grid; }
app-google-account [hidden] { display: none; }
/* la pastille : le nombre de modifications pas encore dans Drive ; bleue quand elles partent, orange quand elles
   attendent la connexion, rouge quand Google est injoignable */
app-google-account > .pending { position: absolute; top: -2px; right: -4px; min-width: 16px; height: 16px; padding: 0 4px;
  box-sizing: border-box; border-radius: 8px; font: 600 11px/16px system-ui, sans-serif; text-align: center; text-shadow: none;
  color: #fff; background: var(--rc-info); pointer-events: none; }
app-google-account > .pending[state="offline"] { background: var(--rc-warning); }
app-google-account > .pending[state="error"] { background: var(--rc-danger); }
app-google-account[state="connected"] rc-dropdown > rc-icon-button > button { color: var(--rc-success); }
app-google-account[state="expired"] rc-icon-button > button { color: var(--rc-warning); }
app-google-account-menu { display: grid; gap: .3rem; padding: .3rem; min-width: 16rem; text-shadow: none; }
app-google-account-menu .account { padding: .2rem .4rem; }
app-google-account-menu .account > strong { display: block; color: var(--rc-text-strong); overflow-wrap: anywhere; }
app-google-account-menu .account > span, app-google-account-menu .note { color: var(--rc-text-muted); font-size: .9em; }
app-google-account-menu .note { padding: 0 .4rem .2rem; max-width: 18rem; }
app-google-account-menu .saved { padding: .2rem .4rem; max-width: 18rem; color: var(--rc-text-strong); }
app-google-account-menu rc-icon-button > button { width: 100%; justify-content: flex-start; gap: .6em; min-height: 40px; }
`)

/**
 * La connexion au compte Google de l'utilisateur, par `googleAccount` de Ricochet (`ricochet/adapters/google.mjs`) :
 * configurée au chargement du module (identifiant client `GOOGLE_CLIENT_ID`, autorisation `drive.file`), elle reprend
 * le compte gardé dans ce navigateur. Rien ne se connecte tout seul : l'utilisateur clique sur le bouton du compte.
 *
 * Une seule instance, `appGoogleAccountController`, créée au chargement du module.
 *
 * Les ordres arrivent par le bus, dans le clic lui-même (le bus est synchrone) : le navigateur accepte d'ouvrir la
 * fenêtre de Google.
 *
 * @listens appGoogleSignIn - Se connecter, ou se reconnecter après l'expiration.
 * @listens appGoogleSignOut - `{revoke}` : se déconnecter, après avoir envoyé dans Drive les changements qui attendent
 *   (items et tables) ; s'il en reste (Drive injoignable), une confirmation d'abord ; avec `revoke`, retirer aussi
 *   l'accès chez Google.
 * @listens appGoogleSignOutConfirmed - La réponse de la confirmation.
 * @fires appGoogleSignOutConfirmed - Par la fenêtre de confirmation.
 * @listens appGoogleSyncNow - Envoyer dans Drive, tout de suite, les modifications qui attendent.
 * @listens googleDisconnected - Déconnecté : les copies locales sont effacées, celle des items de configuration
 *   (`driveConfig.forget()`) et celles des tableurs des briques à fiches (`forgetCards()`).
 * @fires appGoogleAccountChanged - La bibliothèque de Google est chargée, ou n'a pas pu l'être.
 */
class AppGoogleAccountController extends WController {
  constructor () {
    super()
    this.available = null // null : en chargement ; true ; false : inaccessible
    this.listen(['appGoogleSignIn', 'appGoogleSignOut', 'appGoogleSignOutConfirmed', 'appGoogleSyncNow', 'googleDisconnected'])
    googleAccount.configure({clientId: GOOGLE_CLIENT_ID, scopes: [GOOGLE_DRIVE_FILE]})
      .then(() => { this.available = true })
      .catch(error => {
        this.available = false
        console.warn('AppGoogleAccount : la bibliothèque de Google ne peut pas être chargée', error.message)
      })
      .finally(() => this.emit('appGoogleAccountChanged'))
  }

  /** `loading`, `unavailable`, ou l'état de `googleAccount` : `signed-out`, `connected`, `expired`. */
  get state () { return this.available === null ? 'loading' : this.available ? googleAccount.state : 'unavailable' }

  appGoogleSignInDispatched () {
    if (this.available) { googleAccount.signIn() }
  }

  appGoogleSyncNowDispatched () {
    driveConfig.sync()
    syncCards()
  }

  // les changements qui attendent partent d'abord dans Drive ; puis la déconnexion ; puis les copies locales sont
  // effacées (sur un ordinateur partagé, les réglages et les données de l'utilisateur ne restent pas) ; si des
  // changements n'ont pas pu partir, ils seraient perdus : une confirmation d'abord
  async appGoogleSignOutDispatched ({revoke = false} = {}) {
    await driveConfig.sync()
    const left = await syncCards()
    if (left === 0) {
      googleAccount.signOut({revoke: revoke === true})
      return
    }
    showConfirm({
      title: 'Déconnexion',
      message: `${unsent(left)} à la déconnexion. Se déconnecter quand même ?`,
      ok: 'Se déconnecter',
      cancel: 'Annuler',
      event: 'appGoogleSignOutConfirmed',
      param: {revoke: revoke === true}
    })
  }

  appGoogleSignOutConfirmedDispatched ({value, revoke}) {
    if (value === 'ok') { googleAccount.signOut({revoke}) }
  }

  // déconnecté (ici ou dans un autre onglet) : les copies locales sont effacées, les valeurs par défaut des items
  // reviennent, les tables des briques à fiches sont vidées
  googleDisconnectedDispatched () {
    driveConfig.forget().catch(error => console.error('AppGoogleAccount : effacement de la copie locale impossible', error))
    forgetCards({reload: true}).catch(error => console.error('AppGoogleAccount : effacement des copies des tableurs impossible', error))
  }
}
export const appGoogleAccountController = new AppGoogleAccountController()

/**
 * Le bouton du compte Google, dans la partie droite de l'en-tête. Une seule icône, qui change de forme et de couleur :
 *
 * | État | Icône | Couleur | Clic |
 * | --- | --- | --- | --- |
 * | pas connecté | `userslash` | celle du bandeau | se connecter (fenêtre de Google) |
 * | connecté | `usercheck` | vert | menu : l'adresse, l'heure d'expiration, se déconnecter (avec ou sans retrait de l'accès) |
 * | expiré | `userclock` | orange | se reconnecter (un clic, sans question si la session Google du navigateur est ouverte) |
 *
 * Pendant le chargement de la bibliothèque de Google, ou si elle n'a pas pu être chargée (hors ligne), le bouton est
 * désactivé.
 *
 * **Pastille** : le nombre de modifications pas encore dans Drive (`pendingWrites` de Ricochet), affichée dès la
 * modification et retirée quand Drive a tout reçu — on peut alors fermer la page. Bleue quand elles partent, orange
 * quand elles attendent la connexion, rouge quand Google est injoignable. L'info-bulle le dit en clair.
 *
 * ```html
 * <app-google-account></app-google-account>
 * ```
 *
 * @listens googleConnected - Connecté.
 * @listens googleExpired - Expiré.
 * @listens googleDisconnected - Déconnecté.
 * @listens appGoogleAccountChanged - La bibliothèque de Google est chargée (ou inaccessible).
 * @listens pendingChanged - Les modifications qui attendent : la pastille, l'info-bulle.
 * @fires appGoogleSignIn - Clic quand on n'est pas connecté, ou expiré.
 */
export class AppGoogleAccount extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <rc-icon-button flat size="24" name="sign" data-event="appGoogleSignIn"></rc-icon-button>
      <rc-dropdown flat size="24" icon="usercheck" name="menu" content="app-google-account-menu" hidden></rc-dropdown>
      <span class="pending" aria-hidden="true" hidden></span>`)
    this.elSign = this.element.querySelector('[name="sign"]')
    this.elMenu = this.element.querySelector('[name="menu"]')
    this.elPending = this.element.querySelector('.pending')
    this.listen(['googleConnected', 'googleExpired', 'googleDisconnected', 'appGoogleAccountChanged', 'pendingChanged'])
    this.#show()
  }

  #show () {
    const state = appGoogleAccountController.state
    const look = ACCOUNT_LOOK[state]
    const {total, state: pending} = pendingWrites
    const title = `${look.title(googleAccount.email)}\n${pendingText()}`
    this.element.setAttribute('state', state)
    this.elPending.hidden = total === 0
    this.elPending.textContent = total > 99 ? '99+' : String(total)
    this.elPending.setAttribute('state', pending)
    this.elMenu.hidden = state !== 'connected'
    this.elSign.hidden = state === 'connected'
    this.elMenu.setAttribute('title', title)
    this.elSign.setAttribute('icon', look.icon)
    this.elSign.setAttribute('title', title)
    this.elSign.toggleAttribute('disabled', state === 'loading' || state === 'unavailable')
  }

  googleConnectedDispatched () { this.#show() }
  googleExpiredDispatched () { this.#show() }
  googleDisconnectedDispatched () { this.#show() }
  appGoogleAccountChangedDispatched () { this.#show() }
  pendingChangedDispatched () { this.#show() }
}
WComponent.define('app-google-account', AppGoogleAccount)

/**
 * Le menu du compte Google connecté, créé à chaque ouverture : l'adresse du compte, l'heure jusqu'à laquelle la
 * connexion est valable (elle est prolongée par un clic dans ses 5 dernières minutes), ce qui attend d'être envoyé dans
 * Drive (mis à jour pendant que le menu est ouvert) et « Envoyer maintenant » s'il y a quelque chose, et la
 * déconnexion, avec ou sans retrait de l'accès de SweetHome chez Google.
 *
 * ```html
 * <app-google-account-menu></app-google-account-menu>
 * ```
 *
 * @listens pendingChanged - Ce qui attend d'être envoyé dans Drive.
 * @fires appGoogleSyncNow - « Envoyer maintenant ».
 * @fires appGoogleSignOut - `{revoke}` : un des deux boutons de déconnexion.
 */
export class AppGoogleAccountMenu extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="account"><strong></strong><span>Connecté jusqu'à ${timeOf(googleAccount.expiresAt)}</span></div>
      <div class="saved" aria-live="polite"></div>
      <rc-icon-button flat icon="cloudupload" name="now" data-event="appGoogleSyncNow" data-close>Envoyer maintenant</rc-icon-button>
      <rc-icon-button flat icon="arrowsignout" data-event="appGoogleSignOut" data-param='{"revoke": false}' data-close>Se déconnecter</rc-icon-button>
      <rc-icon-button flat icon="userslash" data-event="appGoogleSignOut" data-param='{"revoke": true}' data-close
        title="SweetHome devra redemander votre accord à la prochaine connexion">Se déconnecter et retirer l'accès</rc-icon-button>
      <div class="note">Sur un ordinateur partagé, déconnectez-vous aussi de Google.</div>`)
    this.element.querySelector('.account > strong').textContent = googleAccount.email
    this.listen(['pendingChanged'])
    this.#pending()
  }

  pendingChangedDispatched () { this.#pending() }

  // ce qui attend, et « Envoyer maintenant » seulement s'il y a quelque chose à envoyer
  #pending () {
    this.element.querySelector('.saved').textContent = pendingText()
    this.element.querySelector('[name="now"]').hidden = pendingWrites.total === 0 || pendingWrites.state === 'saving'
  }
}
WComponent.define('app-google-account-menu', AppGoogleAccountMenu)
