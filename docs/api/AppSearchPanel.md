# AppSearchPanel

Classe `AppSearchPanel` hérite de `WComponent` · élément `<app-search-panel>` · groupe `app-components` · source [`components/app-components/app-search.mjs`](../../components/app-components/app-search.mjs)

Le contenu de la fenêtre de la recherche : les critères, le texte, les résultats (voir le module). Il reste dans la
page quand la fenêtre est fermée : ses résultats aussi.

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `appSearchRun` | entrée | `{id: number}` | Le bouton « Rechercher » ou `Entrée` dans le texte. |
| événement | `appSearchAll` | entrée | `{id: number, value: string}` | Tout cocher (`yes`) ou tout décocher (`no`). |
| événement | `appSearchSort` | entrée | `{id: number, table: string, key: string}` | Un clic sur l'en-tête d'une colonne. |
| item | `app-search-text` | entrée/sortie |  | Le texte cherché. |
| item | `app-search-folded` | entrée/sortie |  | `yes` : les critères sont pliés. |
| item | `app-search-hom-dev` | entrée/sortie |  | Une case des critères (`no` : décochée ; voir `scopeItem`). |
