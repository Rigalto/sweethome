# FractalView

Classe `FractalView` · groupe `simu-components` · source [`components/simu-components/simu-fractals.mjs`](../../components/simu-components/simu-fractals.mjs)

La vue : le point du monde au centre de l'image et l'échelle (pixels par unité). `flipY` : l'axe vertical monte
(nombres complexes).

## Méthodes

### get zoom

Le zoom par rapport à la vue de départ.

### toScreen(x, y, width, height)

Le point de l'image (en pixels) d'un point du monde.

### toWorld(sx, sy, width, height)

Le point du monde d'un point de l'image.

### fit({minX, minY, maxX, maxY}, width, height, margin = 0.06)

Cadre un rectangle du monde dans l'image, avec une marge (part de la taille).

### zoomAt(sx, sy, factor, width, height)

Zoom autour d'un point de l'image (le point du monde sous lui ne bouge pas).

### pan(dx, dy)

Déplace l'image de (dx, dy) pixels.
