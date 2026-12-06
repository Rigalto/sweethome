# ViewTimeline

Classe `ViewTimeline` hérite de `WComponent` · élément `<view-timeline>` · groupe `view-components` · source [`components/view-components/view-timeline.mjs`](../../components/view-components/view-timeline.mjs)

La vue « Timeline » : les derniers enregistrements du débogage de Ricochet (`$global.logs.timeline`), les plus
récents en haut : événements du bus, changements d'items de configuration et requêtes Ajax de SweetHome.

| Colonne | Contenu |
| --- | --- |
| Time | l'heure de l'enregistrement |
| Nature | `Event`, `Item` ou `Ajax` |
| Entité | le nom de l'événement, de l'item ou l'adresse de la requête |
| Detail | la charge de l'événement, le changement de l'item (avant ⇒ après) |

Le filtre (item `view-timeline-filter`) garde les lignes dont l'entité ou le détail contient le texte ; un filtre
qui commence par `!` les exclut. Sur téléphone, les noms longs de la colonne « Entité » sont coupés pour que la table
tienne dans la largeur. La liste n'est pas mise à jour toute seule : les actions « vider » et « rafraîchir »
sont dans l'en-tête de la vue et dans la zone de gauche de l'en-tête (PC).

```html
<view-timeline></view-timeline>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `viewTimelineClear` | entrée | Vide la liste des enregistrements. |
| événement | `viewTimelineRefresh` | entrée | Refait la liste. |
| item | `view-timeline-filter` | entrée | Le texte du filtre. |

## Méthodes

### update()

Refait la liste, filtrée, et le compteur de l'en-tête.
