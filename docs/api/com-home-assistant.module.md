# com-home-assistant

Module `com-home-assistant` · groupe `com-components` · source [`components/com-components/com-home-assistant.mjs`](../../components/com-components/com-home-assistant.mjs)

Les valeurs de Home Assistant montrées par SweetHome : les grandeurs (température, batterie, état…), la grandeur que
donne chaque entité, et le texte d'une valeur avec sa tonalité. SweetHome conçoit et entretient la domotique, Home
Assistant la pilote et la surveille : les valeurs sont seulement lues.

- **États** : un état de Home Assistant est un objet `{entity_id, state, attributes}` ; `state` est toujours un
  texte (`'21.5'`, `'on'`, `'unavailable'`), l'unité est dans `attributes.unit_of_measurement` et la nature de la
  mesure dans `attributes.device_class`. Les états connus sont tenus par `setHaStates` (l'adaptateur de Home
  Assistant, plus tard ; des états d'exemple dans les tests), lus par `haStates`. Chaque changement émet
  `haStatesChanged`.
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

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `haStatesChanged` | sortie | `{}` | Les états connus ont changé (`setHaStates`). |

## Exports

| Nom | Type | Description |
| --- | --- | --- |
| `HA_QUANTITIES` | const | Les grandeurs, dans l'ordre où elles sont écrites à côté d'un dispositif. Pour chacune : `key`, `label` (le menu), `domains` et `classes` (les entités qui la donnent : leur domaine, et leur `device_class` si la liste est donnée ; `suffix` : la fin de l'identifiant, pour une entité sans `device_class`), `attribute` (la valeur est cet attribut, sinon l'état), `decimals`, `unit` (si Home Assistant n'en donne pas), `values` (les valeurs nommées : texte et tonalité), `levels` (les seuils, le premier qui s'applique : `below` ou `above`, et la tonalité). |
| `setHaStates` | function | Remplace les états connus, puis émet `haStatesChanged`. |
| `haStates` | function | Les états connus. |
| `entityQuantities` | function | Les grandeurs que donne une entité : souvent une, deux pour un volet (État et Position) ou un thermostat (État et Consigne), aucune pour une entité que SweetHome ne montre pas (une mise à jour, un bouton…). |
| `haText` | function | Le texte d'une valeur et sa tonalité. |
| `deviceValues` | function | Les valeurs des entités d'un dispositif, dans l'ordre des grandeurs (puis des entités) ; `keys` : seulement ces grandeurs. Une entité inconnue (pas d'état) ne donne rien. |

## Détails

### HA_QUANTITIES

Les grandeurs, dans l'ordre où elles sont écrites à côté d'un dispositif. Pour chacune : `key`, `label` (le menu),
`domains` et `classes` (les entités qui la donnent : leur domaine, et leur `device_class` si la liste est donnée ;
`suffix` : la fin de l'identifiant, pour une entité sans `device_class`), `attribute` (la valeur est cet attribut,
sinon l'état), `decimals`, `unit` (si Home Assistant n'en donne pas), `values` (les valeurs nommées : texte et
tonalité), `levels` (les seuils, le premier qui s'applique : `below` ou `above`, et la tonalité).

Les seuils de la température sont ceux de l'intérieur, pour tous les capteurs.

### setHaStates()

Remplace les états connus, puis émet `haStatesChanged`.

| Paramètre | Type | Description |
| --- | --- | --- |
| `list` | object[] | Les états de Home Assistant (`{entity_id, state, attributes}`). |

### haStates()

Les états connus.

**Renvoie** `Map<string, object>` L'état de chaque entité, par identifiant.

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
