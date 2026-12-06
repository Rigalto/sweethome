# ViewIcons

Classe `ViewIcons` hérite de `WComponent` · élément `<view-icons>` · groupe `view-components` · source [`components/view-components/view-icons.mjs`](../../components/view-components/view-icons.mjs)

La vue de la brique `icn` (le jeu d'icônes de Ricochet) : deux pages, d'après le chemin, dans l'univers courant
(les boutons de l'en-tête passent de l'une à l'autre) :

| Chemin | Mode | Page |
| --- | --- | --- |
| `…/icn/table` | `icon` | la liste : l'icône choisie en grand, puis toutes les icônes filtrées |
| `…/icn/edit` | `icon-edit` | l'éditeur d'icône : une copie de travail (`IconDraft`), son dessin, ses commandes, son chemin |

Sur téléphone, seule la liste existe (l'autre chemin y mène) ; l'icône choisie, plus petite, reste en bas de
l'écran pendant que la liste défile. L'en-tête (`<view-title>`) : le titre de la
page, le nombre d'icônes affichées sur le total, et les actions (`viewActions` de `com-param-brick.mjs`) : les deux
pages, les filtres, la grille, cacher ou montrer la première zone (item `view-icon-edit-visible`).

```html
<view-icons></view-icons>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `viewIconsDisplayed` | entrée | Le nombre d'icônes affichées, pour l'en-tête. |
| item | `view-icon-edit-visible` | entrée | `no` : la première zone est cachée, l'aide sous la liste aussi. |
