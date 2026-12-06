/**
 * Les outils des Livres (brique `rad`, icône Outils) : des onglets sur le roman courant (`com-novels`), choisi dans la
 * ligne des romans de l'en-tête. Rien n'y modifie les fiches. D'autres onglets viendront (Statistiques, Avancement,
 * Export, Cohérence…).
 *
 * ## Structure
 *
 * L'arbre du roman : ses tomes, leurs chapitres, leurs scènes, dans l'ordre de leurs rangs (`children`), numérotés
 * (tome 2, chapitre 2.5, scène 2.5.3 : leur place parmi leurs frères). Les tomes sont dépliés, les chapitres pliés ; le
 * bouton au début d'une ligne la plie ou la déplie, « Tout déplier » et « Tout plier » font de même pour tout l'arbre
 * (l'état est gardé tant que la page est ouverte). Un double clic sur une ligne affiche sa fiche.
 *
 * | Colonne | Un tome, un chapitre | Une scène |
 * | --- | --- | --- |
 * | N° | sa place | sa place |
 * | Étiquette, Intitulé, Rang | les siens | les siens |
 * | Mots, Cible | additionnés (`novelTotals`) | les siens |
 * | Début, Fin | le plus ancien, le plus récent | les siens |
 * | Avancement | — | le sien |
 * | Bible | toutes ses scènes | le sien |
 *
 * La première ligne donne les totaux du roman. La ligne des boutons n'est pas imprimée.
 *
 * ## Synopsis
 *
 * Le résumé d'un roman, d'un tome ou d'un chapitre : les synopsis (ou les pitchs) de ce qui le compose, dans l'ordre
 * du livre, en Markdown, affichés, imprimables, et copiés dans le presse-papiers par l'icône « Copier ».
 *
 * | Choix | Valeurs | Item |
 * | --- | --- | --- |
 * | Sur | Roman, Tome, Chapitre ; puis le tome ou le chapitre (ceux du roman courant), placé au montage sur le courant | `view-radar-synopsis-level` |
 * | Profondeur | 1 à 3 (roman), 1 à 2 (tome), 1 (chapitre), avec une phrase qui la dit (`depthSentence`) | `view-radar-synopsis-depth` |
 * | Champ | Synopsis, Pitch | `view-radar-synopsis-field` |
 * | Séparateurs | `---` entre les synopsis | `view-radar-synopsis-separators` |
 * | Intertitres | le nom affiché de chaque élément (`cardCaption`), en gras | `view-radar-synopsis-headings` |
 *
 * Le texte (`synopsisMarkdown`) : le nom affiché de ce qui est résumé, en gras, puis `---` ; puis, pour chaque élément
 * de la profondeur choisie, son intertitre et son synopsis (« Pas de synopsis » s'il est vide), séparés par `---` si
 * demandé. En profondeur 2 ou 3, les éléments intermédiaires (les tomes, les chapitres) sont des intertitres de
 * regroupement. La zone des choix et les onglets ne sont pas imprimés (`not-printable`).
 *
 * ## Export
 *
 * Le texte de toutes les scènes d'un chapitre, pour Sigil : le chapitre se choisit parmi ceux du roman courant (au
 * montage, le chapitre courant) ; le texte est lu dans le fichier du chapitre (`readScenes` de `com-chapters`), dans
 * l'ordre des rangs des scènes, montré, et copié dans le presse-papiers par l'icône « Copier » (le code XHTML, à coller
 * dans la vue « Code » de Sigil ; relu à l'affichage de l'onglet et juste avant la copie). La conversion (`sceneToXhtml`, celle de l'ancien export eBook) :
 *
 * | Texte de la scène | XHTML |
 * | --- | --- |
 * | une ligne | un paragraphe `<p>` |
 * | `**gras**`, `*italique*`, `++souligné++` | `<b>`, `<i>`, `<u>` |
 * | `...` | `…` |
 * | une espace avant `;` `:` `!` `?` `»`, après `«` | `&nbsp;` |
 * | entre deux scènes | `<hr/>` |
 *
 * ```html
 * <view-radar></view-radar>
 * ```
 *
 * @module view-radar
 */
import {WComponent, css, escapeHtml, router} from 'ricochet/ricochet.mjs'
import {convertDate, formatNumber} from 'ricochet/ricochet-utils.mjs'
import {universBricksIcon} from '/components/config/com-param-brick.mjs'
import {markdownToHtml} from 'ricochet/utils/markdown.mjs'
import {cardCaption, cardTable, openCards} from '/components/com-components/com-cards.mjs'
import {readScenes} from '/components/com-components/com-chapters.mjs'
import {NOVEL_ITEM_LIST, children, novelContext, novelTotals} from '/components/com-components/com-novels.mjs'

// les tables lues
const SCOPES = ['rom-nov', 'rom-tom', 'rom-chp', 'rom-scn']

/**
 * Les lignes de la structure d'un roman, dans l'ordre du livre : les tomes, sous chacun ses chapitres (s'il est
 * déplié), sous chacun ses scènes (s'il est déplié).
 * @param {string} novel - L'identifiant du roman.
 * @param {{tomes: object[], chapters: object[], scenes: object[]}} tables - Les tomes, les chapitres, les scènes.
 * @param {function(object): boolean} isOpen - Si un tome ou un chapitre est déplié.
 * @returns {{card: object, brick: string, depth: number, number: string, count: number, open: boolean}[]} `depth` : 0
 *   (tome), 1 (chapitre), 2 (scène) ; `count` : le nombre d'enfants (0 pour une scène).
 */
export const structureRows = (novel, {tomes, chapters, scenes}, isOpen) => {
  const lines = []
  children(tomes, novel).forEach((tome, t) => {
    const ownChapters = children(chapters, tome.id)
    const tomeOpen = isOpen(tome)
    lines.push({card: tome, brick: 'tom', depth: 0, number: `${t + 1}`, count: ownChapters.length, open: tomeOpen})
    if (!tomeOpen) { return }
    ownChapters.forEach((chapter, c) => {
      const ownScenes = children(scenes, chapter.id)
      const chapterOpen = isOpen(chapter)
      lines.push({card: chapter, brick: 'chp', depth: 1, number: `${t + 1}.${c + 1}`, count: ownScenes.length, open: chapterOpen})
      if (!chapterOpen) { return }
      ownScenes.forEach((scene, s) => { lines.push({card: scene, brick: 'scn', depth: 2, number: `${t + 1}.${c + 1}.${s + 1}`, count: 0, open: false}) })
    })
  })
  return lines
}

// ////////////////////////////////////////////
// Synopsis
// ////////////////////////////////////////////

// l'onglet affiché
const TAB_ITEM = 'view-radar-tab'

/** Les items des choix du synopsis. */
export const SYNOPSIS_ITEMS = {
  level: 'view-radar-synopsis-level',
  depth: 'view-radar-synopsis-depth',
  field: 'view-radar-synopsis-field',
  separators: 'view-radar-synopsis-separators',
  headings: 'view-radar-synopsis-headings'
}

// les niveaux, de haut en bas ; leurs noms
const LEVELS = ['nov', 'tom', 'chp', 'scn']
const NAMES = {
  nov: {one: 'du roman'},
  tom: {one: 'du tome', all: 'tous les tomes'},
  chp: {one: 'du chapitre', all: 'tous les chapitres'},
  scn: {all: 'toutes les scènes'}
}

/**
 * La profondeur la plus grande d'un niveau : 3 pour un roman (ses scènes), 2 pour un tome, 1 pour un chapitre.
 * @param {string} level - `nov`, `tom` ou `chp`.
 * @returns {number}
 */
export const depthMax = level => 3 - LEVELS.indexOf(level)

/**
 * La phrase qui dit ce que donne une profondeur : « Synopsis de toutes les scènes de tous les chapitres du tome ».
 * @param {string} level - `nov`, `tom` ou `chp`.
 * @param {number} depth - La profondeur (1 : les enfants).
 * @param {string} [field] - `synopsis` ou `pitch`.
 * @returns {string}
 */
export const depthSentence = (level, depth, field = 'synopsis') => {
  const from = LEVELS.indexOf(level)
  const parts = LEVELS.slice(from + 1, from + 1 + depth).reverse().map(brick => NAMES[brick].all)
  return `${field === 'pitch' ? 'Pitch' : 'Synopsis'} de ${parts.join(' de ')} ${NAMES[level].one}`
}

/**
 * Le synopsis d'un roman, d'un tome ou d'un chapitre, en Markdown (voir le module).
 * @param {object} options
 * @param {object} options.root - La fiche résumée.
 * @param {string} options.level - Sa brique : `nov`, `tom` ou `chp`.
 * @param {number} [options.depth] - La profondeur (bornée par `depthMax`).
 * @param {string} [options.field] - Le champ : `synopsis` ou `pitch`.
 * @param {boolean} [options.separators] - `---` entre les synopsis.
 * @param {boolean} [options.headings] - Les intertitres (les noms affichés).
 * @param {{tomes: object[], chapters: object[], scenes: object[]}} tables - Les tomes, les chapitres, les scènes.
 * @returns {string}
 */
export const synopsisMarkdown = ({root, level, depth = 1, field = 'synopsis', separators = true, headings = true}, tables) => {
  const rows = {tom: tables.tomes, chp: tables.chapters, scn: tables.scenes}
  const deepest = Math.max(1, Math.min(depth, depthMax(level)))
  const empty = field === 'pitch' ? 'Pas de pitch' : 'Pas de synopsis'
  const entries = [] // {group: texte} ou {leaf: texte}
  const walk = (card, at, left) => {
    const brick = LEVELS[at + 1]
    for (const child of children(rows[brick], card.id)) {
      if (left > 1) {
        if (headings) { entries.push({group: `**${cardCaption(child)}**`}) }
        walk(child, at + 1, left - 1)
      } else {
        const text = String(child[field] ?? '').trim() || empty
        entries.push({leaf: headings ? `**${cardCaption(child)}**\n\n${text}` : text})
      }
    }
  }
  walk(root, LEVELS.indexOf(level), deepest)
  const blocks = [`**${cardCaption(root)}**`, '---']
  entries.forEach((entry, index) => {
    if (separators && index > 0 && entries[index - 1].leaf !== undefined) { blocks.push('---') }
    blocks.push(entry.group ?? entry.leaf)
  })
  return `${blocks.join('\n\n')}\n`
}

// ////////////////////////////////////////////
// Export
// ////////////////////////////////////////////

/**
 * Le texte d'une scène (Ricochet Markdown) en XHTML pour Sigil (voir le module) : chaque ligne non vide est un
 * paragraphe ; gras, italique, souligné ; points de suspension ; espaces insécables. Le reste est du texte (`<`, `>`,
 * `&` échappés ; un caractère précédé de `\` est pris tel quel).
 * @param {string} text - Le texte de la scène.
 * @returns {string} Les paragraphes, un par ligne.
 */
export const sceneToXhtml = text => String(text ?? '').replaceAll('\r\n', '\n').split('\n')
  .map(line => line.replace(/\\$/, '').trim()).filter(line => line !== '')
  .map(line => {
    const kept = [] // les caractères échappés, remis à la fin
    let t = line.replace(/\\(.)/g, (all, char) => `\u0000${kept.push(char) - 1}\u0000`)
    t = t.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    t = t.replace(/\*\*(?=\S)(.+?\S)\*\*/g, '<b>$1</b>') // gras
    t = t.replace(/\*(?=[^\s*])(.+?[^\s*])\*/g, '<i>$1</i>') // italique
    t = t.replace(/\+\+(?=\S)(.+?\S)\+\+/g, '<u>$1</u>') // souligné
    t = t.replaceAll('...', '…') // points de suspension
    t = t.replace(/[ \u00a0]+([;:!?»])/g, '&nbsp;$1') // espaces insécables avant
    t = t.replace(/«[ \u00a0]+/g, '«&nbsp;') // espaces insécables après
    t = t.split('\u0000').map((part, index) => index % 2
      ? kept[Number(part)].replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
      : part).join('')
    return `<p>${t}</p>`
  }).join('\n')

/**
 * Le texte d'un chapitre pour Sigil : ses scènes dans l'ordre, séparées par `<hr/>` ; une scène sans texte est sautée.
 * @param {string[]} texts - Les textes des scènes, dans l'ordre.
 * @returns {string}
 */
export const chapterToXhtml = texts => texts.map(sceneToXhtml).filter(xhtml => xhtml !== '').join('\n<hr/>\n')

css(`
view-radar { display: block; padding: .5rem; }
view-radar .vrd-export-text { max-width: 50rem; }
view-radar .vrd-export-text hr { border: none; border-top: 1px solid currentColor; opacity: .5; margin: 1rem 0; }
view-radar .vrd-choices { display: grid; grid-template-columns: max-content 1fr; gap: .3rem .8rem; align-items: center; margin: .4rem 0 .8rem; }
view-radar .vrd-choices > * { grid-column: 2; }
view-radar .vrd-choices > .vrd-label { grid-column: 1; }
view-radar .vrd-choices rc-select { min-width: 18rem; }
view-radar .vrd-choices > .vrd-sentence { font-style: italic; margin-top: -.2rem; }
view-radar .vrd-choices .vrd-line { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
view-radar .vrd-text { max-width: 50rem; }
view-radar .vrd-text hr { border: none; border-top: 1px solid currentColor; opacity: .5; margin: 1rem 0; }
view-radar .vrd-toast { position: fixed; left: 50%; bottom: 1.5rem; transform: translateX(-50%); z-index: 10; padding: .4rem .9rem;
  border-radius: .4rem; background: var(--rc-text, #222); color: var(--rc-background, #fff); }
view-radar .vrd-toast[hidden] { display: none; }
view-radar .vrd-empty { padding: 1rem; font-style: italic; }
view-radar .vrd-tools { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; margin: .4rem 0; }
view-radar .vrd-table td:first-child { white-space: nowrap; }
view-radar .vrd-fold { border: none; background: none; color: inherit; cursor: pointer; width: 1.4em; padding: 0; font: inherit; }
view-radar .vrd-fold:disabled { cursor: default; opacity: .3; }
view-radar .vrd-depth-1 td:first-child { padding-left: 1.4em; }
view-radar .vrd-depth-2 td:first-child { padding-left: 2.8em; }
view-radar .vrd-depth-0 td { font-weight: bold; }
view-radar .vrd-novel td { font-weight: bold; font-style: italic; }
view-radar tbody tr[data-dblclick] { cursor: default; }
`, {name: 'view-radar'})

// une cellule
const date = value => escapeHtml(convertDate(String(value ?? ''), 'yyyy-MM-dd', 'dd/MM/yyyy'))
const number = value => value === '' || value === undefined ? '' : escapeHtml(formatNumber(value))
const bible = value => value === 'yes' ? '✓' : value === 'no' ? '—' : ''

/**
 * Les outils du roman courant (voir le module).
 *
 * @listens routeChanged - Affichée.
 * @listens {{scope: string}} cardsChanged - Les romans, tomes, chapitres ou scènes ont changé.
 * @listens {{id: string}} radarFold - Plier ou déplier un tome, un chapitre.
 * @listens {{open: boolean}} radarFoldAll - Tout déplier, tout plier.
 * @listens {{id: string}} radarOpen - Le double clic sur une ligne : sa fiche.
 * @listens {{value: string}} radarSynopsisTarget - Le tome ou le chapitre résumé, choisi.
 * @listens radarSynopsisCopy - L'icône « Copier » : le Markdown du synopsis dans le presse-papiers.
 * @listens {{value: string}} radarExportTarget - Le chapitre exporté, choisi.
 * @listens radarExportCopy - L'icône « Copier » de l'export : le XHTML du chapitre dans le presse-papiers.
 * @item {in} current-novel - Le roman courant (avec `current-tome`, `current-chapter` : le tome ou le chapitre résumé,
 *   au montage).
 * @item {in/out} view-radar-tab - L'onglet affiché.
 * @item {in/out} view-radar-synopsis-level - Les choix du synopsis (voir le module).
 */
class ViewRadar extends WComponent {
  attach () {
    this.novel = novelContext({})
    this.items = {}
    this.target = null // le tome ou le chapitre résumé ; null : le courant, au montage
    this.opened = new Set() // les chapitres dépliés
    this.closed = new Set() // les tomes pliés
    const I = SYNOPSIS_ITEMS
    this.innerHTML(/* html */ `<rc-tabs data-item="${TAB_ITEM}" value="structure">
      <rc-tab value="structure" label="Structure" icon="${universBricksIcon.tom}"><div class="vrd-structure"></div></rc-tab>
      <rc-tab value="synopsis" label="Synopsis" icon="${universBricksIcon.not}">
        <div class="vrd-choices not-printable">
          <span class="vrd-label">Sur</span>
          <div class="vrd-line"><rc-radio-group data-item="${I.level}" value="nov"><rc-radio value="nov">Roman</rc-radio><rc-radio value="tom">Tome</rc-radio>
            <rc-radio value="chp">Chapitre</rc-radio></rc-radio-group>
            <rc-select name="target" label="Tome ou chapitre résumé" data-event="radarSynopsisTarget"></rc-select>
            <rc-icon-button icon="copy" label="Copier" title="Copier le synopsis (Markdown) dans le presse-papiers" data-event="radarSynopsisCopy"></rc-icon-button></div>
          <span class="vrd-label">Profondeur</span>
          <rc-radio-group data-item="${I.depth}" value="1"><rc-radio value="1">1</rc-radio><rc-radio value="2">2</rc-radio><rc-radio value="3">3</rc-radio></rc-radio-group>
          <span class="vrd-sentence"></span>
          <span class="vrd-label">Champ</span>
          <rc-radio-group data-item="${I.field}" value="synopsis"><rc-radio value="synopsis">Synopsis</rc-radio><rc-radio value="pitch">Pitch</rc-radio></rc-radio-group>
          <span class="vrd-label">Présentation</span>
          <div class="vrd-line"><rc-checkbox data-item="${I.headings}" checked>Intertitres</rc-checkbox>
            <rc-checkbox data-item="${I.separators}" checked>Séparateurs entre les synopsis</rc-checkbox></div>
        </div>
        <div class="vrd-text"></div>
      </rc-tab>
      <rc-tab value="export" label="Export" icon="ebook">
        <div class="vrd-choices not-printable">
          <span class="vrd-label">Chapitre</span>
          <div class="vrd-line"><rc-select name="export-target" label="Chapitre exporté" data-event="radarExportTarget"></rc-select>
            <rc-icon-button icon="copy" label="Copier" title="Copier le code XHTML du chapitre dans le presse-papiers, pour la vue « Code » de Sigil"
              data-event="radarExportCopy"></rc-icon-button></div>
          <span class="vrd-label">Format</span>
          <span>Sigil : toutes les scènes du chapitre, en XHTML (paragraphes, italique, gras, souligné, espaces insécables, <code>&lt;hr/&gt;</code> entre les scènes)</span>
          <span class="vrd-label">Contenu</span>
          <span class="vrd-export-count"></span>
        </div>
        <div class="vrd-export-text"></div>
      </rc-tab>
    </rc-tabs>`)
    this.elStructure = this.element.querySelector('.vrd-structure')
    this.elText = this.element.querySelector('.vrd-text')
    this.elSentence = this.element.querySelector('.vrd-sentence')
    this.elTarget = this.element.querySelector('rc-select[name="target"]')
    this.elExportTarget = this.element.querySelector('rc-select[name="export-target"]')
    this.elExportText = this.element.querySelector('.vrd-export-text')
    this.elExportCount = this.element.querySelector('.vrd-export-count')
    this.exported = {chapter: '', xhtml: '', key: ''} // le chapitre exporté, son texte, ce qui l'a donné
    // les onglets ne sont pas imprimés
    queueMicrotask(() => this.element.querySelector('rc-tabs > [role="tablist"]')?.classList.add('not-printable'))
    this.listen(['cardsChanged', 'radarFold', 'radarFoldAll', 'radarOpen', 'radarSynopsisTarget', 'radarSynopsisCopy', 'radarExportTarget',
      'radarExportCopy'])
    this.observeItems([...NOVEL_ITEM_LIST, ...Object.values(SYNOPSIS_ITEMS), TAB_ITEM])
    for (const scope of SCOPES) { openCards(scope) }
    this.#render()
  }

  itemsChanged (items) {
    const novel = novelContext(items)
    if (novel.novel !== this.novel.novel) { // un autre roman : son tome ou chapitre courant
      this.target = null
      this.exportTarget = null
    }
    this.novel = novel
    // l'onglet Export affiché : son texte relu (une scène écrite depuis, ici ou ailleurs)
    if (items[TAB_ITEM] === 'export' && this.items[TAB_ITEM] !== 'export' && this.exported !== undefined) { this.exported.key = '' }
    this.items = items
    this.#render()
  }

  cardsChangedDispatched ({scope}) { if (SCOPES.includes(scope)) { this.#render() } }

  radarSynopsisTargetDispatched ({value}) {
    this.target = {...(this.target ?? {}), [this.#level()]: value}
    this.#synopsis()
  }

  radarSynopsisCopyDispatched () { this.#copy(this.markdown, 'Synopsis copié dans le presse-papiers.') }

  radarExportTargetDispatched ({value}) {
    this.exportTarget = value
    this.#export()
  }

  // le texte est relu juste avant la copie (une scène écrite depuis, ici ou ailleurs)
  async radarExportCopyDispatched () {
    this.exported.key = ''
    await this.#export()
    this.#copy(this.exported.ready ? this.exported.xhtml : '', 'Chapitre copié dans le presse-papiers : le coller dans la vue « Code » de Sigil.')
  }

  // copie un texte dans le presse-papiers, et le dit
  async #copy (value, done) {
    let text = 'Rien à copier.'
    if (value) {
      try {
        await navigator.clipboard.writeText(value)
        text = done
      } catch (error) {
        text = `Copie impossible : ${error.message}`
      }
    }
    let toast = this.element.querySelector('.vrd-toast')
    if (toast === null) {
      toast = document.createElement('div')
      toast.className = 'vrd-toast not-printable'
      toast.setAttribute('role', 'status')
      this.element.append(toast)
    }
    toast.textContent = text
    toast.hidden = false
    clearTimeout(this.toastTimer)
    this.toastTimer = setTimeout(() => { toast.hidden = true }, 2500)
  }

  // l'export : le chapitre (au montage, le courant ; sinon le premier du roman), puis son texte, lu dans son fichier
  async #export () {
    if (this.elExportText === undefined) { return }
    const tables = this.#tables()
    const chapters = children(tables.tomes, this.novel.novel).flatMap(tome => children(tables.chapters, tome.id))
    const chapter = chapters.find(row => row.id === (this.exportTarget ?? this.novel.chapter)) ?? chapters[0]
    const options = chapters.map(row => ({label: cardCaption(row), value: row.id}))
    if (this.elExportTarget._component !== undefined) {
      if (JSON.stringify(options) !== this.exportOptions) {
        this.exportOptions = JSON.stringify(options)
        this.elExportTarget._component.options = options
      }
      if (chapter !== undefined && this.elExportTarget._component.value !== chapter.id) { this.elExportTarget._component.value = chapter.id }
    }
    if (chapter === undefined) {
      this.exported = {chapter: '', xhtml: '', key: '', ready: false}
      this.elExportCount.textContent = ''
      this.elExportText.innerHTML = '<div class="vrd-empty">Ce roman n\'a pas de chapitre.</div>'
      return
    }
    // relu si le chapitre ou ses scènes (leur ordre, leurs mots) ont changé
    const scenes = children(tables.scenes, chapter.id)
    const key = JSON.stringify([chapter.id, scenes.map(row => [row.id, row.words])])
    if (key === this.exported.key) { return }
    this.exported = {chapter: chapter.id, xhtml: '', key, ready: false}
    this.elExportCount.textContent = ''
    this.elExportText.innerHTML = '<div class="vrd-empty">Lecture du texte du chapitre…</div>'
    await readScenes(chapter.id).then(texts => {
      if (this.exported.key !== key) { return } // un autre chapitre choisi entre-temps
      const xhtml = chapterToXhtml(scenes.map(row => texts.get(row.id) ?? ''))
      const empty = scenes.filter(row => String(texts.get(row.id) ?? '').trim() === '').length
      this.exported = {chapter: chapter.id, xhtml, key, ready: true}
      const words = scenes.reduce((total, row) => total + (Number(row.words) || 0), 0)
      this.elExportCount.textContent = `${scenes.length} scène${scenes.length > 1 ? 's' : ''} (${formatNumber(words)} mot${words > 1 ? 's' : ''})` +
        (empty === 0 ? '' : `, dont ${empty} sans texte (sautée${empty > 1 ? 's' : ''})`)
      this.elExportText.innerHTML = xhtml || '<div class="vrd-empty">Aucun texte dans ce chapitre.</div>'
    }).catch(error => {
      if (this.exported.key !== key) { return }
      this.exported = {chapter: chapter.id, xhtml: '', key: '', ready: false}
      this.elExportText.innerHTML = `<div class="vrd-empty">Le texte du chapitre ne peut pas être lu : ${escapeHtml(error.message)}</div>`
    })
  }

  #level () { return ['nov', 'tom', 'chp'].includes(this.items[SYNOPSIS_ITEMS.level]) ? this.items[SYNOPSIS_ITEMS.level] : 'nov' }

  // le synopsis : les choix (la cible, la profondeur possible, la phrase), puis le texte
  #synopsis () {
    if (this.elText === undefined) { return }
    const level = this.#level()
    const tables = this.#tables()
    const novel = cardTable('rom-nov').rows.find(row => row.id === this.novel.novel)
    // la cible : le roman ; ou le tome, le chapitre choisi (au montage, le courant ; sinon le premier du roman)
    const list = level === 'tom'
      ? children(tables.tomes, this.novel.novel)
      : level === 'chp' ? children(tables.tomes, this.novel.novel).flatMap(tome => children(tables.chapters, tome.id)) : []
    const current = {tom: this.novel.tome, chp: this.novel.chapter}[level]
    const wanted = this.target?.[level] ?? current
    const root = level === 'nov' ? novel : list.find(row => row.id === wanted) ?? list[0]
    this.elTarget.hidden = level === 'nov'
    const options = list.map(row => ({label: cardCaption(row), value: row.id}))
    if (this.elTarget._component !== undefined) {
      if (JSON.stringify(options) !== this.targetOptions) {
        this.targetOptions = JSON.stringify(options)
        this.elTarget._component.options = options
      }
      if (root !== undefined && this.elTarget._component.value !== root.id) { this.elTarget._component.value = root.id }
    }
    // la profondeur : bornée par le niveau
    const max = depthMax(level)
    const depth = Math.min(Math.max(1, Number(this.items[SYNOPSIS_ITEMS.depth]) || 1), max)
    const group = this.element.querySelector(`rc-radio-group[data-item="${SYNOPSIS_ITEMS.depth}"]`)
    for (const radio of group.querySelectorAll('rc-radio')) { radio.toggleAttribute('disabled', Number(radio.getAttribute('value')) > max) }
    if (group._component !== undefined && group._component.value !== String(depth)) { group._component.value = String(depth) } // l'item gardé
    const field = this.items[SYNOPSIS_ITEMS.field] === 'pitch' ? 'pitch' : 'synopsis'
    this.elSentence.textContent = depthSentence(level, depth, field)
    if (root === undefined) {
      this.markdown = ''
      this.elText.innerHTML = `<div class="vrd-empty">${level === 'tom' ? 'Ce roman n\'a pas de tome.' : 'Ce roman n\'a pas de chapitre.'}</div>`
      return
    }
    this.markdown = synopsisMarkdown({
      root,
      level,
      depth,
      field,
      separators: this.items[SYNOPSIS_ITEMS.separators] !== 'no',
      headings: this.items[SYNOPSIS_ITEMS.headings] !== 'no'
    }, tables)
    this.elText.innerHTML = markdownToHtml(this.markdown)
  }

  radarFoldDispatched ({id}) {
    const set = id.startsWith('romtom') ? this.closed : this.opened
    if (set.has(id)) { set.delete(id) } else { set.add(id) }
    this.#render()
  }

  radarFoldAllDispatched ({open}) {
    const tables = this.#tables()
    this.closed = open ? new Set() : new Set(tables.tomes.map(row => row.id))
    this.opened = open ? new Set(tables.chapters.map(row => row.id)) : new Set()
    this.#render()
  }

  radarOpenDispatched ({id}) { router.navigate(`card/${id}`) }

  #tables () { return {tomes: cardTable('rom-tom').rows, chapters: cardTable('rom-chp').rows, scenes: cardTable('rom-scn').rows} }

  #render () {
    if (this.elStructure === undefined) { return }
    if (this.novel.novel === '') {
      this.elStructure.innerHTML = '<div class="vrd-empty">Choisir un roman dans la ligne des romans, sous les briques.</div>'
      if (this.elText !== undefined) { this.elText.innerHTML = this.elStructure.innerHTML }
      if (this.elExportText !== undefined) {
        this.elExportText.innerHTML = this.elStructure.innerHTML
        this.exported = {chapter: '', xhtml: '', key: '', ready: false}
      }
      this.markdown = ''
      return
    }
    if (SCOPES.some(scope => !['ready', 'cache'].includes(cardTable(scope).state))) {
      this.elStructure.innerHTML = '<div class="vrd-empty">Lecture des tomes, des chapitres et des scènes…</div>'
      if (this.elText !== undefined) { this.elText.innerHTML = this.elStructure.innerHTML }
      if (this.elExportText !== undefined) {
        this.elExportText.innerHTML = this.elStructure.innerHTML
        this.exported = {chapter: '', xhtml: '', key: '', ready: false}
      }
      return
    }
    this.#synopsis()
    this.#export()
    const tables = this.#tables()
    const totals = novelTotals(tables)
    const isOpen = card => card.id.startsWith('romtom') ? !this.closed.has(card.id) : this.opened.has(card.id)
    const lines = structureRows(this.novel.novel, tables, isOpen)
    const novel = cardTable('rom-nov').rows.find(row => row.id === this.novel.novel)
    const all = totals.get(this.novel.novel) ?? {}
    const row = ({card, brick, depth, number: place, count, open}) => {
      const values = brick === 'scn' ? card : {...card, ...(totals.get(card.id) ?? {})}
      const fold = brick === 'scn'
        ? ''
        : `<button class="vrd-fold" data-event="radarFold" data-param='${JSON.stringify({id: card.id})}'${count === 0 ? ' disabled' : ''}
        aria-expanded="${open}" title="${open ? 'Plier' : 'Déplier'} (${count})">${open ? '▾' : '▸'}</button>`
      return `<tr class="vrd-depth-${depth}" data-dblclick="radarOpen" data-param='${escapeHtml(JSON.stringify({id: card.id}))}' title="Double clic : la fiche">
        <td>${fold}${escapeHtml(place)}</td><td>${escapeHtml(card.label ?? '')}</td><td>${escapeHtml(card.title ?? '')}</td>
        <td class="rc-num">${number(card.rank ?? '')}</td><td class="rc-num">${number(values.words)}</td><td class="rc-num">${number(values.target)}</td>
        <td class="rc-center">${date(values.start)}</td><td class="rc-center">${date(values.end)}</td>
        <td>${brick === 'scn' ? escapeHtml(card.progress ?? '') : ''}</td><td class="rc-center">${bible(values.bible)}</td></tr>`
    }
    this.elStructure.innerHTML = /* html */ `
      <div class="vrd-tools not-printable">
        <rc-text-button data-event="radarFoldAll" data-param='{"open":true}'>Tout déplier</rc-text-button>
        <rc-text-button data-event="radarFoldAll" data-param='{"open":false}'>Tout plier</rc-text-button>
      </div>
      <table class="rc-table rc-table-grid rc-table-hover rc-table-sticky vrd-table">
        <thead><tr><th>N°</th><th>Étiquette</th><th>Intitulé</th><th class="rc-right">Rang</th><th class="rc-right">Mots</th><th class="rc-right">Cible</th>
          <th>Début</th><th>Fin</th><th>Avancement</th><th>Bible</th></tr></thead>
        <tbody>
          <tr class="vrd-novel"><td></td><td>${escapeHtml(novel?.label ?? '')}</td><td>${escapeHtml(novel?.title ?? '')}</td><td></td>
            <td class="rc-num">${number(all.words)}</td><td class="rc-num">${number(all.target)}</td><td class="rc-center">${date(all.start)}</td>
            <td class="rc-center">${date(all.end)}</td><td></td><td class="rc-center">${bible(all.bible)}</td></tr>
          ${lines.map(row).join('')}
        </tbody>
      </table>`
  }
}

WComponent.define('view-radar', ViewRadar)
