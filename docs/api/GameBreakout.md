# GameBreakout

Classe `GameBreakout` hérite de `WComponent` · élément `<game-breakout>` · groupe `game-components` · source [`components/game-components/game-breakout.mjs`](../../components/game-components/game-breakout.mjs)

Le jeu « Casse-brique » : un canvas de 515 × 512 pixels logiques, agrandi à la place disponible (jusqu'à 1,5 fois,
dans la hauteur de la fenêtre) ; les textes d'accueil, de pause et de fin en HTML par-dessus.

- **Boucle** : pendant une partie seulement, la vue tient la boucle de Ricochet (`setAnimationFrame`) : `frameUpdate`
  lit les touches tenues, fait avancer la partie et joue les bruitages, `frameRender` dessine. Hors partie, la boucle
  est relâchée : l'image reste.
- **Pause automatique** : quand la vue est quittée ou que l'onglet est masqué ; la partie reprend au retour.
- **Commandes** : la souris déplace la raquette (le pointeur est caché sur le jeu), un clic lance la balle ; `←` `→`
  ou `Q` `D` (les touches physiques `KeyA` et `KeyD` : Q et D en AZERTY, A et D en QWERTY) ; `Espace` lance (hors
  partie : commencer, reprendre, rejouer) ; `Entrée` commencer, reprendre, rejouer ; `P` ou `Échap` pause ; `F1`
  l'aide ; `K` et `L` la triche, aussi dans l'en-tête.
- **Téléphone** (debout) : sous le jeu, une bande où glisser le doigt (la raquette rejoint le point correspondant, à
  sa vitesse) ; un toucher sur le jeu lance la balle ; un bouton pause pendant la partie ; tourner le téléphone met
  en pause.
- **Son** : des bruitages façon années 80 (volume `VOLUME`), coupés ou remis par le bouton de l'en-tête (item
  `game-breakout-volume`) ; le premier clic ou la première touche autorise le son.
- **Dessin** : le contexte 2D natif, en coordonnées logiques (`setupCanvas` de Ricochet, avec la densité de l'écran
  multipliée par l'agrandissement maximal : le dessin reste net).

```html
<game-breakout></game-breakout>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `breakoutStateChanged` | entrée | Le texte par-dessus le canvas, la boucle tenue ou relâchée. |
| événement | `breakoutCheated` | entrée | L'image redessinée (la triche en pause). |
| événement | `gameHelp` | entrée | L'aide (bouton de l'en-tête ou `F1`). |
| événement | `breakoutStart` | sortie | Un clic sur le texte d'accueil (en fin de partie : le bouton « Rejouer », après 1,5 s). |
| événement | `breakoutFire` | sortie | Un clic ou un toucher sur le jeu. |
| événement | `breakoutPause` | sortie | L'onglet masqué, la vue quittée, l'aide ouverte, le téléphone tourné, le bouton pause. |
