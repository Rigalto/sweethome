# com-chapters

Module `com-chapters` · groupe `com-components` · source [`components/com-components/com-chapters.mjs`](../../components/com-components/com-chapters.mjs)

Le texte des scènes des romans : un fichier Markdown par chapitre, dans Google Drive
(`SweetHome/data/rom/txt/<id du chapitre>.md`), avec une copie locale (`DriveText` de Ricochet, base `sweethome`,
magasin `texts`). Chaque scène y est un bloc précédé d'une ligne `# <id de la scène>` ; le Markdown des romans n'a
pas de titres, cette ligne ne peut pas être confondue avec le texte.

```markdown
# romscnk3x9q2m7a1

Il était une fois…

# romscnk3x9q2m7b4

Le lendemain, …
```

- **L'ordre** des scènes est celui de leurs rangs, dans le tableur des scènes (une seule source) : le fichier est
  réécrit dans cet ordre à chaque écriture (`order`, les identifiants des scènes du chapitre) ; une scène absente de
  l'ordre va à la fin.
- **Lire** une scène (`readScene`) : la copie locale, puis Drive si le fichier y a changé ; sans connexion, la copie
  locale.
- **Écrire** (`writeScene`), **retirer** (`removeScene`), **déplacer** vers un autre chapitre (`moveScene`) : la
  copie locale tout de suite, Drive quelques secondes plus tard. Un chapitre sans scène : son fichier va à la
  corbeille.
- **Une modification faite ailleurs** (un autre appareil) est fusionnée scène par scène (`mergeChapter`) : une scène
  changée d'un seul côté prend ce changement ; changée des deux côtés, celle de ce navigateur gagne.

## Exports

| Nom | Type | Description |
| --- | --- | --- |
| `CHAPTERS_PATH` | const | Le dossier des fichiers des chapitres, sous la racine de Google Drive. |
| `splitChapter` | function | Les scènes d'un fichier de chapitre. |
| `joinChapter` | function | Le texte d'un fichier de chapitre. |
| `mergeChapter` | function | Fusionne un fichier de chapitre changé ici et ailleurs, scène par scène : changée d'un seul côté, la scène prend ce changement (ajoutée, modifiée ou retirée) ; changée des deux côtés, celle de ce navigateur gagne. L'ordre : celui de ce navigateur, puis les scènes ajoutées ailleurs. |
| `sceneOrder` | function | L'ordre des scènes d'un chapitre : celles dont le parent est ce chapitre, par rang (puis étiquette). |
| `chapterFile` | function | Le fichier d'un chapitre (un seul objet par chapitre pour la page). |
| `readScene` | function | Le texte d'une scène. |
| `readScenes` | function | Les textes des scènes d'un chapitre (l'export, la recherche). |
| `writeScene` | function | Écrit le texte d'une scène. |
| `removeScene` | function | Retire une scène de son chapitre (la scène est supprimée) ; un chapitre sans scène : son fichier va à la corbeille. |
| `moveScene` | function | Déplace une scène vers un autre chapitre, avec son texte. |
| `orderScenes` | function | Récrit le fichier d'un chapitre dans l'ordre des rangs (après un changement d'ordre des scènes). |
| `syncChapters` | function | Envoie tout de suite les changements des chapitres qui attendent (la déconnexion, la fermeture de la page). |
| `forgetChapters` | function | Oublie les copies locales des chapitres (les fichiers de Drive sont gardés), avec leurs changements en attente. |

## Détails

### splitChapter()

Les scènes d'un fichier de chapitre.

| Paramètre | Type | Description |
| --- | --- | --- |
| `text` | string\|null | Le texte du fichier (`null` : pas de fichier). |

**Renvoie** `{head: string, scenes: Map<string, string>}` `head` : le texte avant la première scène (normalement vide) ;
  `scenes` : identifiant → texte (sans les lignes vides du début et de la fin), dans l'ordre du fichier.

### joinChapter()

Le texte d'un fichier de chapitre.

| Paramètre | Type | Description |
| --- | --- | --- |
| `scenes` | Map<string, string> | Identifiant → texte. |
| `order` | string[] | Les identifiants dans l'ordre voulu ; les autres scènes ensuite, dans l'ordre de `scenes`. |
| `head` | string | Un texte avant la première scène (gardé, s'il y en avait un). |

**Renvoie** `string|null` `null` : aucune scène (et pas de texte avant).

### mergeChapter()

Fusionne un fichier de chapitre changé ici et ailleurs, scène par scène : changée d'un seul côté, la scène prend ce
changement (ajoutée, modifiée ou retirée) ; changée des deux côtés, celle de ce navigateur gagne. L'ordre : celui de
ce navigateur, puis les scènes ajoutées ailleurs.

| Paramètre | Type | Description |
| --- | --- | --- |
| `base` | string\|null | Le texte de la dernière lecture ou du dernier envoi. |
| `local` | string\|null | Le texte de ce navigateur. |
| `remote` | string\|null | Le texte de Google Drive. |

**Renvoie** `string|null` 

### sceneOrder()

L'ordre des scènes d'un chapitre : celles dont le parent est ce chapitre, par rang (puis étiquette).

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les fiches des scènes. |
| `chapter` | string | L'identifiant du chapitre. |

**Renvoie** `string[]` Leurs identifiants.

### chapterFile()

Le fichier d'un chapitre (un seul objet par chapitre pour la page).

| Paramètre | Type | Description |
| --- | --- | --- |
| `chapter` | string | L'identifiant du chapitre. |
| `options` | object | Pour les tests : `account`, `local`, `registry`, `uploadDelay`… (voir `DriveText`), au premier appel. |

**Renvoie** `DriveText` 

### readScene()

Le texte d'une scène.

| Paramètre | Type | Description |
| --- | --- | --- |
| `chapter` | string | L'identifiant de son chapitre. |
| `scene` | string | L'identifiant de la scène. |

**Renvoie** `Promise<string>` Son texte ; `''` : aucun.

### readScenes()

Les textes des scènes d'un chapitre (l'export, la recherche).

| Paramètre | Type | Description |
| --- | --- | --- |
| `chapter` | string | L'identifiant du chapitre. |

**Renvoie** `Promise<Map<string, string>>` Identifiant → texte, dans l'ordre du fichier.

### writeScene()

Écrit le texte d'une scène.

| Paramètre | Type | Description |
| --- | --- | --- |
| `chapter` | string | L'identifiant de son chapitre. |
| `scene` | string | L'identifiant de la scène. |
| `text` | string | Son texte. |
| `order` | string[] | Les scènes du chapitre dans l'ordre de leurs rangs. |

**Renvoie** `Promise<void>` Quand la copie locale est écrite.

### removeScene()

Retire une scène de son chapitre (la scène est supprimée) ; un chapitre sans scène : son fichier va à la corbeille.

| Paramètre | Type | Description |
| --- | --- | --- |
| `chapter` | string | L'identifiant de son chapitre. |
| `scene` | string | L'identifiant de la scène. |
| `order` | string[] | Les scènes qui restent, dans l'ordre de leurs rangs. |

**Renvoie** `Promise<void>` 

### moveScene()

Déplace une scène vers un autre chapitre, avec son texte.

| Paramètre | Type | Description |
| --- | --- | --- |
| `from` | string | Le chapitre qu'elle quitte. |
| `to` | string | Le chapitre où elle va. |
| `scene` | string | L'identifiant de la scène. |
| `fromOrder` | string[] | Les scènes qui restent dans `from`, dans l'ordre. |
| `toOrder` | string[] | Les scènes de `to`, la scène comprise, dans l'ordre. |

**Renvoie** `Promise<void>` 

### orderScenes()

Récrit le fichier d'un chapitre dans l'ordre des rangs (après un changement d'ordre des scènes).

| Paramètre | Type | Description |
| --- | --- | --- |
| `chapter` | string | L'identifiant du chapitre. |
| `order` | string[] | Ses scènes, dans l'ordre de leurs rangs. |

**Renvoie** `Promise<void>` 

### syncChapters()

Envoie tout de suite les changements des chapitres qui attendent (la déconnexion, la fermeture de la page).

**Renvoie** `Promise<void>` 

### forgetChapters()

Oublie les copies locales des chapitres (les fichiers de Drive sont gardés), avec leurs changements en attente.

**Renvoie** `Promise<void>` 
