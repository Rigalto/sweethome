# SimuCollapseController

Classe `SimuCollapseController` hérite de `WController` · groupe `simu-components` · source [`components/simu-components/simu-collapse.mjs`](../../components/simu-components/simu-collapse.mjs)

Le contrôleur : la grille (`grid`), les réglages (`settings`, lus dans les items), la lecture. Créé à l'import du
module : l'image survit quand on quitte la vue (la lecture s'arrête).

| Événement reçu | Effet |
| --- | --- |
| `simuCollapsePlay`, `simuCollapsePause` | poursuit (ou recommence, si elle est finie), arrête la construction |
| `simuCollapseStep` | un seul pas (et arrête la construction) |
| `simuCollapseNew` | une nouvelle image, construite aussitôt |
| `simuCollapseCopy` | copie l'image (un fichier SVG) dans le presse-papiers |

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuCollapseState` | sortie | `{playing, filled, total, steps, retries, done, abandoned, impossible}`. |
| événement | `simuCollapseLayout` | sortie | Le lot ou la taille a changé : l'image est refaite. |

## Méthodes

### advance()

Avance la construction, pour une image.

**Renvoie** `boolean` Elle continue.

### announce(force = false)

Annonce l'état, au plus cinq fois par seconde (toujours avec `force`).
