// tests/test-com-home-assistant.mjs — node tests/run.mjs HomeAssistant
// Les valeurs de Home Assistant : grandeurs des entités, texte et tonalité, valeurs d'un dispositif.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {HA_QUANTITIES, deviceValues, entityQuantities, haStates, haText, setHaStates} from '/components/com-components/com-home-assistant.mjs'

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
