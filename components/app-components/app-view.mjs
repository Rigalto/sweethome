import {WComponent, escapeHtml, router} from 'ricochet/ricochet.mjs'
import {viewOfMode} from '/components/config/com-param-brick.mjs'

// Component : AppView
// ///////////////////
//
// Fonction
//   En fonction du 'path', particulièrement le 'mode' qui en est extrait, affiche la vue dans la zone principale.<br>
//   C'est en fait un 'router' qui met directement à jour la zone d'affichage principale ; la zone de gauche de
//     l'en-tête suit elle-même le mode (composant 'AppHeaderLeft'). La modification des
//     autres zones (reste du bandeau haut / modules) est effectuée par des événements et des items de
//     configuration.<br>
//   Les vues (fichiers 'view-xxx.mjs' et 'game-xxx.mjs') sont téléchargées à la volée, permettant un
//     démarrage de l'application plus rapide. L'utilisation de la mémoire est aussi optimisée, puisque
//     seuls les composants utilisés sont téléchargés.<br>
//   Les vues (un module, une balise, et ses attributs éventuels) sont décrites par la table 'viewOfMode' de
//     'com-param-brick.mjs' : pour en ajouter une, il suffit d'y ajouter une ligne. Une vue n'est montée que si le
//     mode n'a pas changé pendant le chargement de son module. Un mode sans vue laisse la zone vide.<br>
//
// Heritage : WComponent
//
// Signals
//   * 'routeChanged' (E)
//

WComponent.css(/* css */`
app-view {
  padding: var(--spacing-1\\.5);
}
@media print {
  app-view {
    border: 0;
  }
}
`)

class AppView extends WComponent {
  attach () {
    this.innerHTML('<div name="main-view"></div>')
    this.elView = this.element.querySelector('[name="main-view"]')
    this.listen('routeChanged') // la route courante arrive en fin de tâche, puis à chaque changement
  }

  // routage de l'application, qui modifie la zone centrale (vue)
  routeChangedDispatched () {
    const mode = router.current.mode
    if (mode === '' || this.mode === mode) { return }
    this.mode = mode
    const view = viewOfMode[mode]
    if (view === undefined) {
      console.warn('AppView.routeChangedDispatched Mode sans vue', mode)
      this.elementInnerHTML(this.elView, '')
      return
    }
    // la vue : son module, puis sa balise, si le mode n'a pas changé pendant le chargement
    import(`/components/${view.module}`).then(() => {
      if (this.element === null || this.mode !== mode) { return }
      const attributes = Object.entries(view.attributes ?? {}).map(([name, value]) => ` ${name}="${escapeHtml(value)}"`).join('')
      this.elementInnerHTML(this.elView, `<${view.tag}${attributes}></${view.tag}>`)
    })
  }
}
WComponent.define('app-view', AppView)
