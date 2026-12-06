# ForceMatrix

Classe `ForceMatrix` · groupe `simu-components` · source [`components/simu-components/simu-particles.mjs`](../../components/simu-components/simu-particles.mjs)

La matrice des forces entre espèces : pour la particule d'espèce `i` et sa voisine d'espèce `j`, la force
`attraction[i × n + j]` (de -1 : attirée, à 1 : repoussée) et la distance d'inversion `inversion[i × n + j]`
(plus près, la force change de sens ; 0 : aucune). La matrice n'est pas symétrique.

Écrite en texte (l'item `simu-particles-forces`) : `n|forces…|inversions…`, ligne par ligne.

## Méthodes

### constructor(colors)

| Paramètre | Type | Description |
| --- | --- | --- |
| `colors` | number | Le nombre d'espèces. |

### randomize(random, rate = 10)

Des forces tirées au hasard : de -1 à 1 (4 décimales), et une distance d'inversion de 5 à 50 pour une part des
cases (les autres : 0).

| Paramètre | Type | Description |
| --- | --- | --- |
| `random` | Random | Le générateur. |
| `rate` | number | La part des cases avec une distance d'inversion, en % (10 par défaut). |

**Renvoie** `ForceMatrix` La matrice.

### toString()

Le texte de la matrice.

### static parse(text, colors)

Lit une matrice.

| Paramètre | Type | Description |
| --- | --- | --- |
| `text` | string | Le texte (`n\|forces…\|inversions…`). |
| `colors` | number | Le nombre d'espèces attendu. |

**Renvoie** `ForceMatrix|null` La matrice, ou `null` si le texte n'est pas une matrice (de `colors` espèces).
