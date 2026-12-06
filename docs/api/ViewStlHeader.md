# ViewStlHeader

Classe `ViewStlHeader` hérite de `WComponent` · élément `<view-stl-header>` · groupe `view-components` · source [`components/view-components/view-stl.mjs`](../../components/view-components/view-stl.mjs)

La zone de gauche de l'en-tête (PC) pour la brique STL : la rotation (arrêter, démarrer), la caméra replacée, le
choix de l'objet.

```html
<view-stl-header></view-stl-header>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| item | `view-stl-rotate` | entrée/sortie | La rotation de l'objet : `yes` ou `no`. |
| item | `view-stl-file` | entrée/sortie | L'objet affiché. |
