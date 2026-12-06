# ViewCardsEdit

Classe `ViewCardsEdit` hérite de `WComponent` · élément `<view-cards-edit>` · groupe `view-components` · source [`components/view-components/view-cards.mjs`](../../components/view-components/view-cards.mjs)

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

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `routeChanged` | entrée |  | L'univers, la brique, la saisie et l'identifiant de la fiche. |
| événement | `cardsChanged` | entrée | `{scope: string}` | La table a changé (elle arrive) : la saisie est remplie. |
| événement | `cardsEditSave` | entrée |  | Valider. |
| événement | `cardsEditBack` | entrée |  | Revenir (à la fiche ou à la liste). |
| événement | `cardsEditBackConfirmed` | entrée | `{value: string}` | La réponse de la confirmation. |
| événement | `cardsEditUpload` | entrée |  | L'icône d'envoi du bandeau : choisir des fichiers. |
| événement | `cardsEditPick` | entrée |  | L'icône du sélecteur de Google : choisir des fichiers de Drive. |
| événement | `cardsEditIsbn` | entrée |  | Le bouton de l'ISBN : le livre sur Open Library, ses champs (`fills`) remplis. |
| événement | `cardsEditInsert` | entrée | `{name: string}` | Un nom de la liste des fichiers : le citer au curseur du texte. |
| événement | `cardsEditAsk` | entrée | `{value: string}` | La réponse à une confirmation (remplacer un fichier). |

## Méthodes

### update()

Remplit la saisie, une fois la table là ; une table qui change ensuite ne touche pas la saisie en cours.
