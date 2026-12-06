# SimuFractalsPanel

Classe `SimuFractalsPanel` hérite de `WComponent` · élément `<simu-fractals-panel>` · groupe `simu-components` · source [`components/simu-components/simu-fractals.mjs`](../../components/simu-components/simu-fractals.mjs)

Le panneau, à droite de l'image (dessous sur téléphone) : le choix de la fractale, les commandes, les mesures, les
réglages de la fractale choisie (les autres sont cachés), les couleurs et le tracé. Il ne connaît le dessin que par
les items et les événements.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuFractalsState` | entrée | L'état (avancement, zoom, centre, mesures). |
| événement | `simuFractalsRedraw` | sortie | Recommence le dessin (le tracé progressif rejoue). |
| événement | `simuFractalsFinish` | sortie | Finit le dessin tout de suite. |
| événement | `simuFractalsReset` | sortie | Revient à la vue de départ. |
| événement | `simuFractalsJulia` | sortie | L'ensemble de Julia du point au centre de Mandelbrot. |
| item | `simu-fractals-*` | entrée/sortie | Les réglages (`FRACTALS_ITEMS`). |
