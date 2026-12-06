# ViewCards

Classe `ViewCards` hérite de `WComponent` · élément `<view-cards>` · groupe `view-components` · source [`components/view-components/view-cards.mjs`](../../components/view-components/view-cards.mjs)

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

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `routeChanged` | entrée |  | La brique et le scope de la table. |
| événement | `cardsChanged` | entrée | `{scope: string}` | La table a changé (état, fiches). |
| événement | `cardsRowSelected` | entrée | `{selected: string}` | Un clic sur une ligne (`''` : aucune). |
| événement | `cardsSort` | entrée | `{key: string}` | Un clic sur le titre d'une colonne. |
| événement | `cardsAction` | entrée | `{action: string}` | Un bouton flottant : `add`, `show`, `edit`, `dup`. |
| événement | `cardsRowOpened` | entrée | `{selected: string}` | Un double clic sur une ligne : sa fiche. |
| événement | `cardsDelete` | entrée |  | Le bouton de suppression : demande la confirmation. |
| événement | `cardsDeleteConfirmed` | entrée | `{value: string, id: string}` | La réponse de la confirmation. |
| événement | `cardsCreateSheet` | entrée |  | Le bouton « Créer le tableur » d'une table sans tableur (état `absent`). |
| événement | `cardsCellEdit` | entrée | `{id: string, name: string}` | Un clic sur un énuméré ou une date modifiable de la liste : son éditeur. |
| événement | `fieldsChanged` | entrée | `{table: string, record?: string, field?: string}` | Des champs ont changé (Ricochet) : les cellules de la fiche. |
| événement | `cardsFieldRefused` | entrée | `{scope: string, errors: string[]}` | Une valeur refusée par la table : le message. |
| événement | `cardsFiltersApply` | entrée |  | « Appliquer » du panneau des filtres : la liste refiltrée et retriée. **La liste des liens d'une fiche** (attribut `lien`, sous la fiche : `ViewCardsCard`) : la même liste, sur la table des liens (`LINK_SCOPE`), avec ses items `view-links-$-…` (le `$` est l'univers et la brique de la fiche) et ses événements préfixés `links` (`linksSort`, `linksCellEdit`, `linksCreateSheet`, `linksFiltersApply`) ; son bandeau a les actions énumérés, colonnes et filtres (panneaux avec l'attribut `lien`), sans filtre rapide ; pas de choix de ligne ni de boutons flottants ; sans lien montré, elle a la classe `no-link` et n'est pas imprimée. Les lignes sont les liens de la fiche (`linkListRows`) : la colonne « Fiche » montre l'icône de la brique et l'étiquette de la fiche liée (un clic : l'afficher ; survol : son titre ; une fiche inconnue : son identifiant), la colonne « Date » sa date. Nature et Catégorie se modifient d'un clic. L'icône d'ajout du bandeau (`linksAdd`) et l'icône de crayon d'une ligne (`linksEdit`) ouvrent la fenêtre de saisie d'un lien : la fiche liée par son identifiant collé, contrôlé à la frappe (`linkTargetErrors` : son étiquette, ou pourquoi elle n'est pas acceptée), ou choisie par un parcours en cascade, montré par l'icône à droite du champ (`linkPickLists` : univers, brique, groupe, fiche ; au départ l'univers et la brique de la fiche liée, ou de la fiche affichée ; les briques à fiches qui ont des liens ; la fiche choisie remplit le champ), la note, la nature et la catégorie (valeurs existantes proposées, nouvelles permises) ; la corbeille d'une ligne (`linksDelete`) supprime le lien, après confirmation. Il faut la table des liens lue dans Drive. |
| item | `view-cards-$-filter-<champ>` | entrée |  | Les filtres (voir `CARD_ITEMS` de `view-shared.mjs`). |
| item | `view-cards-$-pc-columns` | entrée |  | Les colonnes affichées (`view-cards-$-phone-columns` sur téléphone). |
| item | `current-novel` | entrée |  | Les Livres : le roman courant ; avec `current-tome` et `current-chapter`, le filtre. |
| item | `view-cards-$-sort` | entrée/sortie |  | Le tri. |

## Méthodes

### update()

Refait l'en-tête et les lignes, filtrées et triées, selon l'état de la table.
