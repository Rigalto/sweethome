# Physics

Classe `Physics` · groupe `simu-components` · source [`components/simu-components/simu-physics.mjs`](../../components/simu-components/simu-physics.mjs)

Les particules et leurs lois : les positions et vitesses (`set`, sur le socle `ParticleSet`), le rayon de chacune
(`radius` ; sa masse est le carré de son rayon), dans une zone (`area`).

À chaque pas, selon la simulation :
- **neige** : la pesanteur, le vent et un léger balancement ; chaque flocon a une vitesse maximale proportionnelle
  à sa taille (les petits, plus loin, tombent plus lentement : la parallaxe) ;
- **rebonds** : la pesanteur, puis les chocs entre billes qui se touchent (trouvées par la grille des voisins),
  calculés deux à deux le long de la ligne des centres : la quantité de mouvement est conservée, l'énergie aussi
  quand l'élasticité est de 100 % ; le frottement réduit la vitesse tangentielle ; les billes qui se chevauchent
  sont écartées ;
- **planètes** : chaque astre est attiré par tous ceux qui sont à portée, en raison de leur masse et de l'inverse du
  carré de la distance (Newton) ; l'accélération est bornée (deux astres qui se frôlent ne s'envolent pas), une
  légère friction ralentit tout.

La vitesse est ensuite bornée, la particule déplacée et gardée dans la zone.

## Méthodes

### constructor(area)

| Paramètre | Type | Description |
| --- | --- | --- |
| `area` | PhysicsArea | La zone. |

### populate(s, random)

Une nouvelle population, tirée au hasard selon les réglages.

| Paramètre | Type | Description |
| --- | --- | --- |
| `s` | object | Les réglages (`physicsSettings`). |
| `random` | Random | Le générateur. |

### mass(i)

La masse de la particule `i` : le carré de son rayon.

### maxSpeed(s, i)

La vitesse maximale de la particule `i` : pour la neige, celle de la chute, proportionnelle à la taille ; pour les
rebonds, trois fois la vitesse de départ (une borne de sûreté : l'énergie se conserve en deçà).

| Paramètre | Type | Description |
| --- | --- | --- |
| `s` | object | Les réglages. |
| `i` | number | L'indice. |

### step(s)

Un pas.

| Paramètre | Type | Description |
| --- | --- | --- |
| `s` | object | Les réglages (`physicsSettings`). |

### collide(i, j, e, keep)

Le choc de deux particules, si elles se touchent (une seule fois par paire : seulement si `j > i`) : le long de la
ligne des centres, les vitesses d'un choc entre deux masses (avec l'élasticité `e`) si elles se rapprochent ; la
vitesse tangentielle réduite ; les particules écartées si elles se chevauchent, en raison inverse de leur masse.

| Paramètre | Type | Description |
| --- | --- | --- |
| `i` | number | La première. |
| `j` | number | La seconde. |
| `e` | number | L'élasticité (de 0 à 1). |
| `keep` | number | La part de la vitesse tangentielle gardée (de 0 à 1). |

**Renvoie** `boolean` Elles se touchent.

### energy()

L'énergie cinétique totale (la moitié de la masse fois le carré de la vitesse, sommée).

### momentum()

La quantité de mouvement totale `[px, py]`.
