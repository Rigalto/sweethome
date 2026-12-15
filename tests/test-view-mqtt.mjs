// tests/test-view-mqtt.mjs — node tests/run.mjs Mqtt
// La brique MQTT : le format des abonnements, leur vérification, l'adresse du broker, le contrôleur (client factice :
// ouvert, refait, fermé selon les items ; les valeurs et le journal).

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {bus} from 'ricochet/core/bus.mjs'
import {WController, secrets} from 'ricochet/ricochet.mjs'
import {MQTT_HISTORY, NO_GROUP, activeFilters, formatSubscriptions, isWideFilter, mqtt, mqttSocketUrl, parseSubscriptions,
  subscriptionError, subscriptionGroups, subscriptionOf} from '/components/view-components/view-mqtt.mjs'

const tick = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms))

const ITEM = [
  '1|Chauffage salon|zigbee2mqtt/Salon thermomètre|Température',
  '1|Chauffage salon|zigbee2mqtt/Salon radiateur/set|Commande | radiateur',
  '0|Zigbee|zigbee2mqtt/bridge/#|',
  '',
  '1||maison/+/porte|',
  '1|Mauvais|a/#/b|',
  '1|Zigbee|zigbee2mqtt/+/availability|Disponibilité'
].join('\n')

await describe('MQTT — les abonnements', async () => {
  const list = parseSubscriptions(ITEM)
  assert('lus : une ligne par abonnement ; vide et topic non valable ignorés', list.length === 5 && list[0].active && list[0].group === 'Chauffage salon' &&
    list[0].topic === 'zigbee2mqtt/Salon thermomètre' && list[0].label === 'Température' && !list[2].active && list[3].group === '')
  assert('… un « | » dans le libellé gardé', list[1].label === 'Commande | radiateur')
  assert('écrits : le même format', formatSubscriptions(list.slice(0, 1)) === '1|Chauffage salon|zigbee2mqtt/Salon thermomètre|Température' &&
    parseSubscriptions(formatSubscriptions(list)).length === 5)
  assert('les filtres demandés : les actifs, sans doublon', activeFilters([...list, list[0]]).join() ===
    'zigbee2mqtt/Salon thermomètre,zigbee2mqtt/Salon radiateur/set,maison/+/porte,zigbee2mqtt/+/availability')
  assert('l\'abonnement d\'un topic : le premier actif qui correspond', subscriptionOf(list, 'maison/cuisine/porte') === list[3] &&
    subscriptionOf(list, 'zigbee2mqtt/bridge/state') === undefined && subscriptionOf(list, 'zigbee2mqtt/Prise/availability') === list[4])
  assert('les groupes, dans l\'ordre ; sans groupe', subscriptionGroups(list).join() === `Chauffage salon,Zigbee,${NO_GROUP}`)
  assert('un abonnement saisi : valable', subscriptionError(list, {group: 'Zigbee', topic: 'zigbee2mqtt/bridge/state', label: ''}) === '')
  assert('… topic vide, non valable, avec « | »', /Donner/.test(subscriptionError(list, {group: '', topic: '', label: ''})) &&
    /non valable/.test(subscriptionError(list, {group: '', topic: 'a/b#', label: ''})) &&
    /« \| »/.test(subscriptionError(list, {group: 'a|b', topic: 'a', label: ''})))
  assert('… déjà dans le groupe ; dans un autre groupe : permis', /déjà/.test(subscriptionError(list, {group: '', topic: 'maison/+/porte', label: 'x'})) &&
    /déjà/.test(subscriptionError(list, {group: NO_GROUP, topic: 'maison/+/porte', label: ''})) &&
    subscriptionError(list, {group: 'Portes', topic: 'maison/+/porte', label: ''}) === '')
  assert('très large : # au premier niveau', isWideFilter('#') && isWideFilter('zigbee2mqtt/#') && isWideFilter('+/#') && !isWideFilter('zigbee2mqtt/bridge/#') &&
    !isWideFilter('a/b'))
  assert('l\'adresse du broker : wss:// ajouté', mqttSocketUrl('test.mosquitto.org:8081') === 'wss://test.mosquitto.org:8081' &&
    mqttSocketUrl(' ws://192.168.1.20:9001 ') === 'ws://192.168.1.20:9001' && mqttSocketUrl('') === '' && mqttSocketUrl(undefined) === '')
})

await describe('MQTT — le contrôleur', async () => {
  const clients = []
  mqtt.makeClient = options => {
    const client = {options, status: 'connecting', filters: [], closed: false,
      setSubscriptions (filters) { this.filters = filters },
      connect () { return Promise.resolve() },
      disconnect () { this.closed = true }}
    clients.push(client)
    return client
  }
  const changes = []
  bus.on('mqttChanged', payload => changes.push(payload.kind))
  WController.setItem('mqtt-subscriptions', ITEM)
  await tick()
  assert('sans adresse : non configuré, aucun client', mqtt.status === 'unset' && clients.length === 0)
  WController.setItem('mqtt-url', 'test.mosquitto.org:8081')
  await tick()
  assert('une adresse : le client ouvert, les abonnements actifs', clients.length === 1 && clients[0].options.url === 'wss://test.mosquitto.org:8081' &&
    clients[0].filters.length === 4 && mqtt.status === 'connecting' && changes.includes('state'))
  WController.setItem('mqtt-subscriptions', ITEM.replace('1|Chauffage salon|zigbee2mqtt/Salon thermomètre', '0|Chauffage salon|zigbee2mqtt/Salon thermomètre'))
  await tick()
  assert('un abonnement décoché : le même client, ses filtres changés', clients.length === 1 && clients[0].filters.length === 3)
  WController.setItem('mqtt-user', 'didier')
  secrets.set('mqtt', 'secret')
  await tick()
  assert('l\'utilisateur, le mot de passe : le client refait', clients.length === 3 && clients[0].closed && clients[1].closed &&
    clients[2].options.username === 'didier' && clients[2].options.password === 'secret')

  bus.emit('mqttMessage', {topic: 'maison/cuisine/porte', payload: 'ouverte', retained: true})
  bus.emit('mqttMessage', {topic: 'maison/cuisine/porte', payload: 'fermée', retained: false})
  assert('les messages : la dernière valeur, le journal (récent en tête)', mqtt.values.get('maison/cuisine/porte').payload === 'fermée' &&
    !mqtt.values.get('maison/cuisine/porte').retained && mqtt.history.length === 2 && mqtt.history[0].payload === 'fermée' &&
    /^\d\d:\d\d:\d\d$/.test(mqtt.history[0].time))
  for (let i = 0; i < MQTT_HISTORY + 10; i++) { bus.emit('mqttMessage', {topic: 'a', payload: String(i), retained: false}) }
  assert(`le journal limité à ${MQTT_HISTORY} messages`, mqtt.history.length === MQTT_HISTORY && mqtt.history[0].payload === String(MQTT_HISTORY + 9))
  mqtt.clearHistory()
  assert('vidé : le journal seul, les valeurs restent', mqtt.history.length === 0 && mqtt.values.get('maison/cuisine/porte').payload === 'fermée' &&
    changes.at(-1) === 'clear')

  WController.setItem('mqtt-subscriptions', formatSubscriptions(parseSubscriptions(ITEM).map(s => ({...s, active: false}))))
  await tick()
  assert('tous décochés : l\'écoute arrêtée', clients[2].closed && mqtt.status === 'idle')
  WController.setItem('mqtt-subscriptions', ITEM)
  await tick()
  assert('… cochés de nouveau : un nouveau client', clients.length === 4 && !clients[3].closed)
  WController.setItem('mqtt-url', '')
  await tick()
  assert('l\'adresse effacée : fermé, non configuré', clients[3].closed && mqtt.status === 'unset')
  secrets.remove('mqtt')
})
