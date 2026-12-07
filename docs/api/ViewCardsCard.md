# ViewCardsCard

Classe `ViewCardsCard` hérite de `WComponent` · élément `<view-cards-card>` · groupe `view-components` · source [`components/view-components/view-cards.mjs`](../../components/view-components/view-cards.mjs)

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

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `routeChanged` | entrée |  | L'univers, la brique et l'identifiant de la fiche. |
| événement | `cardsChanged` | entrée | `{scope: string}` | La table a changé. |
| événement | `cardsGo` | entrée | `{id: string}` | La fiche précédente ou suivante. |
| événement | `cardsBack` | entrée |  | Le retour à la liste. |
| événement | `cardsCardAction` | entrée | `{action: string}` | Dupliquer ou modifier (`dup`, `edit`). |
| événement | `cardsFileOpen` | entrée | `{folder: string, name: string}` | Un lien vers un fichier de fiche : la visionneuse de Drive. |
| événement | `cardsIdCopied` | entrée |  | L'identifiant de la fiche a été copié (action `cardsCopyId`). |
| événement | `cardsMove` | entrée |  | Déplacer la fiche vers un autre univers (action `cardsMove`) : la fenêtre de choix. |
| événement | `cardsMoveUnivers` | entrée | `{value: string}` | L'univers d'arrivée choisi : ce qui va changer. |
| événement | `cardsMoveConfirmed` | entrée |  | Le déplacement confirmé. |
| événement | `fieldsChanged` | entrée | `{table: string, record?: string, field?: string}` | Des champs ont changé (Ricochet) : la case de la fiche. |
| événement | `cardsFieldRefused` | entrée | `{scope: string, errors: string[]}` | Une valeur refusée par la table : le message. |
| événement | `haStatesChanged` | entrée | `{}` | Les valeurs de Home Assistant ont changé : la section d'un dispositif. |
| événement | `cardLabel` | sortie | `{entid: string, label: string}` | L'étiquette de la fiche affichée, quand elle change (le module Navigation la montre dans ses pages). |
| item | `view-cards-$-text-visible` | entrée |  | `no` : les textes sont cachés. |
| item | `view-cards-$-links-visible` | entrée |  | `no` : la liste des liens est cachée. |
| item | `view-cards-$-ha-visible` | entrée |  | `no` : les valeurs Home Assistant d'un dispositif sont cachées. |
| item | `view-cards-$-sort` | entrée |  | Le tri et les filtres de la liste (voir `CARD_ITEMS`) : l'ordre de « précédente » et « suivante ». |
| item | `current-novel` | entrée/sortie |  | Les Livres : le roman courant (avec `current-tome` et `current-chapter`), changé par la fiche ouverte. |

## Méthodes

### update()

Refait la fiche, selon l'état de la table.
