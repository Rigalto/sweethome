# GameAliens

Classe `GameAliens` hérite de `WComponent` · élément `<game-aliens>` · groupe `game-components` · source [`components/game-components/game-aliens.mjs`](../../components/game-components/game-aliens.mjs)

Le jeu « Aliens » : un canvas de 1200 × 600 (mis à l'échelle de la largeur disponible), le fond de la partie en fond
CSS, les textes d'accueil, de pause et de fin en HTML par-dessus.

- **Boucle** : pendant une partie seulement, la vue tient la boucle de Ricochet (`setAnimationFrame`) : `frameUpdate`
  fait avancer la partie et joue les sons, `frameRender` dessine. Hors partie (accueil, pause, fin), la boucle est
  relâchée : l'horloge de jeu s'arrête, l'image reste.
- **Pause automatique** : quand la vue est quittée ou que l'onglet est masqué ; la partie reprend au retour.
- **Commandes** : la souris vise (`pointermove`), un clic tire (`pointerdown`) ; le premier clic (« commencer »)
  autorise le son. Clavier : `Espace` commencer, reprendre, rejouer ; `P` ou `Échap` pause ; `F1` l'aide.
- **Téléphone** : un toucher vise et tire ; un bouton pause en haut à gauche pendant la partie (pas de clavier) ; en
  travers, la zone de jeu prend tout l'écran (CSS, `orientation: landscape`) ; tourner le téléphone met en pause.
- **En-tête** : le son (deux actions, haut-parleur ou haut-parleur barré, item `game-aliens-volume`) et l'aide.
- **Dessin** : le contexte 2D natif, en coordonnées logiques (`setupCanvas` de Ricochet) ; les vignettes du boulet et
  de l'explosion d'après l'âge des objets du modèle.

```html
<game-aliens></game-aliens>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `aliensStateChanged` | entrée | Le texte par-dessus le canvas, la boucle tenue ou relâchée. |
| événement | `gameHelp` | entrée | L'aide (bouton de l'en-tête ou `F1`). |
| événement | `aliensStart` | sortie | Un clic sur le texte d'accueil (en fin de partie : le bouton « Rejouer », après 1,5 s, ou `Espace`). |
| événement | `aliensPause` | sortie | L'onglet masqué, la vue quittée, le téléphone tourné, le bouton pause (téléphone). |
