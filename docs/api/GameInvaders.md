# GameInvaders

Classe `GameInvaders` hérite de `WComponent` · élément `<game-invaders>` · groupe `game-components` · source [`components/game-components/game-invaders.mjs`](../../components/game-components/game-invaders.mjs)

Le jeu « Space Invaders » : un canvas de 704 × 448 en pixel art (à sa taille d'origine, réduit si la place manque,
jamais lissé), les textes d'accueil, de pause et de fin en HTML par-dessus.

- **Boucle** : pendant une partie seulement, la vue tient la boucle de Ricochet (`setAnimationFrame`) : `frameUpdate`
  lit les flèches tenues, fait avancer la partie et joue les bruitages, `frameRender` dessine. Hors partie (accueil,
  pause, fin), la boucle est relâchée : l'horloge de jeu s'arrête, l'image reste.
- **Pause automatique** : quand la vue est quittée ou que l'onglet est masqué ; la partie reprend au retour.
- **Commandes** : `←` `→` déplacer ; `Espace` tirer (hors partie : commencer, reprendre, rejouer) ; `Entrée`
  commencer, reprendre, rejouer ; `P` ou `Échap` pause ; `F1` l'aide ; un clic sur le texte d'accueil commence.
- **Téléphone** : les commandes hors du jeu, pour les deux pouces : ◀ ▶ (le vaisseau avance tant qu'on appuie,
  comme les flèches) et FEU (un toucher, un tir) ; plusieurs doigts à la fois. Debout, sous le jeu ; en travers, le
  jeu prend tout l'écran (CSS, `orientation: landscape`) et les commandes occupent les bandes de chaque côté. Un
  bouton pause pendant la partie ; tourner le téléphone met en pause.
- **Son** : deux banques de sons, deux réglages de l'en-tête : la musique (en boucle pendant la partie, depuis le
  début à chaque reprise ; item `game-invaders-ambiance`) et les bruitages (item `game-invaders-volume`). Le premier
  clic ou la première touche autorise le son.
- **Dessin** : le contexte 2D natif, en coordonnées logiques (`setupCanvas` de Ricochet, sans lissage) ; les
  vignettes animées d'après le temps de la partie, celles des explosions d'après leur temps écoulé.

```html
<game-invaders></game-invaders>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `invadersStateChanged` | entrée | Le texte par-dessus le canvas, la boucle tenue ou relâchée, la musique. |
| événement | `gameHelp` | entrée | L'aide (bouton de l'en-tête ou `F1`). |
| événement | `invadersStart` | sortie | Un clic sur le texte d'accueil (en fin de partie : le bouton « Rejouer », après 1,5 s). |
| événement | `invadersPause` | sortie | L'onglet masqué, la vue quittée, l'aide ouverte, le téléphone tourné, le bouton pause. |
| événement | `invadersFire` | sortie | Le bouton FEU (téléphone). |
