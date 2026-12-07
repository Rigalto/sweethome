/**
 * Les valeurs de Home Assistant montrées par SweetHome : les grandeurs (température, batterie, état…), la grandeur que
 * donne chaque entité, et le texte d'une valeur avec sa tonalité. SweetHome conçoit et entretient la domotique, Home
 * Assistant la pilote et la surveille : les valeurs sont seulement lues.
 *
 * - **Liaison** (`startHomeAssistant`, appelé par les vues de la Domotique) : l'adaptateur de Ricochet
 *   (`HomeAssistant`) est créé dès que l'adresse de Home Assistant (item `home-assistant-url`) et le jeton longue
 *   durée (secret `home-assistant`, gardé dans ce navigateur) sont connus, et refait quand l'un d'eux change.
 *   L'adresse s'écrit simplement (`192.168.1.20`, `homeassistant.local:8123`) : `haSocketUrl` en fait l'adresse de
 *   l'API WebSocket.
 * - **États** : un état de Home Assistant est un objet `{entity_id, state, attributes}` ; `state` est toujours un
 *   texte (`'21.5'`, `'on'`, `'unavailable'`), l'unité est dans `attributes.unit_of_measurement` et la nature de la
 *   mesure dans `attributes.device_class`. Ils viennent de la source : l'adaptateur, ou des états d'exemple
 *   (`setHaStates`, `setHaSource` : les tests). Chaque changement (états, registres, liaison) émet `haStatesChanged`.
 * - **Rapprochement** (`haDeviceOf`, `deviceEntitiesOf`) : l'appareil de Home Assistant d'une fiche de dispositif est
 *   trouvé par son adresse MAC/IEEE (champ `mac`), sinon par son nom dans Home Assistant (champ `haDevice`) ; ses
 *   entités sont celles du registre de Home Assistant, non désactivées. Aucun des deux : « non relié ».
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
 * - **Fiche** : la section « Home Assistant » de la fiche d'un dispositif (`haCardSection` : l'appareil, son fabricant
 *   et son modèle, ses entités) ; ses valeurs, dans une vue sous la fiche (`haValuesHtml` : les grandeurs formatées et
 *   colorées, puis les autres entités telles quelles).
 * - **Réglages** (`com-home-assistant-settings`) : l'état de la liaison, l'adresse du boîtier et le jeton.
 *
 * @fires {{}} haStatesChanged - Les états, les registres ou la liaison ont changé.
 * @module com-home-assistant
 */

import {WComponent, WController, css, escapeHtml, secrets} from 'ricochet/ricochet.mjs'
import {HA_DEVICE_SCOPES} from '/components/config/com-param-brick.mjs'
import {HomeAssistant} from 'ricochet/adapters/home-assistant.mjs'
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

/** L'item de l'adresse de Home Assistant, le nom du secret de son jeton, les tables des dispositifs (`com-param-brick`). */
export const HA_URL_ITEM = 'home-assistant-url'
export const HA_SECRET = 'home-assistant'
export {HA_DEVICE_SCOPES}

/**
 * L'adresse de l'API WebSocket de Home Assistant, d'après ce qu'a tapé l'utilisateur : une adresse IP ou un nom (le
 * port 8123 par défaut), ou une adresse complète (`http://…` devient `ws://…`, `https://…` devient `wss://…`).
 * @param {string} text - L'adresse tapée.
 * @returns {string} L'adresse de l'API ; `''` si rien n'est tapé.
 */
export const haSocketUrl = text => {
  let value = String(text ?? '').trim().replace(/\/+$/, '')
  if (value === '') { return '' }
  value = value.replace(/^http:\/\//i, 'ws://').replace(/^https:\/\//i, 'wss://')
  if (!/^wss?:\/\//i.test(value)) { value = `ws://${value}` }
  const url = new URL(value)
  if (url.port === '' && url.protocol === 'ws:') { url.port = '8123' }
  if (!url.pathname.endsWith('/api/websocket')) { url.pathname = `${url.pathname.replace(/\/$/, '')}/api/websocket` }
  return url.href
}

// une source d'exemple : des états, sans registre ni liaison
const exampleSource = list => ({
  status: 'example',
  states: new Map((list ?? []).filter(state => typeof state?.entity_id === 'string').map(state => [state.entity_id, state])),
  deviceByAddress: () => undefined,
  deviceByName: () => undefined,
  deviceEntities: () => []
})

let source = exampleSource([])

// la liaison : l'adaptateur refait quand l'adresse ou le jeton change ; ses changements relayés par haStatesChanged
class ComHomeAssistantController extends WController {
  started = false
  url = ''
  adapter = null

  start () {
    if (this.started) { return }
    this.started = true
    this.listen(['secretChanged', 'homeAssistantStates', 'homeAssistantRegistry', 'homeAssistantConnection'])
    this.observeItems([HA_URL_ITEM])
  }

  itemsChanged (items) {
    const url = haSocketUrl(items[HA_URL_ITEM])
    if (url === this.url && this.adapter !== null) { return }
    this.url = url
    this.reconnect()
  }

  secretChangedDispatched ({name}) { if (name === HA_SECRET) { this.reconnect() } }

  reconnect () {
    this.adapter?.disconnect()
    this.adapter = null
    const token = secrets.get(HA_SECRET)
    if (this.url !== '' && token !== null) {
      this.adapter = new HomeAssistant({url: this.url, token})
      source = this.adapter
      this.adapter.connect().catch(() => {}) // l'état de la liaison dit l'échec ; la reconnexion continue
    } else {
      source = {...exampleSource([]), status: 'unset'}
    }
    this.emit('haStatesChanged', {})
  }

  homeAssistantStatesDispatched () { this.emit('haStatesChanged', {}) }
  homeAssistantRegistryDispatched () { this.emit('haStatesChanged', {}) }
  homeAssistantConnectionDispatched () { this.emit('haStatesChanged', {}) }
}

const haController = new ComHomeAssistantController()

/** Ouvre la liaison avec Home Assistant, si son adresse et son jeton sont connus (une fois ; sans effet ensuite). */
export const startHomeAssistant = () => haController.start()

/**
 * Remplace la source par des états d'exemple (sans registre), puis émet `haStatesChanged`.
 * @param {object[]} list - Les états de Home Assistant (`{entity_id, state, attributes}`).
 */
export const setHaStates = list => {
  source = exampleSource(list)
  haController.emit('haStatesChanged', {})
}

/**
 * Remplace la source (les tests : un faux adaptateur), puis émet `haStatesChanged`.
 * @param {{status: string, states: Map, deviceByAddress: Function, deviceByName: Function, deviceEntities: Function}} next
 */
export const setHaSource = next => {
  source = next
  haController.emit('haStatesChanged', {})
}

/**
 * Les états connus.
 * @returns {Map<string, object>} L'état de chaque entité, par identifiant.
 */
export const haStates = () => source.states

/**
 * L'état de la liaison : `unset` (adresse ou jeton absent), `disconnected`, `connecting`, `connected`,
 * `unauthorized` (jeton refusé) ; `example` : des états d'exemple.
 * @returns {string}
 */
export const haStatus = () => source.status

/**
 * L'appareil de Home Assistant d'une fiche de dispositif : par son adresse MAC/IEEE, sinon par son nom.
 * @param {object} row - La fiche (`mac`, `haDevice`).
 * @returns {object|undefined} L'appareil du registre.
 */
export const haDeviceOf = row => source.deviceByAddress(row?.mac) ?? source.deviceByName(row?.haDevice)

/**
 * Les entités de l'appareil d'une fiche de dispositif (`haDeviceOf`) ; aucune s'il n'est pas relié.
 * @param {object} row - La fiche.
 * @returns {string[]} Les identifiants des entités.
 */
export const deviceEntitiesOf = row => {
  const device = haDeviceOf(row)
  return device === undefined ? [] : source.deviceEntities(device.id)
}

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
export const deviceValues = (entities, {keys, from = source.states} = {}) => {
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

css(/* css */ `
.ha-section { display: grid; grid-template-columns: max-content 1fr; gap: .1rem 1rem; }
.ha-section > .ha-title { grid-column: 1 / -1; font-weight: bold; border-bottom: 1px solid var(--rc-border); margin-bottom: .2rem; }
.ha-section > .ha-note { grid-column: 1 / -1; color: var(--rc-text-muted); }
.ha-section > .ha-raw { color: var(--rc-text-muted); }
.ha-section .ha-entities { display: grid; }
.ha-section .ha-danger { color: var(--rc-danger); font-weight: bold; }
.ha-section .ha-warning { color: var(--rc-warning); font-weight: bold; }
.ha-section .ha-success { color: var(--rc-success); }
.ha-section .ha-info { color: var(--rc-info); }
.ha-section .ha-muted { color: var(--rc-text-muted); }
`)

const STATUS_NOTES = {
  unset: 'Home Assistant n\'est pas configuré : son adresse et son jeton se règlent depuis le plan de la Domotique.',
  disconnected: 'Home Assistant ne répond pas : nouvel essai dans un moment.',
  connecting: 'Connexion à Home Assistant…',
  unauthorized: 'Home Assistant refuse le jeton : en donner un nouveau depuis le plan de la Domotique.'
}

// une section : son titre, puis une note seule (la liaison absente, un dispositif non relié) ou ses lignes
const section = (title, lines, note = '') =>
  `<div class="ha-section">${title === '' ? '' : `<div class="ha-title">${escapeHtml(title)}</div>`}${
    note === '' ? lines.join('') : `<div class="ha-note">${escapeHtml(note)}</div>`}</div>`

// la note quand rien n'est à montrer : la liaison absente, ou le dispositif non relié ; '' sinon
const missing = row => {
  const note = STATUS_NOTES[haStatus()]
  if (note !== undefined) { return note }
  return haDeviceOf(row) === undefined ? 'Dispositif non relié : renseigner son adresse MAC/IEEE, ou son nom d\'appareil dans Home Assistant.' : ''
}

/**
 * La section « Home Assistant » de la fiche d'un dispositif (HTML), ce qui ne change pas : l'appareil relié, son
 * fabricant et son modèle, ses entités (identifiant, et nom dans Home Assistant) ; ou l'état de la liaison, ou « non
 * relié ».
 * @param {object} row - La fiche du dispositif.
 * @returns {string} Le HTML de la section.
 */
export const haCardSection = row => {
  const note = missing(row)
  if (note !== '') { return section('Home Assistant', [], note) }
  const device = haDeviceOf(row)
  const made = [device.manufacturer, device.model].filter(Boolean).join(' ')
  const lines = [`<span>Appareil</span><span>${escapeHtml(device.name_by_user ?? device.name ?? device.id)}${made ? ` <span class="ha-muted">(${escapeHtml(made)})</span>` : ''}</span>`]
  const entities = source.deviceEntities(device.id)
  lines.push(`<span>Entités</span><span class="ha-entities">${entities.length === 0 ? '<span class="ha-muted">aucune</span>' : entities.map(id => {
    const name = source.states.get(id)?.attributes?.friendly_name
    return `<span>${escapeHtml(id)}${name ? ` <span class="ha-muted">(${escapeHtml(name)})</span>` : ''}</span>`
  }).join('')}</span>`)
  return section('Home Assistant', lines)
}

/**
 * Les valeurs d'un dispositif (HTML), ce qui change : ses grandeurs, formatées et colorées selon leur tonalité, avec
 * leur adresse (`data-field`), puis ses autres entités telles quelles (valeur et unité) ; ou l'état de la liaison, ou
 * « non relié ».
 * @param {object} row - La fiche du dispositif.
 * @returns {string} Le HTML.
 */
export const haValuesHtml = row => {
  const note = missing(row)
  if (note !== '') { return section('', [], note) }
  const entities = deviceEntitiesOf(row)
  const label = new Map(HA_QUANTITIES.map(quantity => [quantity.key, quantity.label]))
  const lines = deviceValues(entities).map(value => `<span title="${escapeHtml(value.entity)}">${escapeHtml(label.get(value.key))}</span>` +
    `<span data-field="${escapeHtml(value.field)}"${value.tone ? ` class="ha-${value.tone}"` : ''}>${escapeHtml(value.text)}</span>`)
  // les autres entités : celles qui ne donnent aucune grandeur
  for (const id of entities) {
    const state = source.states.get(id)
    if (state === undefined || entityQuantities(state).length > 0) { continue }
    const unit = state.attributes?.unit_of_measurement ?? ''
    lines.push(`<span class="ha-raw" title="${escapeHtml(id)}">${escapeHtml(state.attributes?.friendly_name ?? id)}</span>` +
      `<span class="ha-raw" data-field="ha/${escapeHtml(id)}/state">${escapeHtml(`${state.state}${unit === '' ? '' : ` ${unit}`}`)}</span>`)
  }
  return section('', lines.length === 0 ? [] : lines, lines.length === 0 ? 'Aucune valeur pour ce dispositif.' : '')
}

css(/* css */ `
com-home-assistant-settings { display: grid; gap: .5rem; padding: .5rem; max-width: 32rem; }
com-home-assistant-settings .has-state { font-weight: bold; }
com-home-assistant-settings .has-row { display: flex; gap: .5rem; align-items: end; }
com-home-assistant-settings .has-row > rc-input { flex: 1; }
com-home-assistant-settings .has-note { color: var(--rc-text-muted); font-size: .9em; }
`)

const SETTINGS_STATES = {
  unset: 'Non configuré : donner l\'adresse et le jeton.',
  disconnected: 'Pas de réponse : nouvel essai dans un moment.',
  connecting: 'Connexion…',
  connected: 'Connecté.',
  unauthorized: 'Jeton refusé : en donner un nouveau.',
  example: 'Non configuré : donner l\'adresse et le jeton.'
}

/**
 * La liaison avec Home Assistant, dans le bandeau du plan de la Domotique et de la liste des dispositifs (action
 * `haSettings`) et à gauche de l'en-tête du plan : son état, son adresse (item `home-assistant-url` : l'adresse IP ou le nom du boîtier, `192.168.1.20`),
 * le jeton longue durée (secret `home-assistant` : gardé dans ce navigateur, jamais dans un item ni dans Drive), à
 * créer dans Home Assistant (profil, onglet Sécurité, « Jetons d'accès longue durée »).
 *
 * @listens {{}} haStatesChanged - L'état de la liaison a pu changer.
 * @listens {{name: string}} secretChanged - Le jeton a été enregistré ou supprimé.
 * @item {inout} home-assistant-url - L'adresse de Home Assistant.
 */
class ComHomeAssistantSettings extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div>Home Assistant : <span class="has-state"></span></div>
      <rc-input data-item="${HA_URL_ITEM}" label="Adresse" placeholder="Adresse IP du boîtier (192.168.1.20)"></rc-input>
      <div class="has-row">
        <rc-input type="password" name="token" label="Jeton d'accès longue durée" placeholder="Jeton (token)"></rc-input>
        <rc-text-button name="save">Enregistrer</rc-text-button>
      </div>
      <div><span name="saved"></span> <rc-text-button link name="remove">Supprimer le jeton</rc-text-button></div>
      <div class="has-note">Le jeton se crée dans Home Assistant : profil, onglet Sécurité, « Jetons d'accès longue
        durée ». Il est gardé dans ce navigateur seulement : à donner de nouveau dans un autre navigateur ou sur un autre
        appareil. Le navigateur peut demander la permission d'accéder aux appareils du réseau local.</div>`)
    this.elState = this.element.querySelector('.has-state')
    this.elToken = this.element.querySelector('[name="token"]')
    this.elSaved = this.element.querySelector('[name="saved"]')
    this.elRemove = this.element.querySelector('[name="remove"]')
    this.observeDom(this.elToken, 'keydown', 'tokenKey')
    this.observeDom(this.element.querySelector('[name="save"]'), 'click', 'saveClicked')
    this.observeDom(this.elRemove, 'click', 'removeClicked')
    this.listen(['haStatesChanged', 'secretChanged'])
    startHomeAssistant()
    this.#state()
  }

  tokenKey (e) { if (e.key === 'Enter') { this.saveClicked() } }

  // le jeton tapé : enregistré dans le magasin des secrets, jamais dans un événement
  saveClicked () {
    const token = (this.elToken._component?.value ?? '').trim()
    if (token === '') { return }
    secrets.set(HA_SECRET, token)
    if (this.elToken._component !== undefined) { this.elToken._component.value = '' }
  }

  removeClicked () { secrets.remove(HA_SECRET) }

  haStatesChangedDispatched () { this.#state() }

  secretChangedDispatched ({name}) { if (name === HA_SECRET) { this.#state() } }

  #state () {
    this.elState.textContent = SETTINGS_STATES[haStatus()] ?? haStatus()
    const token = secrets.get(HA_SECRET)
    this.elSaved.textContent = token === null ? 'Aucun jeton enregistré.' : `Jeton enregistré : ••••${token.slice(-4)}`
    this.elRemove.toggleAttribute('disabled', token === null)
  }
}
WComponent.define('com-home-assistant-settings', ComHomeAssistantSettings)
