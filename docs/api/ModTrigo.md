# ModTrigo

Classe `ModTrigo` hérite de `WComponent` · élément `<mod-trigo>` · groupe `mod-components` · source [`components/mod-components/mod-trigo.mjs`](../../components/mod-components/mod-trigo.mjs)

Le module « Trigonométrie » : les calculs utiles à l'écriture des icônes SVG (repère 24 × 24, traits de largeur 2),
pour huit formes : trait oblique, rectangle aux coins arrondis, quart de cercle, arc de cercle coupé par une ligne,
sigmoïde (deux arcs tangents), coin arrondi (l'angle de trois points A, B, C arrondi par un arc de rayon donné :
`roundedCorner`), creusement (le trou qui laisse un trait d'épaisseur donnée dans une forme fermée de droites et
d'arcs : `insetPath` de Ricochet ; le résultat est le seul trou, à coller à la fin du chemin de l'icône),
intersection (de deux droites, `lineLine` : aucun point ou un ; d'une droite et d'un cercle, `lineCircle` : aucun,
un ou deux ; chaque droite donnée par deux points, le cercle par son centre et son rayon ; les boutons font un miroir
horizontal ou vertical de la première droite, ou la tournent de 90° autour du centre du repère, `transformLine`, ou
échangent les deux droites (la seconde est gardée en mode droite/cercle) ;
l'icône de l'en-tête copie les coordonnées des points trouvés).

- **Forme** : une liste (item `modtrigo-item`).
- **Réglages** : les champs (deltas, rayons) et les boutons utiles à la forme ; les autres sont masqués. Chaque réglage
  est un item `modtrigo-*`. Les boutons à plusieurs états (extrémités, pente, rotation, sens, type de ligne de l'arc)
  montrent l'état courant, et leur titre dit ce que fait le clic.
- **Schéma** : la forme dans le repère 24 × 24, ses lignes de repère et les lettres des valeurs calculées ; les
  couleurs sont celles de la palette (lisibles de jour comme de nuit).
- **Résultats** : les valeurs, et le code du chemin (`d`) quand il y en a un ; l'icône de l'en-tête copie ce code
  (ou les valeurs pour le trait oblique).

Les calculs sont des fonctions pures (`SHAPES`) ; seuls les attributs du schéma qui changent sont réécrits.

```html
<mod-container header="Trigonométrie" module="trigo" content="mod-trigo"></mod-container>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `modTrigoDeltaSwap` | entrée |  | Échange Delta X et Delta Y. |
| événement | `modTrigoRadiusSwap` | entrée |  | Échange les deux rayons. |
| événement | `modTrigoLine` | entrée | `{how: string}` | La première droite de l'intersection : miroir `h`, `v`, ou quart de tour `r`. |
| événement | `modTrigoLineSwap` | entrée |  | Échange les deux droites de l'intersection. |
| item | `modtrigo-item` | entrée |  | La forme : `lin`, `rct`, `qrt`, `arc`, `sig`, `cor`, `hol`, `int`. |
| item | `modtrigo-int-mode` | entrée |  | L'intersection : `ll` (deux droites) ou `lc` (une droite et un cercle). |
| item | `modtrigo-x1` | entrée |  | Les points de l'intersection : `modtrigo-x1` … `-y4` (P1, P2 : la première droite ; P3, P4 : la seconde), `modtrigo-xo`, `-yo` (le centre du cercle ; son rayon : `modtrigo-radius`). |
| item | `modtrigo-path` | entrée |  | Le chemin de la forme à creuser (`M…z`). |
| item | `modtrigo-width` | entrée |  | L'épaisseur du trait qui reste autour du trou (2 par défaut). |
| item | `modtrigo-deltax` | entrée |  | Delta X (ou largeur), de 1 à 24. |
| item | `modtrigo-deltay` | entrée |  | Delta Y (ou hauteur), de 1 à 24. |
| item | `modtrigo-radius` | entrée |  | Le rayon (le premier de la sigmoïde). |
| item | `modtrigo-radius2` | entrée |  | Le second rayon de la sigmoïde. |
| item | `modtrigo-rotation` | entrée |  | Quarts de tour vers la droite : 1 à 4. |
| item | `modtrigo-sense` | entrée |  | `yes` : sens horaire. |
| item | `modtrigo-slope` | entrée |  | `plus`, `minus`. |
| item | `modtrigo-square` | entrée |  | `square` : extrémités perpendiculaires ; `trap` : trapézoïdales. |
| item | `modtrigo-arc-mode` | entrée |  | `cut`, `tgt`, `ver`, `hor`. |
| item | `modtrigo-xa` | entrée |  | Les coordonnées des points du coin arrondi : `modtrigo-xa`, `-ya`, `-xb`, `-yb`, `-xc`, `-yc`. |
