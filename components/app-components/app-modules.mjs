import {WComponent, css, displayMode, escapeHtml} from 'ricochet/ricochet.mjs'
import {modulesOfZone} from '/components/config/com-param-brick.mjs'
import '/components/mod-components/mod-container.mjs'
import '/components/mod-components/mod-navigation.mjs' // l'historique des pages est suivi dès le démarrage

css(`
app-modules {
  padding: var(--spacing-3) var(--spacing-4);
  width: var(--spacing-72);
  background: var(--rc-surface); /* palette 'module' de Ricochet, nuance 'medium' */
}
app-modules[hidden] { display: none; }
app-modules > div:not([hidden]) { display: grid; gap: var(--spacing-3); margin-bottom: var(--spacing-3); }
`, {name: 'app-modules'})

// le contenu d'un emplacement : les cadres du module
const framesOf = ({frames}) => frames.map(({header, module, content}) =>
  `<mod-container header="${escapeHtml(header)}" module="${module}" content="${content}"></mod-container>`).join('')

/** L'item qui montre la zone des modules : un par mode d'affichage (`modules-pc-visible`, `modules-phone-visible`). */
export const MODULES_ITEM = `modules-${displayMode}-visible`

/**
 * La zone des modules, à droite de la vue : les modules utiles à la route courante, dans un ordre fixe. La liste des
 * modules, l'ordre, le fichier de chacun, la condition de son affichage et ses cadres sont dans la table
 * `modulesOfZone` (`com-param-brick.mjs`) : ajouter un module, c'est ajouter une ligne à la table.
 *
 * La condition d'affichage `visible(route)` reçoit la route complète (`univers`, `brick`, `mode`, `path`…).
 *
 * Chaque module a un emplacement, vide et masqué tant qu'il n'est pas affiché. À chaque route, seuls les modules dont
 * l'affichage change sont touchés : un module qui apparaît est chargé (`import()`, une seule fois) puis monté, si la
 * route n'a pas changé entre-temps ; un module qui disparaît est retiré. Les autres restent tels quels, avec leur état.
 *
 * La zone n'est affichée que si l'item `modules-pc-visible` (PC) ou `modules-phone-visible` (téléphone) vaut `yes`
 * (bouton de l'en-tête) : un réglage par appareil ; elle est dans la palette
 * `module` de Ricochet, nuance `medium`.
 *
 * ```html
 * <app-modules></app-modules>
 * ```
 *
 * @item {in} modules-pc-visible - PC : `yes`, la zone est affichée.
 * @item {in} modules-phone-visible - Téléphone : `yes`, la zone est affichée.
 * @listens routeChanged - Les modules affichés en dépendent.
 */
export class AppModules extends WComponent {
  attach () {
    const element = this.element
    element.classList.add('not-printable')
    element.setAttribute('palette', 'module')
    element.setAttribute('shade', 'medium')
    element.innerHTML = modulesOfZone.map(({name}) => `<div name="${name}" hidden></div>`).join('')
    this.slots = new Map(modulesOfZone.map(entry => [entry.name, element.querySelector(`[name="${entry.name}"]`)]))
    this.shown = new Map() // nom → le module est affiché
    this.route = null
    this.visible = null
    this.observeItems([MODULES_ITEM])
    this.listen('routeChanged') // la route courante arrive en fin de tâche, puis à chaque changement
  }

  itemsChanged (items) {
    const visible = items[MODULES_ITEM] === 'yes'
    if (visible === this.visible) { return }
    this.visible = visible
    this.element.hidden = !visible
    if (!visible) {
      // zone masquée : les modules sont retirés (ils s'arrêtent), et remontés à son retour
      for (const entry of modulesOfZone) { this.#hide(entry) }
      return
    }
    this.#update()
  }

  routeChangedDispatched (route) {
    this.route = route
    this.#update()
  }

  // les modules qui apparaissent ou disparaissent avec la route ; les autres ne sont pas touchés
  #update () {
    if (!this.visible || this.route === null || (this.route.brick ?? '') === '') { return }
    for (const entry of modulesOfZone) {
      const visible = entry.visible(this.route) === true
      if (visible === (this.shown.get(entry.name) ?? false)) { continue }
      if (visible) { this.#show(entry) } else { this.#hide(entry) }
    }
  }

  #show (entry) {
    this.shown.set(entry.name, true)
    import(`/components/${entry.module}`).then(() => {
      // la route ou la zone ont pu changer pendant le chargement
      if (this.shown.get(entry.name) !== true || this.element === null) { return }
      const slot = this.slots.get(entry.name)
      slot.innerHTML = framesOf(entry) // le navigateur monte les cadres
      slot.hidden = false
    }, error => console.error(`AppModules : module '${entry.name}' non chargé`, error))
  }

  #hide (entry) {
    this.shown.set(entry.name, false)
    const slot = this.slots.get(entry.name)
    slot.replaceChildren()
    slot.hidden = true
  }
}
WComponent.define('app-modules', AppModules)
