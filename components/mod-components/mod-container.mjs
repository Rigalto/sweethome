import {WComponent, css, escapeHtml} from 'ricochet/ricochet.mjs'

css(`
mod-container { border-radius: .5rem; overflow: hidden; }
mod-container > .mod-title {
  display: flex; align-items: center; gap: .4rem; padding: .25rem .4rem .25rem .75rem; cursor: pointer;
  color: var(--rc-text-strong); user-select: none; font-size: var(--font-size-lg); line-height: var(--line-height-lg);
  font-weight: 500;
}
mod-container > .mod-title > [name="label"] { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis;
  white-space: nowrap; }
mod-container[focused] > .mod-title { background: color-mix(in oklch, var(--rc-selected) 45%, var(--rc-surface)); }
mod-container > .mod-content { padding: .5rem; }
mod-container[folded] > .mod-content { display: none; }
mod-container > .mod-title > .mod-actions { display: flex; align-items: center; gap: .1rem; }
`, {name: 'mod-container'})

/**
 * Le cadre d'un module de la zone de droite : un titre et le contenu du module, dans la palette `module` de Ricochet
 * (titre en nuance `deep`, contenu en nuance `light` ; la zone elle-même est en `medium`).
 *
 * | Attribut | Rôle |
 * | --- | --- |
 * | `header` | le titre du module |
 * | `module` | le nom du module : il repère le module (focus du clavier) et nomme son item d'ouverture |
 * | `content` | la balise du composant du module, créée dans le cadre avec l'attribut `module` |
 *
 * - **Replier** : la flèche du titre replie ou déplie le module ; l'état est l'item `module-<module>-$-closed`, propre à
 *   chaque brique (`$`) : `yes` quand le module est replié.
 * - **Actions du module** : un module ajoute lui-même ses boutons à l'en-tête. Il écrit, dans son propre contenu, un
 *   élément `slot="module-actions"` qui contient ses boutons ; au montage, le cadre le déplace dans son titre, avant la
 *   flèche (un élément déplacé garde ses composants, et le module garde ses références). Les boutons agissent par leurs
 *   attributs `data-*` ou par les événements que le module écoute.
 *
 *   ```html
 *   <span slot="module-actions"><rc-icon-button flat size="18" icon="copy" data-paste="…"></rc-icon-button></span>
 *   ```
 * - **Focus du clavier** : un clic sur le titre donne le clavier au module (événement `moduleFocus` de Ricochet, qui
 *   envoie au module les touches qu'il a déclarées) ; un nouveau clic, ou `Escape`, le lui retire. Le titre du module
 *   qui a le focus est en `--rc-selected`. Un module retiré de la page alors qu'il a le focus le rend.
 *
 * ```html
 * <mod-container header="Navigation" module="navigation" content="mod-navigation"></mod-container>
 * ```
 *
 * @attr {string} header - Titre du module.
 * @attr {string} module - Nom du module.
 * @attr {string} content - Balise du composant du module.
 * @item {in,out} module-<module>-$-closed - `yes` : le module est replié ; absent ou `no` : il est ouvert.
 * @listens moduleFocus - Le module qui a le clavier.
 * @fires moduleFocus - Clic sur le titre ; module retiré alors qu'il a le focus.
 */
export class ModContainer extends WComponent {
  attach () {
    const element = this.element
    element.setAttribute('palette', 'module')
    element.classList.add('rc-shadow-2')
    const header = element.getAttribute('header') ?? 'Module'
    this.module = element.getAttribute('module') ?? 'module'
    this.item = `module-${this.module}-$-closed`
    const tag = element.getAttribute('content') ?? 'div'
    const content = `<${tag} module="${this.module}"></${tag}>`
    this.innerHTML(/* html */ `
      <div class="mod-title" shade="deep">
        <span name="label">${escapeHtml(header)}</span>
        <rc-icon-button flat size="20" name="fold" data-item="${this.item}"></rc-icon-button>
      </div>
      <div class="mod-content" shade="light">${content}</div>`)
    this.elTitle = element.querySelector('.mod-title')
    this.elFold = element.querySelector('[name="fold"]')
    // les boutons d'action que le module a préparés dans son contenu passent dans le titre
    const actions = element.querySelector('.mod-content [slot="module-actions"]')
    if (actions !== null) {
      actions.classList.add('mod-actions')
      this.elTitle.insertBefore(actions, this.elFold)
    }
    this.observeDom(this.elTitle, 'click', 'titleClicked')
    this.observeItems([this.item])
    this.listen('moduleFocus')
  }

  itemsChanged (items) {
    const folded = items[this.item] === 'yes'
    this.element.toggleAttribute('folded', folded)
    this.elFold.setAttribute('icon', folded ? 'caretdown' : 'caretup')
    this.elFold.setAttribute('title', folded ? 'Déplier le module' : 'Replier le module')
    this.elFold.dataset.value = folded ? 'no' : 'yes'
  }

  moduleFocusDispatched ({module} = {}) {
    this.element.toggleAttribute('focused', module === this.module)
  }

  // un clic sur le titre, hors de ses boutons, donne ou retire le clavier au module
  titleClicked (e) {
    if (e.target.closest('rc-icon-button, rc-text-button, rc-dropdown') !== null) { return }
    this.emit('moduleFocus', {module: this.element.hasAttribute('focused') ? '' : this.module})
  }

  detach () {
    // un module retiré alors qu'il a le clavier le rend
    if (this.element.hasAttribute('focused')) { this.emit('moduleFocus', {module: ''}) }
  }
}
WComponent.define('mod-container', ModContainer)
