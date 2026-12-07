// tests/test-view-plans.mjs — node tests/run.mjs Plans
// Le plan des plantations calculé : balcons, pots, formes, textes, bulles, grille.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {BALCONIES, BUILDING_PLANS, DEVICE_TEXTS, PLANTATION_DRAWING, deviceNatures, devicesItem, devicesSvg, layerItem, natureKey, planCoord, plantationSvg, plansItem, potOfLabel} from '/components/view-components/view-plans.mjs'
import {viewActions, viewOfMode, modeOfBrick, universBricksIcon} from '/components/config/com-param-brick.mjs'

const pot = (id, place, shape, center, size, plant = '', more = {}) => ({id, label: `Pot ${id}`, place, shape, center, size, plant, ...more})

describe('Plans — le plan des plantations', () => {
  const empty = plantationSvg([])
  const {margin, title, titleGap, gap, border} = PLANTATION_DRAWING
  const left = margin + border // l'intérieur des balcons
  const block = b => title + titleGap + border + b.height + border
  const height = margin + BALCONIES.reduce((sum, b) => sum + block(b), 0) + gap * (BALCONIES.length - 1) + margin
  const wide = Math.max(...BALCONIES.map(b => b.width))
  assert('les balcons : Loggia 410 × 90, Potager 400 × 130, Chambre 460 × 130 (l\'intérieur)', BALCONIES.map(b => `${b.name}:${b.width}x${b.height}`).join() ===
    'Loggia:410x90,Potager:400x130,Chambre:460x130')
  assert('sans pot : les balcons, dans leur ordre, le plan en cm (le bord en plus)', [...empty.matchAll(/data-place="([^"]+)"/g)].map(m => m[1]).join() === 'Loggia,Potager,Chambre' &&
    empty.includes(`viewBox="0 0 ${wide + 2 * left} ${height}"`) && empty.includes('width="100%"'))
  const loggia = margin + title + titleGap + border
  assert('… chaque balcon : son nom, son sol de la taille de l\'intérieur, son bord à l\'extérieur, après les pots, puis les noms des plantes', empty.includes(
    `>Loggia</text><rect class="floor" x="${left}" y="${loggia}" width="410" height="90"/><g class="pots" stroke-width="0.6"></g>` +
    `<rect class="frame" x="${left - border / 2}" y="${loggia - border / 2}" width="${410 + border}" height="${90 + border}" stroke-width="${border}"/><g class="plants"></g></g>`))
  const cards = [
    pot('a', 'Loggia', 'Rectangle', '50,40', '40,20', 'Basilic', {nature: 'Aromate', note: 'Semé **mars**'}),
    pot('b', 'potager', 'Ovale', '30,30', '20,20', 'Thym'),
    pot('c', 'Chambre', 'Ovale', '100,60', '40,20'),
    pot('d', 'Salon', 'Rectangle', '10,10', '5,5', 'Perdu'),
    pot('e', 'Loggia', 'Rectangle', '10', '5,5', 'Faux')
  ]
  const svg = plantationSvg(cards)
  const group = (id, text = svg) => (text.match(new RegExp(`<g class="pot[^"]*" data-id="${id}"[^]*?</g>`)) ?? [''])[0]
  assert('un rectangle, centré sur son centre, dans le repère de l\'intérieur du balcon', group('a').includes(`<rect x="${left + 30}" y="${loggia + 30}" width="40" height="20"/>`))
  assert('… le nom de la plante centré, à part de sa forme', !group('a').includes('<text') && svg.includes(`<text x="${left + 50}" y="${loggia + 40}" font-size="7" text-anchor="middle" dominant-baseline="central">Basilic</text>`))
  assert('… la bulle : étiquette, plante, nature, note en texte', group('a').includes('<title>Pot a\nBasilic\nAromate\nSemé mars</title>'))
  const potager = loggia + 90 + border + gap + title + titleGap + border
  assert('un ovale aussi large que haut : un cercle (le lieu sans tenir compte des majuscules)', group('b').includes(`<circle cx="${left + 30}" cy="${potager + 30}" r="10"/>`))
  assert('un ovale : une ellipse ; sans plante, pas de texte', group('c').includes('<ellipse') && group('c').includes('rx="20" ry="10"') &&
    !(svg.match(/data-place="Chambre"[^]*?<g class="plants">([^]*?)<\/g>/) ?? ['', 'x'])[1].includes('<text'))
  const twoPots = plantationSvg([pot('g', 'Loggia', 'Rectangle', '50,40', '40,20', 'Ciboulette'), pot('h', 'Loggia', 'Rectangle', '80,40', '20,20', 'Céleri')])
  assert('les noms des plantes après toutes les formes du balcon, et après son bord : un pot voisin ne les recouvre pas',
    twoPots.lastIndexOf('<g class="pot"') < twoPots.indexOf('<rect class="frame"') && twoPots.indexOf('<rect class="frame"') < twoPots.indexOf('<g class="plants"><text') &&
    (twoPots.match(/<text x=/g) ?? []).length === 2)
  assert('un lieu qui n\'est pas un balcon, des coordonnées fausses : pas dessiné', group('d') === '' && group('e') === '')
  assert('la grille (pas de 10 cm, cachée), sur l\'intérieur ; pas de marque', svg.includes(`<g class="grid" display="none"><line x1="${left + 10}" y1="${loggia}" x2="${left + 10}" y2="${loggia + 90}"/>`) &&
    !svg.includes('marker'))
  const marked = plantationSvg(cards, {marked: 'pot B', grid: true})
  assert('le pot marqué (étiquette sans tenir compte des majuscules) : sa classe', group('b', marked).startsWith('<g class="pot marked" data-id="b"') &&
    !group('a', marked).includes('marked') && potOfLabel(cards, ' POT a ')?.id === 'a' && potOfLabel(cards, '') === undefined)
  assert('… une étiquette inconnue : aucun pot marqué ; la grille montrée', !plantationSvg(cards, {marked: 'x'}).includes('marked') && marked.includes('<g class="grid"><line'))
  const potagerOnly = plantationSvg(cards, {balconies: BALCONIES.filter(b => b.name === 'Potager')})
  assert('des balcons filtrés : le plan se resserre sur eux', [...potagerOnly.matchAll(/data-place="([^"]+)"/g)].map(m => m[1]).join() === 'Potager' &&
    potagerOnly.includes(`viewBox="0 0 ${400 + 2 * left} ${margin + block({height: 130}) + margin}"`) && potagerOnly.includes(`<circle cx="${left + 30}" cy="${loggia + 30}" r="10"/>`))
  assert('les items : par balcon et la grille, avec $', plansItem('Loggia') === 'view-plans-$-loggia' && plansItem('grid') === 'view-plans-$-grid')
  assert('les textes échappés', plantationSvg([pot('f', 'Loggia', 'Rectangle', '50,40', '40,20', 'Tomate <cerise> & co')]).includes('Tomate &lt;cerise&gt; &amp; co'))
})

describe('Plans — le plan d\'un logement (fichier SVG)', () => {
  const plan = BUILDING_PLANS['inv-plv']
  assert('le fichier dans Drive : data/inv/plv/plan.svg', plan.folder === 'inv/plv' && plan.name === 'plan.svg' && plan.legacy === undefined)
  assert('les couches : Murs et Meubles montrés, Coordonnées cachées par défaut', plan.layers.map(l => `${l.layer}:${l.label}:${l.shown}`).join() ===
    'wall:Murs:true,furniture:Meubles:true,coord:Coordonnées:false')
  assert('… leurs items, propres au PC ou au téléphone', layerItem('wall', false) === 'view-plans-$-pc-wall' && layerItem('coord', true) === 'view-plans-$-phone-coord' &&
    layerItem('fus11') === 'view-plans-$-pc-fus11')
  const house = BUILDING_PLANS['hom-pln']
  assert('le plan de la Domotique : data/hom/pln/plan.svg', house.folder === 'hom/pln' && house.name === 'plan.svg')
  assert('… ses couches : les murs seuls montrés par défaut', house.layers.filter(l => l.shown).map(l => l.layer).join() === 'wall' &&
    house.layers.map(l => l.layer).join() === 'wall,furniture,coord,ethernet,hifi,fus11,fus13,fus15,fus16,fus21,fus24,fus26,fus29' &&
    house.layers.find(l => l.layer === 'fus29').label === 'Télérupteur (F29)')
  assert('les coordonnées du chemin', JSON.stringify(planCoord('600,700')) === '{"x":600,"y":700}' && JSON.stringify(planCoord('12, 34')) === '{"x":12,"y":34}')
  assert('… absentes ou invalides : aucune', planCoord('') === null && planCoord(undefined) === null && planCoord('plan') === null && planCoord('1,2,3') === null && planCoord('-1,2') === null)
  assert('la vue, l\'en-tête et les actions du bandeau', modeOfBrick.plv === 'planinv' && modeOfBrick.pln === 'planinv' && universBricksIcon.pln === 'plan' && viewOfMode.planinv.tag === 'view-plans-building' &&
    viewOfMode.planinv.header === 'view-plans-building-header' &&
    viewActions.plansBuildingLayers.content === 'view-plans-building-layers' && viewActions.plansBuildingDevices.content === 'view-plans-building-devices' &&
    viewActions.plansBuildingDevices.icon === 'device' && viewActions.plansUpload.dataEvent === 'plansUpload')
})

describe('Plans — les dispositifs sur le plan de la Domotique', () => {
  assert('le plan de la Domotique a ses dispositifs, pas celui de l\'Inventaire', BUILDING_PLANS['hom-pln'].devices === 'hom-dev' && BUILDING_PLANS['inv-plv'].devices === undefined)
  assert('les items : la couche, un texte, les natures cachées ; PC ou téléphone', devicesItem('', false) === 'view-plans-$-pc-devices' &&
    devicesItem('label', true) === 'view-plans-$-phone-devices-label' && devicesItem('hidden', false) === 'view-plans-$-pc-devices-hidden')
  assert('les textes : l\'étiquette seule par défaut', DEVICE_TEXTS.map(t => `${t.name}:${t.shown}`).join() === 'label:true,title:false,ip:false,mac:false,protocol:false,haDevice:false')
  const rows = [
    {id: 'homdeva', label: 'N-NAS', title: 'NAS <D-LINK>', ip: '192.168.1.14', nature: 'Stockage', place: '900,620', managed: 'yes'},
    {id: 'homdevb', label: 'P-SAPIN', title: 'Prise du sapin', nature: 'Actionneur', place: '100,200', managed: 'no'},
    {id: 'homdevc', label: 'C-SALON', title: 'Capteur', nature: 'capteur', place: '', managed: 'yes'},
    {id: 'homdevd', label: 'T-SALON', nature: 'Capteur', place: '300,400', managed: 'yes'},
    {id: 'homdeve', label: 'X', nature: '', place: '10,20', managed: 'yes'}
  ]
  assert('les natures des dispositifs gérés, sans doublon, triées', deviceNatures(rows).join('|') === '|capteur|Stockage')
  const svg = devicesSvg(rows)
  assert('un point par dispositif géré qui a des coordonnées', (svg.match(/<circle /g) ?? []).length === 3 && svg.includes('data-id="homdeva"') &&
    !svg.includes('homdevb') && !svg.includes('homdevc') && svg.includes('<circle cx="900" cy="620" r="9"/>'))
  assert('… l\'étiquette à droite ; étiquette et intitulé dans l\'infobulle, échappés', svg.includes('<tspan x="913">N-NAS</tspan>') && svg.includes('<title>N-NAS — NAS &lt;D-LINK&gt;</title>'))
  const more = devicesSvg(rows, {texts: ['label', 'ip', 'mac']})
  assert('plusieurs textes : un par ligne ; un texte vide sauté', more.includes('<tspan x="913">N-NAS</tspan><tspan x="913" dy="1.15em">192.168.1.14</tspan></text>') &&
    more.includes('<tspan x="313">T-SALON</tspan></text>'))
  assert('aucun texte : le point seul', !devicesSvg(rows, {texts: []}).includes('<text'))
  const zigbee = devicesSvg([{id: 'homdevz', label: 'Z-PRISE', mac: '0x00124b001ca1b846', haDevice: 'Prise salon', place: '50,60', managed: 'yes'}], {texts: ['label', 'mac', 'haDevice']})
  assert('l\'adresse IEEE ; l\'appareil de Home Assistant', zigbee.includes('<tspan x="63" dy="1.15em">0x00124b001ca1b846</tspan>') &&
    zigbee.includes('<tspan x="63" dy="1.15em">Prise salon</tspan></text>'))
  const masked = devicesSvg(rows, {hidden: ['capteur', '-']})
  assert('les natures cachées (leurs clés ; « - » : sans nature)', !masked.includes('homdevd') && !masked.includes('homdeve') && masked.includes('homdeva'))
  assert('la clé d\'une nature : repliée ; vide : « - »', natureKey(' Capteur ') === 'capteur' && natureKey('') === '-' && natureKey(undefined) === '-')
  const states = new Map([
    ['sensor.t_temperature', {entity_id: 'sensor.t_temperature', state: '21.46', attributes: {device_class: 'temperature', unit_of_measurement: '°C'}}],
    ['sensor.t_battery', {entity_id: 'sensor.t_battery', state: '8', attributes: {device_class: 'battery', unit_of_measurement: '%'}}]])
  const sensor = [{id: 'homdevt', label: 'T-SALON', mac: '0x00124b001ca1b846', place: '100,100', managed: 'yes'}]
  const entitiesOf = row => row.mac === '0x00124b001ca1b846' ? ['sensor.t_temperature', 'sensor.t_battery'] : []
  const shown = devicesSvg(sensor, {texts: ['label'], values: ['temperature', 'battery'], states, entitiesOf})
  assert('les valeurs de Home Assistant : une ligne chacune, après les champs ; leur adresse ; leur tonalité', shown.includes(
    '<tspan x="113">T-SALON</tspan><tspan x="113" dy="1.15em" data-field="ha/sensor.t_temperature/state">21,5 °C</tspan>' +
    '<tspan x="113" dy="1.15em" class="ha-danger" data-field="ha/sensor.t_battery/state">8 %</tspan>'))
  assert('… seulement les grandeurs cochées ; aucune : aucune valeur', !devicesSvg(sensor, {values: ['battery'], states, entitiesOf}).includes('°C') &&
    !devicesSvg(sensor, {states, entitiesOf}).includes('data-field'))
  assert('… un dispositif non relié : aucune valeur', !devicesSvg(sensor, {values: ['temperature'], states}).includes('data-field'))
})
