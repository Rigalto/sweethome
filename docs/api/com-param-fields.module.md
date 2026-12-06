# com-param-fields

Module `com-param-fields` · groupe `config` · source [`components/config/com-param-fields.mjs`](../../components/config/com-param-fields.mjs)

La définition des briques des tableurs de Google Drive : pour chaque brique, ses attributs et ses champs, dans
l'ordre des colonnes du tableur et de la fiche. La définition ne dépend que de la brique, pas de l'univers : un
calepin a les mêmes champs dans tous les univers.

Une brique :

| Attribut | Rôle |
| --- | --- |
| `textsInSheet` | les textes sont dans le tableur (`true`) ou dans des fichiers `.md`, un dossier par fiche |
| `sort` | le tri par défaut de la liste : le nom d'un champ, précédé de `-` pour l'ordre décroissant |
| `caption` | le nom affiché d'une fiche (liens, parcours, confirmations, navigation) : `fiche => texte` ; sans lui, l'étiquette (`label`) |
| `searchable` | la brique est dans la recherche (`true` par défaut) ; `false` : pas de colonne « Termes » |
| `linkDate` | le champ date montré dans la liste des liens d'une autre fiche |
| `fields` | les champs, dans l'ordre |

Un champ :

| Attribut | Rôle |
| --- | --- |
| `name` | le nom court : clé de la fiche en mémoire, partie des noms d'items |
| `column` | la colonne du tableur (1, 2…) ; l'ordre des champs est celui de la liste et de la fiche |
| `label` | le libellé : en-tête de la colonne du tableur, titre de colonne de la liste, étiquette de la fiche |
| `tooltip`, `placeholder` | l'aide du champ, le texte d'attente de la saisie |
| `format` | `text`, `label` (une étiquette : un texte sans `/`, `\`, `#`, `?` ni `%`, pattern `cardLabel`), `textarea`, `integer`, `date` (AAAA-MM-JJ), `url`, `enum` (énuméré à saisie libre, le groupe compris ; ses valeurs sont celles des fiches), `enum\|Loggia\|Potager` (énuméré à valeurs fixes : liste fermée, triée dans l'ordre déclaré, hors du panneau des énumérés), `checkbox\|Validé\|En cours` (un énuméré de valeur `yes` ou `no`, avec les libellés de `yes` et de `no`), `ref\|pot-plt\|label` (une autre fiche : son identifiant est gardé, le champ `label` de la fiche de la table `pot-plt` est montré ; liste fermée des fiches, triée sur ce champ ; une plantation : suivie de l'icône vers le plan), `isbn` (ISBN-10, ISBN-13, pseudo-ISBN 977 ; tirets et espaces retirés à l'enregistrement ; l'icône vers Open Library, sauf 977 ; en saisie, le bouton qui remplit les champs de `fills`), `map\|plv` (`x,y` sur le plan de la brique `plv` de l'univers courant, suivi de l'icône qui l'y montre, marque rouge comprise), `coord` (`x,y` en cm sur le plan de la brique `pli` du même univers, suivi de l'icône qui y montre le pot de la fiche, par son étiquette), `size` (`x,y`, des dimensions en cm), `geo` (`latitude,longitude` en degrés décimaux, pattern `coord` ; suivi de l'icône qui montre le lieu dans Google Maps) |
| `listable`, `cardable`, `editable` | dans la liste, dans la fiche, modifiable (`true` par défaut) |
| `visible` | colonne affichée tant que l'utilisateur n'a pas choisi ses colonnes (`true` par défaut) |
| `sortable`, `filtrable` | la colonne trie la liste, le champ filtre la liste (`false` par défaut) |
| `align` | `left`, `center`, `right` dans la liste |
| `layout` | la place dans la fiche : `none`, `header-left`, `header-right`, `long`, `long\|bold`, `short`, `footer-left`… |
| `compulsory`, `uniq` | obligatoire, unique dans la brique et l'univers (`false` par défaut) |
| `after` | (format `date`) le nom d'un autre champ date : la date ne peut pas le précéder (vides : rien n'est contrôlé) |
| `datePrefix` | (étiquette) le nom d'un champ date : remplie, l'étiquette commence par elle (AAAAMMJJ), une espace, un texte ; mise à jour quand la date change (saisie, liste), `_1`, `_2`… ajoutés si elle existe déjà ; vide : l'étiquette est laissée telle quelle |
| `fills` | (format `isbn`) les champs remplis par Open Library : `{title, author, publisher, published}` → noms des champs |
| `pattern` | le nom d'une expression régulière de `validationPattern` (`com-param-brick.mjs`) que la valeur doit suivre (`integerPositive`…) |
| `default` | la valeur d'une nouvelle fiche ; `-` pour une date : la date du jour, aussi pour une fiche dupliquée |
| `countword` | le nombre de mots du texte va dans le champ de format `integer` nommé `words` |
| `chapterText` | (format `textarea`, scènes des romans) le texte n'est pas dans le tableur : il est dans le fichier Markdown du chapitre de la fiche (champ `parent`), en un bloc précédé de `# <id>` (`com-chapters.mjs`) |
| `computed` | calculé à l'affichage, pas dans le tableur : les colonnes `card` et `date` des liens ; les totaux des romans, tomes et chapitres (`words`, `target`, `start`, `end`, `bible`, d'après leurs scènes, `novelTotals` de `com-novels.mjs`) |
| `novelLabel` | (étiquette) calculée d'après la place de la fiche dans son roman (`novelLabels` de `com-novels.mjs`) : T02, T02-C16, T02-C16-S03 (07/07/2018) ; pas saisie |

Les colonnes calculées (`DERIVED_FIELDS`), communes à toutes les briques, suivent les champs de la brique : les
fichiers que SweetHome a placés dans le dossier Google Drive de la fiche, ses liens sortants et ses termes de
recherche, mis à jour par SweetHome (ni affichés, ni modifiables). Une colonne d'un tableur qu'aucun champ ne décrit
(ajoutée à la main dans le tableur, par exemple) n'est ni lue ni écrite : elle garde ses valeurs (`DriveSheet`).

## Exports

| Nom | Type | Description |
| --- | --- | --- |
| `cardScopes` | const |  |
| `DERIVED_FIELDS` | const | Les colonnes calculées, communes à toutes les briques, après leurs champs : tenues à jour par SweetHome, ni affichées dans la liste ou la fiche, ni modifiables. |
| `cardBricks` | const |  |
| `brickFields` | function | Les champs d'une brique, avec les valeurs par défaut, puis les colonnes calculées (dans les colonnes du tableur qui suivent celles de la brique ; pas pour la table des liens, `lien`). Sont ajoutés : `kind` (le format sans ses libellés : `checkbox`, `enum` ; `text` pour `label`), `labels` (pour `checkbox` : les libellés de `yes` et de `no` ; pour un énuméré fixe : ses valeurs), `fixed` (un énuméré à valeurs fixes), `pattern` (`cardLabel` pour `label`, `map` pour `coord` et `size`, `coord` pour `geo`) `ref` (pour `ref` : `{scope, field}`, la table citée et le champ montré) et `plan` (pour `map` : la brique du plan). |
| `sheetColumns` | function | Les champs d'une brique dans l'ordre des colonnes du tableur, sans les colonnes calculées (`computed`) ni le texte gardé dans le fichier d'un chapitre (`chapterText`). |
| `isCardScope` | function | Si un univers et une brique ont une liste de fiches (un tableur de Google Drive). |

## Détails

### DERIVED_FIELDS

Les colonnes calculées, communes à toutes les briques, après leurs champs : tenues à jour par SweetHome, ni
affichées dans la liste ou la fiche, ni modifiables.

| Champ | Colonne | Contenu |
| --- | --- | --- |
| `files` | Fichiers | les fichiers placés par SweetHome dans le dossier Google Drive de la fiche, un nom par ligne |
| `links` | Liens | les fiches et les fichiers d'autres fiches cités par le texte |
| `terms` | Termes | les termes de recherche de la fiche, séparés par des espaces |
| `textTerms` | Termes du texte | (une brique dont le texte est dans un fichier, `chapterText` : les scènes) les termes de recherche de ce texte, tenus à jour à chaque écriture du texte |

### brickFields()

Les champs d'une brique, avec les valeurs par défaut, puis les colonnes calculées (dans les colonnes du tableur qui
suivent celles de la brique ; pas pour la table des liens, `lien`). Sont ajoutés : `kind` (le format sans ses
libellés : `checkbox`, `enum` ; `text` pour `label`), `labels` (pour `checkbox` : les libellés de `yes` et de `no` ;
pour un énuméré fixe : ses valeurs), `fixed` (un énuméré à valeurs fixes), `pattern` (`cardLabel` pour `label`, `map` pour `coord` et `size`, `coord` pour `geo`) `ref`
(pour `ref` : `{scope, field}`, la table citée et le champ montré) et `plan` (pour `map` : la brique du plan).

| Paramètre | Type | Description |
| --- | --- | --- |
| `brick` | string | La brique. |

**Renvoie** `object[]` Les champs ; `[]` pour une brique qui n'est pas décrite.

### sheetColumns()

Les champs d'une brique dans l'ordre des colonnes du tableur, sans les colonnes calculées (`computed`) ni le texte
gardé dans le fichier d'un chapitre (`chapterText`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `fields` | object[] | Les champs (`brickFields`). |

**Renvoie** `object[]` 

### isCardScope()

Si un univers et une brique ont une liste de fiches (un tableur de Google Drive).

| Paramètre | Type | Description |
| --- | --- | --- |
| `univers` | string | L'univers. |
| `brick` | string | La brique. |

**Renvoie** `boolean` 
