# ViewPlansBuildingHeader

Classe `ViewPlansBuildingHeader` hérite de `WComponent` · élément `<view-plans-building-header>` · groupe `view-components` · source [`components/view-components/view-plans.mjs`](../../components/view-components/view-plans.mjs)

La zone de gauche de l'en-tête (PC) pour le plan d'un logement : les couches montrées ; les dispositifs et la liaison
avec Home Assistant pour un plan qui en a. Elle reste montée d'un plan à l'autre (même mode) : refaite quand le plan
de la route change.

```html
<view-plans-building-header></view-plans-building-header>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `routeChanged` | entrée | `{scope: string}` | Le plan de la route. |
