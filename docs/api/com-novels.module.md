# com-novels

Module `com-novels` · groupe `com-components` · source [`components/com-components/com-novels.mjs`](../../components/com-components/com-novels.mjs)

Le roman courant des Livres, et ce qui en dépend : le roman, le tome et le chapitre courants (items `current-novel`,
`current-tome`, `current-chapter` : les identifiants des fiches, `0` : aucun), les listes filtrées, les valeurs d'une
nouvelle fiche, la numérotation, l'ordre des scènes d'un roman.

- **Choisir** : la ligne choisie de la liste des romans, des tomes ou des chapitres est le niveau courant (`levelOf`,
  `levelContext`) : en choisir une autre en fait le niveau courant et oublie les niveaux en dessous ; la libérer
  (second clic, Échap) laisse ce niveau sans courant. Les listes s'ouvrent depuis la ligne des romans de l'en-tête
  (`app-header-novel`). Ouvrir la fiche d'un roman, d'un tome, d'un chapitre ou d'une scène (un lien, la recherche)
  en fait aussi le niveau courant, avec ses ancêtres (`followCard`) ; la fiche d'un personnage, d'un lieu… change le
  roman courant si elle est d'un autre roman. Une valeur qui n'est pas un identifiant vaut « aucun ». Il n'y a
  pas de scène courante : les scènes sont les feuilles de l'arbre.
- **Filtrer** (`novelRows`) : un roman choisi, les listes ne montrent que lui. Tomes : ceux du roman ; chapitres :
  ceux du tome courant, sinon ceux du roman ; scènes : celles du chapitre courant, sinon du tome, sinon du roman ;
  personnages, lieux, accessoires, intrigues, chronologie : ceux du roman. Les romans et le calepin (commun) ne sont
  pas filtrés. Aucun roman choisi : tout est montré.
- **Ajouter** (`novelDefaults`) : un tome est rattaché au roman courant, un chapitre au tome, une scène au chapitre,
  en dernier (le rang suivant) ; un personnage, un lieu… au roman.
- **Additionner** (`novelTotals`, `withTotals`) : les champs calculés des romans, tomes et chapitres (`computed`,
  pas dans le tableur), d'après leurs scènes : mots et cible additionnés, début le plus ancien, fin la plus récente,
  Bible si toutes les scènes le sont.
- **Numéroter** (`siblingNumber`) : la place d'une fiche parmi celles de son parent, par rang (puis étiquette) :
  tome 2, chapitre 2.5, scène 2.5.3.
- **Étiqueter** (`novelLabels`, `labelChanges`) : l'étiquette des tomes, chapitres et scènes est calculée d'après leur
  place : `T02`, `T02-C16`, `T02-C16-S03 (07/07/2018)` (la date de début de la scène, si elle en a une). Deux chiffres
  au moins : le tri du texte suit l'ordre du livre. Les chapitres sont numérotés sur tout le roman, ou dans chaque
  tome (le champ `numbering` du roman). Les étiquettes sont enregistrées, et refaites dès qu'un rang, un parent, une
  date ou la numérotation change (la ligne des romans, `AppHeaderNovel`, appelle `labelChanges` à chaque changement
  des tables).

Les fonctions qui prennent des tableaux de fiches sont pures (testées) ; `currentNovel`, `setNovelContext`,
`followCard` lisent ou changent les items.

## Exports

| Nom | Type | Description |
| --- | --- | --- |
| `NOVEL_ITEMS` | const | Les items du roman, du tome et du chapitre courants. |
| `NOVEL_ITEM_LIST` | const | Les mêmes, en liste (pour `observeItems`). |
| `NOVEL_LEVELS` | const | Les briques des niveaux : leur ligne choisie est le niveau courant. |
| `levelOf` | function | Le niveau courant d'une brique des niveaux : la ligne à choisir dans sa liste. |
| `levelContext` | function | Les niveaux courants une fois choisie (ou libérée) une ligne de la liste d'un niveau : les niveaux au-dessus gardés, ceux en dessous oubliés. |
| `NOVEL_BRICKS` | const | Les fiches rattachées à un roman (champ `novel`). |
| `novelContext` | function | Le roman, le tome et le chapitre courants, d'après les valeurs des items : un tome sans roman, un chapitre sans tome, une valeur qui n'est pas un identifiant ne comptent pas. |
| `currentNovel` | function | Le roman, le tome et le chapitre courants, lus tout de suite dans les items. |
| `setNovelContext` | function | Change le roman, le tome et le chapitre courants (seulement les items qui changent). |
| `cardContext` | function | Le roman, le tome et le chapitre courants une fois ouverte une fiche des Livres. |
| `contextScopes` | function | Les tables dont dépendent le filtre et les valeurs d'une brique (les ancêtres de ses fiches). |
| `novelRows` | function | Les fiches d'une liste des Livres pour le roman courant (voir le module). |
| `novelTotals` | function | Les totaux des chapitres, des tomes et des romans, d'après leurs scènes : les mots et la cible additionnés, le début le plus ancien, la fin la plus récente (le début d'une scène sans fin), Bible (`yes`) si toutes les scènes le sont. Sans scène : des valeurs vides. |
| `withTotals` | function | Les fiches des romans, des tomes ou des chapitres avec leurs totaux (`novelTotals`) ; les autres telles quelles. |
| `children` | function | Les fiches d'un parent, dans l'ordre de leurs rangs (puis de leurs étiquettes). |
| `siblingNumber` | function | Le numéro d'une fiche parmi celles de son parent (1 : la première). |
| `novelDefaults` | function | Les valeurs d'une nouvelle fiche des Livres, d'après les niveaux courants : son parent et le rang qui suit ceux de ses sœurs (tome, chapitre, scène), ou son roman (personnage, lieu…). |
| `novelScenes` | function | Les scènes d'un roman, dans l'ordre du livre : tome par tome, chapitre par chapitre, par rangs. |
| `cardContextKnown` | function | Si les ancêtres d'une fiche des Livres sont connus (lus) : sinon, `cardContext` ne peut encore rien dire. |
| `novelLabels` | function | Les étiquettes calculées des tomes, chapitres et scènes des romans (voir le module). |
| `labelChanges` | function | Les fiches dont l'étiquette calculée a changé, par table (à enregistrer, rien d'autre changé). |
| `followCard` | function | Change les niveaux courants pour une fiche des Livres ouverte (voir `cardContext`). |

## Détails

### levelOf()

Le niveau courant d'une brique des niveaux : la ligne à choisir dans sa liste.

| Paramètre | Type | Description |
| --- | --- | --- |
| `brick` | string | La brique. |
| `context` | {novel: string, tome: string, chapter: string} | Les niveaux courants. |

**Renvoie** `string|undefined` `undefined` : pas une brique des niveaux.

### levelContext()

Les niveaux courants une fois choisie (ou libérée) une ligne de la liste d'un niveau : les niveaux au-dessus gardés,
ceux en dessous oubliés.

| Paramètre | Type | Description |
| --- | --- | --- |
| `brick` | string | La brique (`nov`, `tom`, `chp`). |
| `id` | string | La ligne choisie (`''` : libérée). |
| `current` | {novel: string, tome: string, chapter: string} | Les niveaux courants. |

**Renvoie** `{novel: string, tome: string, chapter: string}` 

### novelContext()

Le roman, le tome et le chapitre courants, d'après les valeurs des items : un tome sans roman, un chapitre sans tome,
une valeur qui n'est pas un identifiant ne comptent pas.

| Paramètre | Type | Description |
| --- | --- | --- |
| `items` | object | Item → valeur. |

**Renvoie** `{novel: string, tome: string, chapter: string}` Les identifiants ; `''` : aucun.

### currentNovel()

Le roman, le tome et le chapitre courants, lus tout de suite dans les items.

**Renvoie** `{novel: string, tome: string, chapter: string}` 

### setNovelContext()

Change le roman, le tome et le chapitre courants (seulement les items qui changent).

| Paramètre | Type | Description |
| --- | --- | --- |
| `context` | {novel?: string, tome?: string, chapter?: string} | `''` ou absent : aucun. |

### cardContext()

Le roman, le tome et le chapitre courants une fois ouverte une fiche des Livres.

| Paramètre | Type | Description |
| --- | --- | --- |
| `brick` | string | Sa brique. |
| `card` | object | La fiche. |
| `rows` | {tomes: object[], chapters: object[]} | Les tomes et les chapitres. |
| `current` | {novel: string, tome: string, chapter: string} | Les niveaux courants. |

**Renvoie** `{novel: string, tome: string, chapter: string}|null` `null` : inchangés (le calepin, une fiche sans roman,
  des ancêtres pas encore lus).

### contextScopes()

Les tables dont dépendent le filtre et les valeurs d'une brique (les ancêtres de ses fiches).

| Paramètre | Type | Description |
| --- | --- | --- |
| `brick` | string | La brique. |

**Renvoie** `string[]` 

### novelRows()

Les fiches d'une liste des Livres pour le roman courant (voir le module).

| Paramètre | Type | Description |
| --- | --- | --- |
| `brick` | string | La brique. |
| `rows` | object[] | Ses fiches. |
| `context` | {novel: string, tome: string, chapter: string} | Les niveaux courants. |
| `tables` | {tomes: object[], chapters: object[]} | Les tomes et les chapitres. |

**Renvoie** `object[]` 

### novelTotals()

Les totaux des chapitres, des tomes et des romans, d'après leurs scènes : les mots et la cible additionnés, le début
le plus ancien, la fin la plus récente (le début d'une scène sans fin), Bible (`yes`) si toutes les scènes le sont.
Sans scène : des valeurs vides.

| Paramètre | Type | Description |
| --- | --- | --- |
| `tables` | {tomes: object[], chapters: object[], scenes: object[]} | Les tomes, les chapitres, les scènes. |

**Renvoie** `Map<string, {words: number|string, target: number|string, start: string, end: string, bible: string}>` Identifiant d'un chapitre, d'un tome ou d'un roman → ses totaux.

### withTotals()

Les fiches des romans, des tomes ou des chapitres avec leurs totaux (`novelTotals`) ; les autres telles quelles.

| Paramètre | Type | Description |
| --- | --- | --- |
| `brick` | string | La brique. |
| `rows` | object[] | Ses fiches. |
| `tables` | {tomes: object[], chapters: object[], scenes: object[]} | Les tomes, les chapitres, les scènes. |

**Renvoie** `object[]` 

### children()

Les fiches d'un parent, dans l'ordre de leurs rangs (puis de leurs étiquettes).

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les fiches. |
| `parent` | string | L'identifiant du parent. |

**Renvoie** `object[]` 

### siblingNumber()

Le numéro d'une fiche parmi celles de son parent (1 : la première).

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les fiches de sa brique. |
| `id` | string | Son identifiant. |

**Renvoie** `number` `0` : inconnue.

### novelDefaults()

Les valeurs d'une nouvelle fiche des Livres, d'après les niveaux courants : son parent et le rang qui suit ceux de
ses sœurs (tome, chapitre, scène), ou son roman (personnage, lieu…).

| Paramètre | Type | Description |
| --- | --- | --- |
| `brick` | string | La brique. |
| `context` | {novel: string, tome: string, chapter: string} | Les niveaux courants. |
| `rows` | object[] | Les fiches de la brique (les sœurs). |

**Renvoie** `object` Les champs à mettre ; `{}` : aucun.

### novelScenes()

Les scènes d'un roman, dans l'ordre du livre : tome par tome, chapitre par chapitre, par rangs.

| Paramètre | Type | Description |
| --- | --- | --- |
| `novel` | string | L'identifiant du roman. |
| `tables` | {tomes: object[], chapters: object[], scenes: object[]} | Les tomes, les chapitres, les scènes. |

**Renvoie** `object[]` 

### cardContextKnown()

Si les ancêtres d'une fiche des Livres sont connus (lus) : sinon, `cardContext` ne peut encore rien dire.

| Paramètre | Type | Description |
| --- | --- | --- |
| `brick` | string | Sa brique. |
| `card` | object | La fiche. |
| `rows` | {tomes: object[], chapters: object[]} | Les tomes et les chapitres. |

**Renvoie** `boolean` 

### novelLabels()

Les étiquettes calculées des tomes, chapitres et scènes des romans (voir le module).

| Paramètre | Type | Description |
| --- | --- | --- |
| `novels` | object[] | Les romans (`numbering` : `no` pour des chapitres numérotés dans chaque tome). |
| `tables` | {tomes: object[], chapters: object[], scenes: object[]} | Les tomes, les chapitres, les scènes. |

**Renvoie** `Map<string, string>` Identifiant → étiquette (les fiches rattachées à un roman, à un tome, à un chapitre).

### labelChanges()

Les fiches dont l'étiquette calculée a changé, par table (à enregistrer, rien d'autre changé).

| Paramètre | Type | Description |
| --- | --- | --- |
| `novels` | object[] | Les romans. |
| `tables` | {tomes: object[], chapters: object[], scenes: object[]} | Les tomes, les chapitres, les scènes. |

**Renvoie** `{'rom-tom': object[], 'rom-chp': object[], 'rom-scn': object[]}` 

### followCard()

Change les niveaux courants pour une fiche des Livres ouverte (voir `cardContext`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `brick` | string | Sa brique. |
| `card` | object | La fiche. |
| `rows` | {tomes: object[], chapters: object[]} | Les tomes et les chapitres. |
