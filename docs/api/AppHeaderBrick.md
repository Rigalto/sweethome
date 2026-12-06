# AppHeaderBrick

Classe `AppHeaderBrick` hérite de `WComponent` · élément `<app-header-brick>` · groupe `app-components` · source [`components/app-components/app-header-center.mjs`](../../components/app-components/app-header-center.mjs)

Les icônes des briques de l'univers courant, dans la zone centrale de l'en-tête : un clic affiche la brique (sa
table), ou ouvre son site pour les briques qui sont des liens (`brickIsUrl`). La brique courante est en évidence
(`--rc-selected`, attribut `current`) et reste cliquable : depuis une fiche, elle ramène à la table de la brique.
L'univers courant est traité de même dans la liste des univers.

Dans l'univers des romans, les romans, tomes, chapitres et scènes n'ont pas d'icône (`brickWithoutTile`) : leurs
listes s'ouvrent depuis la ligne des romans (`AppHeaderNovel`) ; les personnages, lieux, accessoires, intrigues,
chronologie et outils n'apparaissent qu'une fois choisi un roman (`novelBrickNeeds`).

Les icônes sont des `rc-icon-button` sans fond : leurs clics passent par les actions `data-*` de Ricochet
(`data-path`, `data-url`). Avec l'attribut `list`, les briques sont une liste, chacune avec son nom, et un clic
ferme le menu qui les contient (`data-close`) : c'est la liste du téléphone, dans le chemin de fer.

```html
<app-header-brick></app-header-brick>
<rc-dropdown icon="home"><app-header-brick list></app-header-brick></rc-dropdown>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| attribut | `list` | entrée | `boolean` | Une ligne par brique, avec son nom. |
| événement | `routeChanged` | entrée |  | L'univers ou la brique ont peut-être changé. |
| item | `current-novel` | entrée |  | Roman courant : les briques des romans qui en dépendent (`novelBrickNeeds`) apparaissent ou disparaissent. |
