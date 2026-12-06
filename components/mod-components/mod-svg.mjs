import {WComponent, css, escapeHtml} from 'ricochet/ricochet.mjs'

const TOPIC_ITEM = 'modsvg-item' // le thème affiché
const DEVDOCS = 'https://devdocs.io/svg/'

// les thèmes : `rows` = [syntaxe, description], ou [titre] pour un intertitre ; `links` = [chemin sous DEVDOCS, titre]
const TOPICS = {
  for: {
    label: 'Formes',
    links: [['tutorial/basic_shapes', 'Les formes de base']],
    rows: [
      ['rect', 'x, y, width, height ; rx, ry : coins arrondis'],
      ['circle', 'cx, cy, r'],
      ['ellipse', 'cx, cy, rx, ry'],
      ['line', 'x1, y1, x2, y2'],
      ['polyline', 'points="x,y x,y …" : ligne brisée ouverte'],
      ['polygon', 'points="x,y x,y …" : ligne brisée fermée'],
      ['path', 'd="…" : voir Chemins']
    ]
  },
  pat: {
    label: 'Chemins',
    links: [['tutorial/paths', 'Les chemins (path)']],
    rows: [
      ['Commandes de d="…"'],
      ['M x y', 'déplacer le point courant (moveto)'],
      ['L x y', 'ligne droite (lineto)'],
      ['H x', 'ligne horizontale'],
      ['V y', 'ligne verticale'],
      ['Z', 'fermer le chemin'],
      ['C …', 'courbe de Bézier cubique'],
      ['S …', 'courbe cubique lissée'],
      ['Q …', 'courbe de Bézier quadratique'],
      ['T …', 'courbe quadratique lissée'],
      ['A …', 'arc d\'ellipse'],
      ['m l h v z c s q t a', 'en minuscule : coordonnées relatives au point courant']
    ]
  },
  crv: {
    label: 'Courbes',
    links: [['tutorial/paths', 'Les courbes (path)']],
    rows: [
      ['C x1 y1, x2 y2, x y', 'deux points de contrôle, puis le point final'],
      ['S x2 y2, x y', 'le premier point de contrôle est le symétrique du précédent'],
      ['Q x1 y1, x y', 'un point de contrôle, puis le point final'],
      ['T x y', 'le point de contrôle est le symétrique du précédent'],
      ['A rx ry rot large sens x y', 'arc d\'ellipse'],
      ['Paramètres de l\'arc'],
      ['rx ry', 'rayons de l\'ellipse'],
      ['rot', 'rotation de l\'axe x (degrés)'],
      ['large', 'large-arc-flag : 1 = grand arc, 0 = petit'],
      ['sens', 'sweep-flag : 1 = sens horaire, 0 = antihoraire'],
      ['x y', 'point final']
    ]
  },
  sty: {
    label: 'Styles',
    links: [['tutorial/fills_and_strokes', 'Les styles']],
    rows: [
      ['style="a: v; b: v"', 'ou un attribut par propriété'],
      ['Intérieur'],
      ['fill', 'couleur, none'],
      ['fill-opacity', '0 à 1'],
      ['fill-rule', 'nonzero, evenodd'],
      ['Contour'],
      ['stroke', 'couleur, none'],
      ['stroke-width', 'épaisseur'],
      ['stroke-opacity', '0 à 1'],
      ['stroke-linecap', 'butt, round, square'],
      ['stroke-linejoin', 'miter, round, bevel'],
      ['stroke-dasharray', 'longueurs des tirets et des espaces, none'],
      ['stroke-dashoffset', 'décalage des tirets']
    ]
  },
  tex: {
    label: 'Texte',
    links: [['tutorial/texts', 'Le texte'], ['tutorial/svg_fonts', 'Les polices']],
    rows: [
      ['text x y', 'le texte ; options : style, rotate, dx, dy'],
      ['tspan', 'une partie du texte, avec son propre style'],
      ['text-anchor', 'start, middle, end : point d\'ancrage'],
      ['Polices'],
      ['font-family', '"Arial, sans-serif"'],
      ['font-style', 'normal, italic, oblique'],
      ['font-variant', 'normal, small-caps'],
      ['font-weight', 'normal, bold, bolder, lighter, 100 à 900'],
      ['font-size', 'taille'],
      ['text-decoration', 'none, underline, overline, line-through']
    ]
  },
  tra: {
    label: 'Transformations',
    links: [['tutorial/basic_transformations', 'Les transformations']],
    rows: [
      ['transform="…"', 'plusieurs transformations séparées par des espaces, appliquées de droite à gauche'],
      ['translate(tx, ty)', 'translation'],
      ['rotate(a, cx, cy)', 'rotation de a degrés, autour de (cx, cy) ou de l\'origine'],
      ['scale(sx, sy)', 'facteur d\'échelle ; sy = sx par défaut'],
      ['skewX(a)', 'inclinaison horizontale'],
      ['skewY(a)', 'inclinaison verticale'],
      ['matrix(a b c d e f)', 'transformation quelconque']
    ]
  },
  div: {
    label: 'Divers',
    links: [
      ['element/defs', 'Définitions'], ['tutorial/clipping_and_masking', 'Clipping et masking'],
      ['tutorial/filter_effects', 'Filtres'], ['tutorial/gradients', 'Dégradés'], ['tutorial/patterns', 'Motifs']
    ],
    rows: [
      ['viewBox="x y w h"', 'le repère de l\'image ; icônes de Ricochet : 0 0 24 24'],
      ['g', 'groupe : style et transformation communs'],
      ['defs', 'définitions, non affichées'],
      ['use href="#id"', 'réutiliser un élément défini'],
      ['clipPath', 'découpe (clipping)'],
      ['mask', 'masque'],
      ['filter', 'filtres'],
      ['linearGradient', 'dégradé linéaire'],
      ['radialGradient', 'dégradé radial'],
      ['pattern', 'motif']
    ]
  }
}

const rowsHtml = rows => rows.map(([code, text]) => text === undefined
  ? `<div class="svg-title">${escapeHtml(code)}</div>`
  : `<div class="svg-row"><code>${escapeHtml(code)}</code><span>${escapeHtml(text)}</span></div>`).join('')

css(`
mod-svg { display: grid; gap: .5rem; }
mod-svg .svg-text {
  display: grid; gap: .25rem; max-height: 28rem; overflow-y: auto; padding: .4rem .5rem; border-radius: .4rem;
  background: var(--rc-surface-raised); font-size: .9em; line-height: 1.35;
}
mod-svg .svg-row { display: grid; }
mod-svg .svg-row > code { color: var(--rc-text-strong); font-size: .95em; overflow-wrap: anywhere; background: none; }
mod-svg .svg-row > span { padding-left: .8rem; color: var(--rc-text-muted); }
mod-svg .svg-title { margin-top: .3rem; font-weight: 600; color: var(--rc-text-strong); }
mod-svg .svg-title:first-child { margin-top: 0; }
mod-svg .svg-links { display: flex; flex-wrap: wrap; gap: 0 .6rem; font-size: .85em; }
mod-svg .svg-links rc-icon { margin-right: .25em; }
`, {name: 'mod-svg'})

/**
 * Le module « SVG » : les principales commandes des images SVG, par thème (formes, chemins, courbes, styles, texte,
 * transformations, divers) ; chaque ligne donne la syntaxe et sa description.
 *
 * - **Thème** : une liste ; le choix est l'item `modsvg-item`.
 * - **Documentation** : sous le texte, les liens vers DevDocs du thème affiché (jusqu'à cinq : ils ne tiendraient pas
 *   dans l'en-tête du module) ; les autres sont masqués.
 *
 * Le texte n'est réécrit qu'au changement de thème.
 *
 * ```html
 * <mod-container header="SVG" module="svg" content="mod-svg"></mod-container>
 * ```
 *
 * @item {in,out} modsvg-item - Le thème : `for`, `pat`, `crv`, `sty`, `tex`, `tra`, `div`.
 */
export class ModSvg extends WComponent {
  attach () {
    const options = Object.entries(TOPICS).map(([key, {label}]) => `${label}#${key}`).join('|')
    const links = Object.entries(TOPICS).flatMap(([topic, {links}]) => links.map(([path, title]) =>
      `<rc-text-button link title="DevDocs : ${escapeHtml(title)}" data-url="${DEVDOCS}${path}" data-topic="${topic}" hidden>` +
      `<rc-icon icon="globe" size="16"></rc-icon>${escapeHtml(title)}</rc-text-button>`)).join('')
    this.innerHTML(/* html */ `
      <rc-select data-item="${TOPIC_ITEM}" options="${options}" label="Thème"></rc-select>
      <div class="svg-text"></div>
      <div class="svg-links">${links}</div>`)
    this.elText = this.element.querySelector('.svg-text')
    this.elLinks = [...this.element.querySelectorAll('[data-topic]')]
    this.topic = null
    this.observeItems([TOPIC_ITEM])
  }

  itemsChanged (items) {
    const topic = TOPICS[items[TOPIC_ITEM]] === undefined ? 'for' : items[TOPIC_ITEM]
    if (topic === this.topic) { return }
    this.topic = topic
    this.elText.innerHTML = rowsHtml(TOPICS[topic].rows)
    this.elText.scrollTop = 0
    for (const link of this.elLinks) { link.hidden = link.dataset.topic !== topic }
  }
}
WComponent.define('mod-svg', ModSvg)
