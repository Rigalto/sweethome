# AppHeaderLeft

Classe `AppHeaderLeft` hérite de `WComponent` · élément `<app-header-left>` · groupe `app-components` · source [`components/app-components/app-header-left.mjs`](../../components/app-components/app-header-left.mjs)

La zone de gauche de l'en-tête (PC seulement) : les commandes en accès direct de la vue affichée, le plus souvent
des filtres (tous les filtres restent accessibles par l'icône « filtre » des actions de la fenêtre).

Le contenu dépend du mode d'affichage, d'après le champ `header` de la table `viewOfMode` de `com-param-brick.mjs`
(la balise d'un composant du module de la vue) : le module de la vue est chargé à la demande, puis le composant est
monté, à condition que le mode n'ait pas changé pendant le chargement (sinon, la vue précédente s'installerait
par-dessus la nouvelle). Il est remonté à chaque changement de mode ; dans un même mode, il suit lui-même les
changements de chemin. Sans contenu, la zone est cachée.

Le panneau est un `rc-panel` dans la palette `header` de Ricochet, nuance `medium`, comme les zones du centre et de
droite.

```html
<app-header-left></app-header-left>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `routeChanged` | entrée | Le mode d'affichage a peut-être changé. |
