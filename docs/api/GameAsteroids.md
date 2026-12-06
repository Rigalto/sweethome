# GameAsteroids

Classe `GameAsteroids` hérite de `WComponent` · élément `<game-asteroids>` · groupe `game-components` · source [`components/game-components/game-asteroids.mjs`](../../components/game-components/game-asteroids.mjs)

Le jeu « Asteroids » : un canvas de 700 × 500 pixels logiques, dessiné en traits, agrandi à la place disponible
(jusqu'à 1,5 fois, dans la hauteur de la fenêtre) ; les textes d'accueil, de pause et de fin en HTML par-dessus.

- **Boucle** : à l'accueil (les astéroïdes flottent derrière le titre) et pendant une partie, la vue tient la boucle
  de Ricochet (`setAnimationFrame`) : `frameUpdate` lit les flèches tenues, fait avancer la partie et joue les
  bruitages, `frameRender` dessine. En pause et en fin de partie, la boucle est relâchée : l'image reste.
- **Pause automatique** : quand la vue est quittée ou que l'onglet est masqué ; la partie reprend au retour.
- **Commandes** : `←` `→` tourner, `↑` accélérer ; `Espace` tirer (hors partie : commencer, reprendre, rejouer) ;
  `Entrée` commencer, reprendre, rejouer ; `P` ou `Échap` pause ; `F1` l'aide ; un clic sur l'accueil commence.
- **Son** : les bruitages, coupés ou remis par le bouton de l'en-tête (item `game-asteroids-volume`) ; le premier
  clic ou la première touche autorise le son.
- **Dessin** : le contexte 2D natif, en coordonnées logiques (`setupCanvas` de Ricochet, avec la densité de l'écran
  multipliée par l'agrandissement maximal : les traits restent nets) ; le fond étoilé est l'arrière-plan CSS.
- **Téléphone** : pas de version ; la brique n'y est pas proposée.

```html
<game-asteroids></game-asteroids>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `asteroidsStateChanged` | entrée | Le texte par-dessus le canvas, la boucle tenue ou relâchée. |
| événement | `gameHelp` | entrée | L'aide (bouton de l'en-tête ou `F1`). |
| événement | `asteroidsStart` | sortie | Un clic sur le texte d'accueil (en fin de partie : le bouton « Rejouer », après 1,5 s). |
| événement | `asteroidsPause` | sortie | L'onglet masqué, la vue quittée, l'aide ouverte. |
