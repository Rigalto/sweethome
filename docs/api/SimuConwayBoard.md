# SimuConwayBoard

Classe `SimuConwayBoard` hérite de `WComponent` · élément `<simu-conway-board>` · groupe `simu-components` · source [`components/simu-components/simu-conway.mjs`](../../components/simu-components/simu-conway.mjs)

La zone de jeu : le canvas et le moteur (carte graphique si demandée et disponible, processeur sinon), l'animation
(à la vitesse de l'item `simu-conway-speed`), un clic qui inverse une cellule.

Le moteur est refait quand la taille ou le moteur change ; la grille de la carte graphique est relue dans la
grille de référence avant (et quand on quitte la vue).

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuConwayRebuild` | entrée | Refaire le moteur. |
| événement | `simuConwayDraw` | entrée | Redessiner. |
| événement | `simuConwayState` | entrée | La lecture : l'animation tourne. |
| événement | `simuConwayToggle` | sortie | `{x, y}` : la cellule cliquée. |
