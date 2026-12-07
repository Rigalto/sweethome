# com-home-assistant

Module `com-home-assistant` · groupe `com-components` · source [`components/com-components/com-home-assistant.mjs`](../../components/com-components/com-home-assistant.mjs)

Les valeurs de Home Assistant montrées par SweetHome : les grandeurs (température, batterie, état…), la grandeur que
donne chaque entité, et le texte d'une valeur avec sa tonalité. SweetHome conçoit et entretient la domotique, Home
Assistant la pilote et la surveille : les valeurs sont seulement lues.

- **Liaison** (`startHomeAssistant`, appelé par les vues de la Domotique) : l'adaptateur de Ricochet
  (`HomeAssistant`) est créé dès que l'adresse de Home Assistant (item `home-assistant-url`) et le jeton longue
  durée (secret `home-assistant`, gardé dans ce navigateur) sont connus, et refait quand l'un d'eux change.
  L'adresse s'écrit simplement (`192.168.1.20`, `homeassistant.local:8123`) : `haSocketUrl` en fait l'adresse de
  l'API WebSocket.
- **États** : un état de Home Assistant est un objet `{entity_id, state, attributes}` ; `state` est toujours un
  texte (`'21.5'`, `'on'`, `'unavailable'`), l'unité est dans `attributes.unit_of_measurement` et la nature de la
  mesure dans `attributes.device_class`. Ils viennent de la source : l'adaptateur, ou des états d'exemple
  (`setHaStates`, `setHaSource` : les tests). Chaque changement (états, registres, liaison) émet `haStatesChanged`.
- **Rapprochement** (`haDeviceOf`, `deviceEntitiesOf`) : l'appareil de Home Assistant d'une fiche de dispositif est
  trouvé par son adresse MAC/IEEE (champ `mac`), sinon par son nom dans Home Assistant (champ `haDevice`) ; ses
  entités sont celles du registre de Home Assistant, non désactivées. Aucun des deux : « non relié ».
- **Grandeurs** (`HA_QUANTITIES`) : chacune dit quelles entités la donnent (le domaine, `sensor`, `switch`…, et la
  `device_class`), où lire la valeur (l'état, ou un attribut), avec combien de décimales, son unité si Home
  Assistant n'en donne pas, ses valeurs nommées (`on` : Marche) et ses seuils. Un dispositif a autant de valeurs que
  ses entités donnent de grandeurs : une prise connectée donne son État et sa Puissance, un capteur sa Température,
  son Humidité et sa Batterie, une prise sans pile pas de Batterie.
- **Texte et tonalité** (`haText`) : le nombre en français avec son unité (`21,5 °C`), ou la valeur nommée
  (`Marche`) ; la tonalité vient du premier seuil qui s'applique (`danger`, `warning`, `info`, `success`, `muted` :
  celles de Ricochet). `unavailable` : « indisponible », `unknown` : « ? », grisés. Le texte et la tonalité sont
  séparés : le plan en fait un texte SVG, la fiche un texte HTML.
- **Adresse** : chaque valeur a son adresse `ha/<entité>/<state ou attribut>`, écrite en `data-field` sur le texte
  qui la montre : l'élément à réécrire quand la valeur change.

```javascript
setHaStates([{entity_id: 'sensor.salon_temperature', state: '21.46', attributes: {device_class: 'temperature', unit_of_measurement: '°C'}}])
deviceValues(['sensor.salon_temperature'])
// [{key: 'temperature', entity: 'sensor.salon_temperature', field: 'ha/sensor.salon_temperature/state', text: '21,5 °C', tone: ''}]
```

- **Fiche** : la section « Home Assistant » de la fiche d'un dispositif (`haCardSection` : l'appareil, son fabricant
  et son modèle, ses entités) ; ses valeurs, dans une vue sous la fiche (`haValuesHtml` : les grandeurs formatées et
  colorées, puis les autres entités telles quelles).
- **Réglages** (`com-home-assistant-settings`) : l'état de la liaison, l'adresse du boîtier et le jeton.

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `haStatesChanged` | sortie | `{}` | Les états, les registres ou la liaison ont changé. |

## Exports

| Nom | Type | Description |
| --- | --- | --- |
| `HA_QUANTITIES` | const | Les grandeurs, dans l'ordre où elles sont écrites à côté d'un dispositif. Pour chacune : `key`, `label` (le menu), `domains` et `classes` (les entités qui la donnent : leur domaine, et leur `device_class` si la liste est donnée ; `suffix` : la fin de l'identifiant, pour une entité sans `device_class`), `attribute` (la valeur est cet attribut, sinon l'état), `decimals`, `unit` (si Home Assistant n'en donne pas), `values` (les valeurs nommées : texte et tonalité), `levels` (les seuils, le premier qui s'applique : `below` ou `above`, et la tonalité). |
| `HA_URL_ITEM` | const | L'item de l'adresse de Home Assistant, le nom du secret de son jeton, les tables des dispositifs (`com-param-brick`). |
| `HA_SECRET` | const |  |
| `haSocketUrl` | function | L'adresse de l'API WebSocket de Home Assistant, d'après ce qu'a tapé l'utilisateur : une adresse IP ou un nom (le port 8123 par défaut), ou une adresse complète (`http://…` devient `ws://…`, `https://…` devient `wss://…`). |
| `startHomeAssistant` | function | Ouvre la liaison avec Home Assistant, si son adresse et son jeton sont connus (une fois ; sans effet ensuite). |
| `setHaStates` | function | Remplace la source par des états d'exemple (sans registre), puis émet `haStatesChanged`. |
| `setHaSource` | function | Remplace la source (les tests : un faux adaptateur), puis émet `haStatesChanged`. |
| `haStates` | function | Les états connus. |
| `haStatus` | function | L'état de la liaison : `unset` (adresse ou jeton absent), `disconnected`, `connecting`, `connected`, `unauthorized` (jeton refusé) ; `example` : des états d'exemple. |
| `haDeviceOf` | function | L'appareil de Home Assistant d'une fiche de dispositif : par son adresse MAC/IEEE, sinon par son nom. |
| `deviceEntitiesOf` | function | Les entités de l'appareil d'une fiche de dispositif (`haDeviceOf`) ; aucune s'il n'est pas relié. |
| `entityQuantities` | function | Les grandeurs que donne une entité : souvent une, deux pour un volet (État et Position) ou un thermostat (État et Consigne), aucune pour une entité que SweetHome ne montre pas (une mise à jour, un bouton…). |
| `haText` | function | Le texte d'une valeur et sa tonalité. |
| `deviceValues` | function | Les valeurs des entités d'un dispositif, dans l'ordre des grandeurs (puis des entités) ; `keys` : seulement ces grandeurs. Une entité inconnue (pas d'état) ne donne rien. |
| `haCardSection` | function | La section « Home Assistant » de la fiche d'un dispositif (HTML), ce qui ne change pas : l'appareil relié, son fabricant et son modèle, ses entités (identifiant, et nom dans Home Assistant) ; ou l'état de la liaison, ou « non relié ». |
| `haValuesHtml` | function | Les valeurs d'un dispositif (HTML), ce qui change : ses grandeurs, formatées et colorées selon leur tonalité, avec leur adresse (`data-field`), puis ses autres entités telles quelles (valeur et unité) ; ou l'état de la liaison, ou « non relié ». |

## Détails

### HA_QUANTITIES

Les grandeurs, dans l'ordre où elles sont écrites à côté d'un dispositif. Pour chacune : `key`, `label` (le menu),
`domains` et `classes` (les entités qui la donnent : leur domaine, et leur `device_class` si la liste est donnée ;
`suffix` : la fin de l'identifiant, pour une entité sans `device_class`), `attribute` (la valeur est cet attribut,
sinon l'état), `decimals`, `unit` (si Home Assistant n'en donne pas), `values` (les valeurs nommées : texte et
tonalité), `levels` (les seuils, le premier qui s'applique : `below` ou `above`, et la tonalité).

Les seuils de la température sont ceux de l'intérieur, pour tous les capteurs.

### haSocketUrl()

L'adresse de l'API WebSocket de Home Assistant, d'après ce qu'a tapé l'utilisateur : une adresse IP ou un nom (le
port 8123 par défaut), ou une adresse complète (`http://…` devient `ws://…`, `https://…` devient `wss://…`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `text` | string | L'adresse tapée. |

**Renvoie** `string` L'adresse de l'API ; `''` si rien n'est tapé.

### setHaStates()

Remplace la source par des états d'exemple (sans registre), puis émet `haStatesChanged`.

| Paramètre | Type | Description |
| --- | --- | --- |
| `list` | object[] | Les états de Home Assistant (`{entity_id, state, attributes}`). |

### setHaSource()

Remplace la source (les tests : un faux adaptateur), puis émet `haStatesChanged`.

| Paramètre | Type |
| --- | --- |
| `next` | {status: string, states: Map, deviceByAddress: Function, deviceByName: Function, deviceEntities: Function} |

### haStates()

Les états connus.

**Renvoie** `Map<string, object>` L'état de chaque entité, par identifiant.

### haStatus()

L'état de la liaison : `unset` (adresse ou jeton absent), `disconnected`, `connecting`, `connected`,
`unauthorized` (jeton refusé) ; `example` : des états d'exemple.

**Renvoie** `string` 

### haDeviceOf()

L'appareil de Home Assistant d'une fiche de dispositif : par son adresse MAC/IEEE, sinon par son nom.

| Paramètre | Type | Description |
| --- | --- | --- |
| `row` | object | La fiche (`mac`, `haDevice`). |

**Renvoie** `object|undefined` L'appareil du registre.

### deviceEntitiesOf()

Les entités de l'appareil d'une fiche de dispositif (`haDeviceOf`) ; aucune s'il n'est pas relié.

| Paramètre | Type | Description |
| --- | --- | --- |
| `row` | object | La fiche. |

**Renvoie** `string[]` Les identifiants des entités.

### entityQuantities()

Les grandeurs que donne une entité : souvent une, deux pour un volet (État et Position) ou un thermostat (État et
Consigne), aucune pour une entité que SweetHome ne montre pas (une mise à jour, un bouton…).

| Paramètre | Type | Description |
| --- | --- | --- |
| `state` | object | L'état de l'entité. |

**Renvoie** `object[]` Les grandeurs (`HA_QUANTITIES`).

### haText()

Le texte d'une valeur et sa tonalité.

| Paramètre | Type | Description |
| --- | --- | --- |
| `state` | object | L'état de l'entité (`{state, attributes}`). |
| `quantity` | object\|string | La grandeur, ou sa clé. |

**Renvoie** `{text: string, tone: string}` Le texte (`21,5 °C`, `Marche`) et la tonalité (`''` : aucune).

### deviceValues()

Les valeurs des entités d'un dispositif, dans l'ordre des grandeurs (puis des entités) ; `keys` : seulement ces
grandeurs. Une entité inconnue (pas d'état) ne donne rien.

| Paramètre | Type | Description |
| --- | --- | --- |
| `entities` | string[] | Les identifiants des entités du dispositif. |
| `options` | {keys?: string[], from?: Map<string, object>} | Les grandeurs voulues ; les états (par défaut : les états connus). |

**Renvoie** `{key: string, entity: string, field: string, text: string, tone: string}[]` Les valeurs.

### haCardSection()

La section « Home Assistant » de la fiche d'un dispositif (HTML), ce qui ne change pas : l'appareil relié, son
fabricant et son modèle, ses entités (identifiant, et nom dans Home Assistant) ; ou l'état de la liaison, ou « non
relié ».

| Paramètre | Type | Description |
| --- | --- | --- |
| `row` | object | La fiche du dispositif. |

**Renvoie** `string` Le HTML de la section.

### haValuesHtml()

Les valeurs d'un dispositif (HTML), ce qui change : ses grandeurs, formatées et colorées selon leur tonalité, avec
leur adresse (`data-field`), puis ses autres entités telles quelles (valeur et unité) ; ou l'état de la liaison, ou
« non relié ».

| Paramètre | Type | Description |
| --- | --- | --- |
| `row` | object | La fiche du dispositif. |

**Renvoie** `string` Le HTML.
