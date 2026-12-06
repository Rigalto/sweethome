# ViewStl

Classe `ViewStl` hérite de `WComponent` · élément `<view-stl>` · groupe `view-components` · source [`components/view-components/view-stl.mjs`](../../components/view-components/view-stl.mjs)

Un objet en 3D (fichier STL d'une fiche Impressions 3D), à la largeur de la vue : centré, mis à l'échelle, en
rotation autour de l'axe vertical (item `view-stl-rotate`) ; la souris tourne, rapproche, déplace la caméra
(`OrbitControls`). La boucle d'animation s'arrête quand la vue est retirée.

```html
<view-stl></view-stl>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `stlCamera` | entrée | La caméra replacée comme au chargement. |
| événement | `stlRotate` | entrée | (bandeau) La rotation arrêtée ou démarrée. |
| événement | `googleConnected` | entrée | Connecté : l'objet choisi est lu. |
| item | `view-stl-file` | entrée | L'objet affiché. |
| item | `view-stl-rotate` | entrée/sortie | La rotation. |
