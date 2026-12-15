# MqttController

Classe `MqttController` hérite de `WController` · groupe `view-components` · source [`components/view-components/view-mqtt.mjs`](../../components/view-components/view-mqtt.mjs)

La liaison avec le broker et les messages reçus. La liaison est ouverte quand l'adresse est connue et qu'au moins un
abonnement est actif ; refaite quand l'adresse, l'utilisateur ou le mot de passe change.

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `mqttMessage` | entrée | `{topic: string, payload: string, retained: boolean}` | Un message reçu (Ricochet). |
| événement | `mqttConnection` | entrée | `{state: string}` | L'état de la liaison (Ricochet). |
| événement | `secretChanged` | entrée | `{name: string}` | Le mot de passe a été enregistré ou supprimé. |
| événement | `mqttChanged` | sortie | `{kind: string}` | `state` : l'état de la liaison ou les abonnements ; `clear` : le journal vidé. Pas pour un message : les vues écoutent `mqttMessage`, après le contrôleur (importé au démarrage, il est servi le premier). |
| item | `mqtt-url` | entrée |  | L'adresse du broker. |
| item | `mqtt-user` | entrée |  | L'utilisateur. |
| item | `mqtt-subscriptions` | entrée |  | Les abonnements. |

## Méthodes

### get status

L'état de la liaison : `unset` (pas d'adresse), `idle` (aucun abonnement actif), ou celui de Ricochet
(`disconnected`, `connecting`, `connected`, `unauthorized`).

**Renvoie** `string` 

### clearHistory()

Vide le journal (les dernières valeurs restent : elles sont toujours vraies).
