# ViewApidocFilters

Classe `ViewApidocFilters` hérite de `WComponent` · élément `<view-apidoc-filters>` · groupe `view-components` · source [`components/view-components/view-apidoc.mjs`](../../components/view-components/view-apidoc.mjs)

Les filtres de la liste : le texte, le type, le groupe (les groupes de l'index affiché). Dans la zone de gauche de
l'en-tête (PC) et dans le menu des actions de la vue (action `apidocFilter`) : les deux restent d'accord par les
items.

```html
<view-apidoc-filters></view-apidoc-filters>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `apidocLoaded` | entrée | `{groups: object[]}` | Les groupes de l'index chargé. |
| item | `view-apidoc-$-filter` | entrée/sortie |  | Le texte du filtre (`$` : l'univers et la brique de la route). |
| item | `view-apidoc-$-kind` | entrée/sortie |  | Le type. |
| item | `view-apidoc-$-group` | entrée/sortie |  | Le groupe. |
