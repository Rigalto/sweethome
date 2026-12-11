# AppModules

Classe `AppModules` hérite de `WComponent` · élément `<app-modules>` · groupe `app-components` · source [`components/app-components/app-modules.mjs`](../../components/app-components/app-modules.mjs)

La zone des modules, à droite de la vue : les modules utiles à la route courante, dans un ordre fixe. La liste des
modules, l'ordre, le fichier de chacun, la condition de son affichage et ses cadres sont dans la table
`modulesOfZone` (`com-param-brick.mjs`) : ajouter un module, c'est ajouter une ligne à la table.

La condition d'affichage `visible(route)` reçoit la route complète (`univers`, `brick`, `mode`, `path`…).

Chaque module a un emplacement, vide et masqué tant qu'il n'est pas affiché. À chaque route, seuls les modules dont
l'affichage change sont touchés : un module qui apparaît est chargé (`import()`, une seule fois) puis monté, si la
route n'a pas changé entre-temps ; un module qui disparaît est retiré. Les autres restent tels quels, avec leur état.

La zone n'est affichée que si l'item `modules-pc-visible` (PC) ou `modules-phone-visible` (téléphone) vaut `yes`
(bouton de l'en-tête) : un réglage par appareil ; elle est dans la palette
`module` de Ricochet, nuance `medium`.

```html
<app-modules></app-modules>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `routeChanged` | entrée | Les modules affichés en dépendent. |
| item | `modules-pc-visible` | entrée | PC : `yes`, la zone est affichée. |
| item | `modules-phone-visible` | entrée | Téléphone : `yes`, la zone est affichée. |
