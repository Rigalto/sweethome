# SimuFlockBoard

Classe `SimuFlockBoard` hérite de `WComponent` · élément `<simu-flock-board>` · groupe `simu-components` · source [`components/simu-components/simu-flock.mjs`](../../components/simu-components/simu-flock.mjs)

La zone de vol : le canvas, à la taille de la place disponible (net : autant de points que l'écran), l'animation,
l'oiseau suivi (un clic).

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuFlockState` | entrée | La lecture : l'animation tourne. |
| événement | `simuFlockDraw` | entrée | Redessiner. |
| événement | `simuFlockFollow` | sortie | `{x, y}` : le point cliqué. |
