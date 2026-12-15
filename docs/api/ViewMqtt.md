# ViewMqtt

Classe `ViewMqtt` hérite de `WComponent` · élément `<view-mqtt>` · groupe `view-components` · source [`components/view-components/view-mqtt.mjs`](../../components/view-components/view-mqtt.mjs)

La vue « MQTT », en deux modes (item `view-mqtt-static`) :

- **valeurs** (`yes`, par défaut) : la dernière valeur de chaque topic des abonnements actifs, par groupe, dans
  l'ordre des abonnements ; un topic exact sans message encore reçu est montré vide ; une valeur conservée par le
  broker (« retained », reçue à l'abonnement) a son heure grisée ;
- **historique** (`no`) : les messages reçus, les plus récents en haut (sur téléphone, le topic et le payload dans
  une seule colonne) ; l'action « vider » efface cet historique.

L'état de la liaison est affiché sous le bandeau tant qu'elle n'est pas établie.

```html
<view-mqtt></view-mqtt>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `mqttChanged` | entrée | `{kind: string}` | L'état de la liaison, les abonnements, le journal vidé. |
| événement | `mqttMessage` | entrée |  | Un message reçu : la liste est refaite au plus toutes les 200 ms. |
| événement | `viewMqttClear` | entrée |  | Vide l'historique. |
| item | `view-mqtt-static` | entrée |  | Le mode : `yes` (valeurs) ou `no` (historique). |

## Méthodes

### update()

Refait l'état de la liaison, la liste du mode courant et le compteur de l'en-tête.
