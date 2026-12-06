# view-stl

Module `view-stl` · groupe `view-components` · source [`components/view-components/view-stl.mjs`](../../components/view-components/view-stl.mjs)

La brique STL (univers Bricolage/Électronique) : un objet en 3D (fichier STL) des fiches Impressions 3D (`ele-tdp`),
lu dans Google Drive, dessiné par three.js (`/tp/three-187/three-stl.min.js`, chargé par ce seul module).

- **Les objets** : les fichiers `.stl` de la colonne « Fichiers » des fiches Impressions 3D, regroupés par fiche
  (son étiquette) ; « Sans » en premier (`stlOptions`).
- **Le choix** : l'item `view-stl-file` (`<identifiant de la fiche>/<nom du fichier>`, `-` : aucun) ; la rotation :
  l'item `view-stl-rotate` (`yes`, par défaut, ou `no`).
- **Les commandes** : à gauche de l'en-tête sur PC (`ViewStlHeader` : rotation, caméra, choix) ; dans le bandeau de la
  vue (actions `stlRotate`, `stlCamera`, `stlFiles`).
- **Lecture** : un fichier est lu dans Drive quand il est choisi, puis gardé pour la page (`readStl`).

## Exports

| Nom | Type | Description |
| --- | --- | --- |
| `stlOptions` | function | Les objets à choisir : « Sans », puis les fichiers `.stl` de la colonne « Fichiers » des fiches, regroupés par fiche (son étiquette, dans l'ordre alphanumérique), chacun par son nom sans `.stl`. |
| `stlFile` | function | Le fichier d'un choix (`<identifiant>/<nom>`) : `null` pour « Sans » ou une valeur qui n'en est pas un. |
| `readStl` | function | Le contenu d'un fichier STL d'une fiche, lu dans Google Drive une fois par page. |

## Détails

### stlOptions()

Les objets à choisir : « Sans », puis les fichiers `.stl` de la colonne « Fichiers » des fiches, regroupés par fiche
(son étiquette, dans l'ordre alphanumérique), chacun par son nom sans `.stl`.

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les fiches (`cardTable('ele-tdp').rows`). |

**Renvoie** `{label: string, value: string, group?: string}[]` Les options d'un `rc-select` ; la valeur :
  `<identifiant>/<nom>`.

### stlFile()

Le fichier d'un choix (`<identifiant>/<nom>`) : `null` pour « Sans » ou une valeur qui n'en est pas un.

| Paramètre | Type | Description |
| --- | --- | --- |
| `value` | string | La valeur de l'item `view-stl-file`. |

**Renvoie** `{id: string, name: string}|null` 

### readStl()

Le contenu d'un fichier STL d'une fiche, lu dans Google Drive une fois par page.

| Paramètre | Type | Description |
| --- | --- | --- |
| `file` | {id: string, name: string} | La fiche et le nom du fichier (`stlFile`). |

**Renvoie** `Promise<ArrayBuffer>` 
