# ViewPlansBuildingLayers

Classe `ViewPlansBuildingLayers` hérite de `WComponent` · élément `<view-plans-building-layers>` · groupe `view-components` · source [`components/view-components/view-plans.mjs`](../../components/view-components/view-plans.mjs)

Les cases des couches du plan d'un logement (le plan de la route, `BUILDING_PLANS`) : une case par couche, qui
règle son item (`layerItem`, propre au PC ou au téléphone) ; dans le bandeau de la vue (action
`plansBuildingLayers`) et à gauche de l'en-tête. Un plan qui a des dispositifs : la case de la couche Dispositifs,
celles des textes écrits (`DEVICE_TEXTS`), et une case par nature des dispositifs gérés (`deviceNatures`), qui émet
`plansNature`.

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `cardsChanged` | entrée | `{scope: string}` | La table des dispositifs a changé : les natures sont refaites. |
| événement | `plansNature` | sortie | `{nature: string, value: string}` | Une nature montrée (`yes`) ou cachée (`no`). |
| item | `view-plans-$-pc-devices-hidden` | entrée |  | Les natures cachées (voir `devicesItem`). |
