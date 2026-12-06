# AppHeaderCenter

Classe `AppHeaderCenter` hérite de `WComponent` · élément `<app-header-center>` · groupe `app-components` · source [`components/app-components/app-header-center.mjs`](../../components/app-components/app-header-center.mjs)

La zone centrale de l'en-tête, dans un panneau : les icônes des briques de l'univers courant (voir
`AppHeaderBrick`), puis le chemin de fer, qui commence par l'icône de SweetHome et la liste des univers (voir
`AppHeaderBreadcrumb`), et, dans l'univers des romans, la ligne du roman, du tome et du chapitre courants (voir
`AppHeaderNovel`).

Le panneau est un `rc-panel` dans la palette `header` de Ricochet (posée sur l'en-tête), nuance `medium`, comme la
zone de droite : il suit le jour et la nuit.

```html
<app-header-center></app-header-center>
```
