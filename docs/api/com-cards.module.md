# com-cards

Module `com-cards` · groupe `com-components` · source [`components/com-components/com-cards.mjs`](../../components/com-components/com-cards.mjs)

Les fiches, dans Google Drive : une table par univers et brique, gardée dans un
tableur (`SweetHome/data/<univers>/<brique>/<univers>-<brique>`, onglet `fiches`) par `DriveSheet` de Ricochet, avec
sa copie locale dans IndexedDB. La table entière est en mémoire ; les colonnes viennent de la définition de la brique
(`com-param-fields.mjs`).

Les en-têtes des colonnes du tableur sont les libellés des champs (`label`), dans l'ordre de leur `column` ; en
mémoire, une fiche a une clé par nom de champ (`name`).

Ouverture d'une table (`openCards(scope)`) :

1. la copie locale, tout de suite, si ce navigateur en a une (état `cache`) ;
2. puis le tableur de Drive, si le compte Google est connecté (état `ready`), **toujours après les items de
   configuration** : une table attend que les items aient été lus dans Drive (`driveConfigPulled`), au lancement, à
   la connexion et au rafraîchissement ; sans connexion, la copie locale reste, ou l'état est `signed-out` (elle est
   lue à la connexion) ;
3. le tableur n'existe pas : la table est `absent`, et l'utilisateur confirme la création d'un tableur vide.

**Une table est lue une fois par page**, comme dans l'ancien SweetHome : ensuite la mémoire fait foi, et les vues qui
l'ouvrent de nouveau ne relisent rien (le quota de lecture de Sheets est de 60 lectures par minute). Les
changements faits ailleurs (autre fenêtre, autre ordinateur, à la main) ne sont pas perdus : avant chaque envoi,
Ricochet compare la version du tableur dans Drive, et relit et fusionne s'il a changé. Pour les voir ici : le bouton
« Mettre à jour toutes les informations » (`forgetCards`), qui vide les tables : celles déjà ouvertes dans la page
sont relues après les items, les autres à leur ouverture.

Les états d'une table : `loading`, `cache`, `ready`, `absent` (pas de tableur : créé à la demande), `creating`,
`signed-out`, `error` (avec son message).

La table des liens entre fiches (`LINK_SCOPE`, `lnk`) est une table comme les autres, sans univers : un tableur
`SweetHome/data/lnk/liens` (créé vide à la demande) ; ses colonnes calculées (`card`, `date` : la fiche liée) ne sont
pas dans le tableur.

Chaque table est aussi une table de `data-field` de Ricochet (`defineTable`), au nom de son univers et de sa brique :
`data-field="prg-not/<id>/<champ>"` modifie un champ d'une fiche (la modification dans la liste). La valeur passe les
contrôles de la saisie pour ce champ (`fieldErrors`) ; acceptée, elle est enregistrée avec la date de modification
(`saveField`), sans redessiner la liste ; refusée, `cardsFieldRefused` donne les raisons.

## Exports

| Nom | Type | Description |
| --- | --- | --- |
| `SHEET_TAB` | const | L'onglet des fiches, dans le tableur d'une brique. |
| `LINK_SCOPE` | const | La table des liens entre fiches (une table sans univers : tableur `SweetHome/data/lnk/liens`). |
| `newCardId` | const | Un nouvel identifiant de fiche : l'univers et la brique (6 lettres), la date en base 36 (8 caractères, rangés par date de création), et 2 caractères au hasard. |
| `isYes` | function | Si une valeur de case à cocher vaut `yes` (sans tenir compte des majuscules ni des espaces). |
| `fold` | function | Un texte pour comparer : en minuscules, sans les accents. |
| `collate` | function | Compare deux textes pour un tri : sans la casse ni les accents (`fold`), les nombres dans l'ordre numérique (« 2 mm » avant « 10 mm »). |
| `enumValues` | function | Les valeurs d'un champ énuméré : celles des fiches, sans doublon (sans tenir compte des majuscules ni des accents : la première écriture est gardée), triées, avec leur nombre de fiches. Un énuméré fixe : ses valeurs déclarées, dans leur ordre, même sans fiche ; puis celles des fiches qui n'en sont pas (un tableur changé à la main). |
| `renamedCards` | function | Les fiches où un énuméré a une valeur (sans tenir compte des majuscules ni des accents, ni des espaces autour), avec la nouvelle valeur : celles à réécrire pour renommer la valeur. Une fiche qui a déjà exactement la nouvelle valeur n'y est pas. Une nouvelle valeur déjà prise par d'autres fiches fusionne les deux valeurs. |
| `renameEnumValue` | function | Renomme une valeur d'un énuméré dans toutes les fiches d'une table (`renamedCards`) : tout de suite en mémoire, puis dans Drive. La date de modification des fiches ne change pas. Il faut la table lue dans Drive (état `ready`) : une copie locale peut ignorer des fiches changées ailleurs. |
| `filterCards` | function | Les fiches qui passent les filtres. |
| `sortCards` | function | Les fiches triées par un champ ; à égalité, par le tri de la brique, puis par identifiant. |
| `CARD_ITEMS` | const | Les items de configuration d'une liste de fiches (`$` : l'univers et la brique de la route). La liste des liens d'une fiche a les mêmes, préfixés `view-links` (`LINK_ITEMS`) : le `$` reste l'univers et la brique de la fiche affichée (des réglages par brique). |
| `LINK_ITEMS` | const | Les items de configuration de la liste des liens d'une fiche (voir `CARD_ITEMS`). |
| `listKind` | function | La table d'une liste : celle des fiches de la route, ou celle des liens (attribut `lien`). |
| `choiceFields` | function | Les champs d'une brique qui filtrent par une valeur choisie : les énumérés (le groupe compris) et les cases à cocher. |
| `cardFilterItems` | function | Tous les items des filtres d'une brique. |
| `shownColumns` | function | Les colonnes affichées : celles de l'item, dans l'ordre de la définition ; sans item, celles que la définition affiche (`visible`). |
| `choiceOptions` | function | Les options du sélecteur d'un champ : les valeurs d'un énuméré (avec leur nombre de fiches), ou les deux libellés d'une case à cocher. |
| `listSort` | function | Le tri en vigueur d'une liste : celui de l'item, sinon celui de la brique. |
| `listedCards` | function | Les fiches de la liste, filtrées et triées selon ses items : l'ordre de la liste, que suivent aussi les boutons « précédente » et « suivante » de la fiche. |
| `listItems` | function | Les items qui font l'ordre de la liste : le tri et les filtres. |
| `cardLayout` | function | La disposition d'une fiche en visualisation, d'après le `layout` de ses champs (dans l'ordre de la définition) : l'en-tête (`header-left`, `header-right`), les cellules sur deux colonnes (`short` : une colonne ; `long` : toute la ligne, une cellule courte seule avant elle étant complétée par une cellule vide), et le pied (`footer-left`, montré même pour un champ `cardable: false` : le nombre de mots, automatique). Les champs `layout: 'none'`, les autres champs `cardable: false` et les champs vides sont omis. |
| `CELL_LIMIT` | const | Le nombre de caractères au plus d'une cellule de Google Sheets. |
| `editableFields` | function | Les champs modifiables d'une fiche, dans l'ordre de la définition : ceux de la fiche (`cardable`), modifiables (`editable`), et placés (`layout` autre que `none`). |
| `datedLabel` | function | L'étiquette d'une fiche datée (`datePrefix`) : la date (AAAAMMJJ), une espace, le texte de l'étiquette sans son ancienne date (les chiffres du début, jusqu'à 8, suivis d'une espace) ; sans date valide : l'étiquette telle quelle. |
| `uniqueLabel` | function | Une étiquette qui n'est pas déjà prise : elle-même, sinon suivie de `_1`, `_2`… |
| `datedCard` | function | Une fiche dont l'étiquette suit sa date (`datePrefix` du champ étiquette, `datedLabel`) : changée, l'étiquette est rendue unique (`uniqueLabel`) parmi celles des autres fiches ; sans changement, la fiche elle-même. |
| `crossErrors` | function | Les contrôles entre champs d'une fiche : une date qui précède celle de son champ `after` ; une étiquette datée (`datePrefix`) qui ne commence pas par sa date suivie d'un texte. |
| `checkCard` | function | Les erreurs d'une fiche avant son enregistrement : un champ obligatoire vide, une valeur unique déjà prise (sans tenir compte des majuscules ni des accents), un texte trop long pour une cellule du tableur (`textsInSheet`), une date invalide, et (`cross`) les contrôles entre champs (`crossErrors`). |
| `listEditableFields` | function | Les champs modifiables directement dans la liste (un clic) : affichés dans la liste, modifiables, case à cocher, énuméré ou date. |
| `fieldErrors` | function | Pourquoi un champ d'une fiche ne peut pas recevoir une valeur par `data-field` (une modification dans la liste) : la table pas encore lue dans Drive, une fiche inconnue, un champ non modifiable, une case ni `yes` ni `no`, et les contrôles de la saisie de la fiche pour ce champ (`checkCard`). |
| `finishCard` | function | La fiche prête à être enregistrée : les valeurs nettoyées (espaces aux bouts), la date de modification, le nombre de mots des textes (`countword`, dans le champ `words`), ses références sortantes (`cardLinks`, colonne « Liens », une par ligne) et ses termes de recherche (`cardTerms`, colonne « Termes », séparés par des espaces). |
| `cardLinks` | function | Les références sortantes d'un texte (colonne « Liens ») : les fiches citées (`#card/<id>`, ou un chemin `#<univers>/<brique>/table/<id>…`) et les fichiers d'autres fiches (`<id>/<nom>`, nom décodé) ; ni la fiche elle-même, ni ses propres fichiers (colonne « Fichiers »). Elles disent, sans relire les textes, quelles fiches citent une fiche ou ses fichiers. |
| `cardRow` | function | Une fiche d'une brique à fiches, par son identifiant : `null` si elle n'existe pas (sa table est lue), `undefined` si on ne peut pas le savoir (sa brique n'a pas de fiches, ou sa table n'est pas encore lue). |
| `brokenLink` | function | Si un lien d'un texte ne mène à rien : la fiche citée (`#card/<id>`, `#<univers>/<brique>/table/<id>…`) n'existe pas, ou le fichier d'une autre fiche (`<id>/<nom>`) n'est pas dans sa colonne « Fichiers ». Un lien qu'on ne peut pas vérifier (brique sans fiches, table pas lue, adresse ordinaire, fichier de la fiche elle-même) n'est pas cassé. |
| `brokenLinks` | function | Les liens d'un texte qui ne mènent à rien (`brokenLink`), une fois chacun. |
| `citingRows` | function | Les fiches d'une liste qui citent une fiche ou ses fichiers, d'après leur colonne « Liens » (`cardLinks`) : sans relire leurs textes. |
| `citingCards` | function | Les fiches des briques à fiches (tables ouvertes) qui citent une fiche ou ses fichiers (`citingRows`). |
| `deleteCard` | function | Supprime une fiche : son dossier dans Google Drive à la corbeille (avec tout ce qu'il contient ; Drive le garde 30 jours), puis sa ligne du tableur. Demande le compte Google connecté : sinon, rien n'est fait (une ligne retirée sans son dossier le laisserait orphelin). Une erreur sur le dossier arrête tout : la fiche reste. Ses liens avec les autres fiches sont supprimés aussi (la table des liens lue dans Drive). |
| `moveUniverses` | function | Les univers vers lesquels une fiche peut être déplacée : ceux où sa brique a des fiches (`cardScopes`), sauf le sien, dans l'ordre de `universArray`. |
| `movedCardId` | function | L'identifiant d'une fiche déplacée dans un autre univers : seul l'univers change (`prgnotmw1abc2d4e` → `gamnotmw1abc2d4e`) ; les 10 derniers caractères, uniques, restent. |
| `renameCardRefs` | function | Réécrit les adresses des liens et des images d'un texte qui citent une fiche, pour son nouvel identifiant ; le texte lui-même ne change pas. |
| `renamedCard` | function | Une fiche dont les textes citent une fiche déplacée : ses textes réécrits (`renameCardRefs`), sa colonne « Liens » refaite ; ses dates ne changent pas. La fiche déplacée elle-même aussi (son nouvel identifiant déjà mis). |
| `renamedLinks` | function | Les liens d'une fiche déplacée, avec son nouvel identifiant (des copies) ; leurs dates ne changent pas. |
| `openMoveTables` | function | Ouvre les tables touchées par le déplacement d'une fiche : celles des briques à fiches et celle des liens ; il les faut lues dans Drive (`ready` ; la table des liens peut ne pas avoir de tableur), pas seulement dans la copie du navigateur, qui pourrait écraser des changements plus récents. |
| `moveCard` | function | Déplace une fiche dans un autre univers, avec sa brique : elle prend un nouvel identifiant (`movedCardId`), et tout ce qui la cite le suit ; aucune date ne change. Les étapes, dans cet ordre (l'ancienne fiche disparaît en dernier) : |
| `cardTerms` | function | Les termes de recherche d'une fiche (colonne « Termes ») : ses champs de texte et ses textes affichés dans la fiche (étiquette, titre, texte…), le Markdown réduit au texte visible (`markdownToText`), découpés par `searchTerms` de Ricochet avec les mots vides français. |
| `textTerms` | function | Les termes de recherche d'un texte rangé dans un fichier (le texte d'une scène, `chapterText`) : la colonne `textTerms`, cherchée avec `terms`. |
| `cardFiles` | const | Les fichiers des fiches dans Google Drive (images du texte, pièces jointes) : un dossier par fiche, `SweetHome/data/<univers>/<brique>/<id>/`, créé à l'envoi de son premier fichier (`cardFolder`). Le texte les cite par leur nom (`![Plan](plan.png)`, `[Notice](notice.pdf)`), ou par l'identifiant et le nom pour le fichier d'une autre fiche (`prgnotmw1abc2d4e/plan.png`) : voir `cardFileRef`. Un `DriveFiles` de Ricochet. |
| `readPlan` | function | Le texte d'un plan en SVG gardé dans Google Drive (`SweetHome/data/<dossier>/<nom>`), lu une fois par page (oublié par `forgetCards`). Les fichiers que l'application n'a pas envoyés ne sont pas vus (droit `drive.file`) : un plan se remplace par `sendPlan`. |
| `sendPlan` | function | Remplace un plan en SVG dans Google Drive (le fichier du même nom, son identifiant gardé) ; la page le voit aussitôt. |
| `isCardId` | function | Si un texte est un identifiant de fiche (univers et brique, puis 10 caractères : `prgnotmw1abc2d4e`). |
| `cardFolder` | function | Le dossier d'une fiche, sous `SweetHome/data` : `<univers>/<brique>/<id>` (`prg/not/prgnotmw1abc2d4e`). |
| `cardFileSrc` | function | L'adresse d'un fichier dans le Markdown d'une fiche : son nom, ou `<id>/<nom>` pour le fichier d'une autre fiche. |
| `cardFileRef` | function | Le fichier de fiche cité par une adresse du Markdown d'une fiche, ou `null` pour une adresse ordinaire (avec un schéma comme `https:`, ou commençant par `/`, `#`, `?`, `.`). |
| `fileNames` | function | Les noms des fichiers d'une cellule « Fichiers » (un nom par ligne). |
| `filesCell` | function | La cellule « Fichiers » d'une liste de noms : triés, sans doublon, un par ligne. |
| `cardScope` | function | L'univers et la brique d'une fiche, d'après son identifiant : `prg-not` pour `prgnotmw1abc2d4e`. |
| `refRow` | function | La fiche citée par un champ `ref` (son identifiant), dans sa table (`field.ref.scope`) ; `null` : aucune, table pas encore lue, fiche absente. |
| `refText` | function | Le texte montré d'un champ `ref` : le champ `field.ref.field` de la fiche citée ; `''` sinon. |
| `cleanIsbn` | function | Un ISBN tel qu'il est gardé : sans tirets ni espaces, `X` en majuscule. |
| `realIsbn` | function | Un ISBN qu'Open Library peut connaître : ISBN-10 ou ISBN-13 (978, 979), pas un pseudo-ISBN 977. |
| `openLibraryDate` | function | La date de publication donnée par Open Library (`publish_date`, souvent incomplète) en `AAAA-MM-JJ` : le mois et l'année seuls donnent le premier du mois ; l'année seule, le 1er janvier ; `''` si elle n'est pas comprise. |
| `openLibraryBook` | function | Le livre d'un ISBN sur Open Library (`api/books`) : titre, auteurs et éditeurs (séparés par des virgules), date de publication (`openLibraryDate`) ; `null` : aucun livre. |
| `cardCaption` | function | Le nom affiché d'une fiche (liens, parcours, confirmations, navigation) : celui de sa brique (`caption` de `cardBricks`), sinon son étiquette ; à défaut, son identifiant. |
| `recordCardFiles` | function | Ajoute des fichiers à la colonne « Fichiers » d'une fiche enregistrée (de n'importe quelle brique à fiches, sa table ouverte) : ils viennent d'être placés dans son dossier par SweetHome. Rien pour une fiche pas (encore) dans sa table. |
| `isImageName` | function | Si un nom de fichier est celui d'une image (montrée dans le texte, plutôt qu'un lien). |
| `fileMarkdown` | function | Le Markdown qui cite un fichier de la fiche : une image (`![plan](plan.png)`), sinon un lien (`[notice.pdf](notice.pdf)`). |
| `linkRows` | function | Les liens d'une fiche, chacun avec l'autre fiche (`other`) : un lien n'a pas de sens, la fiche peut être `card1` ou `card2`. |
| `linkedCard` | function | La fiche liée, telle que la liste des liens la montre : son étiquette, son titre (au survol), sa date (le champ `linkDate` de sa brique), son chemin. Une table pas encore lue est ouverte (« Chargement… » en attendant). |
| `linkListRows` | function | Les lignes de la liste des liens d'une fiche : ses liens, avec les colonnes calculées `card` (l'étiquette de la fiche liée) et `date` (sa date), et la fiche liée (`linked`, `linkedCard`). |
| `linkTargetErrors` | function | Pourquoi la fiche liée d'un lien (saisie : son identifiant collé) n'est pas acceptée : vide, pas un identifiant de fiche, la fiche elle-même, une fiche inconnue (sa table lue), une fiche déjà liée (un autre lien que celui modifié). |
| `linkPickLists` | function | Les listes du parcours en cascade qui choisit la fiche liée d'un lien : les univers (ceux qui ont une brique à fiches avec des liens, dans l'ordre des univers), les briques de l'univers choisi, les groupes de la brique choisie (si elle a un champ `group`), les fiches du groupe choisi (toutes, sans groupe), triées par étiquette. Seules les briques à fiches (`cardScopes`) : les autres n'ont pas de fiches à lister. |
| `newLink` | const | Un nouveau lien entre deux fiches. |
| `newCard` | const | Une nouvelle fiche, pour sa création : un nouvel identifiant, les valeurs par défaut des champs (`default` de la définition ; `-` : la date du jour pour une date), `no` pour une case à cocher sans défaut, rien sinon. Les dates de création et de modification, et le nombre de mots, sont mis à l'enregistrement (`finishCard`). |
| `copyCard` | const | La copie d'une fiche, pour sa duplication : un nouvel identifiant, les mêmes valeurs, sauf les dates de création et de modification et le nombre de mots (mis à l'enregistrement, `finishCard`), et les dates dont la valeur par défaut est la date du jour (`default: '-'`), qui la prennent. |
| `today` | const | La date du jour, locale, `AAAA-MM-JJ`. |
| `NOVELS` | const | L'univers des Livres : ses tables suivent le roman courant (`com-novels.mjs`). |
| `cardTable` | function | La table d'un univers et d'une brique (créée au premier appel, sans rien lire). |
| `syncCards` | function | Envoie dans Drive les changements qui attendent, pour toutes les tables et les fichiers des chapitres des romans. |
| `forgetCards` | function | Oublie les copies locales de toutes les tables (la base `sweethome`, magasin `tables`) et des chapitres des romans (magasin `texts`), avec les changements qui attendent ; les tables de la page sont vidées, et les dossiers et listes de fichiers des fiches gardés (`cardFiles`) oubliés, ainsi que les plans lus (`readPlan`). Avec `reload`, les tables ouvertes sont relues : depuis Drive si le compte est connecté. |
| `reopenCards` | function | Rouvre les tables de la page : la copie locale, puis Drive, après les items (voir le module). |
| `openCards` | function | Ouvre la table d'un univers et d'une brique : la copie locale, puis Drive (voir le module). |

## Détails

### newCardId

Un nouvel identifiant de fiche : l'univers et la brique (6 lettres), la date en base 36 (8 caractères, rangés par
date de création), et 2 caractères au hasard.

| Paramètre | Type | Description |
| --- | --- | --- |
| `scope` | string | L'univers et la brique : `prg-not`. |
| `now` | number | L'heure, en ms (pour les tests). |
| `random` | Function | Le hasard, entre 0 et 1 (pour les tests). |

**Renvoie** `string` L'identifiant : `prgnot` + 10 caractères.

### isYes()

Si une valeur de case à cocher vaut `yes` (sans tenir compte des majuscules ni des espaces).

| Paramètre | Type | Description |
| --- | --- | --- |
| `value` | * | La valeur. |

**Renvoie** `boolean` 

### fold()

Un texte pour comparer : en minuscules, sans les accents.

| Paramètre | Type | Description |
| --- | --- | --- |
| `text` | * | Le texte. |

**Renvoie** `string` 

### collate()

Compare deux textes pour un tri : sans la casse ni les accents (`fold`), les nombres dans l'ordre numérique
(« 2 mm » avant « 10 mm »).

| Paramètre | Type | Description |
| --- | --- | --- |
| `a` | * | Le premier texte. |
| `b` | * | Le second. |

**Renvoie** `number` Négatif, nul ou positif.

### enumValues()

Les valeurs d'un champ énuméré : celles des fiches, sans doublon (sans tenir compte des majuscules ni des accents :
la première écriture est gardée), triées, avec leur nombre de fiches. Un énuméré fixe : ses valeurs déclarées, dans
leur ordre, même sans fiche ; puis celles des fiches qui n'en sont pas (un tableur changé à la main).

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les fiches. |
| `field` | object | Le champ. |

**Renvoie** `{value: string, count: number}[]` 

### renamedCards()

Les fiches où un énuméré a une valeur (sans tenir compte des majuscules ni des accents, ni des espaces autour), avec
la nouvelle valeur : celles à réécrire pour renommer la valeur. Une fiche qui a déjà exactement la nouvelle valeur
n'y est pas. Une nouvelle valeur déjà prise par d'autres fiches fusionne les deux valeurs.

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les fiches. |
| `field` | object | Le champ énuméré. |
| `from` | string | La valeur renommée. |
| `to` | string | La nouvelle valeur (sans espaces autour) ; vide : aucune fiche. |

**Renvoie** `object[]` Les fiches modifiées (des copies).

### renameEnumValue()

Renomme une valeur d'un énuméré dans toutes les fiches d'une table (`renamedCards`) : tout de suite en mémoire, puis
dans Drive. La date de modification des fiches ne change pas. Il faut la table lue dans Drive (état `ready`) : une
copie locale peut ignorer des fiches changées ailleurs.

| Paramètre | Type | Description |
| --- | --- | --- |
| `scope` | string | L'univers et la brique. |
| `name` | string | Le nom du champ énuméré. |
| `from` | string | La valeur renommée. |
| `to` | string | La nouvelle valeur. |

**Renvoie** `Promise<number>` Le nombre de fiches modifiées.

### filterCards()

Les fiches qui passent les filtres.

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les fiches. |
| `fields` | object[] | Les champs de la brique. |
| `settings` | {text?: string, begin?: string, end?: string, values?: Object<string, string>} | Le texte (`!` au début : exclut), les dates de début et de fin (`AAAA-MM-JJ`, `''` : sans), la valeur gardée de chaque champ énuméré ou case à cocher (`''` : tous ; `yes`/`no` pour une case). |

**Renvoie** `object[]` Les fiches gardées, dans le même ordre.

### sortCards()

Les fiches triées par un champ ; à égalité, par le tri de la brique, puis par identifiant.

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les fiches. |
| `fields` | object[] | Les champs de la brique. |
| `sort` | string | Le nom du champ, précédé de `-` pour l'ordre décroissant. |
| `fallback` | string | Le tri de la brique. |

**Renvoie** `object[]` Une nouvelle liste.

### CARD_ITEMS

Les items de configuration d'une liste de fiches (`$` : l'univers et la brique de la route). La liste des liens
d'une fiche a les mêmes, préfixés `view-links` (`LINK_ITEMS`) : le `$` reste l'univers et la brique de la fiche
affichée (des réglages par brique).

| Item | Valeur |
| --- | --- |
| `view-cards-$-sort` | le tri : le nom d'un champ, précédé de `-` pour l'ordre décroissant |
| `view-cards-$-filter-<champ>` | la valeur gardée d'un énuméré, ou d'une case à cocher (`yes`, `no`) ; `''` : toutes |
| `view-cards-$-begin`, `view-cards-$-end` | les dates de début et de fin (`AAAA-MM-JJ`) |
| `view-cards-$-text` | le texte du filtre (`!` au début : exclut) |
| `view-cards-$-bar` | le champ dont l'en-tête montre les valeurs |
| `view-cards-$-enum` | l'énuméré choisi dans la gestion des valeurs des énumérés (`view-card-enums`) |
| `view-cards-$-pc-columns`, `view-cards-$-phone-columns` | les colonnes affichées, par appareil : leurs noms séparés par des virgules ; `''` : celles de la définition |

### listKind()

La table d'une liste : celle des fiches de la route, ou celle des liens (attribut `lien`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `lien` | boolean | La liste des liens. |
| `route` | {scope: string, brick: string} | L'univers et la brique de la route. |

**Renvoie** `{scope: string, brick: string, items: object, events: string}` La table (`cardTable`), sa brique (ses
  champs), ses items, le préfixe de ses événements (`cards`, `links`).

### choiceFields()

Les champs d'une brique qui filtrent par une valeur choisie : les énumérés (le groupe compris) et les cases à cocher.

| Paramètre | Type | Description |
| --- | --- | --- |
| `fields` | object[] | Les champs de la brique. |

**Renvoie** `object[]` 

### cardFilterItems()

Tous les items des filtres d'une brique.

| Paramètre | Type | Description |
| --- | --- | --- |
| `fields` | object[] | Les champs de la brique. |
| `ITEMS` | object | Les items de la liste (par défaut `CARD_ITEMS`). |

**Renvoie** `string[]` 

### shownColumns()

Les colonnes affichées : celles de l'item, dans l'ordre de la définition ; sans item, celles que la définition
affiche (`visible`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `fields` | object[] | Les champs de la brique. |
| `value` | string | La valeur de l'item des colonnes. |

**Renvoie** `object[]` Les champs affichés.

### choiceOptions()

Les options du sélecteur d'un champ : les valeurs d'un énuméré (avec leur nombre de fiches), ou les deux libellés
d'une case à cocher.

| Paramètre | Type | Description |
| --- | --- | --- |
| `field` | object | Le champ. |
| `rows` | object[] | Les fiches. |

**Renvoie** `{label: string, value: string}[]` 

### listSort()

Le tri en vigueur d'une liste : celui de l'item, sinon celui de la brique.

| Paramètre | Type | Description |
| --- | --- | --- |
| `items` | object | Les items de la liste (`CARD_ITEMS`). |
| `brick` | string | La brique. |
| `ITEMS` | object | Les items de la liste (par défaut `CARD_ITEMS`). |

**Renvoie** `string` 

### listedCards()

Les fiches de la liste, filtrées et triées selon ses items : l'ordre de la liste, que suivent aussi les boutons
« précédente » et « suivante » de la fiche.

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les fiches. |
| `fields` | object[] | Les champs de la brique. |
| `items` | object | Les items de la liste (`CARD_ITEMS`). |
| `brick` | string | La brique. |
| `ITEMS` | object | Les items de la liste (par défaut `CARD_ITEMS`). |

**Renvoie** `object[]` 

### listItems()

Les items qui font l'ordre de la liste : le tri et les filtres.

| Paramètre | Type | Description |
| --- | --- | --- |
| `fields` | object[] | Les champs de la brique. |
| `ITEMS` | object | Les items de la liste (par défaut `CARD_ITEMS`). |

**Renvoie** `string[]` 

### cardLayout()

La disposition d'une fiche en visualisation, d'après le `layout` de ses champs (dans l'ordre de la définition) :
l'en-tête (`header-left`, `header-right`), les cellules sur deux colonnes (`short` : une colonne ; `long` : toute la
ligne, une cellule courte seule avant elle étant complétée par une cellule vide), et le pied (`footer-left`, montré
même pour un champ `cardable: false` : le nombre de mots, automatique). Les champs `layout: 'none'`, les autres champs
`cardable: false` et les champs vides sont omis.

| Paramètre | Type | Description |
| --- | --- | --- |
| `fields` | object[] | Les champs de la brique. |
| `card` | object | La fiche. |

**Renvoie** `{headerLeft: object[], headerRight: object[], cells: {field: object|null, long: boolean}[], footer: object[]}` Les champs de chaque zone ; une cellule de `field` `null` est vide.

### editableFields()

Les champs modifiables d'une fiche, dans l'ordre de la définition : ceux de la fiche (`cardable`), modifiables
(`editable`), et placés (`layout` autre que `none`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `fields` | object[] | Les champs de la brique. |

**Renvoie** `object[]` 

### datedLabel()

L'étiquette d'une fiche datée (`datePrefix`) : la date (AAAAMMJJ), une espace, le texte de l'étiquette sans son
ancienne date (les chiffres du début, jusqu'à 8, suivis d'une espace) ; sans date valide : l'étiquette telle quelle.

| Paramètre | Type | Description |
| --- | --- | --- |
| `label` | string | L'étiquette. |
| `date` | string | La date (AAAA-MM-JJ). |

**Renvoie** `string` L'étiquette ; réduite à la date si elle n'a pas de texte.

### uniqueLabel()

Une étiquette qui n'est pas déjà prise : elle-même, sinon suivie de `_1`, `_2`…

| Paramètre | Type | Description |
| --- | --- | --- |
| `label` | string | L'étiquette. |
| `taken` | Set<string> | Les étiquettes prises, repliées (`fold`, sans espaces autour). |

**Renvoie** `string` 

### datedCard()

Une fiche dont l'étiquette suit sa date (`datePrefix` du champ étiquette, `datedLabel`) : changée, l'étiquette est
rendue unique (`uniqueLabel`) parmi celles des autres fiches ; sans changement, la fiche elle-même.

| Paramètre | Type | Description |
| --- | --- | --- |
| `card` | object | La fiche. |
| `fields` | object[] | Les champs de la brique. |
| `rows` | object[] | Les fiches de la table (la fiche elle-même, par son identifiant, est ignorée). |

**Renvoie** `object` 

### crossErrors()

Les contrôles entre champs d'une fiche : une date qui précède celle de son champ `after` ; une étiquette datée
(`datePrefix`) qui ne commence pas par sa date suivie d'un texte.

| Paramètre | Type | Description |
| --- | --- | --- |
| `card` | object | La fiche. |
| `fields` | object[] | Les champs contrôlés. |
| `all` | object[] | Tous les champs de la brique (les libellés des champs cités). |

**Renvoie** `string[]` Les erreurs.

### checkCard()

Les erreurs d'une fiche avant son enregistrement : un champ obligatoire vide, une valeur unique déjà prise (sans tenir
compte des majuscules ni des accents), un texte trop long pour une cellule du tableur (`textsInSheet`), une date
invalide, et (`cross`) les contrôles entre champs (`crossErrors`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `card` | object | La fiche. |
| `fields` | object[] | Les champs de la brique. |
| `rows` | object[] | Les fiches de la table. |
| `textsInSheet` | boolean | Les textes sont dans le tableur. |
| `cross` | boolean | Avec les contrôles entre champs (`true` par défaut). |

**Renvoie** `string[]` Les messages ; `[]` : la fiche peut être enregistrée.

### listEditableFields()

Les champs modifiables directement dans la liste (un clic) : affichés dans la liste, modifiables, case à cocher,
énuméré ou date.

| Paramètre | Type | Description |
| --- | --- | --- |
| `fields` | object[] | Les champs de la brique. |

**Renvoie** `object[]` Ces champs.

### fieldErrors()

Pourquoi un champ d'une fiche ne peut pas recevoir une valeur par `data-field` (une modification dans la liste) : la
table pas encore lue dans Drive, une fiche inconnue, un champ non modifiable, une case ni `yes` ni `no`, et les
contrôles de la saisie de la fiche pour ce champ (`checkCard`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `table` | CardTable | La table. |
| `id` | string | L'identifiant de la fiche. |
| `name` | string | Le nom du champ. |
| `value` | string | La nouvelle valeur. |

**Renvoie** `string[]` Les raisons ; aucune : accepté.

### finishCard()

La fiche prête à être enregistrée : les valeurs nettoyées (espaces aux bouts), la date de modification, le nombre de
mots des textes (`countword`, dans le champ `words`), ses références sortantes (`cardLinks`, colonne « Liens », une
par ligne) et ses termes de recherche (`cardTerms`, colonne « Termes », séparés par des espaces).

| Paramètre | Type | Description |
| --- | --- | --- |
| `card` | object | La fiche saisie. |
| `fields` | object[] | Les champs de la brique. |
| `today` | string | La date du jour, `AAAA-MM-JJ`. |

**Renvoie** `object` Une nouvelle fiche.

### cardLinks()

Les références sortantes d'un texte (colonne « Liens ») : les fiches citées (`#card/<id>`, ou un chemin
`#<univers>/<brique>/table/<id>…`) et les fichiers d'autres fiches (`<id>/<nom>`, nom décodé) ; ni la fiche
elle-même, ni ses propres fichiers (colonne « Fichiers »).
Elles disent, sans relire les textes, quelles fiches citent une fiche ou ses fichiers.

| Paramètre | Type | Description |
| --- | --- | --- |
| `text` | string | Le texte (Markdown). |
| `id` | string | L'identifiant de la fiche du texte. |

**Renvoie** `string[]` Les identifiants et les `<id>/<nom>`, triés, sans doublon.

### cardRow()

Une fiche d'une brique à fiches, par son identifiant : `null` si elle n'existe pas (sa table est lue), `undefined` si
on ne peut pas le savoir (sa brique n'a pas de fiches, ou sa table n'est pas encore lue).

| Paramètre | Type | Description |
| --- | --- | --- |
| `id` | string | L'identifiant. |

**Renvoie** `object|null|undefined` 

### brokenLink()

Si un lien d'un texte ne mène à rien : la fiche citée (`#card/<id>`, `#<univers>/<brique>/table/<id>…`) n'existe
pas, ou le fichier d'une autre fiche (`<id>/<nom>`) n'est pas dans sa colonne « Fichiers ». Un lien qu'on ne peut
pas vérifier (brique sans fiches, table pas lue, adresse ordinaire, fichier de la fiche elle-même) n'est pas cassé.

| Paramètre | Type | Description |
| --- | --- | --- |
| `href` | string | L'adresse du lien ou de l'image. |
| `id` | string | L'identifiant de la fiche du texte. |
| `find` | function(string): (object\|null\|undefined) | Une fiche par son identifiant (`cardRow`). |

**Renvoie** `boolean` 

### brokenLinks()

Les liens d'un texte qui ne mènent à rien (`brokenLink`), une fois chacun.

| Paramètre | Type | Description |
| --- | --- | --- |
| `text` | string | Le texte (Markdown). |
| `id` | string | L'identifiant de la fiche du texte. |
| `find` | function(string): (object\|null\|undefined) | Une fiche par son identifiant (`cardRow`). |

**Renvoie** `string[]` Les adresses.

### citingRows()

Les fiches d'une liste qui citent une fiche ou ses fichiers, d'après leur colonne « Liens » (`cardLinks`) : sans
relire leurs textes.

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les fiches. |
| `id` | string | L'identifiant de la fiche citée. |

**Renvoie** `{card: object, files: string[]}[]` Les fiches qui la citent (pas elle-même), et les noms de ses fichiers
  qu'elles citent (aucun : elles citent la fiche).

### citingCards()

Les fiches des briques à fiches (tables ouvertes) qui citent une fiche ou ses fichiers (`citingRows`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `id` | string | L'identifiant de la fiche citée. |
| `scopes` | string[] | Les univers-briques (par défaut : `cardScopes`). |

**Renvoie** `{scope: string, card: object, files: string[]}[]` 

### deleteCard()

Supprime une fiche : son dossier dans Google Drive à la corbeille (avec tout ce qu'il contient ; Drive le garde 30
jours), puis sa ligne du tableur. Demande le compte Google connecté : sinon, rien n'est fait (une ligne retirée sans
son dossier le laisserait orphelin). Une erreur sur le dossier arrête tout : la fiche reste. Ses liens avec les
autres fiches sont supprimés aussi (la table des liens lue dans Drive).

| Paramètre | Type | Description |
| --- | --- | --- |
| `id` | string | L'identifiant de la fiche. |

**Renvoie** `Promise<void>` 

### moveUniverses()

Les univers vers lesquels une fiche peut être déplacée : ceux où sa brique a des fiches (`cardScopes`), sauf le sien,
dans l'ordre de `universArray`.

| Paramètre | Type | Description |
| --- | --- | --- |
| `id` | string | L'identifiant de la fiche. |

**Renvoie** `string[]` Les univers.

### movedCardId()

L'identifiant d'une fiche déplacée dans un autre univers : seul l'univers change (`prgnotmw1abc2d4e` →
`gamnotmw1abc2d4e`) ; les 10 derniers caractères, uniques, restent.

| Paramètre | Type | Description |
| --- | --- | --- |
| `id` | string | L'identifiant. |
| `univers` | string | L'univers d'arrivée. |

**Renvoie** `string` 

### renameCardRefs()

Réécrit les adresses des liens et des images d'un texte qui citent une fiche, pour son nouvel identifiant ; le
texte lui-même ne change pas.

| Adresse | Réécrite |
| --- | --- |
| `#card/prgnotmw1abc2d4e` | `#card/gamnotmw1abc2d4e` |
| `#prg/not/table/prgnotmw1abc2d4e/card` | `#gam/not/table/gamnotmw1abc2d4e/card` |
| `prgnotmw1abc2d4e/plan.png` | `gamnotmw1abc2d4e/plan.png` |

| Paramètre | Type | Description |
| --- | --- | --- |
| `text` | string | Le texte (Markdown). |
| `from` | string | L'ancien identifiant. |
| `to` | string | Le nouveau. |

**Renvoie** `string` Le texte.

### renamedCard()

Une fiche dont les textes citent une fiche déplacée : ses textes réécrits (`renameCardRefs`), sa colonne « Liens »
refaite ; ses dates ne changent pas. La fiche déplacée elle-même aussi (son nouvel identifiant déjà mis).

| Paramètre | Type | Description |
| --- | --- | --- |
| `card` | object | La fiche. |
| `fields` | object[] | Les champs de sa brique. |
| `from` | string | L'ancien identifiant de la fiche déplacée. |
| `to` | string | Le nouveau. |

**Renvoie** `object` Une copie de la fiche.

### renamedLinks()

Les liens d'une fiche déplacée, avec son nouvel identifiant (des copies) ; leurs dates ne changent pas.

| Paramètre | Type | Description |
| --- | --- | --- |
| `links` | object[] | Les liens (la table `LINK_SCOPE`). |
| `from` | string | L'ancien identifiant. |
| `to` | string | Le nouveau. |

**Renvoie** `object[]` Les liens changés.

### openMoveTables()

Ouvre les tables touchées par le déplacement d'une fiche : celles des briques à fiches et celle des liens ; il les
faut lues dans Drive (`ready` ; la table des liens peut ne pas avoir de tableur), pas seulement dans la copie du
navigateur, qui pourrait écraser des changements plus récents.

**Renvoie** `Promise<void>` Une erreur si une table n'est pas lue.

### moveCard()

Déplace une fiche dans un autre univers, avec sa brique : elle prend un nouvel identifiant (`movedCardId`), et tout
ce qui la cite le suit ; aucune date ne change. Les étapes, dans cet ordre (l'ancienne fiche disparaît en dernier) :

1. la fiche ajoutée au tableur de l'univers d'arrivée (ses propres références réécrites) ;
2. son dossier dans Drive déplacé et renommé (`<univers>/<brique>/<id>`) : ses fichiers gardent leurs identifiants ;
3. les fiches qui la citent (colonne « Liens », `citingRows`) : leurs textes réécrits (`renamedCard`) ;
4. ses liens avec les autres fiches (`renamedLinks`) ;
5. l'ancienne ligne retirée du tableur de départ.

Chaque étape refaite ne change rien de plus : après une erreur, relancer le déplacement depuis l'ancienne fiche (qui
existe encore) le termine.

| Paramètre | Type | Description |
| --- | --- | --- |
| `id` | string | L'identifiant de la fiche. |
| `univers` | string | L'univers d'arrivée (`moveUniverses`). |
| `step` | function(number, string): void | Appelée avant chaque étape : son numéro (1 à 5) et son libellé. |

**Renvoie** `Promise<string>` Le nouvel identifiant ; une erreur (avec l'étape) sinon.

### cardTerms()

Les termes de recherche d'une fiche (colonne « Termes ») : ses champs de texte et ses textes affichés dans la fiche
(étiquette, titre, texte…), le Markdown réduit au texte visible (`markdownToText`), découpés par `searchTerms` de
Ricochet avec les mots vides français.

| Paramètre | Type | Description |
| --- | --- | --- |
| `card` | object | La fiche. |
| `fields` | object[] | Les champs de la brique. |

**Renvoie** `string[]` Les termes, triés.

### textTerms()

Les termes de recherche d'un texte rangé dans un fichier (le texte d'une scène, `chapterText`) : la colonne
`textTerms`, cherchée avec `terms`.

| Paramètre | Type | Description |
| --- | --- | --- |
| `text` | string | Le texte (Markdown). |

**Renvoie** `string` Les termes, séparés par des espaces.

### readPlan()

Le texte d'un plan en SVG gardé dans Google Drive (`SweetHome/data/<dossier>/<nom>`), lu une fois par page (oublié
par `forgetCards`).
Les fichiers que l'application n'a pas envoyés ne sont pas vus (droit `drive.file`) : un plan se remplace par
`sendPlan`.

| Paramètre | Type | Description |
| --- | --- | --- |
| `folder` | string | Le dossier (`inv/plv`). |
| `name` | string | Le nom du fichier (`plan.svg`). |

**Renvoie** `Promise<string|null>` Le texte du SVG ; `null` sans fichier.

### sendPlan()

Remplace un plan en SVG dans Google Drive (le fichier du même nom, son identifiant gardé) ; la page le voit aussitôt.

| Paramètre | Type | Description |
| --- | --- | --- |
| `folder` | string | Le dossier (`inv/plv`). |
| `name` | string | Le nom du fichier (`plan.svg`). |
| `text` | string | Le texte du SVG. |

**Renvoie** `Promise<void>` 

### isCardId()

Si un texte est un identifiant de fiche (univers et brique, puis 10 caractères : `prgnotmw1abc2d4e`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `id` | string | Le texte. |

**Renvoie** `boolean` 

### cardFolder()

Le dossier d'une fiche, sous `SweetHome/data` : `<univers>/<brique>/<id>` (`prg/not/prgnotmw1abc2d4e`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `id` | string | L'identifiant de la fiche. |

**Renvoie** `string` 

### cardFileSrc()

L'adresse d'un fichier dans le Markdown d'une fiche : son nom, ou `<id>/<nom>` pour le fichier d'une autre fiche.

| Paramètre | Type | Description |
| --- | --- | --- |
| `name` | string | Le nom du fichier. |
| `id` | string | L'identifiant de l'autre fiche. |

**Renvoie** `string` 

### cardFileRef()

Le fichier de fiche cité par une adresse du Markdown d'une fiche, ou `null` pour une adresse ordinaire (avec un
schéma comme `https:`, ou commençant par `/`, `#`, `?`, `.`).

| Adresse | Fichier |
| --- | --- |
| `plan.png` | `plan.png` dans le dossier de la fiche |
| `prgnotmw1abc2d4e/plan.png` | `plan.png` dans le dossier de la fiche `prgnotmw1abc2d4e` |
| `plan%20du%20salon.png` | `plan du salon.png` (les espaces et parenthèses sont codés dans l'adresse) |

| Paramètre | Type | Description |
| --- | --- | --- |
| `src` | string | L'adresse. |
| `id` | string | L'identifiant de la fiche du texte. |

**Renvoie** `{folder: string, name: string}|null` Le dossier (sous `SweetHome/data`) et le nom du fichier.

### fileNames()

Les noms des fichiers d'une cellule « Fichiers » (un nom par ligne).

| Paramètre | Type | Description |
| --- | --- | --- |
| `cell` | string | La cellule. |

**Renvoie** `string[]` 

### filesCell()

La cellule « Fichiers » d'une liste de noms : triés, sans doublon, un par ligne.

| Paramètre | Type | Description |
| --- | --- | --- |
| `names` | Iterable<string> | Les noms. |

**Renvoie** `string` 

### cardScope()

L'univers et la brique d'une fiche, d'après son identifiant : `prg-not` pour `prgnotmw1abc2d4e`.

| Paramètre | Type | Description |
| --- | --- | --- |
| `id` | string | L'identifiant. |

**Renvoie** `string` 

### refRow()

La fiche citée par un champ `ref` (son identifiant), dans sa table (`field.ref.scope`) ; `null` : aucune, table
pas encore lue, fiche absente.

| Paramètre | Type | Description |
| --- | --- | --- |
| `field` | object | Le champ (`kind: 'ref'`). |
| `value` | string | L'identifiant gardé. |

**Renvoie** `object|null` 

### refText()

Le texte montré d'un champ `ref` : le champ `field.ref.field` de la fiche citée ; `''` sinon.

| Paramètre | Type | Description |
| --- | --- | --- |
| `field` | object | Le champ. |
| `value` | string | L'identifiant gardé. |

**Renvoie** `string` 

### cleanIsbn()

Un ISBN tel qu'il est gardé : sans tirets ni espaces, `X` en majuscule.

| Paramètre | Type | Description |
| --- | --- | --- |
| `value` | string | L'ISBN saisi. |

**Renvoie** `string` 

### realIsbn()

Un ISBN qu'Open Library peut connaître : ISBN-10 ou ISBN-13 (978, 979), pas un pseudo-ISBN 977.

| Paramètre | Type | Description |
| --- | --- | --- |
| `value` | string | L'ISBN (saisi ou gardé). |

**Renvoie** `boolean` 

### openLibraryDate()

La date de publication donnée par Open Library (`publish_date`, souvent incomplète) en `AAAA-MM-JJ` : le mois et
l'année seuls donnent le premier du mois ; l'année seule, le 1er janvier ; `''` si elle n'est pas comprise.

| Paramètre | Type | Description |
| --- | --- | --- |
| `text` | string | « 1987 », « March 1987 », « Mar 05, 1987 », « 5 March 1987 », « 1987-03-05 »… |

**Renvoie** `string` 

### openLibraryBook()

Le livre d'un ISBN sur Open Library (`api/books`) : titre, auteurs et éditeurs (séparés par des virgules), date de
publication (`openLibraryDate`) ; `null` : aucun livre.

| Paramètre | Type | Description |
| --- | --- | --- |
| `isbn` | string | L'ISBN (réel, `realIsbn`). |
| `get` | Function | La lecture (`fetch` ; les tests en donnent une autre). |

**Renvoie** `Promise<{title: string, author: string, publisher: string, published: string}|null>` Une erreur si Open
  Library ne répond pas.

### cardCaption()

Le nom affiché d'une fiche (liens, parcours, confirmations, navigation) : celui de sa brique (`caption` de
`cardBricks`), sinon son étiquette ; à défaut, son identifiant.

| Paramètre | Type | Description |
| --- | --- | --- |
| `row` | object | La fiche. |

**Renvoie** `string` 

### recordCardFiles()

Ajoute des fichiers à la colonne « Fichiers » d'une fiche enregistrée (de n'importe quelle brique à fiches, sa table
ouverte) : ils viennent d'être placés dans son dossier par SweetHome. Rien pour une fiche pas (encore) dans sa table.

| Paramètre | Type | Description |
| --- | --- | --- |
| `id` | string | L'identifiant de la fiche. |
| `names` | string[] | Les noms des fichiers. |

**Renvoie** `Promise<boolean>` Si la fiche a été trouvée (et sa ligne écrite, si la liste a changé).

### isImageName()

Si un nom de fichier est celui d'une image (montrée dans le texte, plutôt qu'un lien).

| Paramètre | Type | Description |
| --- | --- | --- |
| `name` | string | Le nom. |

**Renvoie** `boolean` 

### fileMarkdown()

Le Markdown qui cite un fichier de la fiche : une image (`![plan](plan.png)`), sinon un lien
(`[notice.pdf](notice.pdf)`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `name` | string | Le nom du fichier. |

**Renvoie** `string` 

### linkRows()

Les liens d'une fiche, chacun avec l'autre fiche (`other`) : un lien n'a pas de sens, la fiche peut être `card1` ou
`card2`.

| Paramètre | Type | Description |
| --- | --- | --- |
| `links` | object[] | Les liens (la table `LINK_SCOPE`). |
| `card` | {id: string} | La fiche. |

**Renvoie** `object[]` Ses liens (des copies, avec `other`).

### linkedCard()

La fiche liée, telle que la liste des liens la montre : son étiquette, son titre (au survol), sa date (le champ
`linkDate` de sa brique), son chemin. Une table pas encore lue est ouverte (« Chargement… » en attendant).

| Paramètre | Type | Description |
| --- | --- | --- |
| `ref` | string | L'identifiant de la fiche. |
| `find` | Function | La table d'un univers-brique (par défaut `cardTable`, qui l'ouvre si besoin). |

**Renvoie** `{state: string, label: string, title: string, date: string, brick: string, path: string}` `state` :
  `ok`, `loading`, `gone` (supprimée), `unknown`.

### linkListRows()

Les lignes de la liste des liens d'une fiche : ses liens, avec les colonnes calculées `card` (l'étiquette de la
fiche liée) et `date` (sa date), et la fiche liée (`linked`, `linkedCard`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `links` | object[] | Les liens. |
| `card` | {id: string} | La fiche. |
| `find` | Function | Voir `linkedCard`. |

**Renvoie** `object[]` 

### linkTargetErrors()

Pourquoi la fiche liée d'un lien (saisie : son identifiant collé) n'est pas acceptée : vide, pas un identifiant de
fiche, la fiche elle-même, une fiche inconnue (sa table lue), une fiche déjà liée (un autre lien que celui modifié).

| Paramètre | Type | Description |
| --- | --- | --- |
| `links` | object[] | Les liens. |
| `card` | {id: string} | La fiche dont on saisit le lien. |
| `ref` | string | La fiche liée. |
| `current` | string | Le lien modifié ('' : un nouveau lien). |
| `find` | Function | Voir `linkedCard`. |

**Renvoie** `string[]` Les raisons ; aucune : acceptée.

### linkPickLists()

Les listes du parcours en cascade qui choisit la fiche liée d'un lien : les univers (ceux qui ont une brique à fiches
avec des liens, dans l'ordre des univers), les briques de l'univers choisi, les groupes de la brique choisie (si elle
a un champ `group`), les fiches du groupe choisi (toutes, sans groupe), triées par étiquette. Seules les briques à
fiches (`cardScopes`) : les autres n'ont pas de fiches à lister.

| Paramètre | Type | Description |
| --- | --- | --- |
| `chosen` | {univers?: string, brick?: string, group?: string} | Les choix faits. |
| `exclude` | string | Une fiche à ne pas proposer (la fiche affichée). |
| `find` | Function | La table d'un univers-brique (par défaut `cardTable`). |

**Renvoie** `{universes: string[], bricks: string[], grouped: boolean, groups: string[], cards: {value: string,
  label: string}[], state: string}` Les listes, et l'état de la table de la brique choisie.

### newLink

Un nouveau lien entre deux fiches.

| Paramètre | Type | Description |
| --- | --- | --- |
| `id` | string | L'identifiant de la fiche affichée. |
| `other` | string | L'identifiant de la fiche liée. |
| `values` | {note?: string, nature?: string, category?: string} | Ses valeurs. |
| `now` | number | L'heure (identifiant). |

**Renvoie** `object` Le lien.

### newCard

Une nouvelle fiche, pour sa création : un nouvel identifiant, les valeurs par défaut des champs (`default` de la
définition ; `-` : la date du jour pour une date), `no` pour une case à cocher sans défaut, rien sinon. Les dates de
création et de modification, et le nombre de mots, sont mis à l'enregistrement (`finishCard`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `scope` | string | L'univers et la brique (`prg-not`). |
| `fields` | object[] | Les champs de la brique. |
| `day` | string | La date du jour, `AAAA-MM-JJ`. |
| `id` | string | L'identifiant (par défaut : `newCardId(scope)`). |

**Renvoie** `object` La fiche.

### copyCard

La copie d'une fiche, pour sa duplication : un nouvel identifiant, les mêmes valeurs, sauf les dates de création et
de modification et le nombre de mots (mis à l'enregistrement, `finishCard`), et les dates dont la valeur par défaut
est la date du jour (`default: '-'`), qui la prennent.

| Paramètre | Type | Description |
| --- | --- | --- |
| `card` | object | La fiche copiée. |
| `scope` | string | L'univers et la brique. |
| `id` | string | L'identifiant (par défaut : `newCardId(scope)`). |
| `fields` | object[] | Les champs de la brique (pour les dates du jour). |
| `day` | string | La date du jour, `AAAA-MM-JJ`. |

**Renvoie** `object` La copie.

### today

La date du jour, locale, `AAAA-MM-JJ`.

| Paramètre | Type |
| --- | --- |
| `date` | Date |

**Renvoie** `string` 

### cardTable()

La table d'un univers et d'une brique (créée au premier appel, sans rien lire).

| Paramètre | Type | Description |
| --- | --- | --- |
| `scope` | string | L'univers et la brique : `prg-not`. |

**Renvoie** `CardTable` 

### syncCards()

Envoie dans Drive les changements qui attendent, pour toutes les tables et les fichiers des chapitres des romans.

**Renvoie** `Promise<number>` Le nombre de changements qui attendent encore (envoi impossible) : ceux des tables, des
  chapitres et des items de configuration (`pendingWrites` de Ricochet).

### forgetCards()

Oublie les copies locales de toutes les tables (la base `sweethome`, magasin `tables`) et des chapitres des romans
(magasin `texts`), avec les changements qui attendent ; les tables de la page sont vidées, et les dossiers et listes de fichiers des fiches gardés
(`cardFiles`) oubliés, ainsi que les plans lus (`readPlan`). Avec `reload`, les tables ouvertes sont relues :
depuis Drive si le compte est connecté.

| Paramètre | Type |
| --- | --- |
| `options` | {reload?: boolean} |

**Renvoie** `Promise<void>` 

### openCards()

Ouvre la table d'un univers et d'une brique : la copie locale, puis Drive (voir le module).

| Paramètre | Type | Description |
| --- | --- | --- |
| `scope` | string | L'univers et la brique. |

**Renvoie** `Promise<void>` 
