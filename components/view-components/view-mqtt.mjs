import {WComponent, WController, css, displayMode, escapeHtml, secrets} from 'ricochet/ricochet.mjs'
import {Mqtt, topicMatches, validFilter} from 'ricochet/adapters/mqtt.mjs'
import '/components/view-components/view-shared.mjs'

/**
 * La brique MQTT (`mqt`, univers Programmation et Domotique) : les messages MQTT des topics suivis, pour déboguer une
 * automatisation (son capteur, son actionneur, les valeurs qu'elle utilise). Elle est construite comme la brique des
 * items de configuration (`cnf`, `view-config.mjs`).
 *
 * - **Liaison** (`view-mqtt-settings`, première icône du bandeau, action `mqttSettings`) : l'adresse du broker (item
 *   `mqtt-url`, `wss://…` : une page servie en HTTPS n'ouvre que des WebSocket sécurisés), l'utilisateur (item
 *   `mqtt-user`) et le mot de passe (secret `mqtt` : gardé dans ce navigateur, jamais dans un item ni dans Drive) ;
 *   l'identifiant de la fiche d'aide (item `view-mqtt-help`).
 * - **Aide** (action `mqttHelp`, avant les abonnements) : ouvre la fiche du plan de nommage des topics
 *   (`#card/<id>`) ; inactive tant que la fiche n'est pas donnée.
 * - **Abonnements** (`view-mqtt-subscriptions`, action `mqttSubscriptions`) : la liste des topics suivis, rangés en
 *   groupes (une automatisation, par exemple), chacun actif ou non. Ils sont dans l'item `mqtt-subscriptions`, une ligne
 *   par abonnement, quatre champs séparés par `|` : `<actif 1|0>|<groupe>|<topic>|<libellé>`. Le topic est un filtre
 *   MQTT (`+` : un niveau, `#` : tous les niveaux en dessous, en dernier). Seuls les abonnements actifs sont demandés au
 *   broker ; aucun actif : la liaison est fermée (l'écoute est arrêtée).
 * - **Contrôleur** (`MqttController`, `mqtt`, importé au démarrage) : il écoute même quand la vue est fermée ; il garde
 *   la dernière valeur de chaque topic reçu et le journal des `MQTT_HISTORY` derniers messages. Les messages sont aussi
 *   dans la Timeline (l'événement `mqttMessage`, comme tout événement du bus).
 * - **Vue** (`view-mqtt`), en deux modes comme `cnf` (item `view-mqtt-static`) : les **valeurs** (`yes`, par défaut :
 *   la dernière valeur de chaque topic, par groupe ; un topic exact encore sans message est montré vide) ou
 *   l'**historique** (`no` : tous les messages, les plus récents en haut, que l'action « vider » efface). Le payload est
 *   montré tel quel (le JSON de Zigbee2MQTT en entier).
 *
 * ```text
 * 1|Chauffage salon|zigbee2mqtt/Salon thermomètre|Température
 * 1|Chauffage salon|zigbee2mqtt/Salon radiateur/set|Commande radiateur
 * 0|Zigbee|zigbee2mqtt/bridge/#|
 * ```
 */

/** Le nombre de messages gardés dans le journal. */
export const MQTT_HISTORY = 500

/** Les items de la brique, le nom du secret du mot de passe. */
export const MQTT_SUBSCRIPTIONS_ITEM = 'mqtt-subscriptions'
export const MQTT_URL_ITEM = 'mqtt-url'
export const MQTT_USER_ITEM = 'mqtt-user'
export const MQTT_SECRET = 'mqtt'
const STATIC_ITEM = 'view-mqtt-static' // 'yes' : les valeurs ; 'no' : l'historique des messages

/** Le nom du groupe des abonnements sans groupe. */
export const NO_GROUP = 'Sans groupe'

// ////////////////////////////////////////////
// Les abonnements
// ////////////////////////////////////////////

/**
 * Lit les abonnements de l'item : une ligne par abonnement, `<actif>|<groupe>|<topic>|<libellé>`. Une ligne vide, ou
 * dont le topic n'est pas un filtre MQTT valide, est ignorée.
 * @param {string} text - La valeur de l'item.
 * @returns {{active: boolean, group: string, topic: string, label: string}[]} Les abonnements, dans l'ordre.
 */
export const parseSubscriptions = text => String(text ?? '').split('\n').map(line => {
  const [active = '', group = '', topic = '', ...label] = line.split('|')
  return {active: active.trim() === '1', group: group.trim(), topic: topic.trim(), label: label.join('|').trim()}
}).filter(subscription => validFilter(subscription.topic))

/**
 * Écrit les abonnements dans le format de l'item.
 * @param {{active: boolean, group: string, topic: string, label: string}[]} subscriptions - Les abonnements.
 * @returns {string} La valeur de l'item.
 */
export const formatSubscriptions = subscriptions => subscriptions.map(({active, group, topic, label}) =>
  `${active ? 1 : 0}|${group}|${topic}|${label}`).join('\n')

/**
 * Les filtres à demander au broker : les topics des abonnements actifs, sans doublon.
 * @param {object[]} subscriptions - Les abonnements.
 * @returns {string[]} Les filtres.
 */
export const activeFilters = subscriptions => [...new Set(subscriptions.filter(s => s.active).map(s => s.topic))]

/**
 * L'abonnement actif d'un topic reçu : le premier qui lui correspond (son groupe et son libellé).
 * @param {object[]} subscriptions - Les abonnements.
 * @param {string} topic - Le topic d'un message.
 * @returns {object|undefined} L'abonnement.
 */
export const subscriptionOf = (subscriptions, topic) => subscriptions.find(s => s.active && topicMatches(s.topic, topic))

/**
 * Les groupes des abonnements, dans l'ordre de leur premier abonnement ; sans groupe : `NO_GROUP`.
 * @param {object[]} subscriptions - Les abonnements.
 * @returns {string[]} Les noms des groupes.
 */
export const subscriptionGroups = subscriptions => [...new Set(subscriptions.map(s => s.group || NO_GROUP))]

/**
 * Vérifie un abonnement saisi : le topic est un filtre MQTT, aucun champ ne contient `|` ni de retour à la ligne, il
 * n'est pas déjà dans le groupe.
 * @param {object[]} subscriptions - Les abonnements.
 * @param {{group: string, topic: string, label: string}} added - L'abonnement saisi.
 * @returns {string} Le message d'erreur ; `''` : valable.
 */
export const subscriptionError = (subscriptions, {group, topic, label}) => {
  if (topic === '') { return 'Donner le topic.' }
  if ([group, topic, label].some(field => /[|\n\r]/.test(field))) { return 'Les champs ne peuvent contenir ni « | » ni retour à la ligne.' }
  if (!validFilter(topic)) { return 'Topic non valable : « + » seul dans son niveau, « # » seul et en dernier.' }
  if (subscriptions.some(s => s.topic === topic && (s.group || NO_GROUP) === (group || NO_GROUP))) { return 'Ce topic est déjà dans ce groupe.' }
  return ''
}

/**
 * Un abonnement très large, qui amène beaucoup de messages : `#` seul ou au premier niveau.
 * @param {string} topic - Le filtre.
 * @returns {boolean} Vrai s'il est très large.
 */
export const isWideFilter = topic => /^(#|\+\/#|[^/]*\/#)$/.test(topic)

/**
 * L'adresse du broker : écrite sans protocole, elle devient `wss://…`.
 * @param {string} text - L'adresse saisie (`wss://mqtt.example.net:8081`, `test.mosquitto.org:8081`).
 * @returns {string} L'adresse WebSocket ; `''` : aucune.
 */
export const mqttSocketUrl = text => {
  const url = String(text ?? '').trim()
  if (url === '') { return '' }
  return /^wss?:\/\//i.test(url) ? url : `wss://${url}`
}

// l'heure d'un message : hh:mm:ss
const timeOf = (date = new Date()) => date.toTimeString().slice(0, 8)

// un topic, coupable après chaque « / » (les mots ne sont pas coupés)
const breakable = text => escapeHtml(text).replaceAll('/', '/<wbr>')

// ////////////////////////////////////////////
// Le contrôleur
// ////////////////////////////////////////////

/**
 * La liaison avec le broker et les messages reçus. La liaison est ouverte quand l'adresse est connue et qu'au moins un
 * abonnement est actif ; refaite quand l'adresse, l'utilisateur ou le mot de passe change.
 *
 * @listens {{topic: string, payload: string, retained: boolean}} mqttMessage - Un message reçu (Ricochet).
 * @listens {{state: string}} mqttConnection - L'état de la liaison (Ricochet).
 * @listens {{name: string}} secretChanged - Le mot de passe a été enregistré ou supprimé.
 * @fires {{kind: string}} mqttChanged - `state` : l'état de la liaison ou les abonnements ; `clear` : le journal vidé.
 *   Pas pour un message : les vues écoutent `mqttMessage`, après le contrôleur (importé au démarrage, il est servi le
 *   premier).
 * @item {in} mqtt-url - L'adresse du broker.
 * @item {in} mqtt-user - L'utilisateur.
 * @item {in} mqtt-subscriptions - Les abonnements.
 */
export class MqttController extends WController {
  #client = null
  #key = '' // l'adresse, l'utilisateur et le mot de passe du client ouvert
  #url = ''
  #user = ''
  /** Les abonnements, lus dans l'item. */
  subscriptions = []
  /** La dernière valeur de chaque topic reçu : topic → {payload, time, retained}. */
  values = new Map()
  /** Le journal des messages reçus, les plus récents en tête : {topic, payload, time, retained}. */
  history = []

  constructor () {
    super()
    /** Crée le client de Ricochet (remplacé par les tests). */
    this.makeClient = options => new Mqtt(options)
    this.listen(['mqttMessage', 'mqttConnection', 'secretChanged'])
    this.observeItems([MQTT_URL_ITEM, MQTT_USER_ITEM, MQTT_SUBSCRIPTIONS_ITEM])
  }

  /**
   * L'état de la liaison : `unset` (pas d'adresse), `idle` (aucun abonnement actif), ou celui de Ricochet
   * (`disconnected`, `connecting`, `connected`, `unauthorized`).
   * @returns {string}
   */
  get status () {
    if (this.#url === '') { return 'unset' }
    if (this.#client === null) { return 'idle' }
    return this.#client.status
  }

  itemsChanged (items) {
    this.#url = mqttSocketUrl(items[MQTT_URL_ITEM])
    this.#user = String(items[MQTT_USER_ITEM] ?? '').trim()
    this.subscriptions = parseSubscriptions(items[MQTT_SUBSCRIPTIONS_ITEM])
    this.#update()
  }

  secretChangedDispatched ({name}) { if (name === MQTT_SECRET) { this.#update() } }

  mqttConnectionDispatched () { this.emit('mqttChanged', {kind: 'state'}) }

  mqttMessageDispatched ({topic, payload, retained}) {
    const time = timeOf()
    this.values.set(topic, {payload, time, retained})
    this.history.unshift({topic, payload, time, retained})
    if (this.history.length > MQTT_HISTORY) { this.history.length = MQTT_HISTORY }
  }

  /** Vide le journal (les dernières valeurs restent : elles sont toujours vraies). */
  clearHistory () {
    this.history.length = 0
    this.emit('mqttChanged', {kind: 'clear'})
  }

  // le client ouvert, refait ou fermé selon l'adresse, l'identité et les abonnements actifs
  #update () {
    const filters = activeFilters(this.subscriptions)
    const password = secrets.get(MQTT_SECRET) ?? ''
    const key = JSON.stringify([this.#url, this.#user, password])
    if (this.#url === '' || filters.length === 0 || key !== this.#key) { this.#close() }
    if (this.#url !== '' && filters.length > 0) {
      if (this.#client === null) {
        this.#key = key
        this.#client = this.makeClient({url: this.#url, username: this.#user, password})
        this.#client.setSubscriptions(filters)
        this.#client.connect().catch(() => {}) // l'état dit l'échec ; la reconnexion continue
      } else {
        this.#client.setSubscriptions(filters)
      }
    }
    this.emit('mqttChanged', {kind: 'state'})
  }

  #close () {
    if (this.#client === null) { return }
    this.#client.disconnect()
    this.#client = null
    this.#key = ''
  }
}

/** Le contrôleur unique de la brique MQTT. */
export const mqtt = new MqttController()

// ////////////////////////////////////////////
// La vue
// ////////////////////////////////////////////

const STATES = {
  unset: 'Non configuré : donner l\'adresse du broker (première icône du bandeau).',
  idle: 'Aucun abonnement actif : écoute arrêtée.',
  disconnected: 'Pas de réponse du broker : nouvel essai dans un moment.',
  connecting: 'Connexion au broker…',
  connected: 'Connecté.',
  unauthorized: 'Utilisateur ou mot de passe refusé par le broker.'
}

css(`
view-mqtt .vmq-state { padding: var(--spacing-1) var(--spacing-2); color: var(--rc-text-muted); }
view-mqtt .vmq-group > td { font-weight: 600; background: var(--rc-surface); }
view-mqtt .vmq-payload { overflow-wrap: anywhere; }
view-mqtt .vmq-retained { color: var(--rc-text-muted); }
`, {name: 'view-mqtt'})

/**
 * La vue « MQTT », en deux modes (item `view-mqtt-static`) :
 *
 * - **valeurs** (`yes`, par défaut) : la dernière valeur de chaque topic des abonnements actifs, par groupe, dans
 *   l'ordre des abonnements ; un topic exact sans message encore reçu est montré vide ; une valeur conservée par le
 *   broker (« retained », reçue à l'abonnement) a son heure grisée ;
 * - **historique** (`no`) : les messages reçus, les plus récents en haut (sur téléphone, le topic et le payload dans
 *   une seule colonne) ; l'action « vider » efface cet historique.
 *
 * L'état de la liaison est affiché sous le bandeau tant qu'elle n'est pas établie.
 *
 * ```html
 * <view-mqtt></view-mqtt>
 * ```
 *
 * @item {in} view-mqtt-static - Le mode : `yes` (valeurs) ou `no` (historique).
 * @listens {{kind: string}} mqttChanged - L'état de la liaison, les abonnements, le journal vidé.
 * @listens mqttMessage - Un message reçu : la liste est refaite au plus toutes les 200 ms.
 * @listens viewMqttClear - Vide l'historique.
 */
export class ViewMqtt extends WComponent {
  attach () {
    const actions = 'mqttSettings mqttHelp mqttSubscriptions mqttClear mqttHistory mqttValues'
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="mqt" actions="${actions}"></view-title>
        <div class="vmq-state" hidden></div>
        <table class="rc-table rc-table-grid rc-table-striped">
          <thead><tr></tr></thead>
          <tbody></tbody>
        </table>
      </div>`)
    this.elTitle = this.element.querySelector('view-title')
    this.elState = this.element.querySelector('.vmq-state')
    this.elHeader = this.element.querySelector('thead tr')
    this.elBody = this.element.querySelector('tbody')
    this.nature = undefined
    this.timer = null
    this.listen(['mqttChanged', 'mqttMessage', 'viewMqttClear'])
    this.observeItems([STATIC_ITEM])
  }

  detach () { clearTimeout(this.timer) }

  itemsChanged (items) {
    const nature = items[STATIC_ITEM] === 'no' ? 'no' : 'yes'
    if (this.nature !== nature) {
      this.nature = nature
      const values = nature === 'yes'
      this.elTitle.setAttribute('label', values ? 'Valeurs des topics MQTT' : 'Historique des messages MQTT')
      this.elHeader.innerHTML = values
        ? '<th>Topic</th><th>Valeur</th><th>Heure</th>'
        : displayMode === 'phone' // téléphone : le topic et le payload dans une seule colonne
          ? '<th>Time</th><th>Message</th>'
          : '<th>Time</th><th>Topic</th><th>Payload</th>'
    }
    this.update()
  }

  mqttChangedDispatched () { this.update() }

  // les messages peuvent arriver en rafale : la liste est refaite au plus toutes les 200 ms
  mqttMessageDispatched () {
    if (this.timer !== null) { return }
    this.timer = setTimeout(() => {
      this.timer = null
      this.update()
    }, 200)
  }

  viewMqttClearDispatched () { mqtt.clearHistory() }

  /** Refait l'état de la liaison, la liste du mode courant et le compteur de l'en-tête. */
  update () {
    if (this.nature === undefined) { return }
    const status = mqtt.status
    this.elState.hidden = status === 'connected'
    this.elState.textContent = STATES[status] ?? status
    const {rows, displayed, total} = this.nature === 'yes' ? this.#values() : this.#history()
    this.elBody.innerHTML = rows.join('')
    this.elTitle.setAttribute('displayed', displayed)
    this.elTitle.setAttribute('total', total)
  }

  // les valeurs : par groupe, dans l'ordre des abonnements actifs ; les topics reçus de chaque abonnement, triés
  #values () {
    const subscriptions = mqtt.subscriptions.filter(s => s.active)
    const shown = new Set()
    const groups = new Map() // groupe → lignes
    for (const subscription of subscriptions) {
      const group = subscription.group || NO_GROUP
      if (!groups.has(group)) { groups.set(group, []) }
      const rows = groups.get(group)
      const exact = !subscription.topic.includes('+') && !subscription.topic.includes('#')
      const topics = exact ? [subscription.topic] : [...mqtt.values.keys()].filter(topic => topicMatches(subscription.topic, topic)).sort()
      for (const topic of topics) {
        if (shown.has(topic)) { continue } // déjà montré par un abonnement précédent
        shown.add(topic)
        const value = mqtt.values.get(topic)
        const name = exact && subscription.label !== '' ? subscription.label : topic
        const time = value === undefined
          ? ''
          : `<span${value.retained ? ' class="vmq-retained" title="Valeur conservée par le broker, reçue à l\'abonnement"' : ''}>${value.time}</span>`
        rows.push(`<tr><td class="vmq-name" title="${escapeHtml(topic)}">${breakable(name)}</td>` +
          `<td class="vmq-payload">${escapeHtml(value?.payload ?? '')}</td><td class="rc-nowrap">${time}</td></tr>`)
      }
    }
    const rows = []
    for (const [group, lines] of groups) {
      if (lines.length === 0) { continue }
      rows.push(`<tr class="vmq-group"><td colspan="3">${escapeHtml(group)}</td></tr>`, ...lines)
    }
    return {rows, displayed: shown.size, total: mqtt.values.size}
  }

  // l'historique : les messages des abonnements, les plus récents en haut
  #history () {
    const phone = displayMode === 'phone'
    const rows = mqtt.history.map(({topic, payload, time}) => {
      const label = subscriptionOf(mqtt.subscriptions, topic)?.label
      const title = label ? ` title="${escapeHtml(label)}"` : ''
      return `<tr><td class="rc-nowrap">${time}</td>` + (phone
        ? `<td class="vmq-payload"${title}>${breakable(topic)}<br>${escapeHtml(payload)}</td></tr>`
        : `<td class="vmq-name"${title}>${breakable(topic)}</td><td class="vmq-payload">${escapeHtml(payload)}</td></tr>`)
    })
    return {rows, displayed: rows.length, total: rows.length}
  }
}
WComponent.define('view-mqtt', ViewMqtt)

// ////////////////////////////////////////////
// La liaison
// ////////////////////////////////////////////

css(`
view-mqtt-settings { display: grid; gap: var(--spacing-2); min-width: 20rem; max-width: 28rem; padding: var(--spacing-1); }
view-mqtt-settings .vmq-row { display: flex; align-items: flex-end; gap: var(--spacing-2); }
view-mqtt-settings .vmq-row > rc-input { flex: 1; }
view-mqtt-settings .vmq-section { font-weight: 600; border-top: 1px solid var(--rc-border); padding-top: var(--spacing-2); }
view-mqtt-settings .vmq-note { color: var(--rc-text-muted); font-size: .9em; }
`, {name: 'view-mqtt-settings'})

/**
 * La liaison avec le broker MQTT, première icône du bandeau de la vue (action `mqttSettings`) : son état, son adresse
 * (item `mqtt-url`), l'utilisateur (item `mqtt-user`) et le mot de passe (secret `mqtt` : gardé dans ce navigateur,
 * jamais dans un item ni dans Drive) ; et, dans une seconde section, l'identifiant de la fiche d'aide (item
 * `view-mqtt-help` : le plan de nommage des topics, ouvert par l'icône d'aide du bandeau).
 *
 * @listens {{kind: string}} mqttChanged - L'état de la liaison a pu changer.
 * @listens {{name: string}} secretChanged - Le mot de passe a été enregistré ou supprimé.
 * @item {inout} mqtt-url - L'adresse du broker.
 * @item {inout} mqtt-user - L'utilisateur.
 * @item {inout} view-mqtt-help - L'identifiant de la fiche d'aide.
 */
export class ViewMqttSettings extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div>Broker MQTT : <span class="vmq-state"></span></div>
      <rc-input data-item="${MQTT_URL_ITEM}" label="Adresse" placeholder="Adresse du broker (wss://…:8081)"></rc-input>
      <rc-input data-item="${MQTT_USER_ITEM}" label="Utilisateur" placeholder="Utilisateur (vide : sans identification)"></rc-input>
      <div class="vmq-row">
        <rc-input type="password" name="password" label="Mot de passe" placeholder="Mot de passe"></rc-input>
        <rc-text-button name="save">Enregistrer</rc-text-button>
      </div>
      <div><span name="saved"></span> <rc-text-button link name="remove">Supprimer le mot de passe</rc-text-button></div>
      <div class="vmq-note">Une page servie en HTTPS n'ouvre que des WebSocket sécurisés (<code>wss://</code>) : le
        broker est publié derrière <code>tailscale serve</code> ou un proxy TLS. Pour essayer :
        <code>wss://test.mosquitto.org:8081</code>, sans utilisateur. Le mot de passe est gardé dans ce navigateur
        seulement.</div>
      <div class="vmq-section">Aide</div>
      <rc-input data-item="view-mqtt-help" label="Fiche d'aide" placeholder="Identifiant de la fiche du plan de nommage"></rc-input>
      <div class="vmq-note">L'identifiant de la fiche (la fin de son adresse <code>#card/…</code>), ouverte par l'icône
        d'aide du bandeau.</div>`)
    this.elState = this.element.querySelector('.vmq-state')
    this.elPassword = this.element.querySelector('[name="password"]')
    this.elSaved = this.element.querySelector('[name="saved"]')
    this.elRemove = this.element.querySelector('[name="remove"]')
    this.observeDom(this.elPassword, 'keydown', 'passwordKey')
    this.observeDom(this.element.querySelector('[name="save"]'), 'click', 'saveClicked')
    this.observeDom(this.elRemove, 'click', 'removeClicked')
    this.listen(['mqttChanged', 'secretChanged'])
    this.#state()
  }

  passwordKey (e) { if (e.key === 'Enter') { this.saveClicked() } }

  // le mot de passe tapé : enregistré dans le magasin des secrets, jamais dans un événement
  saveClicked () {
    const password = this.elPassword._component?.value ?? ''
    if (password === '') { return }
    secrets.set(MQTT_SECRET, password)
    if (this.elPassword._component !== undefined) { this.elPassword._component.value = '' }
  }

  removeClicked () { secrets.remove(MQTT_SECRET) }

  mqttChangedDispatched ({kind}) { if (kind === 'state') { this.#state() } }

  secretChangedDispatched ({name}) { if (name === MQTT_SECRET) { this.#state() } }

  #state () {
    this.elState.textContent = STATES[mqtt.status] ?? mqtt.status
    const password = secrets.get(MQTT_SECRET)
    this.elSaved.textContent = password === null ? 'Aucun mot de passe enregistré.' : 'Mot de passe enregistré.'
    this.elRemove.toggleAttribute('disabled', password === null)
  }
}
WComponent.define('view-mqtt-settings', ViewMqttSettings)

// ////////////////////////////////////////////
// Les abonnements
// ////////////////////////////////////////////

css(`
view-mqtt-subscriptions { display: grid; gap: var(--spacing-1); min-width: 20rem; max-width: 32rem; padding: var(--spacing-1); }
view-mqtt-subscriptions .vmq-all { display: flex; gap: var(--spacing-2); flex-wrap: wrap; }
view-mqtt-subscriptions .vmq-group { font-weight: 600; margin-top: var(--spacing-1); }
view-mqtt-subscriptions .vmq-line { display: flex; align-items: center; gap: var(--spacing-1); padding-left: var(--spacing-4); }
view-mqtt-subscriptions .vmq-line > rc-checkbox { flex: 1; min-width: 0; overflow-wrap: anywhere; }
view-mqtt-subscriptions .vmq-topic { color: var(--rc-text-muted); }
view-mqtt-subscriptions .vmq-add { display: grid; gap: var(--spacing-1); border-top: 1px solid var(--rc-border);
  padding-top: var(--spacing-2); margin-top: var(--spacing-1); }
view-mqtt-subscriptions .vmq-error { color: var(--rc-danger); }
view-mqtt-subscriptions .vmq-warning { color: var(--rc-warning); }
view-mqtt-subscriptions .vmq-empty { color: var(--rc-text-muted); }
`, {name: 'view-mqtt-subscriptions'})

/**
 * Les abonnements de la brique MQTT, dans le bandeau de la vue (action `mqttSubscriptions`) : les boutons « Décocher
 * tous les groupes » (l'écoute est arrêtée) et « Cocher tous les groupes » ; chaque groupe avec sa case (tous ses
 * abonnements), chaque abonnement avec sa case et son bouton de suppression ; la saisie d'un abonnement (topic, libellé,
 * groupe : un groupe existant, proposé, ou nouveau). Le topic est vérifié à la saisie ; un topic très large
 * (`#`, `zigbee2mqtt/#`) est signalé.
 *
 * @item {inout} mqtt-subscriptions - Les abonnements.
 * @listens {{value: string}} mqttGroupsAll - Tous les abonnements actifs (`yes`) ou inactifs (`no`).
 * @listens {{group: string, value: string}} mqttGroupToggle - Les abonnements d'un groupe actifs ou non.
 * @listens {{index: number, value: string}} mqttSubscriptionToggle - Un abonnement actif ou non.
 * @listens {{index: number}} mqttSubscriptionDelete - Un abonnement supprimé.
 */
export class ViewMqttSubscriptions extends WComponent {
  static #count = 0

  attach () {
    this.innerHTML(/* html */ `
      <div class="vmq-all">
        <rc-text-button link data-event="mqttGroupsAll" data-param='{"value":"no"}'>Décocher tous les groupes</rc-text-button>
        <rc-text-button link data-event="mqttGroupsAll" data-param='{"value":"yes"}'>Cocher tous les groupes</rc-text-button>
      </div>
      <div class="vmq-list"></div>
      <div class="vmq-add">
        <rc-input name="topic" label="Topic" placeholder="Topic (ex. zigbee2mqtt/Salon thermomètre)"></rc-input>
        <rc-input name="label" label="Libellé" placeholder="Libellé (facultatif)"></rc-input>
        <rc-input name="group" label="Groupe" placeholder="Groupe (facultatif, existant ou nouveau)"></rc-input>
        <datalist></datalist>
        <div class="vmq-message"></div>
        <div><rc-text-button name="add">Ajouter</rc-text-button></div>
      </div>`)
    this.elList = this.element.querySelector('.vmq-list')
    this.elGroups = this.element.querySelector('datalist')
    this.elMessage = this.element.querySelector('.vmq-message')
    this.fields = Object.fromEntries(['topic', 'label', 'group'].map(name => [name, this.element.querySelector(`rc-input[name="${name}"]`)]))
    this.subscriptions = []
    this.listId = `vmq-groups-${ViewMqttSubscriptions.#count++}` // les groupes proposés à la saisie
    this.elGroups.id = this.listId
    this.observeDom(this.element.querySelector('[name="add"]'), 'click', 'addClicked')
    this.observeDom(this.fields.topic, 'input', 'topicTyped')
    this.observeDom(this.element.querySelector('.vmq-add'), 'keydown', 'addKey')
    this.listen(['mqttGroupsAll', 'mqttGroupToggle', 'mqttSubscriptionToggle', 'mqttSubscriptionDelete'])
    this.observeItems([MQTT_SUBSCRIPTIONS_ITEM])
  }

  itemsChanged (items) {
    this.subscriptions = parseSubscriptions(items[MQTT_SUBSCRIPTIONS_ITEM])
    this.#render()
  }

  mqttGroupsAllDispatched ({value}) { this.#save(this.subscriptions.map(s => ({...s, active: value === 'yes'}))) }

  mqttGroupToggleDispatched ({group, value}) {
    this.#save(this.subscriptions.map(s => ((s.group || NO_GROUP) === group ? {...s, active: value === 'yes'} : s)))
  }

  mqttSubscriptionToggleDispatched ({index, value}) {
    this.#save(this.subscriptions.map((s, i) => (i === index ? {...s, active: value === 'yes'} : s)))
  }

  mqttSubscriptionDeleteDispatched ({index}) { this.#save(this.subscriptions.filter((s, i) => i !== index)) }

  addKey (e) { if (e.key === 'Enter') { this.addClicked() } }

  // le topic tapé : vérifié à chaque frappe (l'ajout seul dit l'erreur d'un champ vide)
  topicTyped () {
    const added = this.#typed()
    this.#message(added.topic === '' ? '' : subscriptionError(this.subscriptions, added), added.topic)
  }

  addClicked () {
    const added = this.#typed()
    const error = subscriptionError(this.subscriptions, added)
    this.#message(error, added.topic)
    if (error !== '') { return }
    // à la fin de son groupe, s'il existe ; sinon à la fin
    const group = added.group || NO_GROUP
    const last = this.subscriptions.findLastIndex(s => (s.group || NO_GROUP) === group)
    const list = [...this.subscriptions]
    list.splice(last === -1 ? list.length : last + 1, 0, {active: true, ...added})
    this.#save(list)
    for (const field of [this.fields.topic, this.fields.label]) {
      if (field._component !== undefined) { field._component.value = '' }
    }
    this.#message('', '')
  }

  #typed () {
    const value = name => String(this.fields[name]._component?.value ?? '').trim()
    return {topic: value('topic'), label: value('label'), group: value('group') === NO_GROUP ? '' : value('group')}
  }

  #message (error, topic) {
    if (error !== '') {
      this.elMessage.className = 'vmq-message vmq-error'
      this.elMessage.textContent = error
    } else if (isWideFilter(topic)) {
      this.elMessage.className = 'vmq-message vmq-warning'
      this.elMessage.textContent = 'Abonnement très large : beaucoup de messages.'
    } else {
      this.elMessage.className = 'vmq-message'
      this.elMessage.textContent = ''
    }
  }

  #save (subscriptions) { this.setItem(MQTT_SUBSCRIPTIONS_ITEM, formatSubscriptions(subscriptions)) }

  #render () {
    const groups = subscriptionGroups(this.subscriptions)
    this.fields.group._component?.elField?.setAttribute('list', this.listId)
    this.elGroups.innerHTML = groups.map(group => `<option value="${escapeHtml(group)}"></option>`).join('')
    if (this.subscriptions.length === 0) {
      this.elList.innerHTML = '<div class="vmq-empty">Aucun abonnement.</div>'
      return
    }
    const param = value => escapeHtml(JSON.stringify(value))
    this.elList.innerHTML = groups.map(group => {
      const members = this.subscriptions.map((s, index) => ({...s, index})).filter(s => (s.group || NO_GROUP) === group)
      const all = members.every(s => s.active)
      return `<rc-checkbox class="vmq-group"${all ? ' checked' : ''} data-event="mqttGroupToggle" data-param="${param({group})}">` +
        `${escapeHtml(group)}</rc-checkbox>` + members.map(s => `<div class="vmq-line">` +
          `<rc-checkbox${s.active ? ' checked' : ''} data-event="mqttSubscriptionToggle" data-param="${param({index: s.index})}">` +
          (s.label === '' ? escapeHtml(s.topic) : `${escapeHtml(s.label)} <span class="vmq-topic">${escapeHtml(s.topic)}</span>`) +
          `</rc-checkbox><rc-icon-button flat icon="trash" size="20" title="Supprimer l'abonnement" ` +
          `data-event="mqttSubscriptionDelete" data-param="${param({index: s.index})}"></rc-icon-button></div>`).join('')
    }).join('')
  }
}
WComponent.define('view-mqtt-subscriptions', ViewMqttSubscriptions)
