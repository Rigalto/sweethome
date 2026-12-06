# SimuCreaturesController

Classe `SimuCreaturesController` hérite de `WController` · groupe `simu-components` · source [`components/simu-components/simu-creatures.mjs`](../../components/simu-components/simu-creatures.mjs)

La population et le sol (anciennement dans le composant 'GameCreatures') : une nouvelle population quand la
taille ou la population change, un nouveau sol quand sa fertilité change.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuCreaturesNew` | entrée | Une nouvelle population, tirée au hasard. |
| item | `simu-creatures-*` | entrée | Les réglages (`CREATURES_ITEMS`). |
