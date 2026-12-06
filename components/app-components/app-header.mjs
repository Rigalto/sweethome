import {WComponent, css, displayMode} from 'ricochet/ricochet.mjs'
import '/components/app-components/app-header-left.mjs'
import '/components/app-components/app-header-center.mjs'
import '/components/app-components/app-header-right.mjs'

css(`
app-header > div {
  align-items: center;
  display: grid;
  gap: var(--spacing-2);
  grid-template-columns: auto 1fr auto;
  padding: var(--spacing-1) var(--spacing-2);
}
/* chaque zone dans sa colonne, même quand celle de gauche est cachée */
app-header > div > app-header-center { grid-column: 2; }
app-header > div > app-header-right { grid-column: 3; }
/* téléphone : pas de zone de gauche, la zone centrale et celle de droite sur une ligne */
[display-mode="phone"] app-header > div { grid-template-columns: minmax(0, 1fr) auto; }
[display-mode="phone"] app-header > div > app-header-center { grid-column: 1; }
[display-mode="phone"] app-header > div > app-header-right { grid-column: 2; }
`, {name: 'app-header'})

/**
 * L'en-tête de la fenêtre, dans la palette `header` de Ricochet, en trois zones :
 *
 * - à gauche, les commandes en accès direct de la vue affichée (voir `AppHeaderLeft`) ; pas sur téléphone ;
 * - au centre, les briques de l'univers, le chemin de fer et, pour les romans, la ligne du roman courant (voir
 *   `AppHeaderCenter`) ;
 * - à droite, les actions globales (voir `AppHeaderRight`).
 *
 * L'en-tête n'est pas imprimé (`not-printable`).
 *
 * ```html
 * <app-header></app-header>
 * ```
 */
export class AppHeader extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
    <div class="not-printable" palette="header">
      ${displayMode === 'phone' ? '' : '<app-header-left></app-header-left>'}
      <app-header-center></app-header-center>
      <app-header-right></app-header-right>
    </div>
    `)
  }
}
WComponent.define('app-header', AppHeader)
