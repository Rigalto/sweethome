# SimuFractalsController

Classe `SimuFractalsController` hérite de `WController` · groupe `simu-components` · source [`components/simu-components/simu-fractals.mjs`](../../components/simu-components/simu-fractals.mjs)

Le contrôleur : la fractale choisie, sa vue (une par fractale, gardée quand on en change), le dessin en cours. Créé
à l'import du module. Le travail est fait image par image (`tick`, appelé par l'image).

| Événement reçu | Effet |
| --- | --- |
| `simuFractalsRedraw` | recommence le dessin (le tracé progressif rejoue) |
| `simuFractalsFinish` | finit le dessin tout de suite |
| `simuFractalsReset` | revient à la vue de départ |
| `simuFractalsZoom {x, y, factor}` | zoom autour d'un point de l'image |
| `simuFractalsPan {dx, dy}` | déplace l'image |
| `simuFractalsJulia` | l'ensemble de Julia du point au centre de Mandelbrot |

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuFractalsJob` | sortie | Un nouveau dessin commence (`{mode}` : `raster`, `vector`, `blob`). |
| événement | `simuFractalsMoved` | sortie | La vue a changé (`{zoom: {x, y, factor}}` ou `{pan: {dx, dy}}`) : l'image s'en sert d'aperçu en attendant le nouveau calcul. |
| événement | `simuFractalsState` | sortie | L'état (avancement, zoom, centre, mesures), au plus cinq fois par seconde. |
| item | `simu-fractals-*` | entrée/sortie | Les réglages (`FRACTALS_ITEMS`). |

## Méthodes

### resize(width, height, ratio)

La taille de l'image (pixels CSS) et la densité de l'écran.

### view(data = null)

La vue de la fractale choisie (celle de départ si elle n'a pas encore servi).

### restart()

Recommence le dessin.

### tick()

Le travail d'une image.

**Renvoie** `boolean` L'image a changé.

### get busy

Le dessin tourne encore (ou la forme molle, qui bouge toujours).

### announce(force = false)

Annonce l'état, au plus cinq fois par seconde (toujours avec `force`).
