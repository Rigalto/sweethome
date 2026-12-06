import {WComponent, css} from 'ricochet/ricochet.mjs'
import {viewOfMode} from '/components/config/com-param-brick.mjs'

css(`
app-header-left { align-items: center; }
`, {name: 'app-header-left'})

/**
 * La zone de gauche de l'en-tête (PC seulement) : les commandes en accès direct de la vue affichée, le plus souvent
 * des filtres (tous les filtres restent accessibles par l'icône « filtre » des actions de la fenêtre).
 *
 * Le contenu dépend du mode d'affichage, d'après le champ `header` de la table `viewOfMode` de `com-param-brick.mjs`
 * (la balise d'un composant du module de la vue) : le module de la vue est chargé à la demande, puis le composant est
 * monté, à condition que le mode n'ait pas changé pendant le chargement (sinon, la vue précédente s'installerait
 * par-dessus la nouvelle). Il est remonté à chaque changement de mode ; dans un même mode, il suit lui-même les
 * changements de chemin. Sans contenu, la zone est cachée.
 *
 * Le panneau est un `rc-panel` dans la palette `header` de Ricochet, nuance `medium`, comme les zones du centre et de
 * droite.
 *
 * ```html
 * <app-header-left></app-header-left>
 * ```
 *
 * @listens routeChanged - Le mode d'affichage a peut-être changé.
 */
export class AppHeaderLeft extends WComponent {
  attach () {
    this.element.classList.add('rc-panel', 'rc-shadow-2')
    this.element.setAttribute('shade', 'medium')
    this.element.hidden = true
    this.mode = undefined
    this.listen('routeChanged')
  }

  routeChangedDispatched ({mode}) {
    if (mode === '' || mode === this.mode) { return }
    this.mode = mode
    this.element.hidden = true
    this.element.replaceChildren()
    const view = viewOfMode[mode]
    if (view?.header === undefined) { return }
    import(`/components/${view.module}`).then(() => {
      if (this.element === null || this.mode !== mode) { return } // démonté, ou un autre mode entre-temps
      this.innerHTML(`<${view.header}></${view.header}>`)
      this.element.hidden = false
    })
  }
}
WComponent.define('app-header-left', AppHeaderLeft)
