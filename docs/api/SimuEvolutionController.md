# SimuEvolutionController

Classe `SimuEvolutionController` hérite de `WController` · groupe `simu-components` · source [`components/simu-components/simu-evolution.mjs`](../../components/simu-components/simu-evolution.mjs)

Le contrôleur : le monde (refait quand la taille, la population, le génome ou les options changent), la lecture,
la créature observée. Créé à l'import du module : le monde survit quand on quitte la vue (la lecture s'arrête). Le
calcul est fait image par image (`tick`, appelé par la grille), dans un budget de temps.

| Événement reçu | Effet |
| --- | --- |
| `simuEvolutionPlay`, `simuEvolutionPause` | lance (à l'item `simu-evolution-speed` pas par image), arrête |
| `simuEvolutionStep` | un pas |
| `simuEvolutionGeneration` | jusqu'à la fin de la génération, aussi vite que possible |
| `simuEvolutionGenerations` | `n` générations (item `simu-evolution-generations`), aussi vite que possible |
| `simuEvolutionNew` | une nouvelle population, tirée au hasard |
| `simuEvolutionSelect {x, y}` | observe la créature de la case (ou n'observe plus) |

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuEvolutionState` | sortie | L'état (lecture, génération, pas, mesures), au plus cinq fois par seconde. |
| événement | `simuEvolutionHistory` | sortie | `{history}` : les générations terminées (survivantes, diversité). |
| événement | `simuEvolutionCreature` | sortie | `{creature}` : la créature observée (`describeCreature`), ou `null`. |
| événement | `simuEvolutionValues` | sortie | Les valeurs du moment de la créature observée (capteurs, neurones, actions). |
| événement | `simuEvolutionDraw` | sortie | Le monde a changé : à redessiner. |

## Méthodes

### stop()

Arrête la lecture (et le calcul rapide).

### tick(dt)

Le calcul d'une image : en lecture, `speed` pas par image (un soixantième de seconde) ; en calcul rapide, autant de
pas que le budget le permet.

| Paramètre | Type | Description |
| --- | --- | --- |
| `dt` | number | Le temps écoulé depuis l'image précédente (millisecondes). |

**Renvoie** `boolean` Le monde a changé.

### refresh()

Tout annoncer de nouveau (un panneau vient d'être monté).

### announce(force = false)

Annonce l'état, la courbe (si une génération s'est terminée) et la créature observée, au plus cinq fois par
seconde (toujours avec `force`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `force` | boolean | Sans attendre. |
