import {WComponent, css, escapeHtml, logRequest, maskSecrets, secrets} from 'ricochet/ricochet.mjs'
import '/components/view-components/view-shared.mjs'

// Le composant est né de cette vidéo : https://www.youtube.com/watch?v=VZOBKI1D4qM
// Les données viennent de l'API du World Air Quality Index Project (https://aqicn.org/), avec la clé de l'utilisateur.

const SECRET = 'aqicn' // le nom de la clé dans le magasin des secrets de Ricochet
const LOCATION_ITEM = 'geo-location-value' // le lieu cherché : 'here', 'city:<nom>' ou 'latlon:<lat> <lon>'
const TOKEN_URL = 'https://aqicn.org/data-platform/token/'
const API_URL = 'https://api.waqi.info/feed'

// l'échelle de l'indice de qualité de l'air (norme US EPA) : les couleurs sont celles de la norme (valeurs RVB du
// « Technical Assistance Document for the Reporting of Daily Air Quality » de l'EPA, 2018), à ne pas changer ;
// 'text' : la couleur du texte posé sur cette couleur
const AQI_SCALE = [
  {max: 50, color: '#00e400', text: 'black', icon: 'smile', status: 'Bon'},
  {max: 100, color: '#ffff00', text: 'black', icon: 'meh', status: 'Modéré'},
  {max: 150, color: '#ff7e00', text: 'black', icon: 'frown', status: 'Mauvais pour les personnes sensibles'},
  {max: 200, color: '#ff0000', text: 'white', icon: 'nervous', status: 'Mauvais'},
  {max: 300, color: '#8f3f97', text: 'white', icon: 'surgicalmask', status: 'Très mauvais'},
  {max: 500, color: '#7e0023', text: 'white', icon: 'pirat', status: 'Dangereux'}
]
const AQI_MAX = 500

// les mesures détaillées d'une station (champ 'iaqi') : les polluants (indices sur l'échelle ci-dessus) et la météo
const POLLUTANTS = {pm25: 'PM2,5', pm10: 'PM10', o3: 'Ozone (O₃)', no2: 'Dioxyde d\'azote (NO₂)', so2: 'Dioxyde de soufre (SO₂)', co: 'Monoxyde de carbone (CO)'}
const WEATHER = {t: ['Température', '°C'], h: ['Humidité', '%'], p: ['Pression', 'hPa'], w: ['Vent', 'm/s'], wg: ['Rafales', 'm/s'], dew: ['Point de rosée', '°C']}

/** Le niveau de l'échelle d'un indice. */
const levelOf = index => AQI_SCALE.find(level => index <= level.max) ?? AQI_SCALE.at(-1)

// un lieu tapé par l'utilisateur : deux nombres (latitude, longitude) ou un nom de ville
const parseLocation = text => {
  const value = text.trim()
  if (value === '') { return null }
  const match = /^(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)$/.exec(value)
  if (match !== null) {
    const [lat, lon] = [match[1], match[2]].map(n => Number(n.replace(',', '.')))
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) { return `latlon:${lat} ${lon}` }
  }
  return `city:${value}`
}

// le texte du champ de recherche pour un lieu mémorisé
const locationText = location => location.startsWith('city:')
  ? location.slice(5)
  : location.startsWith('latlon:') ? location.slice(7).replace(' ', ', ') : ''

// le chemin de l'API pour un lieu mémorisé
const feedOf = location => location === 'here'
  ? 'here'
  : location.startsWith('city:')
    ? encodeURIComponent(location.slice(5))
    : location.startsWith('latlon:') ? `geo:${location.slice(7).replace(' ', ';')}` : null

css(`
view-meteo .meteo-body { padding: 1rem; display: grid; gap: 1rem; max-width: 44rem; margin: 0 auto; }
view-meteo [name="content"] { display: grid; gap: 1rem; }
view-meteo .meteo-search { display: flex; gap: .5rem; align-items: center; }
view-meteo .meteo-search > rc-input { flex: 1 1 auto; min-width: 0; }
view-meteo .meteo-message { padding: .75rem 1rem; border-radius: .5rem; background: var(--rc-surface-raised); }
view-meteo .meteo-message[state="error"] { background: var(--rc-danger-surface); color: var(--rc-text-strong); }
view-meteo .meteo-aqi {
  display: flex; gap: 1rem; align-items: center; padding: 1rem; border-radius: .5rem;
  background: color-mix(in oklch, var(--meteo-color) 30%, var(--rc-surface-raised));
}
view-meteo .meteo-badge {
  flex: none; display: grid; justify-items: center; gap: .1rem; min-width: 5.5rem; padding: .5rem .75rem;
  border-radius: .5rem; background: var(--meteo-color); color: var(--meteo-text);
}
view-meteo .meteo-index { font-size: 2rem; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }
view-meteo .meteo-status { font-size: 1.15rem; font-weight: 600; color: var(--rc-text-strong); }
view-meteo .meteo-station { color: var(--rc-text); }
view-meteo .meteo-station a, view-meteo .meteo-credit a { color: var(--rc-link); }
view-meteo .meteo-detail { color: var(--rc-text-muted); font-size: .9em; }
view-meteo .meteo-scale { position: relative; padding-top: 1.6rem; }
view-meteo .meteo-bar { display: flex; height: .75rem; border-radius: .375rem; overflow: hidden; }
view-meteo .meteo-bar > span { flex: 1 1 0; }
view-meteo .meteo-bar > span + span { border-left: 2px solid var(--rc-surface); }
view-meteo .meteo-pointer { position: absolute; top: 0; transform: translateX(-50%); color: var(--rc-text-strong); }
view-meteo .meteo-ticks { position: relative; height: 1.2em; font-size: .8em; color: var(--rc-text-muted); }
view-meteo .meteo-ticks > span { position: absolute; top: .2em; transform: translateX(-50%); }
view-meteo .meteo-ticks > span:first-child { transform: none; }
view-meteo .meteo-ticks > span:last-child { transform: translateX(-100%); }
view-meteo .meteo-tables { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); align-items: start; }
view-meteo .meteo-dot { display: inline-block; width: .7em; height: .7em; border-radius: 50%; margin-right: .4em; vertical-align: baseline; }
view-meteo .meteo-credit { font-size: .8em; color: var(--rc-text-muted); }
`, {name: 'view-meteo'})

/**
 * La vue « Météo » (brique `met`) : la qualité de l'air mesurée par la station la plus proche d'un lieu, d'après le
 * World Air Quality Index Project (aqicn.org).
 *
 * Le lieu se tape dans le champ de recherche : un nom de ville (`Paris`, `Lyon`) ou une latitude et une longitude
 * (`48.85, 2.35`) ; l'action « position » le déduit de l'adresse IP. Il est gardé dans l'item `geo-location-value`
 * (`here`, `city:<nom>`, `latlon:<lat> <lon>`) et les mesures sont demandées à chaque affichage de la vue, puis par
 * l'action « rafraîchir ».
 *
 * La vue affiche l'indice (norme US EPA, de 0 à 500) sur la couleur de son niveau, le niveau, la station et l'heure de
 * la mesure, l'échelle avec un repère, puis le détail des polluants (indices) et de la météo de la station.
 *
 * Le service demande une clé personnelle : elle est dans le magasin des secrets de Ricochet (nom `aqicn`), jamais
 * dans le code ni dans les items de configuration. Sans clé, ou avec une clé refusée, la vue affiche la procédure pour
 * l'obtenir et le champ pour la donner (`<view-meteo-key>`), aussi accessible par l'action « clé ».
 *
 * ```html
 * <view-meteo></view-meteo>
 * ```
 *
 * @item {in,out} geo-location-value - Le lieu cherché.
 * @listens viewMeteoSearch - `Enter` ou clic sur la loupe : le lieu tapé.
 * @listens viewMeteoHere - Le lieu déduit de l'adresse IP.
 * @listens viewMeteoRefresh - Redemande les mesures.
 * @listens secretChanged - La clé est donnée ou retirée.
 */
export class ViewMeteo extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="met" label="Qualité de l'air" actions="meteoHere meteoStations meteoKey meteoRefresh"></view-title>
        <div class="meteo-body">
          <div class="meteo-search">
            <rc-input type="search" commit="enter" data-event="viewMeteoSearch" label="Lieu"
              placeholder="Ville, ou latitude, longitude"></rc-input>
            <rc-icon-button icon="search" title="Chercher" data-event="viewMeteoSearch"></rc-icon-button>
          </div>
          <div name="content"></div>
          <div class="meteo-credit">Données fournies par le
            <a href="https://aqicn.org/" target="_blank" rel="noopener">World Air Quality Index Project</a><span name="attributions"></span>.</div>
        </div>
      </div>`)
    this.elInput = this.element.querySelector('rc-input')
    this.elContent = this.element.querySelector('[name="content"]')
    this.elAttributions = this.element.querySelector('[name="attributions"]')
    this.location = null
    this.request = 0 // numéro de la dernière demande : une réponse plus ancienne est ignorée
    this.listen(['viewMeteoSearch', 'viewMeteoHere', 'viewMeteoRefresh', 'secretChanged'])
    this.observeItems([LOCATION_ITEM])
  }

  itemsChanged (items) {
    const location = items[LOCATION_ITEM] ?? ''
    if (location === this.location) { return }
    this.location = location
    this.elInput.setAttribute('value', locationText(location))
    this.refresh()
  }

  viewMeteoSearchDispatched ({value} = {}) {
    const location = parseLocation(value ?? this.elInput._component?.value ?? '')
    if (location === null) { return }
    if (location === this.location) { this.refresh() } else { this.setItem(LOCATION_ITEM, location) }
  }

  viewMeteoHereDispatched () {
    if (this.location === 'here') { this.refresh() } else { this.setItem(LOCATION_ITEM, 'here') }
  }

  viewMeteoRefreshDispatched () { this.refresh() }

  secretChangedDispatched ({name}) { if (name === SECRET) { this.refresh() } }

  /** Demande les mesures du lieu, ou affiche ce qui manque (clé, lieu). */
  refresh () {
    const request = ++this.request
    const token = secrets.get(SECRET)
    if (token === null) {
      this.#show(this.#keyMessage('Le service de qualité de l\'air demande une clé d\'accès personnelle et gratuite.'))
      return
    }
    const feed = feedOf(this.location ?? '')
    if (feed === null) {
      this.#show('<div class="meteo-message">Tapez une ville, ou une latitude et une longitude, ou utilisez la position déduite de l\'adresse IP.</div>')
      return
    }
    this.#show('<div class="meteo-message">Chargement…</div>', false)
    const url = `${API_URL}/${feed}/?token=${encodeURIComponent(token)}`
    const begin = Date.now()
    const done = (status, text) => {
      logRequest({source: 'api', url, status, duration: Date.now() - begin, body: ''}) // la clé est masquée
      if (request !== this.request || !this.element?.isConnected) { return } // une réponse dépassée
      this.#answer(status, text)
    }
    fetch(url).then(response => response.text().then(text => done(response.status, text)))
      .catch(error => {
        console.warn('ViewMeteo : requête impossible', error, maskSecrets(url))
        done('error', '')
      })
  }

  // la réponse de l'API
  #answer (status, text) {
    let json = null
    try { json = status === 200 ? JSON.parse(text) : null } catch { json = null }
    if (json === null) {
      this.#show(this.#error(`Le service ne répond pas (${escapeHtml(String(status))}).`))
    } else if (json.status !== 'ok') {
      const reason = String(json.data ?? '')
      if (/invalid key/i.test(reason)) {
        this.#show(this.#keyMessage('La clé d\'accès est refusée par le service.', true))
      } else if (/unknown station/i.test(reason)) {
        this.#show(this.#error('Aucune station trouvée pour ce lieu : essayez un autre nom, ou la liste des stations.'))
      } else {
        this.#show(this.#error(`Erreur du service : ${escapeHtml(reason)}`))
      }
    } else if (typeof json.data?.aqi !== 'number') {
      this.#show(this.#error('La station ne donne pas d\'indice en ce moment.'), true, json.data)
    } else {
      this.#show(this.#measure(json.data), true, json.data)
    }
  }

  #show (html, final = true, data = null) {
    this.elContent.innerHTML = html
    if (!final) { return }
    const attributions = (data?.attributions ?? []).filter(a => typeof a.url === 'string' && /^https?:/.test(a.url))
    this.elAttributions.innerHTML = attributions.length === 0
      ? ''
      : ', avec ' + attributions.map(a =>
      `<a href="${escapeHtml(a.url)}" target="_blank" rel="noopener">${escapeHtml(a.name ?? a.url)}</a>`).join(', ')
  }

  #error (text) { return `<div class="meteo-message" state="error">${text}</div>` }

  #keyMessage (text, refused = false) {
    return `<div class="meteo-message"${refused ? ' state="error"' : ''}>${escapeHtml(text)}</div>
      <div class="meteo-message"><view-meteo-key></view-meteo-key></div>`
  }

  // les mesures d'une station
  #measure (data) {
    const index = data.aqi
    const level = levelOf(index)
    const city = data.city ?? {}
    const name = escapeHtml(city.name ?? 'Station inconnue')
    const station = typeof city.url === 'string' && /^https?:/.test(city.url)
      ? `<a href="${escapeHtml(city.url)}" target="_blank" rel="noopener">${name}</a>`
      : name
    const geo = Array.isArray(city.geo) ? ` · ${city.geo.map(n => Number(n).toFixed(3)).join(', ')}` : ''
    const time = data.time?.iso ? new Date(data.time.iso) : null
    const when = time !== null && !Number.isNaN(time.getTime())
      ? `Mesure du ${time.toLocaleString('fr-FR', {day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'})}`
      : ''
    const main = POLLUTANTS[data.dominentpol] ? `polluant principal : ${POLLUTANTS[data.dominentpol]}` : ''
    const detail = [when, main].filter(t => t !== '').join(' · ')
    const position = Math.min(index, AQI_MAX) / AQI_MAX * 100
    return /* html */ `
      <section class="meteo-aqi" style="--meteo-color: ${level.color}; --meteo-text: ${level.text}">
        <div class="meteo-badge" title="Indice de qualité de l'air (US EPA)">
          <rc-icon icon="${level.icon}" size="32"></rc-icon><span class="meteo-index">${index}</span>
        </div>
        <div>
          <div class="meteo-status">${escapeHtml(level.status)}</div>
          <div class="meteo-station">${station}<span class="meteo-detail">${geo}</span></div>
          <div class="meteo-detail">${escapeHtml(detail)}</div>
        </div>
      </section>
      <div class="meteo-scale" aria-hidden="true">
        <rc-icon class="meteo-pointer" icon="mapmarkeralt" size="22" style="left: ${position}%"></rc-icon>
        <div class="meteo-bar">${AQI_SCALE.map((l, i) => `<span style="background: ${l.color}; flex-grow: ${
          (l.max - (i === 0 ? 0 : AQI_SCALE[i - 1].max)) / 50}"></span>`).join('')}</div>
        <div class="meteo-ticks"><span style="left: 0">0</span>${AQI_SCALE.map(l =>
          `<span style="left: ${l.max / AQI_MAX * 100}%">${l.max}</span>`).join('')}</div>
      </div>
      <div class="meteo-tables">${this.#pollutants(data.iaqi ?? {})}${this.#weather(data.iaqi ?? {})}</div>`
  }

  #pollutants (iaqi) {
    const rows = Object.entries(POLLUTANTS).filter(([key]) => typeof iaqi[key]?.v === 'number').map(([key, label]) => {
      const value = iaqi[key].v
      return `<tr><td><span class="meteo-dot" style="background: ${levelOf(value).color}"></span>${escapeHtml(label)}</td>` +
        `<td class="rc-num">${Math.round(value)}</td></tr>`
    })
    return rows.length === 0
      ? ''
      : `<table class="rc-table rc-table-striped">
      <thead><tr><th>Polluant</th><th class="rc-right">Indice</th></tr></thead><tbody>${rows.join('')}</tbody></table>`
  }

  #weather (iaqi) {
    const rows = Object.entries(WEATHER).filter(([key]) => typeof iaqi[key]?.v === 'number').map(([key, [label, unit]]) =>
      `<tr><td>${escapeHtml(label)}</td><td class="rc-num">${Math.round(iaqi[key].v * 10) / 10} ${unit}</td></tr>`)
    return rows.length === 0
      ? ''
      : `<table class="rc-table rc-table-striped">
      <thead><tr><th>Météo de la station</th><th class="rc-right">Valeur</th></tr></thead><tbody>${rows.join('')}</tbody></table>`
  }
}
WComponent.define('view-meteo', ViewMeteo)

css(`
view-meteo-key { display: grid; gap: .6rem; max-width: 28rem; }
view-meteo-key ol { margin: 0; padding-left: 1.4em; list-style: decimal; }
view-meteo-key a { color: var(--rc-link); }
view-meteo-key .meteo-key-field { display: flex; gap: .5rem; align-items: center; }
view-meteo-key .meteo-key-field > rc-input { flex: 1 1 auto; min-width: 0; }
view-meteo-key .meteo-key-state { display: flex; gap: .5rem; align-items: center; justify-content: space-between; }
view-meteo-key .meteo-key-note { font-size: .85em; color: var(--rc-text-muted); }
`, {name: 'view-meteo-key'})

/**
 * La clé d'accès au service de qualité de l'air : la procédure pour l'obtenir (lien vers aqicn.org dans un nouvel
 * onglet), le champ pour la donner, l'état (clé enregistrée ou non) et sa suppression. Affiché dans la vue quand la clé
 * manque, et dans le menu de l'action « clé » de l'en-tête.
 *
 * La clé est gardée par le magasin des secrets de Ricochet (nom `aqicn`) : dans ce navigateur, sur cet ordinateur
 * seulement ; elle est à donner de nouveau dans un autre navigateur ou sur un autre ordinateur. Elle n'est jamais
 * affichée en entier (seulement ses 4 derniers caractères).
 *
 * ```html
 * <view-meteo-key></view-meteo-key>
 * ```
 *
 * La clé tapée ne passe pas par le bus (le journal des événements la montrerait) : `Entrée` dans le champ et le
 * bouton « Enregistrer » sont des événements du DOM, traités par le composant lui-même.
 *
 * @listens viewMeteoKeyRemove - Clic sur « Supprimer la clé ».
 * @listens secretChanged - L'état affiché suit la clé.
 * @fires dropdownClose - La clé est enregistrée : le menu se ferme.
 */
export class ViewMeteoKey extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <ol>
        <li>Ouvrir la <a href="${TOKEN_URL}" target="_blank" rel="noopener">page de demande de clé</a> d'aqicn.org et y
          donner une adresse e-mail.</li>
        <li>Confirmer l'adresse : la clé (token) arrive par e-mail.</li>
        <li>La coller ci-dessous, puis <kbd>Entrée</kbd>.</li>
      </ol>
      <div class="meteo-key-field">
        <rc-input type="password" label="Clé d'accès" placeholder="Clé d'accès (token)"></rc-input>
        <rc-text-button name="save">Enregistrer</rc-text-button>
      </div>
      <div class="meteo-key-state">
        <span name="state"></span>
        <rc-text-button link data-event="viewMeteoKeyRemove" name="remove">Supprimer la clé</rc-text-button>
      </div>
      <div class="meteo-key-note">La clé est gardée dans ce navigateur, sur cet ordinateur seulement : elle est à donner
        de nouveau dans un autre navigateur ou sur un autre ordinateur.</div>`)
    this.elInput = this.element.querySelector('rc-input')
    this.elState = this.element.querySelector('[name="state"]')
    this.elRemove = this.element.querySelector('[name="remove"]')
    this.observeDom(this.elInput, 'keydown', 'keyTyped')
    this.observeDom(this.element.querySelector('[name="save"]'), 'click', 'saveClicked')
    this.listen(['viewMeteoKeyRemove', 'secretChanged'])
    this.#state()
  }

  keyTyped (e) { if (e.key === 'Enter') { this.saveClicked() } }

  // enregistre la clé tapée
  saveClicked () {
    const token = (this.elInput._component?.value ?? '').trim()
    if (token === '') { return }
    secrets.set(SECRET, token)
    if (this.elInput._component !== undefined) { this.elInput._component.value = '' }
    this.emit('dropdownClose', {})
  }

  viewMeteoKeyRemoveDispatched () { secrets.remove(SECRET) }

  secretChangedDispatched ({name}) { if (name === SECRET) { this.#state() } }

  #state () {
    const token = secrets.get(SECRET)
    this.elState.textContent = token === null ? 'Aucune clé enregistrée.' : `Clé enregistrée : ••••${token.slice(-4)}`
    if (token === null) { this.elRemove.setAttribute('disabled', '') } else { this.elRemove.removeAttribute('disabled') }
  }
}
WComponent.define('view-meteo-key', ViewMeteoKey)
