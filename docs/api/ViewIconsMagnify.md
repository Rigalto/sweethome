# ViewIconsMagnify

Classe `ViewIconsMagnify` hérite de `WComponent` · élément `<view-icons-magnify>` · groupe `view-components` · source [`components/view-components/view-icons.mjs`](../../components/view-components/view-icons.mjs)

L'icône choisie (item `view-icon-magnify`, `add` par défaut), en grand, avec son nom ; la grille par-dessus si
l'item `view-icon-edit-grid` vaut `yes`. Redessinée quand une icône est modifiée (`iconsetChanged`).

```html
<view-icons-magnify></view-icons-magnify>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `iconsetChanged` | entrée | Une icône a été modifiée. |
| item | `view-icon-magnify` | entrée | L'icône. |
| item | `view-icon-edit-grid` | entrée | `yes` : la grille. |
