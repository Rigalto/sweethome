# SimuFractalsBoard

Classe `SimuFractalsBoard` hérite de `WComponent` · élément `<simu-fractals-board>` · groupe `simu-components` · source [`components/simu-components/simu-fractals.mjs`](../../components/simu-components/simu-fractals.mjs)

L'image : un canvas à la taille de la place disponible. Elle fait avancer le dessin image par image, l'affiche
(image agrandie, segments, forme molle, histogramme du bruit) et traduit les gestes : molette ou pincement (zoom),
glisser (déplacer), double-clic (zoom ×2, ÷2 avec Maj). En attendant le nouveau calcul, l'ancienne image, décalée ou
agrandie, sert d'aperçu. Elle fait aussi l'export (PNG, ou SVG pour les tracés).

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuFractalsJob` | entrée | Un nouveau dessin commence. |
| événement | `simuFractalsMoved` | entrée | La vue a changé : l'ancienne image, décalée ou agrandie, sert d'aperçu. |
| événement | `fractalsExport` | entrée | Exporte l'image (action de l'en-tête de la vue) : PNG, ou SVG pour les tracés. |
| événement | `simuFractalsZoom` | sortie | Zoom autour d'un point de l'image. |
| événement | `simuFractalsPan` | sortie | Déplace l'image. |
