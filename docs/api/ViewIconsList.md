# ViewIconsList

Classe `ViewIconsList` hérite de `WComponent` · élément `<view-icons-list>` · groupe `view-components` · source [`components/view-components/view-icons.mjs`](../../components/view-components/view-icons.mjs)

Toutes les icônes filtrées (catégories et texte : `filterIcons`), triées ; un clic en choisit une (item
`view-icon-magnify`), affichée en vert. Les icônes pas encore redessinées selon les règles du jeu d'icônes
(absentes d'`iconPrivate`) sont en orange, les icônes redessinées qui enfreignent une règle (erreur de
`checkIconsetPath`) en rouge ; le survol donne le nom. La liste est refaite quand un filtre change ou
qu'une icône est modifiée, et annonce le nombre d'icônes affichées.

```html
<view-icons-list></view-icons-list>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `iconsetChanged` | entrée | Une icône a été modifiée. |
| événement | `viewIconsDisplayed` | sortie | `{count}` : le nombre d'icônes affichées. |
| item | `icon-filter-category` | entrée | Les catégories affichées. |
| item | `icon-filter-term` | entrée | Le texte du filtre. |
| item | `view-icon-magnify` | entrée/sortie | L'icône choisie. |
