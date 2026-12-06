# ViewMeteo

Classe `ViewMeteo` hérite de `WComponent` · élément `<view-meteo>` · groupe `view-components` · source [`components/view-components/view-meteo.mjs`](../../components/view-components/view-meteo.mjs)

La vue « Météo » (brique `met`) : la qualité de l'air mesurée par la station la plus proche d'un lieu, d'après le
World Air Quality Index Project (aqicn.org).

Le lieu se tape dans le champ de recherche : un nom de ville (`Paris`, `Lyon`) ou une latitude et une longitude
(`48.85, 2.35`) ; l'action « position » le déduit de l'adresse IP. Il est gardé dans l'item `geo-location-value`
(`here`, `city:<nom>`, `latlon:<lat> <lon>`) et les mesures sont demandées à chaque affichage de la vue, puis par
l'action « rafraîchir ».

La vue affiche l'indice (norme US EPA, de 0 à 500) sur la couleur de son niveau, le niveau, la station et l'heure de
la mesure, l'échelle avec un repère, puis le détail des polluants (indices) et de la météo de la station.

Le service demande une clé personnelle : elle est dans le magasin des secrets de Ricochet (nom `aqicn`), jamais
dans le code ni dans les items de configuration. Sans clé, ou avec une clé refusée, la vue affiche la procédure pour
l'obtenir et le champ pour la donner (`<view-meteo-key>`), aussi accessible par l'action « clé ».

```html
<view-meteo></view-meteo>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `viewMeteoSearch` | entrée | `Enter` ou clic sur la loupe : le lieu tapé. |
| événement | `viewMeteoHere` | entrée | Le lieu déduit de l'adresse IP. |
| événement | `viewMeteoRefresh` | entrée | Redemande les mesures. |
| événement | `secretChanged` | entrée | La clé est donnée ou retirée. |
| item | `geo-location-value` | entrée | Le lieu cherché. |

## Méthodes

### refresh()

Demande les mesures du lieu, ou affiche ce qui manque (clé, lieu).
