import {WComponent, css, escapeHtml, markdownToHtml} from 'ricochet/ricochet.mjs'

const TOPIC_ITEM = 'modmarkdown-item' // le thème affiché

// les liens externes de l'en-tête : `topic` absent = toujours affiché, sinon seulement pour ce thème
const LINKS = [
  {url: 'https://github.com/Rigalto/ricochet/blob/main/docs/MARKDOWN.md', title: 'Le Markdown de Ricochet'},
  {url: 'https://fr.wikipedia.org/wiki/Aide:Formules_TeX', title: 'Formules TeX (Wikipédia)', topic: 'lat'},
  {url: 'https://www.latex-project.org/', title: 'LaTeX Project', topic: 'lat'}
]

// les syntaxes, par thème : `md` la syntaxe de Ricochet, `note` ce que donne la syntaxe (sans note : le résultat de la
// conversion par Ricochet)
const TOPICS = {
  acc: {label: 'Accents'},
  bas: {
    label: 'Texte',
    rows: [
      {md: '**Gras**'},
      {md: '*Italique*'},
      {md: '==Surligné=='},
      {md: '++Souligné++'},
      {md: '~~Barré~~'},
      {md: '`Code`'},
      {md: '`#C04F21`'},
      {md: ':checksquare:'},
      {md: 'Fin de ligne\\', note: 'saut de ligne'},
      {md: '« Citation »', note: 'guillemets tapés'},
      {md: '\\*', note: 'caractère littéral : \\ devant * ` [ | : = + $ …'}
    ]
  },
  lst: {
    label: 'Blocs',
    rows: [
      {md: '# Titre', note: 'titre de niveau 1'},
      {md: '#### Titre', note: 'niveau 4 au plus'},
      {md: '- Puce', note: 'liste'},
      {md: '  - Puce', note: 'liste de 2e niveau (2 espaces)'},
      {md: '1. Numérotée', note: 'liste numérotée'},
      {md: '- [ ] À faire', note: 'case non cochée'},
      {md: '- [x] Fait', note: 'case cochée'},
      {md: '> Citation', note: 'citation longue'},
      {md: '---', note: 'ligne horizontale, après une ligne vide'},
      {md: '', note: 'ligne vide : nouveau paragraphe'}
    ]
  },
  imp: {
    label: 'Liens et images',
    rows: [
      {md: '[Texte](#chemin)', note: 'lien interne'},
      {md: '[Texte](https://…)', note: 'lien externe'},
      {md: '![Alt](URL)', note: 'image'},
      {md: '![Alt|100](URL)', note: 'image de 100 px de large'},
      {md: '![Alt|50%](URL)', note: 'image à 50 % de la largeur'}
    ]
  },
  pre: {
    label: 'Tableaux et code',
    rows: [
      {md: '| A | B |\n| --- | --- |\n| 1 | 2 |', note: 'tableau'},
      {md: '| :--- | :---: | ---: |', note: 'alignement : gauche, centre, droite'},
      {md: '\\|', note: '| dans une cellule'},
      {md: '```js\ncode\n```', note: 'bloc de code'}
    ]
  },
  lat: {
    label: 'LaTeX',
    rows: [
      {md: '$$x^2$$', note: 'formule, gardée telle quelle'},
      {md: '$$\nformule\n$$', note: 'formule sur plusieurs lignes'}
    ]
  }
}

const ACCENTS = [
  'à á â ã ä å æ ꜵ', 'À Á Â Ã Ä Å Æ Ꜵ', 'ç Ç ñ Ñ « » ’ `', 'è é ê ë È É Ê Ë', 'ì í î ï Ì Í Î Ï', 'ð ò ó ô ö œ',
  'Ò Ó Ô Õ Ö Œ Ω π', 'ù ú û ü Ù Ú Û Ü', '… √ ☐ ☑ ☒ ″ ±', 'Cadratin : —', 'Espace insécable : Alt+255', '½⅓⅔¼¾⅕⅖⅗⅘⅙⅚'
]

// le résultat d'une syntaxe en ligne, converti par Ricochet (sans le paragraphe qui l'entoure)
const rendered = md => markdownToHtml(md).replace(/^<p>([\s\S]*)<\/p>$/, '$1')

const rowHtml = ({md, note}) => /* html */ `
  <div class="md-row">
    <code class="md-ricochet">${md === '' ? '(ligne vide)' : escapeHtml(md)}</code>
    <span class="md-result">${note === undefined ? rendered(md) : escapeHtml(note)}</span>
  </div>`

const topicHtml = topic => topic === 'acc'
  ? ACCENTS.map(line => `<div>${escapeHtml(line)}</div>`).join('')
  : TOPICS[topic].rows.map(rowHtml).join('')

css(`
mod-markdown { display: grid; gap: .5rem; }
mod-markdown .md-text {
  display: grid; gap: .35rem; max-height: 28rem; overflow-y: auto; padding: .4rem .5rem; border-radius: .4rem;
  background: var(--rc-surface-raised); font-size: .9em; line-height: 1.35;
}
mod-markdown .md-row { display: grid; grid-template-columns: auto 1fr; column-gap: .5rem; align-items: baseline; }
mod-markdown .md-row code { white-space: pre-wrap; overflow-wrap: anywhere; font-size: .95em; background: none; }
mod-markdown .md-ricochet { color: var(--rc-text-strong); }
mod-markdown .md-result { color: var(--rc-text-muted); }
mod-markdown .md-result code { color: var(--rc-text); }
`, {name: 'mod-markdown'})

/**
 * Le module « Markdown » : les syntaxes du Markdown de Ricochet, par thème, et la table des accents.
 *
 * - **Thème** : une liste ; le choix est l'item `modmarkdown-item`.
 * - **Lignes** : la syntaxe de Ricochet, puis ce qu'elle donne (pour le texte, le résultat même de la conversion par
 *   Ricochet).
 * - **En-tête du module** : lien vers la documentation du Markdown de Ricochet ; pour LaTeX seulement, les liens vers
 *   l'aide de Wikipédia et le LaTeX Project.
 *
 * Le texte n'est réécrit qu'au changement de thème, et les liens de l'en-tête ne sont que masqués ou affichés.
 *
 * ```html
 * <mod-container header="Markdown" module="markdown" content="mod-markdown"></mod-container>
 * ```
 *
 * @item {in,out} modmarkdown-item - Le thème : `acc`, `bas`, `lst`, `imp`, `pre`, `lat`.
 */
export class ModMarkdown extends WComponent {
  attach () {
    const options = Object.entries(TOPICS).map(([key, {label}]) => `${label}#${key}`).join('|')
    const links = LINKS.map(({url, title, topic}) => `<rc-icon-button flat size="18" icon="globe" title="${escapeHtml(title)}"` +
      ` data-url="${url}"${topic === undefined ? '' : ` data-topic="${topic}" hidden`}></rc-icon-button>`).join('')
    this.innerHTML(/* html */ `
      <span slot="module-actions">${links}</span>
      <rc-select data-item="${TOPIC_ITEM}" options="${options}" label="Thème"></rc-select>
      <div class="md-text"></div>`)
    this.elText = this.element.querySelector('.md-text')
    this.elTopicLinks = [...this.element.querySelectorAll('[data-topic]')]
    this.topic = null
    this.observeItems([TOPIC_ITEM])
  }

  itemsChanged (items) {
    const topic = TOPICS[items[TOPIC_ITEM]] === undefined ? 'acc' : items[TOPIC_ITEM]
    if (topic === this.topic) { return }
    this.topic = topic
    this.elText.innerHTML = topicHtml(topic)
    this.elText.scrollTop = 0
    for (const link of this.elTopicLinks) { link.hidden = link.dataset.topic !== topic }
  }
}
WComponent.define('mod-markdown', ModMarkdown)
