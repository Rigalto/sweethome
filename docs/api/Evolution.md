# Evolution

Classe `Evolution` · groupe `simu-components` · source [`components/simu-components/simu-evolution.mjs`](../../components/simu-components/simu-evolution.mjs)

Le monde : la grille (barrières, créatures, phéromones), la population, les pas et les générations. Sans DOM ni
bus ; le hasard vient de `random` (graine pour les tests).

`cells` : -2 barrière, -1 vide, sinon le numéro de la créature. `signals` : les phéromones (0 à 255).

## Méthodes

### get alive

Les créatures vivantes.

### creatureAt(x, y)

La créature d'une case, ou `null`.

### computeZone()

Recalcule les cases qui sauvent (critère, taille ou barrières changés).

### setSelection(value)

Change le critère de sélection (aussitôt).

### setBarrier(value)

Change les barrières : aussitôt au début d'une génération, sinon à la suivante.

### barrierDistance(x, y)

La distance d'une case à la barrière la plus proche (Infinity sans barrière).

### adjacent(x, y, self = false)

Le nombre de créatures dans les huit cases voisines (et la case elle-même avec `self`).

### paired(c)

Critère « par paires » (biosim4) : pas au bord, une seule voisine, qui n'en a pas d'autre.

### survives(c)

La créature remplit-elle le critère de sélection ?

### emit(x, y)

Dépose des phéromones autour d'une case (biosim4 : 1 dans un rayon de 1,5, 2 de plus au centre).

### get radioactiveX

Le mur radioactif du moment (x), ou `null` : celui de gauche pendant la première moitié, puis celui de droite.

### advance()

Un pas : chaque créature vivante perçoit, réfléchit, agit ; puis la radioactivité et l'évaporation des
phéromones ; au dernier pas, la sélection et la génération suivante.

**Renvoie** `boolean` Une génération s'est terminée.

### endGeneration()

La sélection, puis la génération suivante (enfants des survivantes, ou une population au hasard s'il n'y en a pas).

### measureDiversity(pairs = 200)

La diversité génétique : deux fois l'écart moyen entre deux génomes tirés au hasard (1 : des génomes au hasard,
0 : tous identiques).
