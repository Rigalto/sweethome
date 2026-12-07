/**
 * Les valeurs de Home Assistant montrées par SweetHome : les grandeurs (température, batterie, état…), la grandeur que
 * donne chaque entité, et le texte d'une valeur avec sa tonalité. SweetHome conçoit et entretient la domotique, Home
 * Assistant la pilote et la surveille : les valeurs sont seulement lues.
 *
 * - **États** : un état de Home Assistant est un objet `{entity_id, state, attributes}` ; `state` est toujours un
 *   texte (`'21.5'`, `'on'`, `'unavailable'`), l'unité est dans `attributes.unit_of_measurement` et la nature de la
 *   mesure dans `attributes.device_class`. Les états connus sont tenus par `setHaStates` (l'adaptateur de Home
 *   Assistant, plus tard ; des états d'exemple dans les tests), lus par `haStates`. Chaque changement émet
 *   `haStatesChanged`.
 * - **Grandeurs** (`HA_QUANTITIES`) : chacune dit quelles entités la donnent (le domaine, `sensor`, `switch`…, et la
 *   `device_class`), où lire la valeur (l'état, ou un attribut), avec combien de décimales, son unité si Home
 *   Assistant n'en donne pas, ses valeurs nommées (`on` : Marche) et ses seuils. Un dispositif a autant de valeurs que
 *   ses entités donnent de grandeurs : une prise connectée donne son État et sa Puissance, un capteur sa Température,
 *   son Humidité et sa Batterie, une prise sans pile pas de Batterie.
 * - **Texte et tonalité** (`haText`) : le nombre en français avec son unité (`21,5 °C`), ou la valeur nommée
 *   (`Marche`) ; la tonalité vient du premier seuil qui s'applique (`danger`, `warning`, `info`, `success`, `muted` :
 *   celles de Ricochet). `unavailable` : « indisponible », `unknown` : « ? », grisés. Le texte et la tonalité sont
 *   séparés : le plan en fait un texte SVG, la fiche un texte HTML.
 * - **Adresse** : chaque valeur a son adresse `ha/<entité>/<state ou attribut>`, écrite en `data-field` sur le texte
 *   qui la montre : l'élément à réécrire quand la valeur change.
 *
 * ```javascript
 * setHaStates([{entity_id: 'sensor.salon_temperature', state: '21.46', attributes: {device_class: 'temperature', unit_of_measurement: '°C'}}])
 * deviceValues(['sensor.salon_temperature'])
 * // [{key: 'temperature', entity: 'sensor.salon_temperature', field: 'ha/sensor.salon_temperature/state', text: '21,5 °C', tone: ''}]
 * ```
 *
 * @fires {{}} haStatesChanged - Les états connus ont changé (`setHaStates`).
 * @module com-home-assistant
 */

import {WController} from 'ricochet/ricochet.mjs'
import {formatNumber} from 'ricochet/ricochet-utils.mjs'

/**
 * Les grandeurs, dans l'ordre où elles sont écrites à côté d'un dispositif. Pour chacune : `key`, `label` (le menu),
 * `domains` et `classes` (les entités qui la donnent : leur domaine, et leur `device_class` si la liste est donnée ;
 * `suffix` : la fin de l'identifiant, pour une entité sans `device_class`), `attribute` (la valeur est cet attribut,
 * sinon l'état), `decimals`, `unit` (si Home Assistant n'en donne pas), `values` (les valeurs nommées : texte et
 * tonalité), `levels` (les seuils, le premier qui s'applique : `below` ou `above`, et la tonalité).
 *
 * Les seuils de la température sont ceux de l'intérieur, pour tous les capteurs.
 */
export const HA_QUANTITIES = [
  {key: 'state', label: 'État', domains: ['switch', 'light', 'fan', 'input_boolean', 'binary_sensor', 'cover', 'lock', 'climate'],
    values: {
      on: {text: 'Marche', tone: 'success'},
      off: {text: 'Arrêt', tone: 'muted'},
      open: {text: 'Ouvert', tone: 'success'},
      closed: {text: 'Fermé', tone: 'muted'},
      opening: {text: 'Ouverture…', tone: 'info'},
      closing: {text: 'Fermeture…', tone: 'info'},
      locked: {text: 'Verrouillé', tone: 'success'},
      unlocked: {text: 'Déverrouillé', tone: 'warning'},
      heat: {text: 'Chauffage', tone: 'success'},
      cool: {text: 'Climatisation', tone: 'info'},
      auto: {text: 'Automatique', tone: 'success'}
    }},
  {key: 'temperature', label: 'Température', domains: ['sensor'], classes: ['temperature'], decimals: 1, unit: '°C',
    levels: [{below: 5, tone: 'info'}, {above: 35, tone: 'danger'}, {above: 28, tone: 'warning'}]},
  {key: 'setpoint', label: 'Consigne', domains: ['climate'], attribute: 'temperature', decimals: 1, unit: '°C'},
  {key: 'humidity', label: 'Humidité', domains: ['sensor'], classes: ['humidity'], decimals: 0, unit: '%',
    levels: [{above: 70, tone: 'warning'}, {below: 30, tone: 'info'}]},
  {key: 'illuminance', label: 'Luminosité', domains: ['sensor'], classes: ['illuminance'], decimals: 0, unit: 'lx'},
  {key: 'pressure', label: 'Pression', domains: ['sensor'], classes: ['pressure', 'atmospheric_pressure'], decimals: 0, unit: 'hPa'},
  {key: 'voltage', label: 'Tension', domains: ['sensor'], classes: ['voltage'], decimals: 0, unit: 'V',
    levels: [{below: 207, tone: 'warning'}, {above: 253, tone: 'warning'}]},
  {key: 'current', label: 'Intensité', domains: ['sensor'], classes: ['current'], decimals: 2, unit: 'A'},
  {key: 'power', label: 'Puissance', domains: ['sensor'], classes: ['power'], decimals: 0, unit: 'W'},
  {key: 'position', label: 'Position', domains: ['cover'], attribute: 'current_position', decimals: 0, unit: '%'},
  {key: 'battery', label: 'Batterie', domains: ['sensor'], classes: ['battery'], decimals: 0, unit: '%',
    levels: [{below: 10, tone: 'danger'}, {below: 20, tone: 'warning'}]},
  {key: 'lqi', label: 'Signal Zigbee (LQI)', domains: ['sensor'], suffix: '_lqi', decimals: 0, unit: '',
    levels: [{below: 50, tone: 'danger'}, {below: 100, tone: 'warning'}]},
  {key: 'rssi', label: 'Signal Zigbee (dBm)', domains: ['sensor'], classes: ['signal_strength'], decimals: 0, unit: 'dBm',
    levels: [{below: -85, tone: 'danger'}, {below: -75, tone: 'warning'}]}
]

const QUANTITY = new Map(HA_QUANTITIES.map(quantity => [quantity.key, quantity]))

// les états que Home Assistant donne quand il n'a pas de valeur
const SPECIAL = {unavailable: {text: 'indisponible', tone: 'muted'}, unknown: {text: '?', tone: 'muted'}}

let states = new Map()

// le contrôleur qui émet les changements (le bus n'est pas exporté par Ricochet)
const haController = new WController()

/**
 * Remplace les états connus, puis émet `haStatesChanged`.
 * @param {object[]} list - Les états de Home Assistant (`{entity_id, state, attributes}`).
 */
export const setHaStates = list => {
  states = new Map((list ?? []).filter(state => typeof state?.entity_id === 'string').map(state => [state.entity_id, state]))
  haController.emit('haStatesChanged', {})
}

/**
 * Les états connus.
 * @returns {Map<string, object>} L'état de chaque entité, par identifiant.
 */
export const haStates = () => states

/**
 * Les grandeurs que donne une entité : souvent une, deux pour un volet (État et Position) ou un thermostat (État et
 * Consigne), aucune pour une entité que SweetHome ne montre pas (une mise à jour, un bouton…).
 * @param {object} state - L'état de l'entité.
 * @returns {object[]} Les grandeurs (`HA_QUANTITIES`).
 */
export const entityQuantities = state => {
  const id = String(state?.entity_id ?? '')
  const domain = id.split('.')[0]
  const deviceClass = state?.attributes?.device_class
  return HA_QUANTITIES.filter(quantity => {
    if (!quantity.domains.includes(domain)) { return false }
    if (quantity.suffix !== undefined) { return id.endsWith(quantity.suffix) }
    if (quantity.classes !== undefined) { return quantity.classes.includes(deviceClass) }
    // une grandeur d'un attribut : l'entité doit l'avoir
    return quantity.attribute === undefined || state?.attributes?.[quantity.attribute] !== undefined
  })
}

/**
 * Le texte d'une valeur et sa tonalité.
 * @param {object} state - L'état de l'entité (`{state, attributes}`).
 * @param {object|string} quantity - La grandeur, ou sa clé.
 * @returns {{text: string, tone: string}} Le texte (`21,5 °C`, `Marche`) et la tonalité (`''` : aucune).
 */
export const haText = (state, quantity) => {
  const q = typeof quantity === 'string' ? QUANTITY.get(quantity) : quantity
  const raw = q?.attribute === undefined ? state?.state : state?.attributes?.[q.attribute]
  if (raw === undefined || raw === null) { return SPECIAL.unknown }
  const value = String(raw)
  if (SPECIAL[value] !== undefined) { return SPECIAL[value] }
  if (q?.values !== undefined) { return q.values[value] ?? {text: value, tone: ''} }
  const number = Number(value)
  if (value.trim() === '' || !Number.isFinite(number)) { return {text: value, tone: ''} }
  const unit = state?.attributes?.unit_of_measurement ?? q?.unit ?? ''
  const text = `${formatNumber(number, {locale: 'fr-FR', decimals: q?.decimals ?? 0})}${unit === '' ? '' : ` ${unit}`}`
  const level = (q?.levels ?? []).find(({below, above}) => (below !== undefined && number < below) || (above !== undefined && number > above))
  return {text, tone: level?.tone ?? ''}
}

/**
 * Les valeurs des entités d'un dispositif, dans l'ordre des grandeurs (puis des entités) ; `keys` : seulement ces
 * grandeurs. Une entité inconnue (pas d'état) ne donne rien.
 * @param {string[]} entities - Les identifiants des entités du dispositif.
 * @param {{keys?: string[], from?: Map<string, object>}} [options] - Les grandeurs voulues ; les états (par défaut :
 *   les états connus).
 * @returns {{key: string, entity: string, field: string, text: string, tone: string}[]} Les valeurs.
 */
export const deviceValues = (entities, {keys, from = states} = {}) => {
  const values = []
  for (const entity of entities ?? []) {
    const state = from.get(entity)
    if (state === undefined) { continue }
    for (const quantity of entityQuantities(state)) {
      if (keys !== undefined && !keys.includes(quantity.key)) { continue }
      values.push({key: quantity.key, entity, field: `ha/${entity}/${quantity.attribute ?? 'state'}`, ...haText(state, quantity)})
    }
  }
  const order = HA_QUANTITIES.map(quantity => quantity.key)
  return values.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
}
