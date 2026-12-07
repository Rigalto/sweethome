/**
 * La définition des briques des tableurs de Google Drive : pour chaque brique, ses attributs et ses champs, dans
 * l'ordre des colonnes du tableur et de la fiche. La définition ne dépend que de la brique, pas de l'univers : un
 * calepin a les mêmes champs dans tous les univers.
 *
 * Une brique :
 *
 * | Attribut | Rôle |
 * | --- | --- |
 * | `textsInSheet` | les textes sont dans le tableur (`true`) ou dans des fichiers `.md`, un dossier par fiche |
 * | `sort` | le tri par défaut de la liste : le nom d'un champ, précédé de `-` pour l'ordre décroissant |
 * | `caption` | le nom affiché d'une fiche (liens, parcours, confirmations, navigation) : `fiche => texte` ; sans lui, l'étiquette (`label`) |
 * | `searchable` | la brique est dans la recherche (`true` par défaut) ; `false` : pas de colonne « Termes » |
 * | `linkDate` | le champ date montré dans la liste des liens d'une autre fiche |
 * | `fields` | les champs, dans l'ordre |
 *
 * Un champ :
 *
 * | Attribut | Rôle |
 * | --- | --- |
 * | `name` | le nom court : clé de la fiche en mémoire, partie des noms d'items |
 * | `column` | la colonne du tableur (1, 2…) ; l'ordre des champs est celui de la liste et de la fiche |
 * | `label` | le libellé : en-tête de la colonne du tableur, titre de colonne de la liste, étiquette de la fiche |
 * | `tooltip`, `placeholder` | l'aide du champ, le texte d'attente de la saisie |
 * | `format` | `text`, `label` (une étiquette : un texte sans `/`, `\`, `#`, `?` ni `%`, pattern `cardLabel`), `textarea`, `integer`, `date` (AAAA-MM-JJ), `url`, `enum` (énuméré à saisie libre, le groupe compris ; ses valeurs sont celles des fiches), `enum\|Loggia\|Potager` (énuméré à valeurs fixes : liste fermée, triée dans l'ordre déclaré, hors du panneau des énumérés), `checkbox\|Validé\|En cours` (un énuméré de valeur `yes` ou `no`, avec les libellés de `yes` et de `no`), `ref\|pot-plt\|label` (une autre fiche : son identifiant est gardé, le champ `label` de la fiche de la table `pot-plt` est montré ; liste fermée des fiches, triée sur ce champ ; une plantation : suivie de l'icône vers le plan), `isbn` (ISBN-10, ISBN-13, pseudo-ISBN 977 ; tirets et espaces retirés à l'enregistrement ; l'icône vers Open Library, sauf 977 ; en saisie, le bouton qui remplit les champs de `fills`), `map\|plv` (`x,y` sur le plan de la brique `plv` de l'univers courant, suivi de l'icône qui l'y montre, marque rouge comprise), `coord` (`x,y` en cm sur le plan de la brique `pli` du même univers, suivi de l'icône qui y montre le pot de la fiche, par son étiquette), `size` (`x,y`, des dimensions en cm), `geo` (`latitude,longitude` en degrés décimaux, pattern `coord` ; suivi de l'icône qui montre le lieu dans Google Maps) |
 * | `listable`, `cardable`, `editable` | dans la liste, dans la fiche, modifiable (`true` par défaut) |
 * | `visible` | colonne affichée tant que l'utilisateur n'a pas choisi ses colonnes (`true` par défaut) |
 * | `sortable`, `filtrable` | la colonne trie la liste, le champ filtre la liste (`false` par défaut) |
 * | `align` | `left`, `center`, `right` dans la liste |
 * | `layout` | la place dans la fiche : `none`, `header-left`, `header-right`, `long`, `long\|bold`, `short`, `footer-left`… |
 * | `compulsory`, `uniq` | obligatoire, unique dans la brique et l'univers (`false` par défaut) |
 * | `after` | (format `date`) le nom d'un autre champ date : la date ne peut pas le précéder (vides : rien n'est contrôlé) |
 * | `datePrefix` | (étiquette) le nom d'un champ date : remplie, l'étiquette commence par elle (AAAAMMJJ), une espace, un texte ; mise à jour quand la date change (saisie, liste), `_1`, `_2`… ajoutés si elle existe déjà ; vide : l'étiquette est laissée telle quelle |
 * | `fills` | (format `isbn`) les champs remplis par Open Library : `{title, author, publisher, published}` → noms des champs |
 * | `pattern` | le nom d'une expression régulière de `validationPattern` (`com-param-brick.mjs`) que la valeur doit suivre (`integerPositive`…) |
 * | `default` | la valeur d'une nouvelle fiche ; `-` pour une date : la date du jour, aussi pour une fiche dupliquée |
 * | `countword` | le nombre de mots du texte va dans le champ de format `integer` nommé `words` |
 * | `chapterText` | (format `textarea`, scènes des romans) le texte n'est pas dans le tableur : il est dans le fichier Markdown du chapitre de la fiche (champ `parent`), en un bloc précédé de `# <id>` (`com-chapters.mjs`) |
 * | `computed` | calculé à l'affichage, pas dans le tableur : les colonnes `card` et `date` des liens ; les totaux des romans, tomes et chapitres (`words`, `target`, `start`, `end`, `bible`, d'après leurs scènes, `novelTotals` de `com-novels.mjs`) |
 * | `novelLabel` | (étiquette) calculée d'après la place de la fiche dans son roman (`novelLabels` de `com-novels.mjs`) : T02, T02-C16, T02-C16-S03 (07/07/2018) ; pas saisie |
 *
 * Les colonnes calculées (`DERIVED_FIELDS`), communes à toutes les briques, suivent les champs de la brique : les
 * fichiers que SweetHome a placés dans le dossier Google Drive de la fiche, ses liens sortants et ses termes de
 * recherche, mis à jour par SweetHome (ni affichés, ni modifiables). Une colonne d'un tableur qu'aucun champ ne décrit
 * (ajoutée à la main dans le tableur, par exemple) n'est ni lue ni écrite : elle garde ses valeurs (`DriveSheet`).
 *
 * @module com-param-fields
 */

// les univers-briques qui ont une liste de fiches (un tableur de Google Drive)
export const cardScopes = ['hom-dev', 'hom-not', 'prg-not', 'sim-not', 'gam-not', 'pot-not', 'pot-arr', 'pot-plt', 'pot-eph', 'inv-not', 'inv-stk', 'inv-woo', 'inv-bok', 'ele-not', 'ele-ord', 'ele-tdp', 'ele-obj', 'rom-nov', 'rom-tom', 'rom-chp', 'rom-scn', 'rom-not', 'rom-chr', 'rom-loc', 'rom-acc', 'rom-spt', 'rom-evt']

/**
 * Les colonnes calculées, communes à toutes les briques, après leurs champs : tenues à jour par SweetHome, ni
 * affichées dans la liste ou la fiche, ni modifiables.
 *
 * | Champ | Colonne | Contenu |
 * | --- | --- | --- |
 * | `files` | Fichiers | les fichiers placés par SweetHome dans le dossier Google Drive de la fiche, un nom par ligne |
 * | `links` | Liens | les fiches et les fichiers d'autres fiches cités par le texte |
 * | `terms` | Termes | les termes de recherche de la fiche, séparés par des espaces |
 * | `textTerms` | Termes du texte | (une brique dont le texte est dans un fichier, `chapterText` : les scènes) les termes de recherche de ce texte, tenus à jour à chaque écriture du texte |
 */
export const DERIVED_FIELDS = ['files|Fichiers|Les fichiers placés par SweetHome dans le dossier Google Drive de la fiche, un nom par ligne',
  'links|Liens|Les fiches et les fichiers d\'autres fiches cités par le texte',
  'terms|Termes|Les termes de recherche de la fiche'].map(line => {
  const [name, label, tooltip] = line.split('|')
  return {name, label, tooltip, listable: false, cardable: false, editable: false, format: 'textarea', layout: 'none'}
})

// les termes du texte d'une brique dont le texte est dans un fichier (chapterText) : après les termes
const TEXT_TERMS_FIELD = {...DERIVED_FIELDS[2], name: 'textTerms', label: 'Termes du texte', tooltip: 'Les termes de recherche du texte, rangé dans un fichier'}

// une date AAAA-MM-JJ en JJ/MM/AAAA (le nom affiché d'une fiche)
// le nom affiché d'un tome, d'un chapitre, d'une scène (la table des liens) : son étiquette calculée, puis son intitulé
const novelCaption = card => [card.label, card.title].map(text => String(text ?? '').trim()).filter(text => text !== '').join(' - ')

const frenchDate = date => /^\d{4}-\d{2}-\d{2}$/.test(String(date ?? '')) ? `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}` : ''

export const cardBricks = {
  not: {
    textsInSheet: true,
    sort: 'label',
    linkDate: 'date', // la date montrée dans la liste des liens d'une autre fiche
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant de la feuille (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création de la feuille (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification de la feuille (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette identifiant, de façon unique, la feuille',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      compulsory: true,
      uniq: true
    }, {
      name: 'group',
      column: 11,
      label: 'Groupe',
      tooltip: 'Groupe associé à la feuille',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'right',
      layout: 'header-right',
      compulsory: true
    }, {
      name: 'title',
      column: 5,
      label: 'Titre',
      tooltip: 'Titre résumant le contenu de la feuille',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long|bold'
    }, {
      name: 'nature',
      column: 6,
      label: 'Nature',
      tooltip: 'Nature de la feuille (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'center',
      layout: 'short'
    }, {
      name: 'url',
      column: 7,
      label: 'URL',
      tooltip: 'URL du site WEB associé à la feuille',
      format: 'url',
      align: 'center',
      layout: 'long'
    }, {
      name: 'date',
      column: 8,
      label: 'Date',
      tooltip: 'Date associée à la feuille',
      sortable: true,
      filtrable: true,
      format: 'date',
      align: 'center',
      layout: 'short'
    }, {
      name: 'words',
      column: 9,
      label: 'Mots',
      tooltip: 'Nombre de mots dans le texte de la feuille (automatique)',
      cardable: false,
      editable: false,
      sortable: true,
      format: 'integer',
      align: 'left',
      layout: 'footer-left'
    }, {
      name: 'progress',
      column: 10,
      label: 'Avancement',
      tooltip: 'La feuille est terminée et validée ou en cours d\'élaboration',
      sortable: true,
      filtrable: true,
      format: 'checkbox|Validé|En cours',
      align: 'center',
      layout: 'short'
    }, {
      name: 'text',
      column: 12,
      label: 'Texte',
      tooltip: 'Texte de la feuille',
      placeholder: 'Entrer le texte de la feuille du calepin',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long',
      countword: true
    }]
  },
  // les arrosages (univers Cuisine/Potager/Santé) : ni étiquette ni groupe ; le nom affiché : la date et le lieu
  arr: {
    textsInSheet: true,
    sort: '-date',
    caption: card => [frenchDate(card.date), String(card.place ?? '').trim()].filter(text => text !== '').join(' – '),
    searchable: false,
    linkDate: 'date',
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant de l\'arrosage (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création de l\'arrosage (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification de l\'arrosage (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'date',
      column: 4,
      label: 'Date',
      tooltip: 'Date de l\'arrosage',
      sortable: true,
      filtrable: true,
      format: 'date',
      align: 'center',
      layout: 'header-left',
      compulsory: true,
      default: '-'
    }, {
      name: 'place',
      column: 5,
      label: 'Lieu',
      tooltip: 'Lieu de l\'arrosage (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'header-right',
      compulsory: true
    }, {
      name: 'quantity',
      column: 6,
      label: 'Quantité',
      tooltip: 'Volume d\'eau, en bouteilles de 1,5 l (un entier positif)',
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short',
      compulsory: true,
      pattern: 'integerPositive'
    }, {
      name: 'nature',
      column: 7,
      label: 'Nature',
      tooltip: 'Nature de l\'arrosage (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'center',
      layout: 'short'
    }, {
      name: 'note',
      column: 8,
      label: 'Note',
      tooltip: 'Note sur l\'arrosage',
      placeholder: 'Entrer des notes sur l\'arrosage',
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // les plantations : les pots des balcons (lieu, forme, centre, dimensions en cm : le plan, brique pli du même univers)
  // et leur contenu (plante, nature, note)
  plt: {
    textsInSheet: true,
    sort: 'label',
    searchable: false,
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant de la plantation (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création de la plantation (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification de la plantation (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette identifiant, de façon unique, le pot',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      compulsory: true,
      uniq: true
    }, {
      name: 'place',
      column: 5,
      label: 'Lieu',
      tooltip: 'Balcon où se trouve le pot',
      sortable: true,
      filtrable: true,
      format: 'enum|Loggia|Potager|Chambre',
      align: 'left',
      layout: 'short',
      compulsory: true
    }, {
      name: 'shape',
      column: 6,
      label: 'Forme',
      tooltip: 'Forme du pot',
      sortable: true,
      filtrable: true,
      format: 'enum|Rectangle|Ovale',
      align: 'left',
      layout: 'short',
      compulsory: true
    }, {
      name: 'center',
      column: 7,
      label: 'Centre',
      tooltip: 'Centre du pot, en cm depuis le coin haut gauche du balcon (x,y) ; l\'icône : le pot sur le plan',
      format: 'coord',
      align: 'center',
      layout: 'short',
      compulsory: true
    }, {
      name: 'size',
      column: 8,
      label: 'Dimensions',
      tooltip: 'Largeur et hauteur du pot, en cm (x,y)',
      format: 'size',
      align: 'center',
      layout: 'short',
      compulsory: true
    }, {
      name: 'plant',
      column: 9,
      label: 'Plante',
      tooltip: 'Plante qui pousse dans le pot (affichée sur le plan)',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'short'
    }, {
      name: 'nature',
      column: 10,
      label: 'Nature',
      tooltip: 'Nature de la plantation (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'note',
      column: 11,
      label: 'Note',
      tooltip: 'Note sur la plantation (au survol du pot sur le plan)',
      placeholder: 'Entrer des notes sur la plantation',
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // l'éphéméride (univers Cuisine/Potager/Santé) : les événements des cultures (semis, plantation, récolte…), avec le
  // lieu, le pot (une plantation) et la culture concernée
  eph: {
    textsInSheet: true,
    sort: '-date',
    linkDate: 'date',
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant de l\'événement (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création de l\'événement (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification de l\'événement (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 6,
      label: 'Étiquette',
      tooltip: 'Étiquette identifiant, de façon unique, l\'événement',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'short',
      compulsory: true,
      uniq: true
    }, {
      name: 'date',
      column: 4,
      label: 'Date',
      tooltip: 'Date de l\'événement',
      sortable: true,
      filtrable: true,
      format: 'date',
      align: 'center',
      layout: 'header-left',
      compulsory: true,
      default: '-'
    }, {
      name: 'place',
      column: 5,
      label: 'Lieu',
      tooltip: 'Lieu de l\'événement',
      sortable: true,
      filtrable: true,
      format: 'enum|Loggia|Potager|Chambre|Intérieur',
      align: 'left',
      layout: 'header-right',
      compulsory: true
    }, {
      name: 'nature',
      column: 7,
      label: 'Nature',
      tooltip: 'Nature de l\'événement (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'group',
      column: 8,
      label: 'Plante',
      tooltip: 'Plante (légume ou fleur) concernée (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'pot',
      column: 9,
      label: 'Pot',
      tooltip: 'Pot concerné (une plantation) ; l\'icône : le pot sur le plan',
      sortable: true,
      filtrable: true,
      format: 'ref|pot-plt|label',
      align: 'left',
      layout: 'short'
    }, {
      name: 'title',
      column: 10,
      label: 'Titre',
      tooltip: 'Titre résumant l\'événement',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long|bold'
    }, {
      name: 'note',
      column: 11,
      label: 'Note',
      tooltip: 'Note précisant l\'événement',
      placeholder: 'Entrer des notes',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // les livres (univers Inventaire) : l'ISBN (Open Library), la place sur le plan de l'univers (brique plv)
  bok: {
    textsInSheet: true,
    sort: 'label',
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant du livre (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création du livre (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification du livre (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette identifiant, de façon unique, le livre',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      compulsory: true,
      uniq: true
    }, {
      name: 'genre',
      column: 5,
      label: 'Genre',
      tooltip: 'Genre du livre (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'header-right'
    }, {
      name: 'isbn',
      column: 6,
      label: 'ISBN',
      tooltip: 'Code ISBN du livre (977 : un pseudo-ISBN, pour un livre sans code) ; l\'icône : le livre sur Open Library',
      placeholder: 'ISBN-10, ISBN-13 ou 977…',
      sortable: true,
      filtrable: true,
      format: 'isbn',
      align: 'left',
      layout: 'short',
      fills: {title: 'title', author: 'author', publisher: 'publisher', published: 'published'}
    }, {
      name: 'published',
      column: 7,
      label: 'Publication',
      tooltip: 'Date de publication',
      sortable: true,
      filtrable: true,
      format: 'date',
      align: 'center',
      layout: 'short'
    }, {
      name: 'author',
      column: 8,
      label: 'Auteur',
      tooltip: 'Auteur du livre',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'short'
    }, {
      name: 'publisher',
      column: 9,
      label: 'Éditeur',
      tooltip: 'Éditeur du livre',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'short'
    }, {
      name: 'place',
      column: 10,
      label: 'Coordonnées',
      tooltip: 'Abscisse et ordonnée du livre sur le plan ; l\'icône : le livre sur le plan',
      format: 'map|plv',
      align: 'center',
      layout: 'short'
    }, {
      name: 'title',
      column: 11,
      label: 'Titre',
      tooltip: 'Titre du livre',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long|bold'
    }, {
      name: 'note',
      column: 12,
      label: 'Note',
      tooltip: 'Note sur le livre',
      placeholder: 'Entrer des notes sur le livre',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // les planches (univers Inventaire) : la place sur le plan de l'univers (brique plv) ; pas de texte long ; le groupe :
  // le matériau
  woo: {
    textsInSheet: true,
    sort: 'label',
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant de la planche (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création de la planche (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification de la planche (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette identifiant, de façon unique, la planche',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      compulsory: true,
      uniq: true
    }, {
      name: 'group',
      column: 5,
      label: 'Matériau',
      tooltip: 'Matériau de la planche (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'header-right'
    }, {
      name: 'quantity',
      column: 6,
      label: 'Quantité',
      tooltip: 'Nombre de planches en stock (un entier positif)',
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short',
      compulsory: true,
      pattern: 'integerPositive',
      default: 1
    }, {
      name: 'thickness',
      column: 7,
      label: 'Épaisseur',
      tooltip: 'Épaisseur de la planche (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'dimension',
      column: 8,
      label: 'Dimension',
      tooltip: 'Largeur et longueur de la planche',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'short'
    }, {
      name: 'room',
      column: 9,
      label: 'Pièce',
      tooltip: 'Pièce où se trouve la planche (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'place',
      column: 10,
      label: 'Coordonnées',
      tooltip: 'Abscisse et ordonnée de la planche sur le plan ; l\'icône : la planche sur le plan',
      format: 'map|plv',
      align: 'center',
      layout: 'short'
    }, {
      name: 'note',
      column: 11,
      label: 'Note',
      tooltip: 'Note décrivant la planche',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long'
    }]
  },
  // les stocks (univers Inventaire) : la place sur le plan de l'univers (brique plv) ; la note (texte long)
  stk: {
    textsInSheet: true,
    sort: 'label',
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant du stock (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création du stock (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification du stock (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette identifiant, de façon unique, le stock',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      compulsory: true,
      uniq: true
    }, {
      name: 'group',
      column: 5,
      label: 'Groupe',
      tooltip: 'Groupe du stock (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'header-right',
      compulsory: true
    }, {
      name: 'title',
      column: 6,
      label: 'Intitulé',
      tooltip: 'Intitulé décrivant le stock',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long|bold'
    }, {
      name: 'size1',
      column: 7,
      label: 'Dimension 1',
      tooltip: 'Épaisseur ou diamètre',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'short'
    }, {
      name: 'size2',
      column: 8,
      label: 'Dimension 2',
      tooltip: 'Largeur et longueur',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'short'
    }, {
      name: 'quantity',
      column: 9,
      label: 'Quantité',
      tooltip: 'Nombre d\'éléments (0 : rupture de stock)',
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short',
      pattern: 'integerPositiveAndZero'
    }, {
      name: 'room',
      column: 10,
      label: 'Lieu',
      tooltip: 'Lieu où se trouve le stock (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'place',
      column: 11,
      label: 'Coordonnées',
      tooltip: 'Abscisse et ordonnée du stock sur le plan ; l\'icône : le stock sur le plan',
      format: 'map|plv',
      align: 'center',
      layout: 'short'
    }, {
      name: 'nature',
      column: 12,
      label: 'Nature',
      tooltip: 'Nature du stock (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'feature',
      column: 13,
      label: 'Caractéristique',
      tooltip: 'Caractéristique du stock (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'note',
      column: 14,
      label: 'Note',
      tooltip: 'Note sur le stock',
      placeholder: 'Entrer des notes sur le stock',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // les commandes (univers Électronique) : un achat prévu n'a ni numéro, ni date d'achat, ni date de livraison ;
  // l'étiquette commence par la date d'achat (datePrefix)
  ord: {
    textsInSheet: true,
    sort: 'label',
    linkDate: 'bought',
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant de la commande (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création de la commande (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification de la commande (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette identifiant, de façon unique, la commande : la date d\'achat (AAAAMMJJ, mise à jour automatiquement), une espace, un texte',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      compulsory: true,
      uniq: true,
      datePrefix: 'bought'
    }, {
      name: 'group',
      column: 5,
      label: 'Groupe',
      tooltip: 'Groupe de la commande (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'header-right'
    }, {
      name: 'title',
      column: 6,
      label: 'Intitulé',
      tooltip: 'Intitulé décrivant la commande',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long|bold'
    }, {
      name: 'reference',
      column: 7,
      label: 'Référence',
      tooltip: 'Numéro de la commande',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'short'
    }, {
      name: 'quantity',
      column: 8,
      label: 'Quantité',
      tooltip: 'Nombre d\'items commandés (0 : commande annulée)',
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short',
      compulsory: true,
      pattern: 'integerPositiveAndZero',
      default: 1
    }, {
      name: 'bought',
      column: 9,
      label: 'Achat',
      tooltip: 'Date d\'achat (vide : achat prévu)',
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'short'
    }, {
      name: 'delivery',
      column: 10,
      label: 'Livraison prévue',
      tooltip: 'Date de livraison prévue (pas avant l\'achat)',
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'short',
      after: 'bought'
    }, {
      name: 'supplier',
      column: 11,
      label: 'Fournisseur',
      tooltip: 'Fournisseur (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'nature',
      column: 12,
      label: 'Nature',
      tooltip: 'Nature de la commande (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'delivered',
      column: 13,
      label: 'Livrée',
      tooltip: 'La commande est livrée ou non',
      sortable: true,
      filtrable: true,
      format: 'checkbox|Livrée|Non livrée',
      align: 'center',
      layout: 'short'
    }, {
      name: 'note',
      column: 14,
      label: 'Note',
      tooltip: 'Note sur la commande',
      placeholder: 'Entrer des notes sur la commande',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // les impressions 3D (univers Électronique) : une pièce prévue n'a pas encore de date
  tdp: {
    textsInSheet: true,
    sort: 'label',
    linkDate: 'date',
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant de l\'impression 3D (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création de l\'impression 3D (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification de l\'impression 3D (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette identifiant, de façon unique, l\'impression 3D',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      compulsory: true,
      uniq: true
    }, {
      name: 'group',
      column: 5,
      label: 'Groupe',
      tooltip: 'Groupe de l\'impression 3D (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'header-right'
    }, {
      name: 'title',
      column: 6,
      label: 'Titre',
      tooltip: 'Titre résumant l\'impression 3D',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long|bold'
    }, {
      name: 'url',
      column: 7,
      label: 'URL',
      tooltip: 'URL du site WEB associé à l\'impression 3D',
      format: 'url',
      align: 'center',
      layout: 'long'
    }, {
      name: 'date',
      column: 8,
      label: 'Date',
      tooltip: 'Date de l\'impression 3D (vide : pièce prévue)',
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'short'
    }, {
      name: 'duration',
      column: 9,
      label: 'Durée',
      tooltip: 'Durée d\'impression (min)',
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short',
      pattern: 'integerPositiveAndZero'
    }, {
      name: 'weight',
      column: 10,
      label: 'Poids',
      tooltip: 'Poids de l\'objet imprimé (g)',
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short',
      pattern: 'integerPositiveAndZero'
    }, {
      name: 'profile',
      column: 11,
      label: 'Profil',
      tooltip: 'Profil de base de l\'impression 3D (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'filament',
      column: 12,
      label: 'Filament',
      tooltip: 'Filament utilisé pour l\'impression 3D (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'printed',
      column: 13,
      label: 'Imprimé',
      tooltip: 'L\'impression 3D a été réalisée ou non',
      sortable: true,
      filtrable: true,
      format: 'checkbox|Imprimé|À imprimer',
      align: 'center',
      layout: 'short'
    }, {
      name: 'note',
      column: 14,
      label: 'Note',
      tooltip: 'Note précisant l\'impression 3D',
      placeholder: 'Entrer des notes sur l\'impression 3D',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // les objets (univers Électronique : bricolage, électronique) ; les romans ont leurs accessoires (brique acc)
  obj: {
    textsInSheet: true,
    sort: 'label',
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant de l\'objet (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création de l\'objet (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification de l\'objet (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette identifiant, de façon unique, l\'objet',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      compulsory: true,
      uniq: true
    }, {
      name: 'group',
      column: 5,
      label: 'Groupe',
      tooltip: 'Groupe de l\'objet (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'header-right'
    }, {
      name: 'title',
      column: 6,
      label: 'Titre',
      tooltip: 'Titre résumant l\'objet',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long|bold'
    }, {
      name: 'nature',
      column: 7,
      label: 'Nature',
      tooltip: 'Nature de l\'objet (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'role',
      column: 8,
      label: 'Rôle',
      tooltip: 'Rôle de l\'objet (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'url',
      column: 9,
      label: 'URL',
      tooltip: 'URL du site WEB associé à l\'objet',
      format: 'url',
      align: 'center',
      layout: 'long'
    }, {
      name: 'done',
      column: 10,
      label: 'Terminé',
      tooltip: 'La fiche de l\'objet est terminée, ou encore à travailler',
      sortable: true,
      filtrable: true,
      format: 'checkbox|Terminé|À travailler',
      align: 'center',
      layout: 'short'
    }, {
      name: 'note',
      column: 11,
      label: 'Note',
      tooltip: 'Note sur l\'objet',
      placeholder: 'Entrer des notes sur l\'objet',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // les dispositifs de la Domotique ; un dispositif non géré (pas encore installé, ou temporaire) est ignoré par la
  // domotique : absent du plan, sans commande ni information de Home Assistant
  dev: {
    textsInSheet: true,
    sort: 'label',
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant du dispositif (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création du dispositif (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification du dispositif (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette identifiant, de façon unique, le dispositif',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      compulsory: true,
      uniq: true
    }, {
      name: 'group',
      column: 5,
      label: 'Groupe',
      tooltip: 'Groupe du dispositif (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'header-right'
    }, {
      name: 'title',
      column: 6,
      label: 'Intitulé',
      tooltip: 'Intitulé décrivant le dispositif',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long'
    }, {
      name: 'nature',
      column: 7,
      label: 'Nature',
      tooltip: 'Nature du dispositif : capteur, actionneur, stockage… (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'protocol',
      column: 8,
      label: 'Protocole',
      tooltip: 'Protocole du dispositif : Tuya, Zigbee, Orange, Windows, Android… (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'room',
      column: 9,
      label: 'Pièce',
      tooltip: 'Pièce où se trouve le dispositif (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'mac',
      column: 10,
      label: 'Adresse MAC/IEEE',
      tooltip: 'Adresse MAC du dispositif (six paires de chiffres hexadécimaux séparées par « : » ou « - »), ou adresse IEEE d\'un dispositif Zigbee (huit paires, ou « 0x » suivi de seize chiffres hexadécimaux)',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'short',
      pattern: 'mac'
    }, {
      name: 'ip',
      column: 11,
      label: 'Adresse IP',
      tooltip: 'Adresse IP du dispositif sur le réseau local',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'short',
      pattern: 'ip'
    }, {
      name: 'place',
      column: 12,
      label: 'Coordonnées',
      tooltip: 'Abscisse et ordonnée du dispositif sur le plan ; l\'icône : le dispositif sur le plan',
      format: 'map|pln',
      align: 'center',
      layout: 'short'
    }, {
      name: 'managed',
      column: 13,
      label: 'Géré',
      tooltip: 'Le dispositif est géré par la domotique ; non géré (pas encore installé, ou temporaire) : il est ignoré',
      sortable: true,
      filtrable: true,
      format: 'checkbox|Géré|Non géré',
      align: 'center',
      layout: 'short'
    }, {
      name: 'entities',
      column: 14,
      label: 'Entités Home Assistant',
      tooltip: 'Les identifiants des entités du dispositif dans Home Assistant (`switch.prise_salon`…), séparés par des espaces',
      filtrable: true,
      visible: false,
      format: 'text',
      align: 'left',
      layout: 'long',
      pattern: 'haEntities'
    }, {
      name: 'note',
      column: 15,
      label: 'Note',
      tooltip: 'Note sur le dispositif',
      placeholder: 'Entrer des notes sur le dispositif',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // les romans ; les mots, la cible, les dates, Bible et la numérotation de leur arborescence sont calculés à l'affichage
  nov: {
    textsInSheet: true,
    sort: 'label',
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant du roman (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création du roman (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification du roman (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette du roman',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      compulsory: true
    }, {
      name: 'title',
      column: 5,
      label: 'Intitulé',
      tooltip: 'Intitulé du roman',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long'
    }, {
      name: 'genre',
      column: 6,
      label: 'Genre',
      tooltip: 'Genre du roman (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'numbering',
      column: 7,
      label: 'Chapitres numérotés',
      tooltip: 'La numérotation des chapitres dans les étiquettes calculées (T02-C16) : sur tout le roman, ou dans chaque tome',
      sortable: true,
      filtrable: true,
      format: 'checkbox|Sur le roman|Par tome',
      default: 'yes',
      align: 'center',
      layout: 'short'
    }, {
      name: 'words',
      computed: true,
      label: 'Mots',
      tooltip: 'Le nombre de mots des scènes du roman (calculé)',
      editable: false,
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short'
    }, {
      name: 'target',
      computed: true,
      label: 'Cible',
      tooltip: 'La somme des cibles des scènes du roman (calculée)',
      editable: false,
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short'
    }, {
      name: 'start',
      computed: true,
      label: 'Début',
      tooltip: 'Le début de la plus ancienne scène du roman, dans l\'histoire (calculé)',
      editable: false,
      sortable: true,
      filtrable: true,
      format: 'date',
      align: 'center',
      layout: 'short'
    }, {
      name: 'end',
      computed: true,
      label: 'Fin',
      tooltip: 'La fin de la plus récente scène du roman, dans l\'histoire (calculée)',
      editable: false,
      sortable: true,
      filtrable: true,
      format: 'date',
      align: 'center',
      layout: 'short'
    }, {
      name: 'bible',
      computed: true,
      label: 'Bible',
      tooltip: 'Bible : toutes les scènes du roman sont finalisées ; Journal de bord : au moins une est encore à travailler (calculé)',
      editable: false,
      sortable: true,
      filtrable: true,
      format: 'checkbox|Bible|Journal de bord',
      align: 'center',
      layout: 'short'
    }, {
      name: 'hook',
      column: 8,
      label: 'Accroche',
      tooltip: 'La phrase d\'accroche du roman',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'pitch',
      column: 9,
      label: 'Pitch',
      tooltip: 'Le pitch du roman',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'synopsis',
      column: 10,
      label: 'Synopsis',
      tooltip: 'Le synopsis du roman',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'note',
      column: 11,
      label: 'Note',
      tooltip: 'Note sur le roman',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // les tomes d'un roman (parent), à leur rang
  tom: {
    textsInSheet: true,
    sort: 'rank',
    caption: novelCaption,
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant du tome (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création du tome (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification du tome (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette du tome, calculée d\'après sa place dans le roman (T02-C16-S03, et la date de début d\'une scène)',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      editable: false,
      novelLabel: true
    }, {
      name: 'parent',
      column: 5,
      label: 'Roman',
      tooltip: 'Le roman du tome',
      sortable: true,
      filtrable: true,
      format: 'ref|rom-nov|label',
      align: 'left',
      layout: 'header-right',
      compulsory: true
    }, {
      name: 'title',
      column: 6,
      label: 'Intitulé',
      tooltip: 'Intitulé du tome',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long'
    }, {
      name: 'rank',
      column: 7,
      label: 'Rang',
      tooltip: 'La place dans son parent (1, 2…) ; changée par la vue Structure',
      editable: false,
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short',
      pattern: 'integerPositive'
    }, {
      name: 'genre',
      column: 8,
      label: 'Genre',
      tooltip: 'Genre du tome (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'nature',
      column: 9,
      label: 'Nature',
      tooltip: 'Nature du tome : roman, nouvelle, essai… (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'role',
      column: 10,
      label: 'Rôle',
      tooltip: 'Rôle du tome dans le roman',
      sortable: true,
      filtrable: true,
      format: 'enum|Prologue|Introduction|Péripétie|Résolution|Conclusion|Épilogue',
      align: 'left',
      layout: 'short'
    }, {
      name: 'words',
      computed: true,
      label: 'Mots',
      tooltip: 'Le nombre de mots des scènes du tome (calculé)',
      editable: false,
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short'
    }, {
      name: 'target',
      computed: true,
      label: 'Cible',
      tooltip: 'La somme des cibles des scènes du tome (calculée)',
      editable: false,
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short'
    }, {
      name: 'start',
      computed: true,
      label: 'Début',
      tooltip: 'Le début de la plus ancienne scène du tome, dans l\'histoire (calculé)',
      editable: false,
      sortable: true,
      filtrable: true,
      format: 'date',
      align: 'center',
      layout: 'short'
    }, {
      name: 'end',
      computed: true,
      label: 'Fin',
      tooltip: 'La fin de la plus récente scène du tome, dans l\'histoire (calculée)',
      editable: false,
      sortable: true,
      filtrable: true,
      format: 'date',
      align: 'center',
      layout: 'short'
    }, {
      name: 'bible',
      computed: true,
      label: 'Bible',
      tooltip: 'Bible : toutes les scènes du tome sont finalisées ; Journal de bord : au moins une est encore à travailler (calculé)',
      editable: false,
      sortable: true,
      filtrable: true,
      format: 'checkbox|Bible|Journal de bord',
      align: 'center',
      layout: 'short'
    }, {
      name: 'hook',
      column: 11,
      label: 'Accroche',
      tooltip: 'La phrase d\'accroche du tome',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'pitch',
      column: 12,
      label: 'Pitch',
      tooltip: 'Le pitch du tome',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'synopsis',
      column: 13,
      label: 'Synopsis',
      tooltip: 'Le synopsis du tome',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'note',
      column: 14,
      label: 'Note',
      tooltip: 'Note sur le tome',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // les chapitres d'un tome (parent), à leur rang ; le texte de leurs scènes est dans leur fichier Markdown (`com-chapters.mjs`)
  chp: {
    textsInSheet: true,
    sort: 'rank',
    caption: novelCaption,
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant du chapitre (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création du chapitre (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification du chapitre (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette du chapitre, calculée d\'après sa place dans le roman (T02-C16-S03, et la date de début d\'une scène)',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      editable: false,
      novelLabel: true
    }, {
      name: 'parent',
      column: 5,
      label: 'Tome',
      tooltip: 'Le tome du chapitre',
      sortable: true,
      filtrable: true,
      format: 'ref|rom-tom|label',
      align: 'left',
      layout: 'header-right',
      compulsory: true
    }, {
      name: 'title',
      column: 6,
      label: 'Intitulé',
      tooltip: 'Intitulé du chapitre',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long'
    }, {
      name: 'rank',
      column: 7,
      label: 'Rang',
      tooltip: 'La place dans son parent (1, 2…) ; changée par la vue Structure',
      editable: false,
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short',
      pattern: 'integerPositive'
    }, {
      name: 'tension',
      column: 8,
      label: 'Tension',
      tooltip: 'La tension dramatique du chapitre',
      sortable: true,
      filtrable: true,
      format: 'enum|Situation initiale|Difficulté|Problème|Confrontation|Péripétie|Presque|Résolution',
      align: 'left',
      layout: 'short'
    }, {
      name: 'role',
      column: 9,
      label: 'Rôle',
      tooltip: 'Rôle du chapitre dans le tome',
      sortable: true,
      filtrable: true,
      format: 'enum|Prologue|Introduction|Péripétie|Résolution|Conclusion|Épilogue',
      align: 'left',
      layout: 'short'
    }, {
      name: 'words',
      computed: true,
      label: 'Mots',
      tooltip: 'Le nombre de mots des scènes du chapitre (calculé)',
      editable: false,
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short'
    }, {
      name: 'target',
      computed: true,
      label: 'Cible',
      tooltip: 'La somme des cibles des scènes du chapitre (calculée)',
      editable: false,
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short'
    }, {
      name: 'start',
      computed: true,
      label: 'Début',
      tooltip: 'Le début de la plus ancienne scène du chapitre, dans l\'histoire (calculé)',
      editable: false,
      sortable: true,
      filtrable: true,
      format: 'date',
      align: 'center',
      layout: 'short'
    }, {
      name: 'end',
      computed: true,
      label: 'Fin',
      tooltip: 'La fin de la plus récente scène du chapitre, dans l\'histoire (calculée)',
      editable: false,
      sortable: true,
      filtrable: true,
      format: 'date',
      align: 'center',
      layout: 'short'
    }, {
      name: 'bible',
      computed: true,
      label: 'Bible',
      tooltip: 'Bible : toutes les scènes du chapitre sont finalisées ; Journal de bord : au moins une est encore à travailler (calculé)',
      editable: false,
      sortable: true,
      filtrable: true,
      format: 'checkbox|Bible|Journal de bord',
      align: 'center',
      layout: 'short'
    }, {
      name: 'pitch',
      column: 10,
      label: 'Pitch',
      tooltip: 'Le pitch du chapitre',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'synopsis',
      column: 11,
      label: 'Synopsis',
      tooltip: 'Le synopsis du chapitre',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'note',
      column: 12,
      label: 'Note',
      tooltip: 'Note sur le chapitre',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // les scènes d'un chapitre (parent), à leur rang ; leur texte est dans le fichier Markdown du chapitre (`chapterText`)
  scn: {
    textsInSheet: true,
    sort: 'rank',
    caption: novelCaption,
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant de la scène (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création de la scène (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification de la scène (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette de la scène, calculée d\'après sa place dans le roman (T02-C16-S03, et la date de début d\'une scène)',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      editable: false,
      novelLabel: true
    }, {
      name: 'parent',
      column: 5,
      label: 'Chapitre',
      tooltip: 'Le chapitre de la scène',
      sortable: true,
      filtrable: true,
      format: 'ref|rom-chp|label',
      align: 'left',
      layout: 'header-right',
      compulsory: true
    }, {
      name: 'title',
      column: 6,
      label: 'Intitulé',
      tooltip: 'Intitulé de la scène',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long'
    }, {
      name: 'rank',
      column: 7,
      label: 'Rang',
      tooltip: 'La place dans son parent (1, 2…) ; changée par la vue Structure',
      editable: false,
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short',
      pattern: 'integerPositive'
    }, {
      name: 'start',
      column: 8,
      label: 'Début',
      tooltip: 'La date du début de la scène, dans l\'histoire',
      sortable: true,
      filtrable: true,
      format: 'date',
      align: 'center',
      layout: 'short'
    }, {
      name: 'end',
      column: 9,
      label: 'Fin',
      tooltip: 'La date de la fin de la scène, dans l\'histoire (pas avant le début)',
      sortable: true,
      filtrable: true,
      format: 'date',
      align: 'center',
      layout: 'short',
      after: 'start'
    }, {
      name: 'tension',
      column: 10,
      label: 'Tension',
      tooltip: 'La tension dramatique de la scène',
      sortable: true,
      filtrable: true,
      format: 'enum|Situation initiale|Difficulté|Problème|Confrontation|Péripétie|Presque|Résolution',
      align: 'left',
      layout: 'short'
    }, {
      name: 'issue',
      column: 11,
      label: 'Problématique',
      tooltip: 'La problématique de la scène : choix, défi, énigme… (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'nature',
      column: 12,
      label: 'Nature',
      tooltip: 'Nature de la scène',
      sortable: true,
      filtrable: true,
      format: 'enum|Action|Dialogue|Introspection|Description',
      align: 'left',
      layout: 'short'
    }, {
      name: 'role',
      column: 13,
      label: 'Rôle',
      tooltip: 'Rôle de la scène dans le chapitre',
      sortable: true,
      filtrable: true,
      format: 'enum|Prologue|Introduction|Péripétie|Résolution|Conclusion|Épilogue',
      align: 'left',
      layout: 'short'
    }, {
      name: 'focus',
      column: 14,
      label: 'Focalisation',
      tooltip: 'La focalisation du récit',
      sortable: true,
      filtrable: true,
      format: 'enum|Zéro|Externe|Interne',
      align: 'left',
      layout: 'short'
    }, {
      name: 'progress',
      column: 15,
      label: 'Avancement',
      tooltip: 'L\'avancement de l\'écriture de la scène',
      sortable: true,
      filtrable: true,
      format: 'enum|À écrire|Fond à corriger|Forme à corriger|Style à corriger|Terminé',
      align: 'left',
      layout: 'short'
    }, {
      name: 'bible',
      column: 16,
      label: 'Bible',
      tooltip: 'Bible : la scène est finalisée (à l\'étape actuelle de l\'écriture) ; Journal de bord : elle est encore à travailler',
      sortable: true,
      filtrable: true,
      format: 'checkbox|Bible|Journal de bord',
      align: 'center',
      layout: 'short'
    }, {
      name: 'target',
      column: 17,
      label: 'Cible',
      tooltip: 'Le nombre de mots visé',
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short',
      pattern: 'integerPositiveAndZero'
    }, {
      name: 'words',
      column: 18,
      label: 'Mots',
      tooltip: 'Le nombre de mots du texte (automatique)',
      editable: false,
      sortable: true,
      format: 'integer',
      align: 'right',
      layout: 'short'
    }, {
      name: 'pitch',
      column: 19,
      label: 'Pitch',
      tooltip: 'Le bien-fondé de la scène',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'synopsis',
      column: 20,
      label: 'Synopsis',
      tooltip: 'Le synopsis de la scène',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'note',
      column: 21,
      label: 'Note',
      tooltip: 'Note sur la scène',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'text',
      column: 22,
      label: 'Texte',
      tooltip: 'Le texte de la scène (gardé dans le fichier du chapitre)',
      listable: false,
      filtrable: false,
      format: 'textarea',
      align: 'left',
      layout: 'long',
      countword: true,
      chapterText: true
    }]
  },
  // les personnages d'un roman ; l'archétype (Pearson), le rôle (Vogler), la fonction (Dramatica)
  chr: {
    textsInSheet: true,
    sort: 'label',
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant du personnage (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création du personnage (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification du personnage (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette du personnage',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      compulsory: true
    }, {
      name: 'novel',
      column: 5,
      label: 'Roman',
      tooltip: 'Le roman de la fiche',
      sortable: true,
      filtrable: true,
      format: 'ref|rom-nov|label',
      align: 'left',
      layout: 'header-right',
      compulsory: true
    }, {
      name: 'title',
      column: 6,
      label: 'Intitulé',
      tooltip: 'Intitulé du personnage',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long'
    }, {
      name: 'nature',
      column: 7,
      label: 'Nature',
      tooltip: 'Nature du personnage : humain, animal… (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'sex',
      column: 8,
      label: 'Sexe',
      tooltip: 'Sexe du personnage',
      sortable: true,
      filtrable: true,
      format: 'enum|Homme|Femme',
      align: 'left',
      layout: 'short'
    }, {
      name: 'archetype',
      column: 9,
      label: 'Archétype',
      tooltip: 'L\'archétype du personnage (les 12 de Pearson)',
      sortable: true,
      filtrable: true,
      format: 'enum|Innocent|Personnage ordinaire|Héros|Ange gardien|Explorateur|Rebelle|Amoureux|Créateur|Fou du roi|Sage|Magicien|Meneur',
      align: 'left',
      layout: 'short'
    }, {
      name: 'role',
      column: 10,
      label: 'Rôle',
      tooltip: 'Le rôle narratif du personnage (les 8 de Vogler)',
      sortable: true,
      filtrable: true,
      format: 'enum|Héros|Mentor|Gardien du seuil|Messager|Changeforme|Ombre|Allié|Farceur',
      align: 'left',
      layout: 'short'
    }, {
      name: 'function',
      column: 11,
      label: 'Fonction',
      tooltip: 'La fonction du personnage (les 8 de Dramatica)',
      sortable: true,
      filtrable: true,
      format: 'enum|Protagoniste|Antagoniste|Raison|Émotion|Acolyte|Sceptique|Gardien|Contagoniste',
      align: 'left',
      layout: 'short'
    }, {
      name: 'birth',
      column: 12,
      label: 'Naissance',
      tooltip: 'La date de naissance du personnage, dans l\'histoire',
      sortable: true,
      filtrable: true,
      format: 'date',
      align: 'center',
      layout: 'short'
    }, {
      name: 'bible',
      column: 13,
      label: 'Bible',
      tooltip: 'Bible : la fiche est finalisée ; Journal de bord : elle est encore à travailler',
      sortable: true,
      filtrable: true,
      format: 'checkbox|Bible|Journal de bord',
      align: 'center',
      layout: 'short'
    }, {
      name: 'group',
      column: 14,
      label: 'Groupe',
      tooltip: 'Groupe du personnage (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'url',
      column: 15,
      label: 'URL',
      tooltip: 'Une page web sur le personnage',
      filtrable: true,
      format: 'url',
      align: 'left',
      layout: 'long'
    }, {
      name: 'physical',
      column: 16,
      label: 'Description physique',
      tooltip: 'La description physique du personnage',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'mental',
      column: 17,
      label: 'Description psychique',
      tooltip: 'La description psychique du personnage',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'biography',
      column: 18,
      label: 'Biographie',
      tooltip: 'La biographie du personnage',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'synopsis',
      column: 19,
      label: 'Synopsis',
      tooltip: 'Le parcours du personnage dans le roman',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'note',
      column: 20,
      label: 'Note',
      tooltip: 'Note sur le personnage',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // les lieux d'un roman
  loc: {
    textsInSheet: true,
    sort: 'label',
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant du lieu (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création du lieu (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification du lieu (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette du lieu',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      compulsory: true
    }, {
      name: 'novel',
      column: 5,
      label: 'Roman',
      tooltip: 'Le roman de la fiche',
      sortable: true,
      filtrable: true,
      format: 'ref|rom-nov|label',
      align: 'left',
      layout: 'header-right',
      compulsory: true
    }, {
      name: 'title',
      column: 6,
      label: 'Intitulé',
      tooltip: 'Intitulé du lieu',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long'
    }, {
      name: 'nature',
      column: 7,
      label: 'Nature',
      tooltip: 'Nature du lieu : pays, ville, bâtiment… (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'role',
      column: 8,
      label: 'Rôle',
      tooltip: 'Rôle du lieu dans le roman (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'place',
      column: 9,
      label: 'Coordonnées',
      tooltip: 'Latitude et longitude du lieu, en degrés décimaux (48.8566,2.3522) ; l\'icône : le lieu dans Google Maps',
      filtrable: true,
      format: 'geo',
      align: 'center',
      layout: 'short'
    }, {
      name: 'bible',
      column: 10,
      label: 'Bible',
      tooltip: 'Bible : la fiche est finalisée ; Journal de bord : elle est encore à travailler',
      sortable: true,
      filtrable: true,
      format: 'checkbox|Bible|Journal de bord',
      align: 'center',
      layout: 'short'
    }, {
      name: 'group',
      column: 11,
      label: 'Groupe',
      tooltip: 'Groupe du lieu (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'url',
      column: 12,
      label: 'URL',
      tooltip: 'Une page web sur le lieu',
      filtrable: true,
      format: 'url',
      align: 'left',
      layout: 'long'
    }, {
      name: 'description',
      column: 13,
      label: 'Description',
      tooltip: 'La description du lieu',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'synopsis',
      column: 14,
      label: 'Synopsis',
      tooltip: 'Le rôle du lieu dans le roman',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'note',
      column: 15,
      label: 'Note',
      tooltip: 'Note sur le lieu',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // les accessoires d'un roman (objets suivis pour la cohérence : leurs pouvoirs, leurs limites ; leurs passages, par les liens vers les scènes) ; l'ancienne brique `rom-obj`
  acc: {
    textsInSheet: true,
    sort: 'label',
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant de l\'accessoire (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création de l\'accessoire (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification de l\'accessoire (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette de l\'accessoire',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      compulsory: true
    }, {
      name: 'novel',
      column: 5,
      label: 'Roman',
      tooltip: 'Le roman de la fiche',
      sortable: true,
      filtrable: true,
      format: 'ref|rom-nov|label',
      align: 'left',
      layout: 'header-right',
      compulsory: true
    }, {
      name: 'title',
      column: 6,
      label: 'Intitulé',
      tooltip: 'Intitulé de l\'accessoire',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long'
    }, {
      name: 'nature',
      column: 7,
      label: 'Nature',
      tooltip: 'Nature de l\'accessoire : arme, artefact magique, document… (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'role',
      column: 8,
      label: 'Rôle',
      tooltip: 'Rôle de l\'accessoire dans le roman (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'bible',
      column: 9,
      label: 'Bible',
      tooltip: 'Bible : la fiche est finalisée ; Journal de bord : elle est encore à travailler',
      sortable: true,
      filtrable: true,
      format: 'checkbox|Bible|Journal de bord',
      align: 'center',
      layout: 'short'
    }, {
      name: 'group',
      column: 10,
      label: 'Groupe',
      tooltip: 'Groupe de l\'accessoire (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'url',
      column: 11,
      label: 'URL',
      tooltip: 'Une page web sur l\'accessoire',
      filtrable: true,
      format: 'url',
      align: 'left',
      layout: 'long'
    }, {
      name: 'description',
      column: 12,
      label: 'Description',
      tooltip: 'La description de l\'accessoire',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'properties',
      column: 13,
      label: 'Propriétés',
      tooltip: 'Ce que permet l\'accessoire, ses caractéristiques particulières',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'rules',
      column: 14,
      label: 'Règles et limites',
      tooltip: 'Ce que l\'accessoire ne permet pas, ses conditions, ses coûts',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'origin',
      column: 15,
      label: 'Origine',
      tooltip: 'D\'où vient l\'accessoire',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'synopsis',
      column: 16,
      label: 'Synopsis',
      tooltip: 'Le parcours de l\'accessoire dans le roman',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'note',
      column: 17,
      label: 'Note',
      tooltip: 'Note sur l\'accessoire',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // les intrigues d'un roman ; leur statut, pour repérer celles qui ne sont pas résolues
  spt: {
    textsInSheet: true,
    sort: 'label',
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant de l\'intrigue (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création de l\'intrigue (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification de l\'intrigue (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette de l\'intrigue',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      compulsory: true
    }, {
      name: 'novel',
      column: 5,
      label: 'Roman',
      tooltip: 'Le roman de la fiche',
      sortable: true,
      filtrable: true,
      format: 'ref|rom-nov|label',
      align: 'left',
      layout: 'header-right',
      compulsory: true
    }, {
      name: 'title',
      column: 6,
      label: 'Intitulé',
      tooltip: 'Intitulé de l\'intrigue',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long'
    }, {
      name: 'status',
      column: 7,
      label: 'Statut',
      tooltip: 'Le statut de l\'intrigue',
      sortable: true,
      filtrable: true,
      format: 'enum|Ouverte|Résolue|Abandonnée',
      align: 'left',
      layout: 'short',
      default: 'Ouverte'
    }, {
      name: 'nature',
      column: 8,
      label: 'Nature',
      tooltip: 'Nature de l\'intrigue : conflit, énigme, secret… (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'role',
      column: 9,
      label: 'Rôle',
      tooltip: 'Rôle de l\'intrigue',
      sortable: true,
      filtrable: true,
      format: 'enum|Primaire|Secondaire|Tertiaire|Deus ex machina',
      align: 'left',
      layout: 'short'
    }, {
      name: 'category',
      column: 10,
      label: 'Catégorie',
      tooltip: 'Catégorie de l\'intrigue : ambition, amour, évasion… (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'bible',
      column: 11,
      label: 'Bible',
      tooltip: 'Bible : la fiche est finalisée ; Journal de bord : elle est encore à travailler',
      sortable: true,
      filtrable: true,
      format: 'checkbox|Bible|Journal de bord',
      align: 'center',
      layout: 'short'
    }, {
      name: 'group',
      column: 12,
      label: 'Groupe',
      tooltip: 'Groupe de l\'intrigue (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'description',
      column: 13,
      label: 'Description',
      tooltip: 'La description de l\'intrigue',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'synopsis',
      column: 14,
      label: 'Synopsis',
      tooltip: 'Le déroulement de l\'intrigue',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }, {
      name: 'note',
      column: 15,
      label: 'Note',
      tooltip: 'Note sur l\'intrigue',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // les événements d'un roman (sa chronologie)
  evt: {
    textsInSheet: true,
    sort: 'date',
    fields: [{
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant de l\'événement (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text',
      align: 'left',
      layout: 'none'
    }, {
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création de l\'événement (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification de l\'événement (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center',
      layout: 'none'
    }, {
      name: 'label',
      column: 4,
      label: 'Étiquette',
      tooltip: 'Étiquette de l\'événement',
      sortable: true,
      filtrable: true,
      format: 'label',
      align: 'left',
      layout: 'header-left',
      compulsory: true
    }, {
      name: 'novel',
      column: 5,
      label: 'Roman',
      tooltip: 'Le roman de la fiche',
      sortable: true,
      filtrable: true,
      format: 'ref|rom-nov|label',
      align: 'left',
      layout: 'header-right',
      compulsory: true
    }, {
      name: 'title',
      column: 6,
      label: 'Intitulé',
      tooltip: 'Intitulé de l\'événement',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left',
      layout: 'long'
    }, {
      name: 'date',
      column: 7,
      label: 'Date',
      tooltip: 'La date de l\'événement, dans l\'histoire',
      sortable: true,
      filtrable: true,
      format: 'date',
      align: 'center',
      layout: 'short'
    }, {
      name: 'nature',
      column: 8,
      label: 'Nature',
      tooltip: 'Nature de l\'événement (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'role',
      column: 9,
      label: 'Rôle',
      tooltip: 'Rôle de l\'événement (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'bible',
      column: 10,
      label: 'Bible',
      tooltip: 'Bible : la fiche est finalisée ; Journal de bord : elle est encore à travailler',
      sortable: true,
      filtrable: true,
      format: 'checkbox|Bible|Journal de bord',
      align: 'center',
      layout: 'short'
    }, {
      name: 'group',
      column: 11,
      label: 'Groupe',
      tooltip: 'Groupe de l\'événement (énuméré)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'left',
      layout: 'short'
    }, {
      name: 'url',
      column: 12,
      label: 'URL',
      tooltip: 'Une page web sur l\'événement',
      filtrable: true,
      format: 'url',
      align: 'left',
      layout: 'long'
    }, {
      name: 'note',
      column: 13,
      label: 'Note',
      tooltip: 'Note sur l\'événement',
      listable: false,
      filtrable: true,
      format: 'textarea',
      align: 'left',
      layout: 'long'
    }]
  },
  // les liens entre fiches : une table sans univers (attribut `lien`), un tableur unique `data/lnk/liens` ; un lien n'a
  // pas de sens (la fiche affichée est l'une ou l'autre) ; les colonnes `card` et `date` sont calculées (`computed` :
  // pas dans le tableur) d'après la fiche liée
  lnk: {
    lien: true,
    sort: 'card',
    fields: [{
      name: 'created',
      column: 2,
      label: 'Création',
      tooltip: 'Date de création du lien (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center'
    }, {
      name: 'changed',
      column: 3,
      label: 'Modification',
      tooltip: 'Date de dernière modification du lien (automatique)',
      cardable: false,
      editable: false,
      visible: false,
      sortable: true,
      format: 'date',
      align: 'center'
    }, {
      name: 'card',
      computed: true,
      label: 'Fiche',
      tooltip: 'La fiche liée : l\'icône de sa brique et son étiquette (un clic : l\'afficher ; survol : son titre)',
      cardable: false,
      editable: false,
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left'
    }, {
      name: 'date',
      computed: true,
      label: 'Date',
      tooltip: 'La date de la fiche liée, pour les briques qui en ont une',
      cardable: false,
      editable: false,
      sortable: true,
      filtrable: true,
      format: 'date',
      align: 'center'
    }, {
      name: 'note',
      column: 6,
      label: 'Note',
      tooltip: 'Note associée au lien',
      sortable: true,
      filtrable: true,
      format: 'text',
      align: 'left'
    }, {
      name: 'nature',
      column: 7,
      label: 'Nature',
      tooltip: 'Nature du lien (valeurs communes à tous les liens)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'center'
    }, {
      name: 'category',
      column: 8,
      label: 'Catégorie',
      tooltip: 'Catégorie du lien (valeurs communes à tous les liens)',
      sortable: true,
      filtrable: true,
      format: 'enum',
      align: 'center'
    }, {
      name: 'id',
      column: 1,
      label: 'Id',
      tooltip: 'Identifiant du lien (automatique)',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text'
    }, {
      name: 'card1',
      column: 4,
      label: 'Fiche 1',
      tooltip: 'Une des deux fiches liées : son identifiant',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text'
    }, {
      name: 'card2',
      column: 5,
      label: 'Fiche 2',
      tooltip: 'L\'autre fiche liée',
      listable: false,
      cardable: false,
      editable: false,
      format: 'text'
    }]
  }
}

const DEFAULTS = {
  listable: true,
  cardable: true,
  editable: true,
  visible: true,
  sortable: false,
  filtrable: false,
  compulsory: false,
  uniq: false,
  countword: false,
  align: 'left',
  layout: 'none',
  tooltip: '',
  placeholder: ''
}

/**
 * Les champs d'une brique, avec les valeurs par défaut, puis les colonnes calculées (dans les colonnes du tableur qui
 * suivent celles de la brique ; pas pour la table des liens, `lien`). Sont ajoutés : `kind` (le format sans ses
 * libellés : `checkbox`, `enum` ; `text` pour `label`), `labels` (pour `checkbox` : les libellés de `yes` et de `no` ;
 * pour un énuméré fixe : ses valeurs), `fixed` (un énuméré à valeurs fixes), `pattern` (`cardLabel` pour `label`, `map` pour `coord` et `size`, `coord` pour `geo`) `ref`
 * (pour `ref` : `{scope, field}`, la table citée et le champ montré) et `plan` (pour `map` : la brique du plan).
 * @param {string} brick - La brique.
 * @returns {object[]} Les champs ; `[]` pour une brique qui n'est pas décrite.
 */
export const brickFields = brick => {
  const definition = cardBricks[brick]
  if (definition === undefined) { return [] }
  const last = Math.max(0, ...definition.fields.map(field => field.column ?? 0))
  const derived = DERIVED_FIELDS.filter(field => field.name !== 'terms' || definition.searchable !== false)
  if (definition.searchable !== false && definition.fields.some(field => field.chapterText)) { derived.push(TEXT_TERMS_FIELD) }
  const added = definition.lien ? [] : derived.map((field, index) => ({...field, column: last + index + 1}))
  return [...definition.fields, ...added].map(field => {
    const [format, ...labels] = field.format.split('|')
    // une étiquette : un texte qui suit `cardLabel` ; un énuméré avec ses valeurs : des valeurs fixes
    const kind = format === 'label' ? 'text' : format
    const pattern = field.pattern ?? {label: 'cardLabel', coord: 'map', size: 'map', map: 'map', isbn: 'isbnTyped', geo: 'coord'}[format]
    const fixed = kind === 'enum' && labels.length > 0
    return {
      ...DEFAULTS,
      ...field,
      kind,
      ...(pattern === undefined ? {} : {pattern}),
      ...(kind === 'ref' ? {ref: {scope: labels[0] ?? '', field: labels[1] ?? 'label'}} : {}),
      ...(kind === 'map' ? {plan: labels[0] ?? ''} : {}),
      fixed,
      labels: kind === 'checkbox' ? [labels[0] ?? 'Oui', labels[1] ?? 'Non'] : fixed ? labels : []
    }
  })
}

/**
 * Les champs d'une brique dans l'ordre des colonnes du tableur, sans les colonnes calculées (`computed`) ni le texte
 * gardé dans le fichier d'un chapitre (`chapterText`).
 * @param {object[]} fields - Les champs (`brickFields`).
 * @returns {object[]}
 */
export const sheetColumns = fields => fields.filter(f => !f.computed && !f.chapterText).sort((a, b) => a.column - b.column)

/**
 * Si un univers et une brique ont une liste de fiches (un tableur de Google Drive).
 * @param {string} univers - L'univers.
 * @param {string} brick - La brique.
 * @returns {boolean}
 */
export const isCardScope = (univers, brick) => cardScopes.includes(`${univers}-${brick}`)
