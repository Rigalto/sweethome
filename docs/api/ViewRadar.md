# ViewRadar

Classe `ViewRadar` hérite de `WComponent` · élément `<view-radar>` · groupe `view-components` · source [`components/view-components/view-radar.mjs`](../../components/view-components/view-radar.mjs)

Les outils du roman courant (voir le module).

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `routeChanged` | entrée |  | Affichée. |
| événement | `cardsChanged` | entrée | `{scope: string}` | Les romans, tomes, chapitres ou scènes ont changé. |
| événement | `radarFold` | entrée | `{id: string}` | Plier ou déplier un tome, un chapitre. |
| événement | `radarFoldAll` | entrée | `{open: boolean}` | Tout déplier, tout plier. |
| événement | `radarOpen` | entrée | `{id: string}` | Le double clic sur une ligne : sa fiche. |
| événement | `radarSynopsisTarget` | entrée | `{value: string}` | Le tome ou le chapitre résumé, choisi. |
| événement | `radarSynopsisCopy` | entrée |  | L'icône « Copier » : le Markdown du synopsis dans le presse-papiers. |
| événement | `radarExportTarget` | entrée | `{value: string}` | Le chapitre exporté, choisi. |
| événement | `radarExportCopy` | entrée |  | L'icône « Copier » de l'export : le XHTML du chapitre dans le presse-papiers. |
| item | `current-novel` | entrée |  | Le roman courant (avec `current-tome`, `current-chapter` : le tome ou le chapitre résumé, au montage). |
| item | `view-radar-tab` | entrée/sortie |  | L'onglet affiché. |
| item | `view-radar-synopsis-level` | entrée/sortie |  | Les choix du synopsis (voir le module). |
