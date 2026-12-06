# Flock

Classe `Flock` · groupe `simu-components` · source [`components/simu-components/simu-flock.mjs`](../../components/simu-components/simu-flock.mjs)

La nuée : les oiseaux (`set`, sur le socle `ParticleSet`) dans une zone (`area`), et un pas de leur vol.

À chaque pas, chaque oiseau regarde ses voisins (ceux qu'il voit : dans son champ de vision) et calcule trois
virages (« steering » de Reynolds : la vitesse voulue moins la vitesse actuelle, bornée par la force maximale) :
- **alignement** : vers la direction moyenne de ses voisins ;
- **cohésion** : vers la position moyenne de ses voisins ;
- **séparation** : à l'opposé des voisins trop proches, d'autant plus qu'ils sont près.

Les voisins sont, au choix, ceux qui sont à moins de la distance de chaque règle (`radius`), ou les 7 plus proches,
quelle que soit leur distance (`nearest` ; la séparation garde sa distance). Tous les virages sont calculés avant
de déplacer un oiseau : l'ordre des oiseaux ne compte pas.

## Méthodes

### constructor(area)

| Paramètre | Type | Description |
| --- | --- | --- |
| `area` | Area | La zone. |

### populate(count, speed, random)

Une nouvelle population, tirée au hasard.

| Paramètre | Type | Description |
| --- | --- | --- |
| `count` | number | Le nombre d'oiseaux. |
| `speed` | number | La vitesse maximale. |
| `random` | Random | Le générateur. |

### step(s)

Un pas : les virages de tous les oiseaux, puis leur déplacement.

| Paramètre | Type | Description |
| --- | --- | --- |
| `s` | object | Les réglages (`flockSettings`). |
