# IconEditController

Classe `IconEditController` hérite de `WController` · groupe `view-components` · source [`components/view-components/view-icons.mjs`](../../components/view-components/view-icons.mjs)

Le contrôleur de l'éditeur d'icône : la copie de travail (`IconDraft`), gardée en session (un rechargement de la
page la retrouve), et les actions des boutons. Au premier usage sans copie en session, l'icône choisie dans la
liste. Chaque changement est annoncé par `iconEditChanged`.

| Événement | Action |
| --- | --- |
| `iconEditCopy` | remplace la copie par l'icône choisie dans la liste (nom et chemin) |
| `iconEditSave` / `iconEditRestore` | écrit la copie dans l'item `view-icon-edit-saved` / l'en relit |
| `iconEditUndo` / `iconEditRedo` | annule / refait |
| `iconEditMove {dx, dy}` | déplace, en pas (item `view-icon-edit-step`) |
| `iconEditRotate`, `iconEditFlip {axis}` | quart de tour horaire, miroir (`x` : gauche-droite, `y` : haut-bas) |
| `iconEditScale {factor, center}` | met à l'échelle autour de `12 12` (`center`) ou de `0 0` (`origin`) |
| `iconEditRound`, `iconEditWrite {compact}` | arrondit à deux décimales, réécrit en compact ou en clair |
| `iconEditClean` | nettoie le chemin à l'écriture de l'iconset (`cleanPath` de Ricochet) |
| `iconEditPath {value}`, `iconEditName {value}` | le chemin, le nom saisis |
| `iconEditCopyPath`, `iconEditCopyLine` | copie dans le presse-papiers le chemin, la ligne pour `iconset.mjs` |
| `iconEditSelect {segment}` | choisit une commande (mise en évidence sur le dessin), ou la libère |
| `iconEditSegment {index, values}` | les valeurs d'une commande |
| `iconEditToggle {index}`, `iconEditAll {relative}` | une commande, tout le chemin, en absolu ou en relatif |
| `iconEditDuplicate {index}`, `iconEditDelete {index}` | une copie de la commande juste après elle, sa suppression |
| `iconEditInsert {index, command}` | une nouvelle commande juste après, sans effet tant qu'elle n'est pas modifiée |
| `iconEditShape {shape, state}` | une forme cachée/affichée (`hidden`), en texte/en table (`text`), repliée/dépliée (`folded`) |
| `iconEditShapeText {shape, value}` | une forme remplacée par son texte saisi |
| `iconEditShapeAction {shape, action}` | une forme : `up`, `down`, `remove`, `add` (une forme `M12 12 z` après), `reverse` (sens du tracé), `rotate`, `flipx`, `flipy` |
