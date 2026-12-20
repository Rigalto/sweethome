import {WComponent, css, displayMode, escapeHtml, markdownToText, router, writeClipboard} from 'ricochet/ricochet.mjs'
import {showAlert} from 'ricochet/ui/all.mjs'
import {googleAccount} from 'ricochet/adapters/google.mjs'
import {cardScopes} from '/components/config/com-param-fields.mjs'
import {validationPattern} from '/components/config/com-param-brick.mjs'
import {cardTable, fold, isYes, openCards, readPlan, sendPlan} from '/components/com-components/com-cards.mjs'
import {HA_QUANTITIES, deviceEntitiesOf, deviceValues, haStates, startHomeAssistant} from '/components/com-components/com-home-assistant.mjs'
import '/components/view-components/view-shared.mjs'

/**
 * Les plans en SVG : le plan des plantations (brique `pli`), calculé à partir des pots de la brique `plt` du même
 * univers ; le plan d'un logement (briques `plv` de l'Inventaire et `pln` de la Domotique), un fichier SVG gardé dans
 * Google Drive (`BUILDING_PLANS`). Les fonctions communes aux plans y sont.
 *
 * - **Échelle** (plantations) : 1 unité du SVG = 1 cm ; le SVG est mis à la largeur de la vue (`viewBox`,
 *   `width: 100%`), comme celui d'un logement.
 * - **Pas de fichier** (plantations) : le plan est recalculé (un temps négligeable) à chaque changement de la table des pots, lue
 *   une fois par page comme les autres tables ; « Mettre à jour toutes les informations » la relit.
 *
 * @module view-plans
 */

// ////////////////////////////////////////////
// Le plan des plantations
// ////////////////////////////////////////////

/**
 * Les balcons, dans l'ordre du plan : leur nom (une valeur du champ Lieu des plantations) et leurs dimensions en cm.
 * Les dimensions sont celles de l'intérieur : le bord est dessiné à l'extérieur.
 */
export const BALCONIES = [
  {name: 'Loggia', width: 410, height: 90},
  {name: 'Potager', width: 400, height: 130},
  {name: 'Chambre', width: 460, height: 130}
]

/** Les mesures du dessin, en cm (1 unité du SVG) : à ajuster. */
export const PLANTATION_DRAWING = {
  margin: 10, // autour du plan
  title: 12, // la taille du nom d'un balcon
  titleGap: 4, // entre le nom et le balcon
  gap: 25, // entre deux balcons
  border: 1.5, // le trait d'un balcon
  pot: 0.6, // le trait d'un pot
  text: 7, // la taille du nom d'une plante
  grid: 10 // le pas de la grille
}

// deux entiers positifs « x,y » ; null sinon
const couple = value => {
  const match = /^\s*(\d+)\s*,\s*(\d+)\s*$/.exec(String(value ?? ''))
  return match === null ? null : [Number(match[1]), Number(match[2])]
}

// un nombre pour le SVG (sans décimales inutiles)
const number = value => String(Math.round(value * 100) / 100)

// le dessin d'un pot, dans le repère de son balcon (x, y : le coin haut gauche du balcon) ; marked : le pot marqué ;
// sa forme (avec la bulle) et, à part, le nom de sa plante : les noms sont dessinés après toutes les formes, pour
// qu'un pot voisin ne les recouvre pas (le SVG dessine dans l'ordre, sans z-index)
const potSvg = (card, x, y, drawing, marked = false) => {
  const center = couple(card.center)
  const size = couple(card.size)
  if (center === null || size === null) { return {shape: '', text: ''} }
  const cx = x + center[0]
  const cy = y + center[1]
  const [width, height] = size
  const shape = fold(card.shape) === fold('Ovale')
    ? width === height
      ? `<circle cx="${number(cx)}" cy="${number(cy)}" r="${number(width / 2)}"/>`
      : `<ellipse cx="${number(cx)}" cy="${number(cy)}" rx="${number(width / 2)}" ry="${number(height / 2)}"/>`
    : `<rect x="${number(cx - width / 2)}" y="${number(cy - height / 2)}" width="${number(width)}" height="${number(height)}"/>`
  const plant = String(card.plant ?? '').trim()
  const tooltip = [String(card.label ?? '').trim(), plant, String(card.nature ?? '').trim(), markdownToText(card.note ?? '').trim()]
    .filter(text => text !== '').join('\n')
  return {
    shape: `<g class="pot${marked ? ' marked' : ''}" data-id="${escapeHtml(card.id)}" data-label="${escapeHtml(card.label ?? '')}">` +
      `<title>${escapeHtml(tooltip)}</title>${shape}</g>`,
    text: plant === '' ? '' : `<text x="${number(cx)}" y="${number(cy)}" font-size="${drawing.text}" text-anchor="middle" dominant-baseline="central">${escapeHtml(plant)}</text>`
  }
}

// le pot d'une étiquette (sans tenir compte des majuscules ni des accents) ; undefined sinon
export const potOfLabel = (cards, label) => cards.find(card => fold(String(card.label ?? '').trim()) === fold(String(label ?? '').trim()) && String(label ?? '').trim() !== '')

/**
 * Le plan des plantations en SVG : les balcons empilés dans leur ordre (`BALCONIES`), chacun avec son nom au-dessus de
 * son rectangle et ses pots (`<rect>` ; `<circle>` pour un ovale aussi large que haut, `<ellipse>` sinon), le nom de la
 * plante centré sur le pot, une bulle au survol (étiquette, plante, nature, note).
 *
 * - Un pot est placé par son centre (`center`, « x,y » en cm depuis le coin haut gauche de son balcon) et ses
 *   dimensions (`size`, « largeur,hauteur » en cm) ; un pot dont le lieu n'est pas un balcon, ou sans centre ou
 *   dimensions valides, n'est pas dessiné (ce que la saisie empêche).
 * - Les dimensions d'un balcon sont celles de son intérieur, où sont les pots ; son bord (`rect.frame`) est dessiné à
 *   l'extérieur, par-dessus les pots.
 * - Les groupes : `<g class="balcony" data-place="Loggia">` (nom, sol `rect.floor`, pots `<g class="pot" data-id
 *   data-label>` : forme et bulle, bord, puis `<g class="plants">` : les noms des plantes, dessinés après toutes les
 *   formes pour qu'aucun pot ne les recouvre), `<g class="grid">` (la grille, au pas de `grid` cm, sur l'intérieur des balcons ; cachée :
 *   `display="none"`). Le pot marqué a la classe `marked` (fond jaune, bord rouge, par CSS).
 * @param {object[]} cards - Les plantations (lignes de la brique `plt`).
 * @param {{balconies: object[], drawing: object, grid: boolean, marked: string}} [options] - Les balcons dessinés
 *   (`BALCONIES` par défaut : un filtre en retire), les mesures, la grille montrée (`false`), l'étiquette du pot
 *   marqué (`''` : aucun).
 * @returns {string} Le SVG.
 */
export const plantationSvg = (cards, {balconies = BALCONIES, drawing = PLANTATION_DRAWING, grid: showGrid = false, marked = ''} = {}) => {
  const {margin, title, titleGap, gap, border} = drawing
  const width = Math.max(0, ...balconies.map(b => b.width)) + 2 * (margin + border)
  const parts = []
  const grid = []
  const mark = potOfLabel(cards, marked)
  const left = margin + border // le bord gauche de l'intérieur des balcons
  let y = margin
  for (const balcony of balconies) {
    const top = y + title + titleGap + border // le haut de l'intérieur du balcon
    const drawn = cards.filter(card => fold(String(card.place ?? '').trim()) === fold(balcony.name))
      .map(card => potSvg(card, left, top, drawing, card === mark))
    const pots = drawn.map(pot => pot.shape).join('')
    const plants = drawn.map(pot => pot.text).join('')
    // l'intérieur (le sol), les pots, le bord (à l'extérieur de l'intérieur, par-dessus les pots), puis les noms des
    // plantes, par-dessus tout
    parts.push(`<g class="balcony" data-place="${escapeHtml(balcony.name)}">` +
      `<text class="name" x="${margin}" y="${number(y + title * 0.8)}" font-size="${title}">${escapeHtml(balcony.name)}</text>` +
      `<rect class="floor" x="${number(left)}" y="${number(top)}" width="${balcony.width}" height="${balcony.height}"/>` +
      `<g class="pots" stroke-width="${drawing.pot}">${pots}</g>` +
      `<rect class="frame" x="${number(left - border / 2)}" y="${number(top - border / 2)}" width="${number(balcony.width + border)}"` +
      ` height="${number(balcony.height + border)}" stroke-width="${border}"/>` +
      `<g class="plants">${plants}</g></g>`)
    for (let x = drawing.grid; x < balcony.width; x += drawing.grid) {
      grid.push(`<line x1="${number(left + x)}" y1="${number(top)}" x2="${number(left + x)}" y2="${number(top + balcony.height)}"/>`)
    }
    for (let line = drawing.grid; line < balcony.height; line += drawing.grid) {
      grid.push(`<line x1="${number(left)}" y1="${number(top + line)}" x2="${number(left + balcony.width)}" y2="${number(top + line)}"/>`)
    }
    y = top + balcony.height + border + gap
  }
  const height = y - gap + margin
  return `<svg class="plantation" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${number(width)} ${number(height)}" width="100%">` +
    parts.join('') + `<g class="grid"${showGrid ? '' : ' display="none"'}>${grid.join('')}</g></svg>`
}

// les messages, selon l'état de la table des pots
const MESSAGES = {
  loading: 'Chargement des plantations…',
  absent: 'Le tableur des plantations n\'existe pas encore : le créer depuis la liste des plantations.',
  creating: 'Création du tableur des plantations…',
  'signed-out': 'Connectez-vous à votre compte Google (en haut à droite) pour lire les plantations.',
  error: 'Les plantations ne peuvent pas être lues dans Google Drive.'
}

/**
 * Les items de configuration du plan des plantations (`$` : l'univers et la brique de la route) : un balcon montré
 * (`view-plans-$-loggia`… : `yes` ou `no`, montré tant qu'il n'est pas réglé), la grille montrée (`view-plans-$-grid`,
 * cachée tant qu'elle n'est pas réglée).
 * @param {string} name - Le nom d'un balcon, ou `grid`.
 * @returns {string} L'item.
 */
export const plansItem = name => `view-plans-$-${fold(name)}`

/**
 * L'item de configuration d'une couche du plan d'un logement (`$` : l'univers et la brique de la route), propre au PC
 * ou au téléphone : `view-plans-$-pc-wall`, `view-plans-$-phone-wall`… (`yes` ou `no` ; selon `shown` de
 * `BUILDING_PLANS` tant qu'il n'est pas réglé).
 * @param {string} layer - La couche (la classe du groupe du SVG).
 * @param {boolean} [phone] - Sur téléphone (par défaut : le mode d'affichage de la page).
 * @returns {string} L'item.
 */
export const layerItem = (layer, phone = displayMode === 'phone') => `view-plans-$-${phone ? 'phone' : 'pc'}-${fold(layer)}`

css(/* css */ `
view-plans-plantation .vpp-plan { padding: .5rem; }
view-plans-plantation .vpp-message { padding: 1rem; text-align: center; }
view-plans-plantation .vpp-scale { padding: .2rem .5rem 0; font-size: .85rem; }
view-plans-plantation svg.plantation { display: block; height: auto; font-family: Arial, sans-serif; }
view-plans-plantation svg.plantation .floor { fill: HoneyDew; stroke: none; }
view-plans-plantation svg.plantation .frame { fill: none; stroke: black; pointer-events: none; }
view-plans-plantation svg.plantation .pot { cursor: pointer; }
view-plans-plantation svg.plantation .pot :is(rect, circle, ellipse) { fill: #eee; stroke: black; }
view-plans-plantation svg.plantation .pot:hover :is(rect, circle, ellipse) { fill: #dde8ff; }
view-plans-plantation svg.plantation .pot.marked :is(rect, circle, ellipse) { fill: #fff1a6; stroke: red; stroke-width: 1.2; }
view-plans-plantation svg.plantation .pot.marked:hover :is(rect, circle, ellipse) { fill: #ffe066; }
view-plans-plantation svg.plantation .plants text { fill: black; stroke: none; pointer-events: none; }
view-plans-plantation svg.plantation .name { fill: black; }
view-plans-plantation svg.plantation .grid line { stroke: #4a7bd0; stroke-width: .3; }
view-plans-plantation svg.plantation .grid { pointer-events: none; }
view-plans-layers { display: grid; gap: .2rem; padding: .3rem .5rem; }
`)

/**
 * Les cases du filtre du plan des plantations (action `plansLayers` du bandeau de la vue) : un balcon par case
 * (`BALCONIES`), puis la grille ; chacune règle son item (`plansItem`).
 */
class ViewPlansLayers extends WComponent {
  attach () {
    this.innerHTML([
      ...BALCONIES.map(({name}) => `<rc-checkbox data-item="${escapeHtml(plansItem(name))}" checked>${escapeHtml(name)}</rc-checkbox>`),
      `<rc-checkbox data-item="${plansItem('grid')}">Grille (${PLANTATION_DRAWING.grid} cm)</rc-checkbox>`
    ].join(''))
  }
}
WComponent.define('view-plans-layers', ViewPlansLayers)

/**
 * Le plan des plantations (brique `pli`, mode `plantation`) : calculé (`plantationSvg`) à partir des plantations de la
 * brique `plt` du même univers (l'univers de la route), redessiné à chaque changement de leur table (`cardsChanged`,
 * `fieldsChanged`) et des cases du filtre.
 *
 * - **Filtre** (action `plansLayers` du bandeau de la vue) : les balcons montrés (le plan se resserre sur eux) et la
 *   grille, avec l'échelle sous le bandeau.
 * - **Marque** : `#<univers>/pli/<étiquette>` (l'icône du centre d'une plantation) : le pot en jaune, bordé de rouge ;
 *   son balcon est montré même s'il est filtré ; la vue défile jusqu'à lui. `#<univers>/pli/plan` (l'icône de la
 *   brique) : aucun pot marqué.
 * - **Survol** : la bulle du pot (étiquette, plante, nature, note) ; **clic** : la fiche de la plantation.
 *
 * @listens {{scope: string, terms: string[]}} routeChanged - La route : l'univers, l'étiquette du pot marqué.
 * @listens {{scope: string}} cardsChanged - Une table a changé : celle des plantations, le plan est redessiné.
 * @listens {{table: string}} fieldsChanged - Un champ a changé (sur place) : idem.
 * @item {in} view-plans-$-loggia - Un balcon montré (un item par balcon, voir `plansItem`).
 * @item {in} view-plans-$-grid - La grille montrée.
 */
class ViewPlansPlantation extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title actions="plansLayers"></view-title>
        <div class="vpp-scale" hidden>Échelle : un carreau de la grille = ${PLANTATION_DRAWING.grid} cm.</div>
        <div class="vpp-plan"></div>
      </div>`)
    this.elPlan = this.element.querySelector('.vpp-plan')
    this.elScale = this.element.querySelector('.vpp-scale')
    this.scope = '' // la table des plantations de l'univers
    this.univers = ''
    this.marked = '' // l'étiquette du pot marqué
    this.items = {}
    this.observeItems([...BALCONIES.map(({name}) => plansItem(name)), plansItem('grid')])
    this.observeDom(this.elPlan, 'click', 'planClicked')
    this.listen(['routeChanged', 'cardsChanged', 'fieldsChanged'])
  }

  routeChangedDispatched ({scope = '', terms = []}) {
    if (!scope.endsWith('-pli')) { return } // une route d'une autre brique, reçue avant que la vue soit retirée
    let marked = ''
    try { marked = decodeURIComponent(terms[2] ?? '') } catch { marked = terms[2] ?? '' }
    if (marked === 'plan') { marked = '' } // le plan, sans pot marqué (l'icône de la brique)
    const plants = `${scope.slice(0, 3)}-plt`
    const changed = plants !== this.scope
    this.marked = marked
    this.univers = scope.slice(0, 3)
    this.scope = plants
    if (!cardScopes.includes(plants)) {
      this.elPlan.innerHTML = `<div class="vpp-message">Les plantations de cet univers (${escapeHtml(plants)}) n'ont pas de liste de fiches.</div>`
      return
    }
    this.#render(true)
    if (changed) { openCards(plants) }
  }

  itemsChanged (items) {
    this.items = items
    this.#render()
  }

  cardsChangedDispatched ({scope}) { if (scope === this.scope) { this.#render(true) } }

  fieldsChangedDispatched ({table}) { if (table === this.scope) { this.#render() } }

  // un clic sur un pot : la fiche de sa plantation
  planClicked (e) {
    const pot = e.target.closest?.('g.pot')
    const id = pot?.getAttribute('data-id') ?? ''
    if (id !== '') { router.navigate(`${this.univers}/plt/table/${id}/card`) }
  }

  // show : défiler jusqu'au pot marqué
  #render (show = false) {
    if (this.scope === '' || !cardScopes.includes(this.scope)) { return }
    const table = cardTable(this.scope)
    const grid = this.items[plansItem('grid')] === 'yes'
    this.elScale.hidden = !grid
    if (table.state !== 'ready' && table.state !== 'cache') {
      this.elPlan.innerHTML = `<div class="vpp-message">${escapeHtml(MESSAGES[table.state] ?? MESSAGES.loading)}</div>`
      return
    }
    const mark = this.marked === '' ? undefined : potOfLabel(table.rows, this.marked)
    // les balcons montrés ; celui du pot marqué toujours
    const balconies = BALCONIES.filter(({name}) => this.items[plansItem(name)] !== 'no' ||
      (mark !== undefined && fold(String(mark.place ?? '').trim()) === fold(name)))
    const missing = this.marked !== '' && mark === undefined
      ? `<div class="vpp-message">Aucune plantation n'a l'étiquette « ${escapeHtml(this.marked)} ».</div>`
      : ''
    this.elPlan.innerHTML = missing + (balconies.length === 0
      ? '<div class="vpp-message">Aucun balcon montré (filtre du bandeau).</div>'
      : plantationSvg(table.rows, {balconies, grid, marked: mark === undefined ? '' : this.marked}))
    if (show && mark !== undefined) { this.elPlan.querySelector('g.pot.marked')?.scrollIntoView?.({block: 'center', behavior: 'smooth'}) }
  }
}

WComponent.define('view-plans-plantation', ViewPlansPlantation)

// ////////////////////////////////////////////
// Le plan d'un logement (un fichier SVG)
// ////////////////////////////////////////////

/**
 * Les plans d'un logement (et le schéma de l'architecture informatique, `hom-arc`), par univers-brique : le fichier
 * SVG dans Google Drive (`SweetHome/data/<folder>/<name>`) et les couches : un groupe du SVG par sa classe
 * (`<g class="wall">`), son libellé, montré par défaut ou non ; `devices` : la table des dispositifs placés par
 * SweetHome sur le plan (`devicesSvg`).
 *
 * Le fichier fournit la marque (`<use id="mapmarker" href="#marker">`, la pointe en bas, 48 unités sous son haut, 24 à
 * droite de son bord) : elle peut changer sans code.
 */
export const BUILDING_PLANS = {
  'hom-pln': {
    devices: 'hom-dev',
    folder: 'hom/pln',
    name: 'plan.svg',
    layers: [
      {layer: 'wall', label: 'Murs', shown: true},
      {layer: 'furniture', label: 'Meubles', shown: false},
      {layer: 'coord', label: 'Coordonnées', shown: false},
      {layer: 'ethernet', label: 'Ethernet', shown: false},
      {layer: 'hifi', label: 'Enceintes', shown: false},
      {layer: 'fus11', label: 'Prise Cuisine (F11-12-14)', shown: false},
      {layer: 'fus13', label: 'Prise Chambre (F13-22-25)', shown: false},
      {layer: 'fus15', label: 'Lumière Couloir (F15)', shown: false},
      {layer: 'fus16', label: 'Lumière (F16)', shown: false},
      {layer: 'fus21', label: 'Prise Atelier (F21-23)', shown: false},
      {layer: 'fus24', label: 'PCC (F24-28)', shown: false},
      {layer: 'fus26', label: 'Prise Séjour (F26-27)', shown: false},
      {layer: 'fus29', label: 'Télérupteur (F29)', shown: false}
    ]
  },
  // l'architecture informatique de la maison : un schéma, ses couches sont les flux
  'hom-arc': {
    folder: 'hom/arc',
    name: 'architecture.svg',
    layers: [
      {layer: 'boxes', label: 'Éléments', shown: true},
      {layer: 'reseau', label: 'Réseau', shown: false},
      {layer: 'alimentation', label: 'Alimentation', shown: false},
      {layer: 'domotique', label: 'Domotique', shown: true},
      {layer: 'surveillance', label: 'Surveillance', shown: false},
      {layer: 'vpn', label: 'VPN', shown: false},
      {layer: 'dns', label: 'DNS', shown: false},
      {layer: 'photos', label: 'Photos', shown: false},
      {layer: 'sauvegardes', label: 'Sauvegardes', shown: false},
      {layer: 'sweethome', label: 'SweetHome', shown: false}
    ]
  },
  'inv-plv': {
    folder: 'inv/plv',
    name: 'plan.svg',
    layers: [
      {layer: 'wall', label: 'Murs', shown: true},
      {layer: 'furniture', label: 'Meubles', shown: true},
      {layer: 'coord', label: 'Coordonnées', shown: false}
    ]
  }
}

// la pointe de la marque, depuis le coin haut gauche de <use id="mapmarker">
const MARKER_TIP = {x: 24, y: 48}

/**
 * Le texte d'un SVG prêt à être mis dans la page : sans scripts, sans `<foreignObject>`, sans attributs `on…` ni
 * liens `javascript:` (un `xlink:` non déclaré est accepté, comme dans une page HTML) ; ses règles `<style>`
 * limitées au plan (imbriquées dans `view-plans-building .vpb-plan`) ; sans `width` ni `height` (mis à la largeur de
 * la vue, `viewBox` ajoutée si elle manque).
 * @param {string} text - Le texte du fichier.
 * @returns {string|null} Le SVG ; `null` si le texte n'est pas un SVG.
 */
export const cleanSvg = text => {
  let source = String(text ?? '')
  // `xlink:href` sans son espace de noms (accepté dans une page HTML, refusé en XML) : il est déclaré
  if (source.includes('xlink:') && !source.includes('xmlns:xlink')) { source = source.replace(/<svg\b/, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"') }
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml')
  const svg = doc.documentElement
  if (svg === null || svg.localName !== 'svg' || doc.querySelector('parsererror') !== null) { return null }
  svg.querySelectorAll('script, foreignObject').forEach(element => element.remove())
  for (const element of [svg, ...svg.querySelectorAll('*')]) {
    for (const {name, value} of [...element.attributes]) {
      if (/^on/i.test(name) || (/href$/i.test(name) && /^\s*javascript:/i.test(value))) { element.removeAttribute(name) }
    }
  }
  svg.querySelectorAll('style').forEach(style => { style.textContent = `view-plans-building .vpb-plan {\n${style.textContent}\n}` })
  const width = parseFloat(svg.getAttribute('width') ?? '')
  const height = parseFloat(svg.getAttribute('height') ?? '')
  if (!svg.hasAttribute('viewBox') && width > 0 && height > 0) { svg.setAttribute('viewBox', `0 0 ${width} ${height}`) }
  svg.removeAttribute('width')
  svg.removeAttribute('height')
  return new XMLSerializer().serializeToString(svg)
}

/**
 * Les coordonnées d'un chemin `#<univers>/plv/<x,y>` (ou `pln`) : `{x, y}` ; `null` sans coordonnées valides.
 * @param {string} text - Le dernier terme du chemin.
 * @returns {{x: number, y: number}|null}
 */
export const planCoord = text => {
  const value = String(text ?? '').trim()
  if (value === '' || !validationPattern.map.test(value)) { return null }
  const [x, y] = value.split(',').map(part => parseInt(part, 10))
  return {x, y}
}

/**
 * Les textes d'un dispositif que la couche Dispositifs peut écrire à côté de son point : le champ de la fiche, son
 * libellé (dans le menu des dispositifs), écrit par défaut ou non.
 */
export const DEVICE_TEXTS = [
  {name: 'label', label: 'Étiquette', shown: true},
  {name: 'title', label: 'Intitulé', shown: false},
  {name: 'ip', label: 'Adresse IP', shown: false},
  {name: 'mac', label: 'Adresse MAC/IEEE', shown: false},
  {name: 'protocol', label: 'Protocole', shown: false},
  {name: 'haDevice', label: 'Appareil Home Assistant', shown: false}
]

/**
 * Les items de la couche Dispositifs (`$` : l'univers et la brique de la route), propres au PC ou au téléphone : un
 * texte écrit (`view-plans-$-pc-devices-label`…, selon `DEVICE_TEXTS`), et les natures cachées
 * (`view-plans-$-pc-devices-hidden` : les clés des natures, `natureKey`, séparées par `|`). Un dispositif est montré si
 * sa nature n'est pas cachée : toutes cachées, la couche est vide.
 * @param {string} [name] - Un texte (`label`…), `hidden` ; rien : `view-plans-$-pc-devices` (plus utilisé).
 * @param {boolean} [phone] - Sur téléphone (par défaut : le mode d'affichage de la page).
 * @returns {string} L'item.
 */
export const devicesItem = (name = '', phone = displayMode === 'phone') => layerItem(name === '' ? 'devices' : `devices-${name}`, phone)

/**
 * La clé d'une nature dans l'item des natures cachées : la nature repliée (`fold`) ; `-` pour un dispositif sans nature
 * (une clé vide se perdrait dans la liste `a|b`).
 * @param {string} nature - La nature (telle qu'écrite dans la fiche).
 * @returns {string}
 */
export const natureKey = nature => fold(String(nature ?? '').trim()) || '-'

/**
 * Les natures des dispositifs gérés : sans doublon (sans tenir compte des majuscules ni des accents), triées ; `''` :
 * sans nature.
 * @param {object[]} rows - Les fiches des dispositifs.
 * @returns {string[]}
 */
export const deviceNatures = rows => {
  const natures = new Map()
  for (const row of rows) {
    if (!isYes(row.managed)) { continue }
    const nature = String(row.nature ?? '').trim()
    if (!natures.has(fold(nature))) { natures.set(fold(nature), nature) }
  }
  return [...natures.values()].sort((a, b) => a.localeCompare(b, 'fr'))
}

/**
 * La couche Dispositifs d'un plan : un groupe `<g class="vpb-devices">`, un point par dispositif géré qui a des
 * coordonnées et dont la nature n'est pas cachée, avec les textes choisis à sa droite (un par ligne) ; son étiquette
 * et son intitulé dans l'infobulle. Un dispositif non géré est ignoré.
 * @param {object[]} rows - Les fiches des dispositifs.
 * @param {{texts?: string[], hidden?: string[], values?: string[], states?: Map<string, object>, entitiesOf?: Function}}
 *   [options] - Les champs écrits (`DEVICE_TEXTS`), les natures cachées (leurs clés, `natureKey`), les grandeurs de
 *   Home Assistant écrites (`HA_QUANTITIES` : une ligne par valeur, colorée selon sa tonalité, avec son adresse en
 *   `data-field`), les états (par défaut : ceux connus, `haStates`), les entités d'une fiche (par défaut : celles de
 *   son appareil dans Home Assistant, `deviceEntitiesOf`).
 * @returns {string} Le SVG du groupe.
 */
export const devicesSvg = (rows, {texts = ['label'], hidden = [], values = [], states = haStates(), entitiesOf = deviceEntitiesOf} = {}) => {
  const masked = new Set(hidden)
  const points = rows.filter(row => isYes(row.managed) && !masked.has(natureKey(row.nature))).flatMap(row => {
    const coord = planCoord(row.place)
    if (coord === null) { return [] }
    const {x, y} = coord
    const lines = texts.map(name => String(row[name] ?? '').trim()).filter(text => text !== '').map(text => ({text}))
    if (values.length > 0) { lines.push(...deviceValues(entitiesOf(row), {keys: values, from: states})) }
    const tip = [row.label, row.title].map(text => String(text ?? '').trim()).filter(text => text !== '').join(' — ')
    const text = lines.length === 0
      ? ''
      : `<text x="${x + 13}" y="${y + 6}">${lines.map(({text, tone, field}, index) => `<tspan x="${x + 13}"${index === 0 ? '' : ' dy="1.15em"'}${
        tone ? ` class="ha-${tone}"` : ''}${field ? ` data-field="${escapeHtml(field)}"` : ''}>${escapeHtml(text)}</tspan>`).join('')}</text>`
    return [`<g class="vpb-device" data-id="${escapeHtml(row.id)}"><title>${escapeHtml(tip)}</title><circle cx="${x}" cy="${y}" r="9"/>${text}</g>`]
  })
  return `<g class="vpb-devices" xmlns="http://www.w3.org/2000/svg">${points.join('')}</g>`
}

const BUILDING_MESSAGES = {
  loading: 'Chargement du plan…',
  'signed-out': 'Connectez-vous à votre compte Google (en haut à droite) pour lire le plan.',
  missing: 'Aucun plan dans Google Drive : envoyez le fichier SVG (bouton du bandeau).',
  invalid: 'Le fichier du plan n\'est pas un SVG.',
  error: 'Le plan ne peut pas être lu dans Google Drive.'
}

// le plan de la route (univers-brique), ou undefined
const routePlan = () => BUILDING_PLANS[`${router.current?.universe ?? ''}-${router.current?.brick ?? ''}`]

// les actions du bandeau d'un plan : Home Assistant et les dispositifs seulement pour un plan qui en a. Les briques des
// plans partagent le mode `planinv` : la vue et la zone de gauche de l'en-tête restent montées d'un plan à l'autre, et
// suivent donc la route (pas seulement leur création)
const planActions = plan => `${plan?.devices === undefined ? 'plansBuildingLayers' : 'haSettings plansBuildingLayers plansBuildingDevices'} plansUpload`

css(/* css */ `
view-plans-building .vpb-plan { padding: .5rem; }
view-plans-building .vpb-plan > svg { display: block; width: 100%; height: auto; cursor: crosshair; }
view-plans-building .vpb-message { padding: 1rem; text-align: center; }
view-plans-building .vpb-pointer { pointer-events: none; }
view-plans-building .vpb-pointer line { stroke: red; stroke-width: 2; }
view-plans-building .vpb-pointer text { fill: red; stroke: white; stroke-width: 3px; paint-order: stroke; font: bold 18px Arial, sans-serif; }
view-plans-building .vpb-device { cursor: pointer; }
view-plans-building .vpb-device circle { fill: #e65100; stroke: white; stroke-width: 2; }
view-plans-building .vpb-device text { fill: #0d3c61; stroke: white; stroke-width: 3px; paint-order: stroke; font: bold 17px Arial, sans-serif; }
@media (hover: hover) { view-plans-building .vpb-device:hover circle { fill: #ff9800; } }
/* les tonalités des valeurs : des couleurs fixes, comme le reste du plan (un dessin clair, de jour comme de nuit) */
view-plans-building .vpb-device .ha-danger { fill: #c62828; }
view-plans-building .vpb-device .ha-warning { fill: #b45309; }
view-plans-building .vpb-device .ha-success { fill: #2e7d32; }
view-plans-building .vpb-device .ha-info { fill: #0277bd; }
view-plans-building .vpb-device .ha-muted { fill: #6b7280; font-weight: normal; }
view-plans-building-layers { display: grid; gap: .2rem; padding: .3rem .5rem; }
`)

/**
 * Les cases des couches du plan d'un logement (le plan de la route, `BUILDING_PLANS`) : une case par couche du dessin
 * SVG, qui règle son item (`layerItem`, propre au PC ou au téléphone) ; dans le bandeau de la vue (action
 * `plansBuildingLayers`) et à gauche de l'en-tête. Les dispositifs ont leur propre menu
 * (`view-plans-building-devices`).
 */
class ViewPlansBuildingLayers extends WComponent {
  attach () {
    const box = ({layer, label, shown}) =>
      `<rc-checkbox data-item="${escapeHtml(layerItem(layer))}"${shown ? ' checked' : ''}>${escapeHtml(label)}</rc-checkbox>`
    this.innerHTML((routePlan()?.layers ?? []).map(box).join(''))
  }
}
WComponent.define('view-plans-building-layers', ViewPlansBuildingLayers)

css(/* css */ `
view-plans-building-devices { display: grid; grid-template-columns: max-content max-content max-content; gap: .6rem 1.5rem;
  padding: .3rem .5rem; }
@media (max-width: 30rem) { view-plans-building-devices { grid-template-columns: max-content; } }
view-plans-building-devices .vpd-column { display: grid; gap: .2rem; align-content: start; }
view-plans-building-devices .vpd-title { font-weight: bold; padding-bottom: .2rem; border-bottom: 1px solid var(--rc-border); }
view-plans-building-devices .vpd-all { display: flex; gap: .3rem; align-items: center; }
`)

/**
 * Le menu des dispositifs du plan d'un logement qui en a (`devices` de `BUILDING_PLANS`), en trois colonnes (l'une
 * sous l'autre sur un écran étroit) ; dans le bandeau de la vue (action `plansBuildingDevices`) et à gauche de
 * l'en-tête.
 *
 * - **Montrés** : une case par nature des dispositifs gérés (`deviceNatures`), qui émet `plansNature` ; « Tous » et
 *   « Aucun » (`plansNatureAll`) les règlent d'un coup. Un dispositif est montré si sa nature est cochée.
 * - **Détails** : les champs de la fiche écrits à côté de chaque point (`DEVICE_TEXTS`), chacun son item
 *   (`devicesItem`).
 * - **Valeurs (Home Assistant)** : les grandeurs écrites sous les détails (`HA_QUANTITIES`, aucune par défaut), une
 *   ligne par valeur, chacune son item.
 *
 * @listens {{scope: string}} cardsChanged - La table des dispositifs a changé : les natures sont refaites.
 * @fires {{nature: string, value: string}} plansNature - Une nature montrée (`yes`) ou cachée (`no`).
 * @fires {{value: string}} plansNatureAll - Toutes les natures montrées (`yes`) ou cachées (`no`).
 * @item {in} view-plans-$-pc-devices-hidden - Les natures cachées (voir `devicesItem`).
 */
class ViewPlansBuildingDevices extends WComponent {
  attach () {
    this.plan = routePlan()
    this.hidden = []
    this.#render()
    if (this.plan?.devices !== undefined) {
      this.listen('cardsChanged')
      this.observeItems([devicesItem('hidden')])
    }
  }

  itemsChanged (items) {
    this.hidden = String(items[devicesItem('hidden')] ?? '').split('|').filter(nature => nature !== '')
    this.#render()
  }

  cardsChangedDispatched ({scope}) { if (scope === this.plan?.devices) { this.#render() } }

  #render () {
    if (this.plan?.devices === undefined) {
      this.innerHTML('')
      return
    }
    const box = (attributes, label, checked) => `<rc-checkbox ${attributes}${checked ? ' checked' : ''}>${escapeHtml(label)}</rc-checkbox>`
    const table = cardTable(this.plan.devices)
    // « (sans nature) » en dernier
    const natures = table.state === 'ready' || table.state === 'cache' ? deviceNatures(table.rows).sort((a, b) => (a === '') - (b === '')) : []
    const all = value => `data-event="plansNatureAll" data-param="${escapeHtml(JSON.stringify({value}))}"`
    const shown = natures.map(nature => box(`data-event="plansNature" data-param="${escapeHtml(JSON.stringify({nature: natureKey(nature)}))}"`,
      nature === '' ? '(sans nature)' : nature, !this.hidden.includes(natureKey(nature))))
    const details = DEVICE_TEXTS.map(({name, label, shown}) => box(`data-item="${escapeHtml(devicesItem(name))}"`, label, shown))
    const values = HA_QUANTITIES.map(({key, label}) => box(`data-item="${escapeHtml(devicesItem(key))}"`, label, false))
    this.innerHTML(/* html */ `
      <div class="vpd-column vpd-shown">
        <div class="vpd-title">Montrés</div>
        ${natures.length === 0 ? '' : `<div class="vpd-all"><rc-text-button link ${all('yes')}>Tous</rc-text-button>·<rc-text-button link ${all('no')}>Aucun</rc-text-button></div>`}
        ${shown.join('')}
      </div>
      <div class="vpd-column vpd-details">
        <div class="vpd-title">Détails</div>
        ${details.join('')}
      </div>
      <div class="vpd-column vpd-values">
        <div class="vpd-title">Valeurs (Home Assistant)</div>
        ${values.join('')}
      </div>`)
  }
}
WComponent.define('view-plans-building-devices', ViewPlansBuildingDevices)

/**
 * La zone de gauche de l'en-tête (PC) pour le plan d'un logement : les couches montrées ; les dispositifs et la liaison
 * avec Home Assistant pour un plan qui en a. Elle reste montée d'un plan à l'autre (même mode) : refaite quand le plan
 * de la route change.
 *
 * ```html
 * <view-plans-building-header></view-plans-building-header>
 * ```
 *
 * @listens {{scope: string}} routeChanged - Le plan de la route.
 */
class ViewPlansBuildingHeader extends WComponent {
  attach () {
    this.plan = undefined
    this.#render(routePlan())
    this.listen('routeChanged')
  }

  routeChangedDispatched ({scope = ''}) {
    const plan = BUILDING_PLANS[scope]
    if (plan !== undefined) { this.#render(plan) } // une route d'une autre brique : la zone va être retirée
  }

  #render (plan) {
    if (plan === this.plan) { return }
    this.plan = plan
    const devices = plan?.devices === undefined
      ? ''
      : '<rc-dropdown flat icon="device" size="33" title="Dispositifs montrés et leurs détails" content="view-plans-building-devices"></rc-dropdown>' +
        '<rc-dropdown flat icon="homesignal" size="33" title="Liaison avec Home Assistant" content="com-home-assistant-settings"></rc-dropdown>'
    this.innerHTML(`<rc-dropdown flat icon="tile" size="33" title="Couches montrées" content="view-plans-building-layers"></rc-dropdown>${devices}`)
  }
}
WComponent.define('view-plans-building-header', ViewPlansBuildingHeader)

/**
 * Le plan d'un logement (briques `plv` et `pln`, mode `planinv`) : le fichier SVG de Google Drive (`BUILDING_PLANS`,
 * lu une fois par page, `readPlan`), à la largeur de la vue ; la page défile verticalement.
 *
 * - **Couches** (action `plansBuildingLayers` du bandeau de la vue, et à gauche de l'en-tête) : les groupes du SVG
 *   montrés ou cachés.
 * - **Dispositifs** (action `plansBuildingDevices`, et à gauche de l'en-tête ; seulement pour un plan qui en a) : les
 *   natures montrées et les détails écrits à côté des points.
 * - **Home Assistant** (action `haSettings`, la première ; et à gauche de l'en-tête ; un plan qui a des dispositifs) :
 *   l'adresse du boîtier et le jeton ; la liaison s'ouvre à l'affichage du plan (`startHomeAssistant`).
 * - **Marque** : `#<univers>/plv/<x,y>` ou `#hom/pln/<x,y>` (l'icône des coordonnées d'une fiche) : la marque du
 *   fichier (`#mapmarker`), sa pointe sur ce point ; la vue défile jusqu'à elle. Sans coordonnées : pas de marque.
 * - **Couche des dispositifs** (le plan de la Domotique, `devices` de `BUILDING_PLANS`) : dessinée par SweetHome
 *   (`devicesSvg`) : un point par dispositif géré dont la nature est montrée, ses détails choisis dans le menu des
 *   dispositifs ; un clic sur un dispositif ouvre sa fiche.
 * - **Clic** sur le plan : ses coordonnées en unités du SVG (celles de la couche Coordonnées), en rouge sur le plan
 *   (elles défilent avec lui), et copiées dans le presse-papiers ; un autre clic les déplace.
 * - **Envoyer le plan** (action `plansUpload`) : un fichier SVG choisi remplace celui de Drive.
 *
 * @listens {{scope: string, terms: string[]}} routeChanged - La route : le plan, les coordonnées de la marque.
 * @listens plansUpload - Le bouton « Envoyer le plan » du bandeau.
 * @listens googleConnected - Connecté : le plan est lu.
 * @listens {{scope: string}} cardsChanged - La table des dispositifs a changé : la couche est redessinée.
 * @listens {{nature: string, value: string}} plansNature - Une nature des dispositifs montrée ou cachée (le menu).
 * @listens {{value: string}} plansNatureAll - Toutes les natures montrées (`yes`) ou cachées (`no`).
 * @listens {{}} haStatesChanged - Les valeurs de Home Assistant ont changé : la couche des dispositifs est redessinée.
 * @item {in} view-plans-$-pc-wall - Une couche montrée (un item par couche, `-pc-` ou `-phone-`, voir `layerItem`).
 * @item {inout} view-plans-$-pc-devices-hidden - Les natures cachées, et les textes écrits (voir `devicesItem`).
 */
class ViewPlansBuilding extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title actions="${planActions(routePlan())}"></view-title>
        <div class="vpb-plan"></div>
      </div>`)
    this.elTitle = this.element.querySelector('view-title')
    this.elPlan = this.element.querySelector('.vpb-plan')
    this.plan = undefined // BUILDING_PLANS de la route
    this.coord = null // les coordonnées de la marque
    this.items = {}
    this.observeDom(this.elPlan, 'click', 'planClicked')
    this.listen(['routeChanged', 'plansUpload', 'googleConnected', 'cardsChanged', 'plansNature', 'plansNatureAll', 'haStatesChanged'])
  }

  routeChangedDispatched ({scope = '', terms = []}) {
    const plan = BUILDING_PLANS[scope]
    if (plan === undefined) { return } // une route d'une autre brique, reçue avant que la vue soit retirée
    let last = terms[2] ?? ''
    try { last = decodeURIComponent(last) } catch { /* gardé tel quel */ }
    this.coord = planCoord(last)
    if (plan !== this.plan) {
      this.plan = plan
      this.elTitle.setAttribute('actions', planActions(plan))
      if (plan.devices !== undefined) { startHomeAssistant() }
      this.unobserveItems()
      const devices = plan.devices === undefined
        ? []
        : [devicesItem('hidden'), ...DEVICE_TEXTS.map(({name}) => devicesItem(name)), ...HA_QUANTITIES.map(({key}) => devicesItem(key))]
      this.observeItems([...plan.layers.map(({layer}) => layerItem(layer)), ...devices])
      if (plan.devices !== undefined && cardScopes.includes(plan.devices)) { openCards(plan.devices) }
      this.#load()
    } else {
      this.#mark(true)
    }
  }

  itemsChanged (items) {
    this.items = items
    this.#layers()
    this.#devices()
  }

  cardsChangedDispatched ({scope}) { if (scope === this.plan?.devices) { this.#devices() } }

  // les valeurs de Home Assistant ont changé : la couche des dispositifs est redessinée
  haStatesChangedDispatched () { this.#devices() }

  // une nature montrée ou cachée (le menu des couches) : l'item des natures cachées
  plansNatureDispatched ({nature = '', value = ''}) {
    if (this.plan?.devices === undefined) { return }
    const hidden = new Set(String(this.items[devicesItem('hidden')] ?? '').split('|').filter(text => text !== ''))
    if (value === 'no') { hidden.add(nature) } else { hidden.delete(nature) }
    this.setItem(devicesItem('hidden'), [...hidden].sort().join('|'))
  }

  // « Tous » ou « Aucun » (le menu des dispositifs) : aucune nature cachée, ou toutes celles des dispositifs gérés
  plansNatureAllDispatched ({value = ''}) {
    if (this.plan?.devices === undefined) { return }
    const table = cardTable(this.plan.devices)
    const natures = value === 'no' && ['ready', 'cache'].includes(table.state) ? deviceNatures(table.rows).map(natureKey) : []
    this.setItem(devicesItem('hidden'), [...new Set(natures)].sort().join('|'))
  }

  googleConnectedDispatched () { if (this.plan !== undefined && this.elPlan.querySelector('svg') === null) { this.#load() } }

  // un clic : les coordonnées du point en unités du SVG, sur le plan et dans le presse-papiers
  planClicked (e) {
    // un dispositif : sa fiche
    const device = e.target.closest?.('.vpb-device')?.getAttribute('data-id') ?? ''
    if (device !== '') {
      const [univers, brick] = this.plan.devices.split('-')
      router.navigate(`${univers}/${brick}/table/${device}/card`)
      return
    }
    const svg = this.elPlan.querySelector('svg')
    const matrix = svg?.getScreenCTM?.()
    if (!svg || !matrix) { return }
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
    const x = Math.round(point.x)
    const y = Math.round(point.y)
    const text = `${x},${y}`
    svg.querySelector('.vpb-pointer')?.remove()
    svg.insertAdjacentHTML('beforeend', `<g class="vpb-pointer" xmlns="http://www.w3.org/2000/svg">
      <line x1="${x - 8}" y1="${y}" x2="${x + 8}" y2="${y}"/><line x1="${x}" y1="${y - 8}" x2="${x}" y2="${y + 8}"/>
      <text x="${x + 10}" y="${y - 10}">${text}</text></g>`)
    writeClipboard(text)?.catch?.(() => {})
  }

  // le bouton « Envoyer le plan » : un fichier SVG choisi remplace celui de Drive
  plansUploadDispatched () {
    const plan = this.plan
    if (plan === undefined) { return }
    if (!googleAccount.connected) {
      showAlert({title: 'Plan', message: 'Connectez-vous à votre compte Google pour envoyer le plan.'})
      return
    }
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.svg,image/svg+xml'
    input.addEventListener('change', async () => {
      const file = input.files?.[0]
      if (file === undefined) { return }
      const text = await file.text()
      if (cleanSvg(text) === null) {
        showAlert({title: 'Plan', message: `« ${file.name} » n'est pas un fichier SVG.`})
        return
      }
      try {
        await sendPlan(plan.folder, plan.name, text)
        if (plan === this.plan) { this.#show(text) }
      } catch (error) {
        showAlert({title: 'Plan', message: `Le plan n'est pas envoyé : ${error.message}.`})
      }
    })
    input.click()
  }

  // lit le plan dans Drive, puis l'affiche
  async #load () {
    const plan = this.plan
    if (!googleAccount.connected) {
      this.#message('signed-out')
      return
    }
    this.#message('loading')
    let text = null
    try {
      text = await readPlan(plan.folder, plan.name)
    } catch (error) {
      console.error('ViewPlansBuilding: le plan n\'est pas lu', error)
      if (plan === this.plan) { this.#message(googleAccount.connected ? 'error' : 'signed-out') }
      return
    }
    if (plan !== this.plan) { return }
    if (text === null) {
      this.#message('missing')
      return
    }
    this.#show(text)
  }

  #message (name) { this.elPlan.innerHTML = `<div class="vpb-message">${escapeHtml(BUILDING_MESSAGES[name])}</div>` }

  #show (text) {
    const svg = cleanSvg(text)
    if (svg === null) {
      this.#message('invalid')
      return
    }
    this.elPlan.innerHTML = svg
    this.#layers()
    this.#devices()
    this.#mark(true)
  }

  // les couches montrées ou cachées, selon leurs items (pas réglés : `shown`)
  #layers () {
    const svg = this.elPlan.querySelector('svg')
    if (!svg || this.plan === undefined) { return }
    for (const {layer, shown} of this.plan.layers) {
      const value = this.items[layerItem(layer)]
      const visible = value === undefined || value === '' ? shown : value !== 'no'
      svg.querySelectorAll(`.${CSS.escape(layer)}`).forEach(group => {
        if (visible) { group.removeAttribute('display') } else { group.setAttribute('display', 'none') }
      })
    }
  }

  // la couche Dispositifs : redessinée (la table, les items) ; sous la marque du fichier
  #devices () {
    const svg = this.elPlan.querySelector('svg')
    if (!svg || this.plan?.devices === undefined) { return }
    svg.querySelector('.vpb-devices')?.remove()
    const table = cardTable(this.plan.devices)
    if (!cardScopes.includes(this.plan.devices) || !['ready', 'cache'].includes(table.state)) { return }
    const texts = DEVICE_TEXTS.filter(({name, shown}) => {
      const value = this.items[devicesItem(name)]
      return value === undefined || value === '' ? shown : value !== 'no'
    }).map(({name}) => name)
    const hidden = String(this.items[devicesItem('hidden')] ?? '').split('|').filter(text => text !== '')
    const values = HA_QUANTITIES.map(({key}) => key).filter(key => this.items[devicesItem(key)] === 'yes')
    const html = devicesSvg(table.rows, {texts, hidden, values})
    // avant la marque (en dessous d'elle), sinon à la fin
    let top = svg.querySelector('#mapmarker')
    while (top !== null && top.parentNode !== svg) { top = top.parentNode }
    if (top === null) { svg.insertAdjacentHTML('beforeend', html) } else { top.insertAdjacentHTML('beforebegin', html) }
  }

  // la marque du fichier sur les coordonnées de la route (hors du plan sans coordonnées) ; show : la vue y défile
  #mark (show = false) {
    const mark = this.elPlan.querySelector('#mapmarker')
    if (mark === null) { return }
    // sans coordonnées : hors du plan, comme dans le fichier
    mark.setAttribute('x', String(this.coord === null ? -100 : this.coord.x - MARKER_TIP.x))
    mark.setAttribute('y', String(this.coord === null ? -100 : this.coord.y - MARKER_TIP.y))
    if (show && this.coord !== null) { mark.scrollIntoView?.({block: 'center', behavior: 'smooth'}) }
  }
}

WComponent.define('view-plans-building', ViewPlansBuilding)
