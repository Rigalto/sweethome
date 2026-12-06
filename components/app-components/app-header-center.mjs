import {WComponent, css, displayMode, escapeHtml} from 'ricochet/ricochet.mjs'
import {paramText} from '/components/config/com-param-text.mjs'
import {universBricksIcon, universDefaultPath, universArray, brickOfUnivers, brickIsUrl, brickOnDevice, brickWithoutTile, actionOfPath, novelBrickNeeds} from '/components/config/com-param-brick.mjs'
import {pathAfterAction} from '/components/com-components/com-path.mjs'
import {cardTable, cardTerms, openCards} from '/components/com-components/com-cards.mjs'
import {NOVEL_ITEM_LIST, labelChanges, novelContext, siblingNumber} from '/components/com-components/com-novels.mjs'

css(`
app-header-brick { align-items: center; gap: var(--spacing-1); flex-wrap: wrap; }
/* en liste (téléphone) : une ligne par brique */
app-header-brick[list] { flex-direction: column; align-items: stretch; flex-wrap: nowrap; gap: .1rem; }
app-header-brick[list] > rc-icon-button > button { width: 100%; justify-content: flex-start; gap: .6em; }
/* la brique courante en évidence, comme l'univers courant dans la liste des univers */
app-header-brick > rc-icon-button[current] > button { color: var(--rc-selected); }
`, {name: 'app-header-brick'})

/**
 * Les icônes des briques de l'univers courant, dans la zone centrale de l'en-tête : un clic affiche la brique (sa
 * table), ou ouvre son site pour les briques qui sont des liens (`brickIsUrl`). La brique courante est en évidence
 * (`--rc-selected`, attribut `current`) et reste cliquable : depuis une fiche, elle ramène à la table de la brique.
 * L'univers courant est traité de même dans la liste des univers.
 *
 * Dans l'univers des romans, les romans, tomes, chapitres et scènes n'ont pas d'icône (`brickWithoutTile`) : leurs
 * listes s'ouvrent depuis la ligne des romans (`AppHeaderNovel`) ; les personnages, lieux, accessoires, intrigues,
 * chronologie et outils n'apparaissent qu'une fois choisi un roman (`novelBrickNeeds`).
 *
 * Les icônes sont des `rc-icon-button` sans fond : leurs clics passent par les actions `data-*` de Ricochet
 * (`data-path`, `data-url`). Avec l'attribut `list`, les briques sont une liste, chacune avec son nom, et un clic
 * ferme le menu qui les contient (`data-close`) : c'est la liste du téléphone, dans le chemin de fer.
 *
 * ```html
 * <app-header-brick></app-header-brick>
 * <rc-dropdown icon="home"><app-header-brick list></app-header-brick></rc-dropdown>
 * ```
 *
 * @attr {boolean} [list] - Une ligne par brique, avec son nom.
 *
 * @listens routeChanged - L'univers ou la brique ont peut-être changé.
 * @item {in} current-novel - Roman courant : les briques des romans qui en dépendent (`novelBrickNeeds`) apparaissent
 *   ou disparaissent.
 */
export class AppHeaderBrick extends WComponent {
  static display = 'flex'

  attach () {
    this.novel = novelContext({})
    this.listen('routeChanged')
    this.observeItems(NOVEL_ITEM_LIST)
  }

  routeChangedDispatched ({brick, univers}) {
    if (this.univers !== univers) {
      // nouvel univers : une icône par brique (celles du mode d'affichage) ; en liste, avec son nom
      const list = this.element.hasAttribute('list')
      this.innerHTML(brickOfUnivers[univers].filter(b => brickOnDevice(b, displayMode) && !brickWithoutTile.includes(b)).map(b => {
        const url = brickIsUrl[b]
        const action = url === undefined ? `data-path="#${univers}/${b}"` : `data-url="${url}"`
        const name = paramText.brickUpperPluralLong[b]
        const text = list ? ` label="${name}" data-close` : ` title="Afficher la brique '${name}'"`
        return `<rc-icon-button flat icon="${universBricksIcon[b]}" size="24" name="${b}" ${action}${text}></rc-icon-button>`
      }).join(''))
      this.univers = univers
      this.brick = undefined
    }
    if (this.brick !== brick) {
      for (const button of this.element.children) {
        const current = button.getAttribute('name') === brick
        button.toggleAttribute('current', current)
        if (current) { button.setAttribute('aria-current', 'true') } else { button.removeAttribute('aria-current') }
      }
      this.brick = brick
    }
    this.#novelBricks()
  }

  itemsChanged (items) {
    this.novel = novelContext(items)
    this.#novelBricks()
  }

  // romans : les briques qui dépendent du roman courant
  #novelBricks () {
    if (this.univers !== 'rom') { return }
    for (const [brick, level] of Object.entries(novelBrickNeeds)) { this.#hide(brick, this.novel[level] === '') }
  }

  #hide (brick, hidden) { this.element.querySelector(`[name="${brick}"]`)?.toggleAttribute('hidden', hidden) }
}
WComponent.define('app-header-brick', AppHeaderBrick)

css(`
app-header-breadcrumb { min-width: 0; }
/* les listes des univers et des briques ; l'univers courant en évidence */
app-header-breadcrumb rc-dropdown > [popover] { padding: .3rem; text-shadow: none; }
app-header-breadcrumb rc-dropdown > [popover]:popover-open { display: grid; gap: .1rem; min-width: 14rem; }
app-header-breadcrumb rc-dropdown > [popover] rc-icon-button:not([hidden]) { display: block; }
app-header-breadcrumb rc-dropdown > [popover] rc-icon-button > button { width: 100%; justify-content: flex-start;
  gap: .6em; min-height: 36px; }
[display-mode="phone"] app-header-breadcrumb rc-dropdown > [popover] rc-icon-button > button { min-height: 44px; }
app-header-breadcrumb rc-dropdown > [popover] rc-icon-button[current] > button { color: var(--rc-selected); }
app-header-breadcrumb [name="univers"] .brand { padding: .2rem .5rem .4rem; margin-bottom: .2rem;
  border-bottom: 1px solid var(--rc-border); color: var(--rc-text-strong); font-weight: 600; }
app-header-breadcrumb [name="univers"] .brand > span { display: block; font-size: .8em; font-weight: normal;
  color: var(--rc-text-muted); }
`, {name: 'app-header-breadcrumb'})

/**
 * Le chemin de fer de l'en-tête : où l'on est dans l'arborescence, chaque étape ramenant à son niveau.
 *
 * | Étape | Affichée | Un clic affiche |
 * | --- | --- | --- |
 * | icône de SweetHome | toujours | la liste des univers, sous le nom de l'application |
 * | univers | toujours | la page par défaut de l'univers |
 * | brique | toujours | la table de la brique |
 * | fiche, avec son identifiant | sur une fiche | la fiche |
 * | liens | sur les liens d'une fiche | la fiche |
 * | groupes | sur les groupes | la liste des groupes |
 * | action | création, duplication, modification | (rien) |
 *
 * Sur téléphone (`displayMode` de Ricochet), la rangée des briques n'est pas affichée : l'univers est une icône qui
 * ouvre la liste des briques (`<app-header-brick list>`), et le chemin de fer commence par les deux listes.
 *
 * L'affichage est celui de `rc-breadcrumb` de Ricochet : quand la place manque, les libellés disparaissent un à un
 * depuis le début, les icônes restent. La liste des univers est un `rc-dropdown` : elle se ferme sur un clic dehors,
 * sur `Escape` et après le choix d'un univers. Les clics passent par les actions `data-*` de Ricochet (`data-path`).
 *
 * ```html
 * <app-header-breadcrumb></app-header-breadcrumb>
 * ```
 *
 * @listens routeChanged - Le chemin a changé : les étapes suivent.
 */
export class AppHeaderBreadcrumb extends WComponent {
  attach () {
    this.phone = displayMode === 'phone'
    const rows = universArray.map(u => `<rc-icon-button flat icon="${universBricksIcon[u]}" label="${paramText.universLong[u]}"
      data-path="#${universDefaultPath[u]}" data-close name="univers-${u}"></rc-icon-button>`).join('')
    this.innerHTML(/* html */ `
      <rc-breadcrumb label="Chemin de fer">
        <rc-dropdown flat icon="sweethome" size="28" title="SweetHome : changer d'univers" name="univers">
          <div class="brand">SweetHome<span>Propulsé par Ricochet</span></div>${rows}
        </rc-dropdown>
        ${this.phone
? `<rc-dropdown flat icon="sweethome" size="24" title="Changer de brique" name="bricks">
          <app-header-brick list></app-header-brick>
        </rc-dropdown>`
: ''}
      </rc-breadcrumb>`)
    this.elLine = this.element.querySelector('rc-breadcrumb')
    this.elBricks = this.element.querySelector('[name="bricks"]')
    this.html = ''
    this.listen('routeChanged')
  }

  routeChangedDispatched ({path, univers, brick, brickId, action}) {
    if (univers !== this.univers) {
      this.univers = univers
      if (this.elBricks !== null) {
        this.elBricks.setAttribute('icon', universBricksIcon[univers])
        this.elBricks.setAttribute('title', `${paramText.universLong[univers]} : changer de brique`)
      }
      for (const row of this.element.querySelectorAll('[name^="univers-"]')) {
        const current = row.getAttribute('name') === `univers-${univers}`
        row.toggleAttribute('current', current)
        if (current) { row.setAttribute('aria-current', 'true') } else { row.removeAttribute('aria-current') }
      }
    }
    const crumb = ({icon, prefix, label, title, target}) => '<rc-crumb' +
      (icon === undefined ? '' : ` icon="${icon}"`) + (prefix === undefined ? '' : ` prefix="${prefix}"`) +
      ` label="${label}"` + (title === undefined ? '' : ` title="${title}"`) +
      (target === undefined ? '' : ` data-path="${target}"`) + '></rc-crumb>'
    const crumbs = this.phone
      ? []
      : [ // sur téléphone, l'univers est la liste des briques
          {
            icon: universBricksIcon[univers],
            label: paramText.universLong[univers],
            target: `#${universDefaultPath[univers]}`,
            title: "Afficher la page par défaut de l'univers"
          }
        ]
    crumbs.push(
      {
        icon: universBricksIcon[brick],
        label: paramText.brickUpperPluralLong[brick],
        title: paramText.viewUpperSingularLong[brick],
        target: pathAfterAction('undotable', 0, path)
      }
    )
    if (path.includes('card')) {
      crumbs.push({
        icon: 'idcard',
        label: paramText.cardUpperSingularLong[brick],
        prefix: path.endsWith('card') ? `[${brickId}]` : undefined,
        target: pathAfterAction('undocard', 0, path)
      })
    }
    if (actionOfPath[action] !== undefined) { crumbs.push(actionOfPath[action]) }
    const html = crumbs.map(crumb).join('')
    if (html === this.html) { return } // le DOM n'est touché que si le chemin de fer change
    this.html = html
    for (const old of this.elLine.querySelectorAll(':scope > rc-crumb')) { old.remove() }
    this.elLine.insertAdjacentHTML('beforeend', html)
  }
}
WComponent.define('app-header-breadcrumb', AppHeaderBreadcrumb)

css(`
app-header-novel { min-width: 0; }
/* le niveau dont la liste est affichée */
app-header-novel rc-crumb.shown button { font-weight: bold; }
`, {name: 'app-header-novel'})

// les tables de la ligne : romans, tomes, chapitres ; et les scènes (leurs étiquettes)
const NOVEL_SCOPES = ['rom-nov', 'rom-tom', 'rom-chp']
const LABEL_SCOPES = ['rom-nov', 'rom-tom', 'rom-chp', 'rom-scn']

/**
 * La ligne des romans, sous le chemin de fer, dans l'univers des Livres : un pas par niveau de l'arbre (roman, tome,
 * chapitre, scènes), chacun montrant le niveau courant (items `current-novel`, `current-tome`, `current-chapter`, voir
 * `com-novels`), avec son numéro (sa place parmi ses frères, par rang : tome 2, chapitre 2.5).
 *
 * | Pas | Visible | Texte | Un clic |
 * | --- | --- | --- | --- |
 * | Romans | toujours | le roman courant, sinon « Romans » | la liste des romans |
 * | Tomes | un roman courant | le tome courant, sinon « Tomes » | la liste des tomes du roman |
 * | Chapitres | un tome courant | le chapitre courant, sinon « Chapitres » | la liste des chapitres du tome |
 * | Scènes | un chapitre courant | « Scènes » | la liste des scènes du chapitre |
 *
 * Dans ces listes, la ligne choisie est le niveau courant : en choisir une autre change le niveau (et fait apparaître
 * ou disparaître les pas suivants), la libérer le laisse sans courant ; un double clic ou « voir » affiche sa fiche.
 * Les scènes sont les feuilles de l'arbre : pas de scène courante. Le pas dont la liste est affichée est en gras.
 * Les briques des romans, tomes, chapitres et scènes n'ont pas d'icône dans la ligne des briques : c'est cette ligne.
 *
 * Elle tient aussi à jour les étiquettes calculées des tomes, chapitres et scènes (`labelChanges` de `com-novels`) :
 * à chaque changement de ces tables (un rang, un parent, une date, la numérotation du roman), les étiquettes qui ne
 * correspondent plus à la place de leur fiche sont réécrites.
 *
 * Les noms et les rangs viennent des tables des Livres (`rom-nov`, `rom-tom`, `rom-chp`). L'affichage est celui de
 * `rc-breadcrumb` de Ricochet : quand la place manque, les noms disparaissent depuis le roman, les numéros restent.
 *
 * ```html
 * <app-header-novel></app-header-novel>
 * ```
 *
 * @listens routeChanged - L'univers ou la liste affichée ont peut-être changé.
 * @listens {{scope: string}} cardsChanged - Les romans, les tomes, les chapitres ou les scènes ont changé (noms, rangs,
 *   dates) : la ligne, les étiquettes.
 * @item {in} current-novel - Roman courant ; avec `current-tome` et `current-chapter`, les pas affichés.
 */
export class AppHeaderNovel extends WComponent {
  attach () {
    this.innerHTML('<rc-breadcrumb label="Roman, tome et chapitre courants"></rc-breadcrumb>')
    this.elLine = this.element.querySelector('rc-breadcrumb')
    this.html = ''
    this.route = null
    this.novel = novelContext({})
    this.element.hidden = true
    this.listen(['routeChanged', 'cardsChanged'])
    this.observeItems(NOVEL_ITEM_LIST)
  }

  routeChangedDispatched (route) {
    if (route.univers === 'rom' && this.route?.univers !== 'rom') { for (const scope of LABEL_SCOPES) { openCards(scope) } }
    this.route = route
    this.update()
  }

  cardsChangedDispatched ({scope}) {
    if (NOVEL_SCOPES.includes(scope)) { this.update() }
    if (LABEL_SCOPES.includes(scope)) { this.#relabel() }
  }

  // les étiquettes calculées qui ne correspondent plus : réécrites (une seule fois à la fois ; refait si une table a
  // changé pendant l'écriture, son propre changement ne trouvant plus rien à faire)
  async #relabel () {
    if (this.relabeling) {
      this.again = true
      return
    }
    if (LABEL_SCOPES.some(scope => !['ready', 'cache'].includes(cardTable(scope).state))) { return }
    this.relabeling = true
    try {
      const changes = labelChanges(cardTable('rom-nov').rows, {tomes: cardTable('rom-tom').rows, chapters: cardTable('rom-chp').rows, scenes: cardTable('rom-scn').rows})
      for (const [scope, rows] of Object.entries(changes)) {
        const table = cardTable(scope)
        await table.saveAll(rows.map(row => ({...row, terms: cardTerms(row, table.fields).join(' ')}))) // l'étiquette est cherchée
      }
    } catch (error) {
      console.warn('AppHeaderNovel : étiquettes non refaites', error)
    } finally {
      this.relabeling = false
    }
    if (this.again) {
      this.again = false
      this.#relabel()
    }
  }

  itemsChanged (items) {
    this.novel = novelContext(items)
    this.update()
  }

  /** Met à jour la ligne (le DOM n'est touché que si elle change). */
  update () {
    const {route, novel} = this
    const visible = route !== null && route.univers === 'rom'
    this.element.hidden = !visible
    if (!visible) { return }
    const [novels, tomes, chapters] = NOVEL_SCOPES.map(scope => cardTable(scope).rows)
    const name = (rows, id) => rows.find(row => row.id === id)?.label ?? '…'
    const tome = siblingNumber(tomes, novel.tome)
    const step = (brick, prefix, label) => {
      const list = paramText.brickUpperPluralLong[brick]
      const shown = route.brick === brick && route.action === 'table'
      return `<rc-crumb icon="${universBricksIcon[brick]}"${prefix === '' ? '' : ` prefix="${prefix}"`} label="${escapeHtml(label ?? list)}"
        title="Afficher la liste : ${list}" data-path="#rom/${brick}/table"${shown ? ' class="shown"' : ''}></rc-crumb>`
    }
    const steps = [step('nov', '', novel.novel === '' ? undefined : name(novels, novel.novel))]
    if (novel.novel !== '') { steps.push(step('tom', novel.tome === '' ? '' : String(tome || '?'), novel.tome === '' ? undefined : name(tomes, novel.tome))) }
    if (novel.tome !== '') {
      steps.push(step('chp', novel.chapter === '' ? '' : `${tome || '?'}.${siblingNumber(chapters, novel.chapter) || '?'}`,
        novel.chapter === '' ? undefined : name(chapters, novel.chapter)))
    }
    if (novel.chapter !== '') { steps.push(step('scn', '', undefined)) }
    const html = steps.join('')
    if (html === this.html) { return }
    this.html = html
    this.elLine.innerHTML = html
  }
}
WComponent.define('app-header-novel', AppHeaderNovel)

css(`
app-header-center { min-width: 0; }
app-header-center > .rc-panel { display: grid; gap: 0; padding: var(--spacing-1); font-size: var(--font-size-lg);
  line-height: var(--line-height-lg); }
`, {name: 'app-header-center'})

/**
 * La zone centrale de l'en-tête, dans un panneau : les icônes des briques de l'univers courant (voir
 * `AppHeaderBrick`), puis le chemin de fer, qui commence par l'icône de SweetHome et la liste des univers (voir
 * `AppHeaderBreadcrumb`), et, dans l'univers des romans, la ligne du roman, du tome et du chapitre courants (voir
 * `AppHeaderNovel`).
 *
 * Le panneau est un `rc-panel` dans la palette `header` de Ricochet (posée sur l'en-tête), nuance `medium`, comme la
 * zone de droite : il suit le jour et la nuit.
 *
 * ```html
 * <app-header-center></app-header-center>
 * ```
 */
export class AppHeaderCenter extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
    <div class="rc-panel rc-shadow-2" shade="medium">
      ${displayMode === 'phone' ? '' : '<app-header-brick></app-header-brick>'}
      <app-header-breadcrumb></app-header-breadcrumb>
      <app-header-novel></app-header-novel>
    </div>
    `)
  }
}
WComponent.define('app-header-center', AppHeaderCenter)
