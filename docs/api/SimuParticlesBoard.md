# SimuParticlesBoard

Classe `SimuParticlesBoard` hérite de `WComponent` · élément `<simu-particles-board>` · groupe `simu-components` · source [`components/simu-components/simu-particles.mjs`](../../components/simu-components/simu-particles.mjs)

La zone : le canvas, à la taille de la place disponible (net : autant de points que l'écran), le moteur (carte
graphique si demandée et disponible, processeur sinon), l'animation, la mesure des chevauchements.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuParticlesRebuild` | entrée | Refaire le moteur. |
| événement | `simuParticlesDraw` | entrée | Redessiner. |
| événement | `simuParticlesState` | entrée | La lecture : l'animation tourne. |
