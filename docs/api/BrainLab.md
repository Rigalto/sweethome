# BrainLab

Classe `BrainLab` · groupe `simu-components` · source [`components/simu-components/simu-brain.mjs`](../../components/simu-components/simu-brain.mjs)

Le laboratoire : la grille d'entrée, le réseau, son apprentissage et ses tests ; sans DOM ni bus.

| Propriété | Contenu |
| --- | --- |
| `pixels` | la grille d'entrée (35 valeurs, 0 ou 1) |
| `target` | le dernier chiffre posé sur la grille (`null` : aucun) |
| `network` | le réseau (`null` : pas encore d'apprentissage) |
| `training` | `{sizes, iterations, max, error, errorThresh, state}` ; `state` : `running`, `reached` (erreur atteinte), `limit` (passages épuisés), `stopped` |
| `stability` | `{rate, digits, tests, noise}` : le pourcentage de bonnes réponses, en tout et pour chaque chiffre |
| `spread` | `{counts, tests}` : le nombre de réponses de chaque chiffre |

## Méthodes

### constructor(seed)

| Paramètre | Type | Description |
| --- | --- | --- |
| `seed` | number\|string | La graine du hasard (par défaut, tirée par le navigateur). |

### setDigit(digit)

Pose un chiffre sur la grille.

### invert(index)

Inverse un pixel.

### noise(count)

Inverse `count` pixels tirés au hasard.

### get modified

La grille n'est plus le chiffre posé.

### get running

L'apprentissage est en cours.

### get ready

Un réseau existe et n'est pas en cours d'apprentissage : il peut répondre et être testé.

### startTraining({hidden, iterations, errorThresh})

Crée un nouveau réseau et prépare son apprentissage (fait par `trainChunk()`) ; les résultats des tests sont
effacés.

| Paramètre | Type | Description |
| --- | --- | --- |
| `settings` | {hidden: number[], iterations: number, errorThresh: number} | Les réglages. |

### trainChunk(count)

Poursuit l'apprentissage de `count` passages au plus.

| Paramètre | Type | Description |
| --- | --- | --- |
| `count` | number | Le nombre de passages. |

**Renvoie** `boolean` L'apprentissage continue.

### stop()

Arrête l'apprentissage : le réseau garde ce qu'il a appris.

### outputs()

Les sorties du réseau pour la grille (`null` sans réseau).

### recognized()

Le chiffre reconnu sur la grille (`null` sans réseau).

### testStability(tests, noise)

Le test de stabilité : chaque chiffre, perturbé de `noise` pixels, `tests` fois ; le pourcentage de bonnes réponses.

| Paramètre | Type | Description |
| --- | --- | --- |
| `tests` | number | Le nombre de tirages pour chaque chiffre. |
| `noise` | number | Le nombre de pixels inversés. |

**Renvoie** `{rate: number, digits: number[], tests: number, noise: number}|null` Le résultat (`null` sans réseau).

### testSpread(tests)

Le test de répartition : une grille tirée au hasard, dont un pixel est inversé à chaque pas ; le nombre de fois
où chaque chiffre est reconnu. Un réseau qui ne privilégie aucun chiffre répond chacun à peu près autant.

| Paramètre | Type | Description |
| --- | --- | --- |
| `tests` | number | Le nombre de pas. |

**Renvoie** `{counts: number[], tests: number}|null` Le résultat (`null` sans réseau).
