# SimuConwayController

Classe `SimuConwayController` hérite de `WController` · groupe `simu-components` · source [`components/simu-components/simu-conway.mjs`](../../components/simu-components/simu-conway.mjs)

Le contrôleur du jeu de la vie : la grille de référence (`grid`), les réglages (`settings`, lus dans les items),
la génération, la lecture ; le moteur, fourni par la zone de jeu (`attachEngine`). Créé à l'import du module : la
grille survit quand on quitte la vue (la lecture s'arrête).

| Événement reçu | Effet |
| --- | --- |
| `simuConwayPlay`, `simuConwayPause` | lance, arrête la lecture |
| `simuConwayStep` | une génération (et arrête la lecture) |
| `simuConwayNew` | une nouvelle population, tirée au hasard (item `simu-conway-rate`) |
| `simuConwayClear` | toutes les cellules mortes |
| `simuConwayPlace` | pose le motif choisi (item `simu-conway-pattern`) au centre |
| `simuConwayToggle {x, y}` | inverse une cellule |

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuConwayState` | sortie | `{playing, generation, population, speed, time, engine, gpuError, width, height}` : l'état, au plus cinq fois par seconde (`speed` : générations par seconde mesurées ; `time` : millisecondes de calcul par image, sur le processeur ; `gpuError` : pourquoi la carte graphique n'est pas utilisée). |
| événement | `simuConwayDraw` | sortie | La grille a changé : à redessiner. |
| événement | `simuConwayRebuild` | sortie | La taille ou le moteur a changé : la zone de jeu refait son moteur. |

## Méthodes

### wantedEngine()

Le moteur demandé : toujours le processeur sur téléphone.

### gridFor(kind)

La grille pour un moteur : celle en cours, ou une nouvelle (tirée au hasard) si la taille change.

### attachEngine(engine, gpuError)

Le moteur de la zone de jeu, et la raison de ne pas utiliser la carte graphique.

### get population

La population : celle de la grille, ou le dernier comptage de la carte graphique.

### advance(count, time = null)

Avance de `count` générations.

| Paramètre | Type | Description |
| --- | --- | --- |
| `count` | number | Le nombre de générations. |
| `time` | number\|null | Le temps de calcul, en millisecondes (processeur). |

### gpuCounted(population)

La population comptée par la carte graphique.

### announce(force = false)

Annonce l'état, au plus cinq fois par seconde (toujours avec `force`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `force` | boolean | Sans attendre. |
