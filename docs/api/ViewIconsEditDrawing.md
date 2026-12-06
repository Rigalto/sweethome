# ViewIconsEditDrawing

Classe `ViewIconsEditDrawing` hérite de `WComponent` · élément `<view-icons-edit-drawing>` · groupe `view-components` · source [`components/view-components/view-icons.mjs`](../../components/view-components/view-icons.mjs)

Le dessin de la copie de travail de l'éditeur d'icône, en grand (grille si l'item `view-icon-edit-grid` vaut
`yes`), avec son nom et l'icône à ses tailles réelles (24 et 48 px).

```html
<view-icons-edit-drawing></view-icons-edit-drawing>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `iconEditChanged` | entrée | La copie de travail a changé. |
| item | `view-icon-edit-grid` | entrée | `yes` : la grille. |
| item | `view-icon-display-points` | entrée | `on` : les points de chaque commande (voir `pointsHtml`) ; le survol d'un point donne ses coordonnées et sa commande, un clic choisit la commande. |
