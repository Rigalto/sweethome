# ViewMqttSubscriptions

Classe `ViewMqttSubscriptions` hérite de `WComponent` · élément `<view-mqtt-subscriptions>` · groupe `view-components` · source [`components/view-components/view-mqtt.mjs`](../../components/view-components/view-mqtt.mjs)

Les abonnements de la brique MQTT, dans le bandeau de la vue (action `mqttSubscriptions`) : les boutons « Décocher
tous les groupes » (l'écoute est arrêtée) et « Cocher tous les groupes » ; chaque groupe avec sa case (tous ses
abonnements), chaque abonnement avec sa case et son bouton de suppression ; la saisie d'un abonnement (topic, libellé,
groupe : un groupe existant, proposé, ou nouveau). Le topic est vérifié à la saisie ; un topic très large
(`#`, `zigbee2mqtt/#`) est signalé.

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `mqttGroupsAll` | entrée | `{value: string}` | Tous les abonnements actifs (`yes`) ou inactifs (`no`). |
| événement | `mqttGroupToggle` | entrée | `{group: string, value: string}` | Les abonnements d'un groupe actifs ou non. |
| événement | `mqttSubscriptionToggle` | entrée | `{index: number, value: string}` | Un abonnement actif ou non. |
| événement | `mqttSubscriptionDelete` | entrée | `{index: number}` | Un abonnement supprimé. |
| item | `mqtt-subscriptions` | entrée |  | Les abonnements. |
