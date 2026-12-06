# view-radar

Module `view-radar` · groupe `view-components` · source [`components/view-components/view-radar.mjs`](../../components/view-components/view-radar.mjs)

Les outils des Livres (brique `rad`, icône Outils) : des onglets sur le roman courant (`com-novels`), choisi dans la
ligne des romans de l'en-tête. Rien n'y modifie les fiches. D'autres onglets viendront (Statistiques, Avancement,
Export, Cohérence…).

## Structure

L'arbre du roman : ses tomes, leurs chapitres, leurs scènes, dans l'ordre de leurs rangs (`children`), numérotés
(tome 2, chapitre 2.5, scène 2.5.3 : leur place parmi leurs frères). Les tomes sont dépliés, les chapitres pliés ; le
bouton au début d'une ligne la plie ou la déplie, « Tout déplier » et « Tout plier » font de même pour tout l'arbre
(l'état est gardé tant que la page est ouverte). Un double clic sur une ligne affiche sa fiche.

| Colonne | Un tome, un chapitre | Une scène |
| --- | --- | --- |
| N° | sa place | sa place |
| Étiquette, Intitulé, Rang | les siens | les siens |
| Mots, Cible | additionnés (`novelTotals`) | les siens |
| Début, Fin | le plus ancien, le plus récent | les siens |
| Avancement | — | le sien |
| Bible | toutes ses scènes | le sien |

La première ligne donne les totaux du roman. La ligne des boutons n'est pas imprimée.

## Synopsis

Le résumé d'un roman, d'un tome ou d'un chapitre : les synopsis (ou les pitchs) de ce qui le compose, dans l'ordre
du livre, en Markdown, affichés, imprimables, et copiés dans le presse-papiers par l'icône « Copier ».

| Choix | Valeurs | Item |
| --- | --- | --- |
| Sur | Roman, Tome, Chapitre ; puis le tome ou le chapitre (ceux du roman courant), placé au montage sur le courant | `view-radar-synopsis-level` |
| Profondeur | 1 à 3 (roman), 1 à 2 (tome), 1 (chapitre), avec une phrase qui la dit (`depthSentence`) | `view-radar-synopsis-depth` |
| Champ | Synopsis, Pitch | `view-radar-synopsis-field` |
| Séparateurs | `---` entre les synopsis | `view-radar-synopsis-separators` |
| Intertitres | le nom affiché de chaque élément (`cardCaption`), en gras | `view-radar-synopsis-headings` |

Le texte (`synopsisMarkdown`) : le nom affiché de ce qui est résumé, en gras, puis `---` ; puis, pour chaque élément
de la profondeur choisie, son intertitre et son synopsis (« Pas de synopsis » s'il est vide), séparés par `---` si
demandé. En profondeur 2 ou 3, les éléments intermédiaires (les tomes, les chapitres) sont des intertitres de
regroupement. La zone des choix et les onglets ne sont pas imprimés (`not-printable`).

## Export

Le texte de toutes les scènes d'un chapitre, pour Sigil : le chapitre se choisit parmi ceux du roman courant (au
montage, le chapitre courant) ; le texte est lu dans le fichier du chapitre (`readScenes` de `com-chapters`), dans
l'ordre des rangs des scènes, montré, et copié dans le presse-papiers par l'icône « Copier » (le code XHTML, à coller
dans la vue « Code » de Sigil ; relu à l'affichage de l'onglet et juste avant la copie). La conversion (`sceneToXhtml`, celle de l'ancien export eBook) :

| Texte de la scène | XHTML |
| --- | --- |
| une ligne | un paragraphe `<p>` |
| `**gras**`, `*italique*`, `++souligné++` | `<b>`, `<i>`, `<u>` |
| `...` | `…` |
| une espace avant `;` `:` `!` `?` `»`, après `«` | `&nbsp;` |
| entre deux scènes | `<hr/>` |

```html
<view-radar></view-radar>
```

## Exports

| Nom | Type | Description |
| --- | --- | --- |
| `structureRows` | function | Les lignes de la structure d'un roman, dans l'ordre du livre : les tomes, sous chacun ses chapitres (s'il est déplié), sous chacun ses scènes (s'il est déplié). |
| `SYNOPSIS_ITEMS` | const | Les items des choix du synopsis. |
| `depthMax` | function | La profondeur la plus grande d'un niveau : 3 pour un roman (ses scènes), 2 pour un tome, 1 pour un chapitre. |
| `depthSentence` | function | La phrase qui dit ce que donne une profondeur : « Synopsis de toutes les scènes de tous les chapitres du tome ». |
| `synopsisMarkdown` | function | Le synopsis d'un roman, d'un tome ou d'un chapitre, en Markdown (voir le module). |
| `sceneToXhtml` | function | Le texte d'une scène (Ricochet Markdown) en XHTML pour Sigil (voir le module) : chaque ligne non vide est un paragraphe ; gras, italique, souligné ; points de suspension ; espaces insécables. Le reste est du texte (`<`, `>`, `&` échappés ; un caractère précédé de `\` est pris tel quel). |
| `chapterToXhtml` | function | Le texte d'un chapitre pour Sigil : ses scènes dans l'ordre, séparées par `<hr/>` ; une scène sans texte est sautée. |

## Détails

### structureRows()

Les lignes de la structure d'un roman, dans l'ordre du livre : les tomes, sous chacun ses chapitres (s'il est
déplié), sous chacun ses scènes (s'il est déplié).

| Paramètre | Type | Description |
| --- | --- | --- |
| `novel` | string | L'identifiant du roman. |
| `tables` | {tomes: object[], chapters: object[], scenes: object[]} | Les tomes, les chapitres, les scènes. |
| `isOpen` | function(object): boolean | Si un tome ou un chapitre est déplié. |

**Renvoie** `{card: object, brick: string, depth: number, number: string, count: number, open: boolean}[]` `depth` : 0
  (tome), 1 (chapitre), 2 (scène) ; `count` : le nombre d'enfants (0 pour une scène).

### depthMax()

La profondeur la plus grande d'un niveau : 3 pour un roman (ses scènes), 2 pour un tome, 1 pour un chapitre.

| Paramètre | Type | Description |
| --- | --- | --- |
| `level` | string | `nov`, `tom` ou `chp`. |

**Renvoie** `number` 

### depthSentence()

La phrase qui dit ce que donne une profondeur : « Synopsis de toutes les scènes de tous les chapitres du tome ».

| Paramètre | Type | Description |
| --- | --- | --- |
| `level` | string | `nov`, `tom` ou `chp`. |
| `depth` | number | La profondeur (1 : les enfants). |
| `field` | string | `synopsis` ou `pitch`. |

**Renvoie** `string` 

### synopsisMarkdown()

Le synopsis d'un roman, d'un tome ou d'un chapitre, en Markdown (voir le module).

| Paramètre | Type | Description |
| --- | --- | --- |
| `options` | object |  |
| `options.root` | object | La fiche résumée. |
| `options.level` | string | Sa brique : `nov`, `tom` ou `chp`. |
| `options.depth` | number | La profondeur (bornée par `depthMax`). |
| `options.field` | string | Le champ : `synopsis` ou `pitch`. |
| `options.separators` | boolean | `---` entre les synopsis. |
| `options.headings` | boolean | Les intertitres (les noms affichés). |
| `tables` | {tomes: object[], chapters: object[], scenes: object[]} | Les tomes, les chapitres, les scènes. |

**Renvoie** `string` 

### sceneToXhtml()

Le texte d'une scène (Ricochet Markdown) en XHTML pour Sigil (voir le module) : chaque ligne non vide est un
paragraphe ; gras, italique, souligné ; points de suspension ; espaces insécables. Le reste est du texte (`<`, `>`,
`&` échappés ; un caractère précédé de `\` est pris tel quel).

| Paramètre | Type | Description |
| --- | --- | --- |
| `text` | string | Le texte de la scène. |

**Renvoie** `string` Les paragraphes, un par ligne.

### chapterToXhtml()

Le texte d'un chapitre pour Sigil : ses scènes dans l'ordre, séparées par `<hr/>` ; une scène sans texte est sautée.

| Paramètre | Type | Description |
| --- | --- | --- |
| `texts` | string[] | Les textes des scènes, dans l'ordre. |

**Renvoie** `string` 
