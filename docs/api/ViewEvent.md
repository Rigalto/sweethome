# ViewEvent

Classe `ViewEvent` hérite de `WComponent` · élément `<view-event>` · groupe `view-components` · source [`components/view-components/view-event.mjs`](../../components/view-components/view-event.mjs)

La vue « Custom events » : les derniers événements émis sur le bus de Ricochet (`$global.logs.events`), les plus
récents en haut, avec leur charge.

| Colonne | Contenu |
| --- | --- |
| Time | l'heure de l'émission |
| Event | le nom de l'événement |
| Detail | la charge de l'événement |

Le filtre (item `view-event-filter`) garde les lignes dont le nom ou la charge contient le texte ; un filtre qui
commence par `!` les exclut. La liste n'est pas mise à jour toute seule : les actions « vider » et « rafraîchir »
sont dans l'en-tête de la vue et dans la zone de gauche de l'en-tête (PC). Sur téléphone, les noms longs sont
coupés pour que la table tienne dans la largeur.

```html
<view-event></view-event>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `viewEventClear` | entrée | Vide la liste des événements. |
| événement | `viewEventRefresh` | entrée | Refait la liste. |
| item | `view-event-filter` | entrée | Le texte du filtre. |

## Méthodes

### update()

Refait la liste, filtrée, et le compteur de l'en-tête.
