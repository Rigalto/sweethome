# view-plans

Module `view-plans` · groupe `view-components` · source [`components/view-components/view-plans.mjs`](../../components/view-components/view-plans.mjs)

Les plans en SVG : le plan des plantations (brique `pli`), calculé à partir des pots de la brique `plt` du même
univers ; le plan d'un logement (briques `plv` de l'Inventaire et `pln` de la Domotique), un fichier SVG gardé dans
Google Drive (`BUILDING_PLANS`). Les fonctions communes aux plans y sont.

- **Échelle** (plantations) : 1 unité du SVG = 1 cm ; le SVG est mis à la largeur de la vue (`viewBox`,
  `width: 100%`), comme celui d'un logement.
- **Pas de fichier** (plantations) : le plan est recalculé (un temps négligeable) à chaque changement de la table des pots, lue
  une fois par page comme les autres tables ; « Mettre à jour toutes les informations » la relit.

## Exports

| Nom | Type | Description |
| --- | --- | --- |
| `BALCONIES` | const | Les balcons, dans l'ordre du plan : leur nom (une valeur du champ Lieu des plantations) et leurs dimensions en cm. Les dimensions sont celles de l'intérieur : le bord est dessiné à l'extérieur. |
| `PLANTATION_DRAWING` | const | Les mesures du dessin, en cm (1 unité du SVG) : à ajuster. |
| `potOfLabel` | function |  |
| `plantationSvg` | function | Le plan des plantations en SVG : les balcons empilés dans leur ordre (`BALCONIES`), chacun avec son nom au-dessus de son rectangle et ses pots (`<rect>` ; `<circle>` pour un ovale aussi large que haut, `<ellipse>` sinon), le nom de la plante centré sur le pot, une bulle au survol (étiquette, plante, nature, note). |
| `plansItem` | function | Les items de configuration du plan des plantations (`$` : l'univers et la brique de la route) : un balcon montré (`view-plans-$-loggia`… : `yes` ou `no`, montré tant qu'il n'est pas réglé), la grille montrée (`view-plans-$-grid`, cachée tant qu'elle n'est pas réglée). |
| `layerItem` | function | L'item de configuration d'une couche du plan d'un logement (`$` : l'univers et la brique de la route), propre au PC ou au téléphone : `view-plans-$-pc-wall`, `view-plans-$-phone-wall`… (`yes` ou `no` ; selon `shown` de `BUILDING_PLANS` tant qu'il n'est pas réglé). |
| `BUILDING_PLANS` | const | Les plans d'un logement (et le schéma de l'architecture informatique, `hom-arc`), par univers-brique : le fichier SVG dans Google Drive (`SweetHome/data/<folder>/<name>`) et les couches : un groupe du SVG par sa classe (`<g class="wall">`), son libellé, montré par défaut ou non ; `devices` : la table des dispositifs placés par SweetHome sur le plan (`devicesSvg`). |
| `cleanSvg` | function | Le texte d'un SVG prêt à être mis dans la page : sans scripts, sans `<foreignObject>`, sans attributs `on…` ni liens `javascript:` (un `xlink:` non déclaré est accepté, comme dans une page HTML) ; ses règles `<style>` limitées au plan (imbriquées dans `view-plans-building .vpb-plan`) ; sans `width` ni `height` (mis à la largeur de la vue, `viewBox` ajoutée si elle manque). |
| `planCoord` | function | Les coordonnées d'un chemin `#<univers>/plv/<x,y>` (ou `pln`) : `{x, y}` ; `null` sans coordonnées valides. |
| `DEVICE_TEXTS` | const | Les textes d'un dispositif que la couche Dispositifs peut écrire à côté de son point : le champ de la fiche, son libellé (dans le menu des dispositifs), écrit par défaut ou non. |
| `devicesItem` | function | Les items de la couche Dispositifs (`$` : l'univers et la brique de la route), propres au PC ou au téléphone : un texte écrit (`view-plans-$-pc-devices-label`…, selon `DEVICE_TEXTS`), et les natures cachées (`view-plans-$-pc-devices-hidden` : les clés des natures, `natureKey`, séparées par `\|`). Un dispositif est montré si sa nature n'est pas cachée : toutes cachées, la couche est vide. |
| `natureKey` | function | La clé d'une nature dans l'item des natures cachées : la nature repliée (`fold`) ; `-` pour un dispositif sans nature (une clé vide se perdrait dans la liste `a\|b`). |
| `deviceNatures` | function | Les natures des dispositifs gérés : sans doublon (sans tenir compte des majuscules ni des accents), triées ; `''` : sans nature. |
| `devicesSvg` | const | La couche Dispositifs d'un plan : un groupe `<g class="vpb-devices">`, un point par dispositif géré qui a des coordonnées et dont la nature n'est pas cachée, avec les textes choisis à sa droite (un par ligne) ; son étiquette et son intitulé dans l'infobulle. Un dispositif non géré est ignoré. |

## Détails

### plantationSvg()

Le plan des plantations en SVG : les balcons empilés dans leur ordre (`BALCONIES`), chacun avec son nom au-dessus de
son rectangle et ses pots (`<rect>` ; `<circle>` pour un ovale aussi large que haut, `<ellipse>` sinon), le nom de la
plante centré sur le pot, une bulle au survol (étiquette, plante, nature, note).

- Un pot est placé par son centre (`center`, « x,y » en cm depuis le coin haut gauche de son balcon) et ses
  dimensions (`size`, « largeur,hauteur » en cm) ; un pot dont le lieu n'est pas un balcon, ou sans centre ou
  dimensions valides, n'est pas dessiné (ce que la saisie empêche).
- Les dimensions d'un balcon sont celles de son intérieur, où sont les pots ; son bord (`rect.frame`) est dessiné à
  l'extérieur, par-dessus les pots.
- Les groupes : `<g class="balcony" data-place="Loggia">` (nom, sol `rect.floor`, pots `<g class="pot" data-id
  data-label>` : forme et bulle, bord, puis `<g class="plants">` : les noms des plantes, dessinés après toutes les
  formes pour qu'aucun pot ne les recouvre), `<g class="grid">` (la grille, au pas de `grid` cm, sur l'intérieur des balcons ; cachée :
  `display="none"`). Le pot marqué a la classe `marked` (fond jaune, bord rouge, par CSS).

| Paramètre | Type | Description |
| --- | --- | --- |
| `cards` | object[] | Les plantations (lignes de la brique `plt`). |
| `options` | {balconies: object[], drawing: object, grid: boolean, marked: string} | Les balcons dessinés (`BALCONIES` par défaut : un filtre en retire), les mesures, la grille montrée (`false`), l'étiquette du pot marqué (`''` : aucun). |

**Renvoie** `string` Le SVG.

### plansItem()

Les items de configuration du plan des plantations (`$` : l'univers et la brique de la route) : un balcon montré
(`view-plans-$-loggia`… : `yes` ou `no`, montré tant qu'il n'est pas réglé), la grille montrée (`view-plans-$-grid`,
cachée tant qu'elle n'est pas réglée).

| Paramètre | Type | Description |
| --- | --- | --- |
| `name` | string | Le nom d'un balcon, ou `grid`. |

**Renvoie** `string` L'item.

### layerItem()

L'item de configuration d'une couche du plan d'un logement (`$` : l'univers et la brique de la route), propre au PC
ou au téléphone : `view-plans-$-pc-wall`, `view-plans-$-phone-wall`… (`yes` ou `no` ; selon `shown` de
`BUILDING_PLANS` tant qu'il n'est pas réglé).

| Paramètre | Type | Description |
| --- | --- | --- |
| `layer` | string | La couche (la classe du groupe du SVG). |
| `phone` | boolean | Sur téléphone (par défaut : le mode d'affichage de la page). |

**Renvoie** `string` L'item.

### BUILDING_PLANS

Les plans d'un logement (et le schéma de l'architecture informatique, `hom-arc`), par univers-brique : le fichier
SVG dans Google Drive (`SweetHome/data/<folder>/<name>`) et les couches : un groupe du SVG par sa classe
(`<g class="wall">`), son libellé, montré par défaut ou non ; `devices` : la table des dispositifs placés par
SweetHome sur le plan (`devicesSvg`).

Le fichier fournit la marque (`<use id="mapmarker" href="#marker">`, la pointe en bas, 48 unités sous son haut, 24 à
droite de son bord) : elle peut changer sans code.

### cleanSvg()

Le texte d'un SVG prêt à être mis dans la page : sans scripts, sans `<foreignObject>`, sans attributs `on…` ni
liens `javascript:` (un `xlink:` non déclaré est accepté, comme dans une page HTML) ; ses règles `<style>`
limitées au plan (imbriquées dans `view-plans-building .vpb-plan`) ; sans `width` ni `height` (mis à la largeur de
la vue, `viewBox` ajoutée si elle manque).

| Paramètre | Type | Description |
| --- | --- | --- |
| `text` | string | Le texte du fichier. |

**Renvoie** `string|null` Le SVG ; `null` si le texte n'est pas un SVG.

### planCoord()

Les coordonnées d'un chemin `#<univers>/plv/<x,y>` (ou `pln`) : `{x, y}` ; `null` sans coordonnées valides.

| Paramètre | Type | Description |
| --- | --- | --- |
| `text` | string | Le dernier terme du chemin. |

**Renvoie** `{x: number, y: number}|null` 

### devicesItem()

Les items de la couche Dispositifs (`$` : l'univers et la brique de la route), propres au PC ou au téléphone : un
texte écrit (`view-plans-$-pc-devices-label`…, selon `DEVICE_TEXTS`), et les natures cachées
(`view-plans-$-pc-devices-hidden` : les clés des natures, `natureKey`, séparées par `|`). Un dispositif est montré si
sa nature n'est pas cachée : toutes cachées, la couche est vide.

| Paramètre | Type | Description |
| --- | --- | --- |
| `name` | string | Un texte (`label`…), `hidden` ; rien : `view-plans-$-pc-devices` (plus utilisé). |
| `phone` | boolean | Sur téléphone (par défaut : le mode d'affichage de la page). |

**Renvoie** `string` L'item.

### natureKey()

La clé d'une nature dans l'item des natures cachées : la nature repliée (`fold`) ; `-` pour un dispositif sans nature
(une clé vide se perdrait dans la liste `a|b`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `nature` | string | La nature (telle qu'écrite dans la fiche). |

**Renvoie** `string` 

### deviceNatures()

Les natures des dispositifs gérés : sans doublon (sans tenir compte des majuscules ni des accents), triées ; `''` :
sans nature.

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les fiches des dispositifs. |

**Renvoie** `string[]` 

### devicesSvg

La couche Dispositifs d'un plan : un groupe `<g class="vpb-devices">`, un point par dispositif géré qui a des
coordonnées et dont la nature n'est pas cachée, avec les textes choisis à sa droite (un par ligne) ; son étiquette
et son intitulé dans l'infobulle. Un dispositif non géré est ignoré.

| Paramètre | Type | Description |
| --- | --- | --- |
| `rows` | object[] | Les fiches des dispositifs. |
| `options` | {texts?: string[], hidden?: string[], values?: string[], states?: Map<string, object>, entitiesOf?: Function} | Les champs écrits (`DEVICE_TEXTS`), les natures cachées (leurs clés, `natureKey`), les grandeurs de Home Assistant écrites (`HA_QUANTITIES` : une ligne par valeur, colorée selon sa tonalité, avec son adresse en `data-field`), les états (par défaut : ceux connus, `haStates`), les entités d'une fiche (par défaut : celles de son appareil dans Home Assistant, `deviceEntitiesOf`). |

**Renvoie** `string` Le SVG du groupe.
