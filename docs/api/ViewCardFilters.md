# ViewCardFilters

Classe `ViewCardFilters` hérite de `WComponent` · élément `<view-card-filters>` · groupe `view-components` · source [`components/view-components/view-shared.mjs`](../../components/view-components/view-shared.mjs)

Le panneau des filtres de la liste des fiches de la brique courante, ouvert par l'action `cardsFilter` de l'en-tête
de la vue : une valeur par énuméré et par case à cocher filtrables, deux dates (une fiche est gardée si une de ses
dates filtrables est entre les deux ; saisies comme dans une fiche, `view-date-input`, avec les raccourcis `-` et
`+`), le texte (dans les champs texte filtrables ; `!` au début exclut). Les choix ne filtrent la liste qu'avec le
bouton « Appliquer », qui les écrit dans les items de configuration (`CARD_ITEMS`) ; le bouton « Supprimer le
filtrage » remet les choix du panneau à vide, sans toucher à la liste (« Appliquer » la refiltre ; fermer le panneau
sans appliquer garde les filtres en vigueur). Le panneau montre les filtres en vigueur, y compris ceux choisis dans
le filtre rapide de l'en-tête de l'application. « Appliquer » ferme le panneau.

```html
<view-card-filters></view-card-filters>
<view-card-filters lien></view-card-filters>
```

Avec `lien` : les filtres de la liste des liens d'une fiche (table des liens, items `view-links-$-…`, bouton
« Appliquer » : `linksFiltersApply`).

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `routeChanged` | entrée |  | La brique (ses champs : `com-param-fields.mjs`) et l'univers de la table. |
| événement | `cardsChanged` | entrée | `{scope: string}` | Les fiches ont changé : les valeurs des énumérés sont refaites. |
| événement | `fieldsChanged` | entrée | `{table: string}` | Un champ d'une fiche modifié dans la liste (sans `cardsChanged`) : les valeurs des énumérés et leur nombre de fiches sont refaits. |
| événement | `cardsFiltersApply` | entrée |  | Le bouton « Appliquer » (`linksFiltersApply` avec `lien`). |
| événement | `cardsFiltersReset` | entrée |  | Le bouton « Supprimer le filtrage » : les choix du panneau à vide. |
