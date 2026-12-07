# view-cards

Module `view-cards` · groupe `view-components` · source [`components/view-components/view-cards.mjs`](../../components/view-components/view-cards.mjs)

La liste des fiches d'une brique (mode `cards`, pour les univers-briques de
`cardScopes`) : la table entière en mémoire (`com-cards.mjs`), filtrée et triée ici.

## Exports

| Nom | Type | Description |
| --- | --- | --- |
| `ViewCards` | class | La liste des fiches d'un univers et d'une brique (la brique et le scope de la route). |
| `ViewCardsHeader` | class | La zone de gauche de l'en-tête (PC) pour une liste de fiches : le filtre rapide de la brique courante. |
| `ViewCardsGoogle` | class | Une mention, tant que le compte Google n'est pas connecté : son texte (le contenu de la balise) dit ce qui manque à la vue ; elle disparaît dès la connexion, et revient à la déconnexion ou à l'expiration du jeton. Les listes, les fiches et leur saisie en ont une. |
| `TEXTS_ITEM` | const | L'item qui cache ou montre les textes des fiches (`no` : cachés). |
| `LINKS_ITEM` | const |  |
| `HA_ITEM` | const |  |
| `cardMarkdown` | function | Le HTML d'un texte Markdown d'une fiche : ses images et ses liens vers les fichiers de la fiche (ou d'une autre fiche : `<id>/<nom>`, voir `cardFileRef`) lus dans Google Drive, les images par `rc-image` (source `card`), les fichiers ouverts dans la visionneuse de Drive (événement `cardsFileOpen`) ; sans fiche (`id` vide : un texte de l'ancienne base), les adresses telles quelles. Un lien cassé (`brokenLink` : fiche supprimée, fichier absent de sa colonne « Fichiers ») est montré barré, sans lien. |
| `ViewCardsHa` | class | Les valeurs Home Assistant d'un dispositif, sous sa fiche et avant ses liens (`view-cards-card` lui dit la fiche montrée) : ses grandeurs, formatées et colorées, puis ses autres entités telles quelles (`haValuesHtml`) ; refaites à chaque changement des valeurs. |
| `ViewCardsCard` | class | Une fiche, en visualisation (mode `cards-card`, chemin `<univers>/<brique>/table/<id>/card`) : les champs dans l'ordre de la définition, placés selon leur `layout` (`cardLayout` de `com-cards.mjs`) : l'en-tête (étiquette à gauche, groupe à droite), les cellules sur deux colonnes (une seule sur téléphone), le pied (le nombre de mots). |
| `ViewCardsEdit` | class | La saisie d'une fiche (mode `cards-edit`) : sa modification, sa duplication, ou l'ajout d'une fiche. Un champ de saisie par champ modifiable (`editableFields`), dans l'ordre de la définition, les uns sous les autres ; les champs courts sur la moitié de la largeur (toute la largeur sur téléphone), les textes et les champs longs sur toute la largeur. Le bandeau de la vue dit la saisie. |

## Détails

### ViewCards

La liste des fiches d'un univers et d'une brique (la brique et le scope de la route).

- **Chargement** : la copie locale tout de suite, puis Google Drive ; tant qu'il n'y a rien à montrer, un message
  (chargement, compte Google à connecter, erreur) et les actions de l'en-tête
  inactives.
- **Pas de tableur** (table `absent` : nouvelle brique) : le message l'explique, et le bouton « Créer le tableur » le
  crée avec ses seuls en-têtes (`createSheet`) ; le clic vaut confirmation.
- **Colonnes** : celles choisies par l'action `cardsColumns` (par appareil), sinon celles de la définition.
- **Tri** : un clic sur le titre d'une colonne triable ; un second clic inverse l'ordre.
- **Filtres** : le panneau de l'action `cardsFilter`, et le filtre rapide de l'en-tête de l'application (PC). Les
  Livres : d'abord le roman courant (`novelRows` de `com-novels`), choisi dans la ligne des romans de l'en-tête.
- **Ligne choisie** : un clic la choisit, un second clic ou `Échap` la libère ; un double clic affiche la fiche. Au
  retour de la fiche, la ligne de la fiche affichée est choisie, et visible. Les romans, les tomes, les chapitres :
  la ligne choisie est le niveau courant (`levelOf`, `levelContext` de `com-novels`) ; la choisir ou la libérer le
  change, comme enregistrer une fiche ajoutée, modifiée ou dupliquée, ou supprimer la fiche choisie.
- **Rappel** : sous la liste, les colonnes modifiables directement dans la liste, d'un clic (énumérés, dates, cases
  à cocher modifiables).
- **Boutons flottants** : sans ligne choisie, ajouter une fiche ; avec une ligne choisie, la supprimer (à gauche),
  l'afficher, la modifier, la dupliquer.
- **Suppression** (`deleteCard`) : une confirmation dit le nombre de fichiers du dossier de la fiche (colonne
  « Fichiers ») et nomme les fiches des briques à fiches qui la citent, elle ou ses fichiers (colonne « Liens »,
  `citingCards`) ; puis son dossier va à la corbeille de Google Drive (récupérable 30 jours) et sa ligne est
  retirée du tableur. Il faut le compte Google connecté. L'ajout, la modification et la duplication ouvrent la saisie
  (`view-cards-edit`, chemins `table/add`, `table/<id>/edit`, `table/<id>/dup`), qui revient à la liste.
- **Compte Google** non connecté : une mention en tête (`view-cards-google`), jusqu'à la connexion.
- **Modification dans la liste** (un raccourci, `listEditableFields`) : une case se coche ou se décoche d'un clic
  (l'icône porte `data-field` et la valeur contraire) ; un clic sur un énuméré pose sur la cellule un `rc-select`
  des valeurs existantes (ni nouvelle valeur, ni valeur vide), avec `data-field` ; le choix l'écrit, Échap ou un clic
  ailleurs l'annule. Un clic sur une date (pas sur son icône de calendrier) pose de même un `view-date-input`, avec
  ses raccourcis (`-`, `+`, `*`) : Entrée ou la sortie du champ écrit une date valide, Échap annule. La table contrôle la valeur comme la saisie (`fieldErrors`) et l'enregistre avec la date de
  modification, sans redessiner la liste : seules les cellules de la fiche changent (`fieldsChanged`), la ligne
  n'est ni retriée ni refiltrée. « Appliquer » du panneau des filtres redessine toujours la liste (refiltre et
  retrie), même avec des filtres inchangés. Une valeur refusée : un message (`cardsFieldRefused`).

```html
<view-cards></view-cards>
```

### ViewCardsHeader

La zone de gauche de l'en-tête (PC) pour une liste de fiches : le filtre rapide de la brique courante.

```html
<view-cards-header></view-cards-header>
```

### ViewCardsGoogle

Une mention, tant que le compte Google n'est pas connecté : son texte (le contenu de la balise) dit ce qui manque
à la vue ; elle disparaît dès la connexion, et revient à la déconnexion ou à l'expiration du jeton. Les listes, les
fiches et leur saisie en ont une.

```html
<view-cards-google>Compte Google non connecté : les images de la fiche ne peuvent pas être lues.</view-cards-google>
```

### cardMarkdown()

Le HTML d'un texte Markdown d'une fiche : ses images et ses liens vers les fichiers de la fiche (ou d'une autre
fiche : `<id>/<nom>`, voir `cardFileRef`) lus dans Google Drive, les images par `rc-image` (source `card`), les
fichiers ouverts dans la visionneuse de Drive (événement `cardsFileOpen`) ; sans fiche (`id` vide : un texte de
l'ancienne base), les adresses telles quelles. Un lien cassé (`brokenLink` : fiche supprimée, fichier absent de sa
colonne « Fichiers ») est montré barré, sans lien.

| Paramètre | Type | Description |
| --- | --- | --- |
| `text` | string | Le texte. |
| `id` | string | L'identifiant de la fiche, ou `''`. |

**Renvoie** `string` 

### ViewCardsHa

Les valeurs Home Assistant d'un dispositif, sous sa fiche et avant ses liens (`view-cards-card` lui dit la fiche
montrée) : ses grandeurs, formatées et colorées, puis ses autres entités telles quelles (`haValuesHtml`) ; refaites
à chaque changement des valeurs.

### ViewCardsCard

Une fiche, en visualisation (mode `cards-card`, chemin
`<univers>/<brique>/table/<id>/card`) : les champs dans l'ordre de la définition, placés selon leur `layout`
(`cardLayout` de `com-cards.mjs`) : l'en-tête (étiquette à gauche, groupe à droite), les cellules sur deux colonnes
(une seule sur téléphone), le pied (le nombre de mots).

- **Textes** : en Markdown (de Ricochet) ; l'action de l'en-tête de la vue les cache ou les montre (item `view-cards-$-text-visible`).
- **Fichiers** (`cardMarkdown`) : les images du texte qui citent un fichier de la fiche (`![Plan](plan.png)`), ou
  d'une autre fiche (`<id>/plan.png`), sont lues dans son dossier Google Drive ; un lien vers un fichier
  (`[Notice](notice.pdf)`) l'ouvre dans la visionneuse de Drive, qui le montre ou propose de le télécharger.
- **Boutons flottants** : à gauche, la fiche précédente et la suivante, dans l'ordre et avec les filtres de la liste
  (une scène au bout de son chapitre : la dernière scène du chapitre précédent, la première du suivant) ; à droite, le retour à la liste (`Retour arrière`), la duplication et la modification (la saisie,
  `view-cards-edit`, chemins `table/<id>/card/dup` et `table/<id>/card/edit`).
- **Dates** : l'icône du calendrier, après une date, en fait la date courante du module Calendrier.
- **Liens** : sous la fiche, la liste de ses liens avec les autres fiches (`<view-cards lien>`, avec son propre
  bandeau), pour les briques qui ont des liens (`brickHasLink`) ; l'icône de lien du bandeau de la fiche la cache ou
  la montre (item `view-cards-$-links-visible`).
- **Cases à cocher** modifiables : un clic sur la case la coche ou la décoche (`data-field` de Ricochet, comme dans
  la liste) ; seule sa cellule est refaite (`fieldsChanged`). Les autres champs ne se modifient que par la saisie.
- **Identifiant** : l'action `cardsCopyId` du bandeau le copie dans le presse-papier (pour un lien `#card/<id>`), un
  bref message le confirme.
- **Déplacement** vers un autre univers (action `cardsMove` du bandeau, pour une brique à fiches dans plusieurs
  univers) : une fenêtre propose tout de suite les univers d'arrivée (d'abord le dernier choisi dans la session,
  `session` `card-move-univers`, s'il est possible), puis, les tables lues (une fois par page), dit ce qui va changer (nouvel
  identifiant, dossier, fiches qui la citent, liens) ; puis `moveCard` de `com-cards.mjs`, étape par étape dans une
  fenêtre d'attente, et la fiche sous son nouvel identifiant. Après une erreur, le relancer depuis la fiche le termine.
- **Compte Google** non connecté : une mention en tête (`view-cards-google`), jusqu'à la connexion.
- **Les Livres** : la fiche d'un roman, d'un tome, d'un chapitre ou d'une scène devient le niveau courant, avec ses
  ancêtres ; celle d'un personnage, d'un lieu… d'un autre roman change le roman courant (`followCard`).
- **Les dispositifs** (`HA_DEVICE_SCOPES`) : la section « Home Assistant » en fin de fiche (`haCardSection` :
  l'appareil, ses entités) ; ses valeurs dans la vue `view-cards-ha`, entre la fiche et les liens, cachée ou montrée
  par les actions `cardsHaHide` et `cardsHaShow` (item `view-cards-$-ha-visible`).

```html
<view-cards-card></view-cards-card>
```

### ViewCardsEdit

La saisie d'une fiche (mode `cards-edit`) : sa modification, sa
duplication, ou l'ajout d'une fiche. Un champ de saisie par champ modifiable (`editableFields`), dans l'ordre de la
définition, les uns sous les autres ; les champs courts sur la moitié de la largeur (toute la largeur sur
téléphone), les textes et les champs longs sur toute la largeur. Le bandeau de la vue dit la saisie.

| Chemin (`<univers>/<brique>/…`) | Saisie | Bandeau | Après validation, et retour |
| --- | --- | --- | --- |
| `table/<id>/card/edit` | la fiche | « Modification de la … » | la fiche |
| `table/<id>/edit` | la fiche | « Modification de la … » | la liste, la fiche choisie |
| `table/<id>/card/dup` | une copie (`copyCard`) | « Duplication de la … » | validation : la liste, la copie choisie ; retour : la fiche |
| `table/<id>/dup` | une copie (`copyCard`) | « Duplication de la … » | la liste, la copie (ou l'original) choisie |
| `table/add` | une nouvelle fiche (`newCard` : valeurs par défaut des champs ; les Livres : rattachée au niveau courant, en dernier, `novelDefaults`) | « Ajout d'une … » | la liste, la nouvelle fiche choisie |

La copie garde les valeurs de l'original (une valeur unique y est
donc en rouge, à changer) ; ses dates et son nombre de mots sont mis à l'enregistrement.

| Format | Saisie |
| --- | --- |
| `text` | `rc-input` |
| `url`, `integer` | `rc-input`, contrôlé par l'expression régulière `url` ou `integer` de `validationPattern` |
| `date` | `view-date-input` (`JJ/MM/AAAA`, raccourcis `-` aujourd'hui et `+` date du calendrier) |
| `enum` | `rc-combobox` : les valeurs des fiches proposées, une nouvelle valeur acceptée |
| `checkbox` | `rc-checkbox` |
| `textarea` | `rc-textarea`, en Markdown (de Ricochet) |

Un champ peut donner son expression régulière (`pattern` : un nom de `validationPattern`), à la place de celle de
son format.

- **Champs invalides** (bord rouge) : une valeur qui ne respecte pas l'expression régulière, une date qui n'existe
  pas, un champ obligatoire (`compulsory`) vide, une valeur déjà prise par une autre fiche (`uniq`, sans tenir compte
  des majuscules ni des accents).
- **Validation** (bouton, `Ctrl-Entrée` hors d'un champ) : s'il reste un champ invalide, une erreur les nomme, et
  rien n'est fait. Sinon, l'étiquette datée refaite (`datedCard`), les derniers contrôles (`checkCard` : longueur
  d'une cellule, date qui précède celle de son champ `after`…) ; puis la fiche est
  complétée (`finishCard` : date de modification, nombre de mots du texte), enregistrée
  dans la table (copie locale, puis Drive), et la fiche est affichée.
- **Étiquette datée** (`datePrefix`) : la date changée, ou l'étiquette quittée, son début (AAAAMMJJ) suit la date,
  `_1`, `_2`… ajoutés si elle est déjà prise ; sans date, l'étiquette est laissée telle quelle.
- **Une autre fiche** (format `ref`) : une liste des fiches de la table citée. Les Livres : le tome d'un chapitre, le
  chapitre d'une scène se choisissent parmi ceux du roman courant, par leur nom affiché (`T01-C02 - Le laboratoire`) ;
  en changer déplace la fiche (une scène : son texte va dans le fichier de l'autre chapitre), avec son rang : elle
  prend sa place parmi ses nouvelles sœurs, et les étiquettes sont refaites.
- **Retour** (bouton, `Échap` hors d'un champ) : une confirmation si des valeurs ont changé.

Les fichiers de la fiche (images du texte, pièces jointes) sont dans son dossier Google Drive (`cardFiles`,
`cardFolder`). SweetHome ne connaît que ceux qu'il y a placés, notés dans la colonne « Fichiers » de la fiche (un
fichier déposé à la main dans Drive est ignoré) :

- **Envoi** : l'icône d'envoi du bandeau (action `cardsUpload`) choisit des fichiers, de tout type ; un fichier
  glissé sur le texte est envoyé, et cité au curseur (`fileMarkdown` : `![plan](plan.png)` pour une image, un lien
  sinon). Un nom déjà pris dans le dossier : une confirmation pour le remplacer. Pour une fiche enregistrée, la
  colonne « Fichiers » est écrite dès l'envoi (même si la saisie est ensuite abandonnée) ; pour un ajout ou une
  duplication, à la validation.
- **Sélecteur de Google** : l'icône de dossier du bandeau (action `cardsPick`) ouvre le sélecteur de fichiers de
  Google (`googleAccount.pick` de Ricochet) ; les fichiers choisis dans Drive sont copiés dans le dossier de la
  fiche (l'original reste où il est), comme un envoi : même confirmation pour un nom déjà pris, même colonne
  « Fichiers ». Un `/` du nom devient `-` (il séparerait la fiche du fichier dans un lien). Un fichier choisi dans le
  dossier même de la fiche n'est pas copié.
- **Liste** : sous les champs, les fichiers de la colonne « Fichiers » et ceux envoyés pendant la saisie (sans
  requête à Drive) ; un clic sur un nom le cite au curseur du texte.
- **Contrôle** à la validation : un fichier de la fiche cité par le texte mais absent de son dossier est signalé, et
  les liens qui ne mènent à rien (`brokenLinks` : fiche supprimée, fichier absent de la colonne « Fichiers » d'une
  autre fiche).
- **Abandon** d'un ajout ou d'une duplication qui a reçu des fichiers : une confirmation, puis le dossier de la
  fiche à la corbeille de Drive (la fiche et son dossier vont ensemble).
- **Duplication** d'une fiche : à la validation, les fichiers de l'original cités par le texte sont copiés
  dans le dossier de la copie.
- **ISBN** (format `isbn`) : tirets et espaces permis, retirés à l'enregistrement ; le bouton à droite du champ
  remplace les champs de `fills` (titre, auteur, éditeur, publication) par ceux d'Open Library (`openLibraryBook`).

L'envoi et la copie demandent le compte Google connecté (sinon, une mention en tête de la saisie,
`view-cards-google`, qui disparaît dès la connexion). Pendant les envois et les copies, une fenêtre de progression
(`showProgress` de Ricochet) dit le fichier en cours et le nombre restant, et empêche d'utiliser la page (pas de
double validation) ; elle se ferme à la fin, réussite ou échec.

```html
<view-cards-edit></view-cards-edit>
```
