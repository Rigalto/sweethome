# app-search

Module `app-search` · groupe `app-components` · source [`components/app-components/app-search.mjs`](../../components/app-components/app-search.mjs)

La recherche dans tous les univers : une fenêtre déroulante ouverte par l'icône « Rechercher dans tous les univers »
de la partie droite de l'en-tête (`AppHeaderRight`). On y cherche des mots dans les fiches des briques à fiches
(leur colonne « Termes ») et dans la documentation générée de Ricochet et de SweetHome (leurs fichiers
`search.json`, écrits par `tools/doc.mjs --search`).

- **Les critères** : une section par univers qui a des briques à fiches cherchables (`cardScopes`, sans
  `searchable: false`) : le nom de l'univers en gras, puis ses briques côte à côte, une case par brique ; la section Documentation (Ricochet, SweetHome) ; « tout cocher »,
  « tout décocher » ; le texte cherché ; la flèche plie ou déplie les critères. Ils sont gardés dans des items.
- **La recherche** : au bouton « Rechercher » ou à la touche `Entrée`. Les tableurs des briques cochées sont ouverts
  (leur copie locale, puis Drive), la documentation est lue une fois par page ; une fiche ou une page est trouvée
  quand chaque mot cherché commence l'un de ses termes (`SearchIndex` de Ricochet). Les mots de moins de 3 lettres
  et les mots vides sont ignorés.
- **Les résultats** : la table des fiches (Univers, Brique, Groupe, Étiquette, Intitulé), puis une table par
  documentation (Nom, Type, Groupe, Élément), chacune avec son nombre de lignes, triée par un clic sur l'en-tête
  d'une colonne. Un clic sur une ligne ouvre la fiche ou la page, et ferme la fenêtre ; rouverte, elle montre les
  mêmes résultats, jusqu'à la recherche suivante.

## Exports

| Nom | Type | Description |
| --- | --- | --- |
| `SEARCH_ITEMS` | const | Les items de la recherche : le texte cherché, les critères pliés (`yes`). |
| `scopeItem` | function | L'item d'une case des critères : `app-search-hom-dev`, `app-search-doc-rco`… (`no` : décochée ; cochée tant qu'il n'est pas réglé). |
| `SEARCH_DOCS` | const | Les documentations cherchées : la clé de leur case (`doc-<brique>`), leur nom, leur dossier (celui de `view-apidoc`), la route de leurs pages, les mots vides de leur langue. |
| `searchScopes` | function | Les briques cherchables, par univers : les briques à fiches (`cardScopes`) dont la définition n'a pas `searchable: false`, dans l'ordre des univers puis de leurs briques. |
| `hasSearchWords` | function | Le texte cherché a-t-il des mots ? (Au moins un mot de 3 lettres qui n'est pas un mot vide.) |
| `findCards` | function | Les fiches qui ont tous les mots cherchés (chacun commence l'un de leurs termes, colonnes « Termes » et, pour les scènes, « Termes du texte »). |
| `findPages` | function | Les pages d'une documentation qui ont tous les mots cherchés. |
| `CARD_COLUMNS` | const | Les colonnes de la table des fiches : la clé, le titre. |
| `DOC_COLUMNS` | const | Les colonnes d'une table de documentation (celles de la liste de `view-apidoc`). |
| `cardLine` | function | Une ligne de la table des fiches. |
| `docLine` | function | Une ligne d'une table de documentation. |
| `sortLines` | function | Des lignes triées : par une colonne (`-` devant : l'ordre inverse), puis par étiquette ou nom ; sans tri, la table des fiches suit l'ordre des briques des critères. |
| `AppSearch` | class | Le bouton de la recherche : l'icône `search`, qui ouvre la fenêtre (`app-search-panel`). Dans la liste du téléphone, avec son libellé (`label`). |
| `AppSearchPanel` | class | Le contenu de la fenêtre de la recherche : les critères, le texte, les résultats (voir le module). Il reste dans la page quand la fenêtre est fermée : ses résultats aussi. |

## Détails

### scopeItem()

L'item d'une case des critères : `app-search-hom-dev`, `app-search-doc-rco`… (`no` : décochée ; cochée tant qu'il
n'est pas réglé).

| Paramètre | Type | Description |
| --- | --- | --- |
| `scope` | string | Une brique (`hom-dev`) ou une documentation (`doc-rco`). |

**Renvoie** `string` 

### searchScopes()

Les briques cherchables, par univers : les briques à fiches (`cardScopes`) dont la définition n'a pas
`searchable: false`, dans l'ordre des univers puis de leurs briques.

**Renvoie** `{univers: string, scopes: string[]}[]` Les univers qui en ont.

### hasSearchWords()

Le texte cherché a-t-il des mots ? (Au moins un mot de 3 lettres qui n'est pas un mot vide.)

| Paramètre | Type | Description |
| --- | --- | --- |
| `text` | string | Le texte tapé. |

**Renvoie** `boolean` 

### findCards()

Les fiches qui ont tous les mots cherchés (chacun commence l'un de leurs termes, colonnes « Termes » et, pour les
scènes, « Termes du texte »).

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les fiches d'une table. |
| `text` | string | Le texte cherché. |

**Renvoie** `object[]` Les fiches trouvées, dans l'ordre de la table.

### findPages()

Les pages d'une documentation qui ont tous les mots cherchés.

| Paramètre | Type | Description |
| --- | --- | --- |
| `entries` | object[] | Les entrées de son index (`index.json` : `n`, `k`, `g`, `t`, `p`). |
| `terms` | object | Ses termes (`search.json` : page → termes séparés par des espaces). |
| `text` | string | Le texte cherché. |
| `stopWords` | string[] | Les mots vides de sa langue. |

**Renvoie** `object[]` Les entrées trouvées.

### cardLine()

Une ligne de la table des fiches.

| Paramètre | Type | Description |
| --- | --- | --- |
| `row` | object | La fiche. |
| `scope` | string | Sa brique (`hom-dev`). |

**Renvoie** `{univers: string, brick: string, group: string, label: string, title: string, path: string, order: number}` `order` : la place de la brique dans les critères (le tri par défaut).

### docLine()

Une ligne d'une table de documentation.

| Paramètre | Type | Description |
| --- | --- | --- |
| `entry` | object | L'entrée de l'index (`n`, `k`, `g`, `t`, `p`). |
| `base` | string | La route des pages (`prg/rco`). |

**Renvoie** `{name: string, kind: string, group: string, element: string, path: string}` 

### sortLines()

Des lignes triées : par une colonne (`-` devant : l'ordre inverse), puis par étiquette ou nom ; sans tri, la table
des fiches suit l'ordre des briques des critères.

| Paramètre | Type | Description |
| --- | --- | --- |
| `lines` | object[] | Les lignes. |
| `sort` | string | La clé de la colonne, `''` : l'ordre par défaut. |

**Renvoie** `object[]` Un nouveau tableau.

### AppSearch

Le bouton de la recherche : l'icône `search`, qui ouvre la fenêtre (`app-search-panel`). Dans la liste du téléphone,
avec son libellé (`label`).

```html
<app-search></app-search>
<app-search label="Rechercher dans tous les univers"></app-search>
```

### AppSearchPanel

Le contenu de la fenêtre de la recherche : les critères, le texte, les résultats (voir le module). Il reste dans la
page quand la fenêtre est fermée : ses résultats aussi.
