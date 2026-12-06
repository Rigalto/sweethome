# CardTable

Classe `CardTable` · groupe `com-components` · source [`components/com-components/com-cards.mjs`](../../components/com-components/com-cards.mjs)

La table des fiches d'un univers et d'une brique.

## Méthodes

### get rows

Les fiches en mémoire : une clé par nom de champ.

### fromSheet(row)

Une ligne du tableur (une clé par libellé) en fiche (une clé par nom).

### toSheet(card)

Une fiche (une clé par nom) en ligne du tableur (une clé par libellé).

### open()

La copie locale, puis Drive ; une seule ouverture à la fois. Une table lue dans Drive (`ready`, `absent`) ne l'est
plus : la mémoire fait foi (les changements faits ailleurs sont fusionnés à l'envoi par Ricochet), jusqu'au
rafraîchissement de tout (`forgetCards`).

**Renvoie** `Promise<void>` 

### async refresh()

Relit le tableur de Drive, après les items. S'il n'existe pas, la table est `absent`, et l'utilisateur confirme la
création d'un tableur vide (`createSheet`).

### async createSheet()

Crée le tableur, avec ses seuls en-têtes, d'une table `absent` (confirmé par l'utilisateur).

### reset()

La table oubliée (sa copie locale est effacée à part) : elle est relue à la prochaine ouverture.

### async save(card)

Enregistre une fiche (nouvelle, ou remplacée : même identifiant) : tout de suite en mémoire, puis dans Drive.

### async saveField(id, name, value)

Enregistre un champ d'une fiche, avec la date de modification : tout de suite en mémoire, puis dans Drive. Pas de
`cardsChanged` (la liste n'est pas redessinée) : `fieldsChanged` pour la date de modification ; pour le champ
lui-même, `setField` de Ricochet l'émet. La date d'une étiquette datée (`datePrefix`) : l'étiquette suit
(`datedCard`), et la liste est redessinée (`cardsChanged`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `id` | string | L'identifiant de la fiche. |
| `name` | string | Le nom du champ. |
| `value` | string | La nouvelle valeur. |

### async saveAll(cards)

Enregistre plusieurs fiches (`save`), puis un seul changement de la table.

### async remove(id)

Supprime une fiche : tout de suite en mémoire, puis dans Drive ; une scène : son texte retiré de son chapitre.

### async removeAll(ids)

Supprime plusieurs fiches (ou liens), puis un seul changement de la table.

### async withText(card)

Une fiche avec le texte qui n'est pas dans le tableur (`chapterText` : celui d'une scène, lu dans le fichier de son
chapitre) ; les autres fiches telles quelles.

| Paramètre | Type | Description |
| --- | --- | --- |
| `card` | object | La fiche. |

**Renvoie** `Promise<object>` Une nouvelle fiche.
