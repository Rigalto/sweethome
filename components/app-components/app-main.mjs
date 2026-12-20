import {WComponent} from 'ricochet/ricochet.mjs'
import '/components/app-components/app-header.mjs'
import '/components/app-components/app-view.mjs'
import '/components/app-components/app-modules.mjs'
// les statistiques des jeux : écoutent les fins de partie dès le démarrage (rien sans partie finie)
import '/components/game-components/game-stats.mjs'
import '/components/view-components/view-mqtt.mjs' // le contrôleur MQTT écoute dès le démarrage
// pré-chargement de tous les éléments d'interface
import {defineChecks} from 'ricochet/ui/all.mjs'
import {validationPattern} from '/components/config/com-param-brick.mjs'

// les expressions régulières de l'application ('validationPattern') : les contrôles nommés des champs de saisie de
// Ricochet (attribut 'check' de 'rc-input' : check="url")
defineChecks(validationPattern)

// Component : AppMain
// ///////////////////
//
// Fonction
//   Affiche la totalité de l'application<br>
//   Charge les items de configuration au lancement de l'application.<br>
//   Supprime le splash screen après chargement des items de configuration.<br>
//   Initialise le traitement du path.<br>
//   Dessine la fenêtre, composée de :<br>
//   * une zone d'en-tête, fixe<br>
//   * une zone principale, comprenant à gauche la zone des vues et à droite la zone des modules<br>
//   Le lancement de l'application (chargement des items de configuration, premier chemin, montage, écoute des
//     changements de chemin) est fait par 'start()' de Ricochet, dans 'index.html'.<br>
//
// Heritage : WComponent
//
// Props
//   * Aucune
//
// Items
//   * Aucun
//
// Signals
//   * Aucun
//
// Classes
//   * 'header' : ajoutée à la balise <div> entourant l'en-tête fixe
//   * 'view' : ajoutée à la balise <div> entourant la zone principale et la zone des modules
//

WComponent.css(/* css */`
app-main > div {
  display: grid;
  grid-template-rows: auto 1fr;
}
@media print {
  .app-main > div {
      background-color: white !important;
  }
}
app-main div:has(> app-header) {
  background-color: var(--rc-surface);
  position: sticky;
  top: 0;
  z-index: 2; /* au-dessus des en-têtes de table qui restent visibles (rc-table-sticky, z-index 1) */
}
/* l'en-tête d'une table qui reste visible s'arrête sous l'en-tête de l'application (sa hauteur : --app-header-height) */
app-view table.rc-table-sticky > thead > tr > th { top: var(--app-header-height, 0px); }
app-main div:has(> app-view) {
  display: grid;
  grid-template-columns: 1fr auto;
}
/* téléphone : la page garde la largeur de l'écran ; une vue plus large (une table de nombreuses colonnes) défile
   dans sa zone, l'en-tête reste en place */
[display-mode="phone"] app-main > div { grid-template-columns: minmax(0, 1fr); }
[display-mode="phone"] app-main div:has(> app-view) { grid-template-columns: minmax(0, 1fr) auto; }
/* téléphone : la vue défile dans sa zone, en largeur (une table de nombreuses colonnes) comme en hauteur ; la page ne
   défile plus, elle a la hauteur de l'écran. Une zone qui défile en largeur défile forcément aussi en hauteur : c'est
   elle, et non la page, qui sert de repère aux éléments « collants ». Ils restent donc visibles en la faisant défiler :
   l'en-tête d'une table en haut de la vue (top: 0, l'en-tête de l'application est au-dessus de la zone), les boutons
   flottants (rc-floating-bar) en bas de l'écran */
[display-mode="phone"] app-main > div { height: 100dvh; }
[display-mode="phone"] app-main div:has(> app-view) { min-height: 0; }
[display-mode="phone"] app-view { overflow: auto; overscroll-behavior: contain; }
[display-mode="phone"] app-modules { overflow-y: auto; }
[display-mode="phone"] app-view table.rc-table-sticky > thead > tr > th { top: 0; }
`)

class AppMain extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
    <div>
      <div>
        <app-header></app-header>
      </div>
      <div>
        <app-view></app-view>
        <app-modules></app-modules>
      </div>
    </div>
    `)
    // la hauteur de l'en-tête de l'application, pour les en-têtes de table qui restent visibles sous lui
    const elHeader = this.element.querySelector('app-header').parentElement
    const observer = new ResizeObserver(() => {
      document.documentElement.style.setProperty('--app-header-height', `${elHeader.offsetHeight}px`)
    })
    observer.observe(elHeader)
  }
}
WComponent.define('app-main', AppMain)
