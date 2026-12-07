// tests/test-com-home-assistant.mjs — node tests/run.mjs HomeAssistant
// Les valeurs de Home Assistant : grandeurs des entités, texte et tonalité, valeurs d'un dispositif.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {HA_QUANTITIES, deviceEntitiesOf, deviceValues, entityQuantities, haCardSection, haDeviceOf, haValuesHtml, haSocketUrl, haStates, haStatus, haText, setHaSource, setHaStates} from '/components/com-components/com-home-assistant.mjs'

// des états d'exemple, comme Home Assistant les envoie : un capteur SONOFF, une prise connectée, un volet
const STATES = [
  {entity_id: 'sensor.salon_temperature', state: '21.46', attributes: {device_class: 'temperature', unit_of_measurement: '°C'}},
  {entity_id: 'sensor.salon_humidity', state: '48', attributes: {device_class: 'humidity', unit_of_measurement: '%'}},
  {entity_id: 'sensor.salon_battery', state: '15', attributes: {device_class: 'battery', unit_of_measurement: '%'}},
  {entity_id: 'sensor.salon_lqi', state: '72', attributes: {}},
  {entity_id: 'sensor.salon_rssi', state: '-88', attributes: {device_class: 'signal_strength', unit_of_measurement: 'dBm'}},
  {entity_id: 'switch.prise_sapin', state: 'on', attributes: {}},
  {entity_id: 'sensor.prise_sapin_power', state: '104.2', attributes: {device_class: 'power', unit_of_measurement: 'W'}},
  {entity_id: 'sensor.prise_sapin_voltage', state: '231.4', attributes: {device_class: 'voltage', unit_of_measurement: 'V'}},
  {entity_id: 'sensor.prise_sapin_current', state: '0.451', attributes: {device_class: 'current', unit_of_measurement: 'A'}},
  {entity_id: 'cover.volet_salon', state: 'open', attributes: {current_position: 60}},
  {entity_id: 'climate.salon', state: 'heat', attributes: {temperature: 19}},
  {entity_id: 'sensor.balcon_temperature', state: 'unavailable', attributes: {device_class: 'temperature', unit_of_measurement: '°C'}},
  {entity_id: 'update.prise_sapin_firmware', state: 'off', attributes: {}}
]
const keysOf = id => entityQuantities(STATES.find(s => s.entity_id === id)).map(q => q.key).join()

describe('HomeAssistant — les grandeurs', () => {
  assert('les grandeurs, chacune avec sa clé et son libellé', HA_QUANTITIES.map(q => q.key).join() ===
    'state,temperature,setpoint,humidity,illuminance,pressure,voltage,current,power,position,battery,lqi,rssi' &&
    HA_QUANTITIES.every(q => q.label !== '' && q.domains.length > 0))
  assert('une entité : sa grandeur, d\'après son domaine et sa classe', keysOf('sensor.salon_temperature') === 'temperature' &&
    keysOf('sensor.salon_battery') === 'battery' && keysOf('switch.prise_sapin') === 'state' && keysOf('sensor.prise_sapin_power') === 'power')
  assert('un volet : son état et sa position ; un thermostat : son état et sa consigne', keysOf('cover.volet_salon') === 'state,position' &&
    keysOf('climate.salon') === 'state,setpoint')
  assert('le signal Zigbee : LQI (par la fin de l\'identifiant), RSSI (par sa classe)', keysOf('sensor.salon_lqi') === 'lqi' && keysOf('sensor.salon_rssi') === 'rssi')
  assert('une entité que SweetHome ne montre pas : rien', keysOf('update.prise_sapin_firmware') === '' && entityQuantities(undefined).length === 0)
})

describe('HomeAssistant — le texte et la tonalité', () => {
  const text = (id, key) => { const {text, tone} = haText(STATES.find(s => s.entity_id === id), key); return `${text}|${tone}` }
  assert('un nombre en français, avec l\'unité de Home Assistant', text('sensor.salon_temperature', 'temperature') === '21,5 °C|' &&
    text('sensor.prise_sapin_current', 'current') === '0,45 A|' && text('sensor.prise_sapin_power', 'power') === '104 W|')
  assert('les seuils : batterie orange sous 20 %, rouge sous 10 %', text('sensor.salon_battery', 'battery') === '15 %|warning' &&
    haText({state: '8', attributes: {}}, 'battery').tone === 'danger' && haText({state: '60', attributes: {}}, 'battery').tone === '')
  assert('… le premier qui s\'applique : la température', haText({state: '36', attributes: {}}, 'temperature').tone === 'danger' &&
    haText({state: '30', attributes: {}}, 'temperature').tone === 'warning' && haText({state: '3', attributes: {}}, 'temperature').tone === 'info')
  assert('… le signal', text('sensor.salon_lqi', 'lqi') === '72|warning' && text('sensor.salon_rssi', 'rssi') === '-88 dBm|danger')
  assert('les valeurs nommées : Marche en vert, Arrêt en gris, Ouvert', text('switch.prise_sapin', 'state') === 'Marche|success' &&
    haText({state: 'off'}, 'state').text === 'Arrêt' && haText({state: 'off'}, 'state').tone === 'muted' && text('cover.volet_salon', 'state') === 'Ouvert|success')
  assert('un attribut : la position, la consigne (l\'unité de la grandeur)', text('cover.volet_salon', 'position') === '60 %|' &&
    text('climate.salon', 'setpoint') === '19,0 °C|')
  assert('indisponible, inconnu : grisés', text('sensor.balcon_temperature', 'temperature') === 'indisponible|muted' &&
    haText({state: 'unknown'}, 'power').text === '?' && haText(undefined, 'power').tone === 'muted')
  assert('une valeur qui n\'est pas un nombre : telle quelle', haText({state: 'erreur'}, 'power').text === 'erreur')
})

describe('HomeAssistant — les valeurs d\'un dispositif', () => {
  setHaStates(STATES)
  assert('les états connus', haStates().size === STATES.length && haStates().get('switch.prise_sapin').state === 'on')
  const plug = deviceValues(['sensor.prise_sapin_power', 'switch.prise_sapin', 'sensor.prise_sapin_voltage', 'update.prise_sapin_firmware'])
  assert('une prise : son état et ses mesures, dans l\'ordre des grandeurs', plug.map(v => v.key).join() === 'state,voltage,power')
  assert('chaque valeur : son adresse (data-field)', plug[0].field === 'ha/switch.prise_sapin/state' &&
    deviceValues(['cover.volet_salon'], {keys: ['position']})[0].field === 'ha/cover.volet_salon/current_position')
  assert('seulement les grandeurs voulues ; une entité inconnue : rien', deviceValues(['sensor.salon_temperature', 'sensor.salon_battery', 'sensor.absente'], {keys: ['battery']}).map(v => v.text).join() === '15 %')
  assert('une prise sans pile : pas de batterie', deviceValues(['switch.prise_sapin', 'sensor.prise_sapin_power'], {keys: ['battery']}).length === 0)
  setHaStates([])
  assert('plus d\'état : plus de valeur', deviceValues(['switch.prise_sapin']).length === 0)
})

describe('HomeAssistant — l\'adresse du boîtier', () => {
  assert('une adresse IP : le port 8123 et l\'API', haSocketUrl('192.168.1.20') === 'ws://192.168.1.20:8123/api/websocket' &&
    haSocketUrl(' homeassistant.local ') === 'ws://homeassistant.local:8123/api/websocket')
  assert('un port donné, une adresse complète, http(s)', haSocketUrl('192.168.1.20:8124') === 'ws://192.168.1.20:8124/api/websocket' &&
    haSocketUrl('http://192.168.1.20:8123/') === 'ws://192.168.1.20:8123/api/websocket' && haSocketUrl('https://ha.example.org') === 'wss://ha.example.org/api/websocket' &&
    haSocketUrl('ws://192.168.1.20:8123/api/websocket') === 'ws://192.168.1.20:8123/api/websocket')
  assert('rien de tapé : vide', haSocketUrl('') === '' && haSocketUrl(undefined) === '')
})

describe('HomeAssistant — le rapprochement et la fiche', () => {
  // un faux adaptateur : un capteur relié par son adresse IEEE, une prise Tuya par son nom
  const devices = {
    d1: {id: 'd1', name: 'SNZB-02D', name_by_user: 'Capteur salon', manufacturer: 'SONOFF', model: 'SNZB-02D'},
    d2: {id: 'd2', name: 'Prise sapin', manufacturer: 'Tuya'}
  }
  const fake = status => ({
    status,
    states: new Map(STATES.map(state => [state.entity_id, state])),
    deviceByAddress: address => String(address ?? '').toLowerCase().replace(/[:-]/g, '').replace(/^0x/, '') === '00124b001ca1b846' ? devices.d1 : undefined,
    deviceByName: name => String(name ?? '').trim().toLowerCase() === 'prise sapin' ? devices.d2 : undefined,
    deviceEntities: id => ({d1: ['sensor.salon_battery', 'sensor.salon_humidity', 'sensor.salon_lqi', 'sensor.salon_temperature'],
      d2: ['sensor.prise_sapin_power', 'switch.prise_sapin', 'update.prise_sapin_firmware']})[id] ?? []
  })
  setHaSource(fake('connected'))
  const sensor = {id: 'homdev1', mac: '00:12:4B:00:1C:A1:B8:46', haDevice: ''}
  const plug = {id: 'homdev2', mac: '34:08:04:96:0f:11', haDevice: 'Prise sapin'}
  const lost = {id: 'homdev3', mac: '', haDevice: ''}
  assert('par l\'adresse MAC/IEEE, sinon par le nom ; sinon non relié', haDeviceOf(sensor) === devices.d1 && haDeviceOf(plug) === devices.d2 && haDeviceOf(lost) === undefined)
  assert('les entités de son appareil', deviceEntitiesOf(sensor).length === 4 && deviceEntitiesOf(lost).length === 0)
  const html = haCardSection(sensor)
  assert('la fiche : l\'appareil, son fabricant et son modèle, ses entités ; aucune valeur', html.includes('Capteur salon') && html.includes('SONOFF SNZB-02D') &&
    html.includes('sensor.salon_temperature') && html.includes('sensor.salon_battery') && !html.includes('data-field') && !html.includes('21,5'))
  const values = haValuesHtml(sensor)
  assert('les valeurs : les grandeurs colorées, avec leur adresse', values.includes('<span data-field="ha/sensor.salon_temperature/state">21,5\u00a0°C</span>') &&
    values.includes('class="ha-warning">15\u00a0%</span>') && values.indexOf('Température') < values.indexOf('Batterie') && !values.includes('ha-title'))
  const other = haValuesHtml(plug)
  assert('… puis les autres entités, telles quelles', other.includes('ha-raw') && other.includes('update.prise_sapin_firmware') && other.includes('>off<') &&
    other.indexOf('Puissance') < other.indexOf('update.prise_sapin_firmware'))
  assert('… non relié : les valeurs aussi', haValuesHtml(lost).includes('non relié'))
  assert('… non relié : ce qu\'il faut renseigner', haCardSection(lost).includes('non relié'))
  setHaSource(fake('unauthorized'))
  assert('la liaison : son état ; le jeton refusé dit dans la fiche', haStatus() === 'unauthorized' && haCardSection(sensor).includes('refuse le jeton'))
  setHaSource({...fake('unset')})
  assert('… non configuré', haCardSection(sensor).includes('pas configuré'))
  setHaStates([])
  assert('des états d\'exemple : sans registre, rien de relié', haStatus() === 'example' && haDeviceOf(sensor) === undefined && haStates().size === 0)
})
