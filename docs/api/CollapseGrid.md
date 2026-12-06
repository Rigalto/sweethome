# CollapseGrid

Classe `CollapseGrid` · groupe `simu-components` · source [`components/simu-components/simu-collapse.mjs`](../../components/simu-components/simu-collapse.mjs)

La grille et l'algorithme Wave Function Collapse, sur un lot de tuiles. Chaque case garde les tuiles encore
possibles ; à chaque pas :
1. **observation** : la case encore indécise d'entropie la plus faible (entropie de Shannon des poids de ses tuiles
   possibles ; à égalité, au hasard) reçoit une tuile tirée selon les poids ;
2. **propagation** : de proche en proche, chaque voisine perd les tuiles dont le bord ne raccorde avec aucune tuile
   possible de la case, tant que des cases perdent des tuiles ;
3. **reprise** : si une case n'a plus aucune tuile possible (une contradiction), les tuiles posées dans un disque
   autour d'elle sont retirées, et les possibilités recalculées ; le disque grandit tant que les reprises se
   suivent sans que l'image avance. Quand il couvre toute la grille sans plus de succès, l'image est abandonnée
   (`abandoned` : certains lots ne se raccordent pas sur un tore de toutes les tailles).

Les cases changées depuis le dernier dessin sont dans `changed` ; la tuile posée de chaque case dans `tile` (-1 :
aucune).

## Méthodes

### constructor(tiles)

| Paramètre | Type | Description |
| --- | --- | --- |
| `tiles` | object[] | Les tuiles du lot. |

### init(width, height, torus)

Fixe la taille et les bords ; la grille est vide jusqu'au `clear`.

| Paramètre | Type | Description |
| --- | --- | --- |
| `width` | number | Le nombre de cases en largeur. |
| `height` | number | En hauteur. |
| `torus` | boolean | Le bord droit touche le bord gauche, le haut touche le bas. |

### clear(allowed)

Vide la grille.

| Paramètre | Type | Description |
| --- | --- | --- |
| `allowed` | number[] | Les indices des tuiles permises. |

### get done

La grille est complète.

### get impossible

Aucune tuile n'est permise : l'image est impossible.

### step(random)

Un pas : observation, propagation, et reprise si besoin.

| Paramètre | Type | Description |
| --- | --- | --- |
| `random` | Random | Le générateur. |

**Renvoie** `boolean` Un pas a été fait (faux : grille complète ou image impossible).
