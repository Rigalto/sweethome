# SimuPhysicsBoard

Classe `SimuPhysicsBoard` hérite de `WComponent` · élément `<simu-physics-board>` · groupe `simu-components` · source [`components/simu-components/simu-physics.mjs`](../../components/simu-components/simu-physics.mjs)

La zone : le canvas, à la taille de la place disponible (net : autant de points que l'écran), l'animation, la
particule suivie (un clic).

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuPhysicsState` | entrée | La lecture : l'animation tourne. |
| événement | `simuPhysicsDraw` | entrée | Redessiner. |
| événement | `simuPhysicsFollow` | sortie | `{x, y}` : le point cliqué. |
