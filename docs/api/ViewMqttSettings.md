# ViewMqttSettings

Classe `ViewMqttSettings` hérite de `WComponent` · élément `<view-mqtt-settings>` · groupe `view-components` · source [`components/view-components/view-mqtt.mjs`](../../components/view-components/view-mqtt.mjs)

La liaison avec le broker MQTT, première icône du bandeau de la vue (action `mqttSettings`) : son état, son adresse
(item `mqtt-url`), l'utilisateur (item `mqtt-user`) et le mot de passe (secret `mqtt` : gardé dans ce navigateur,
jamais dans un item ni dans Drive) ; et, dans une seconde section, l'identifiant de la fiche d'aide (item
`view-mqtt-help` : le plan de nommage des topics, ouvert par l'icône d'aide du bandeau).

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `mqttChanged` | entrée | `{kind: string}` | L'état de la liaison a pu changer. |
| événement | `secretChanged` | entrée | `{name: string}` | Le mot de passe a été enregistré ou supprimé. |
| item | `mqtt-url` | entrée |  | L'adresse du broker. |
| item | `mqtt-user` | entrée |  | L'utilisateur. |
| item | `view-mqtt-help` | entrée |  | L'identifiant de la fiche d'aide. |
