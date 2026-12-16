# ViewCardFilterBar

Classe `ViewCardFilterBar` hérite de `WComponent` · élément `<view-card-filter-bar>` · groupe `view-components` · source [`components/view-components/view-shared.mjs`](../../components/view-components/view-shared.mjs)

Le filtre rapide de la liste des fiches de la brique courante, dans la zone de gauche de l'en-tête de l'application
(PC) : un bouton qui vide tous les filtres, le choix d'un champ (énuméré ou case à cocher filtrable), et sa valeur
gardée, appliquée aussitôt. La valeur est le même item que celle du panneau des filtres (`view-card-filters`).

```html
<view-card-filter-bar></view-card-filter-bar>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `routeChanged` | entrée |  | La brique et l'univers de la table. |
| événement | `cardsChanged` | entrée | `{scope: string}` | Les fiches ont changé : les valeurs du champ sont refaites. |
| événement | `fieldsChanged` | entrée | `{table: string}` | Un champ d'une fiche modifié dans la liste (sans `cardsChanged`) : les valeurs du champ et leur nombre de fiches sont refaits. |
| événement | `cardsFiltersClear` | sortie | `{brick: string}` | Le bouton qui vide les filtres. |
| item | `view-cards-$-bar` | entrée/sortie |  | Le champ choisi (par défaut, le premier). |
