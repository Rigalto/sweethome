# Game421

Classe `Game421` hérite de `WComponent` · élément `<game-421>` · groupe `game-components` · source [`components/game-components/game-421.mjs`](../../components/game-components/game-421.mjs)

Le jeu de 421 (chemin `#gam/fto/table/play`) : la grille de 7 × 7 dés, les suites trouvées, le temps et le compte
des suites, reliés au contrôleur `game421Controller`.

- **Grille** : des boutons dans une grille CSS, construite une fois par partie ; les suites trouvées sont des
  capsules dans une couche SVG au-dessus (une case vaut 1).
- **Choisir une suite** : un clic sur le 4 puis sur le 1 (`g421Select`), ou un glisser du 4 au 1 (`g421Propose`) ;
  pendant le glisser, un trait suit le pointeur. Les événements du pointeur servent à la souris et au doigt ; un
  doigt garde l'élément où il s'est posé, d'où la recherche du dé sous le point de relâchement.
- **Erreurs** : une suite qui n'existe pas fait clignoter ses deux dés en rouge ; une suite déjà trouvée, sa
  capsule.
- **Temps** : il part du premier coup (`stopwatch` du contrôleur : il ne compte pas quand l'onglet est caché) ; une
  tâche planifiée le récrit chaque seconde, arrêtée à la fin de la partie et avec la vue.
- **Fin** : le temps, les suites et les erreurs, et « Retour à l'accueil ».
- Sans partie en cours (la précédente gagnée, ou aucune), la vue en commence une.
- **Téléphone** : le temps et le compte sur une ligne, au-dessus de la grille ; la grille prend toute la largeur.

```html
<game-421></game-421>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `g421Started` | entrée | Une nouvelle grille : la vue est refaite. |
| événement | `g421Selected` | entrée | Le 4 choisi change. |
| événement | `g421Found` | entrée | Une suite trouvée : sa capsule. |
| événement | `g421Missed` | entrée | Une proposition refusée : clignotement. |
| événement | `g421Won` | entrée | La fin de partie. |
| événement | `g421Tick` | entrée | (interne) Le chronomètre. |
| événement | `gameHelp` | entrée | Ouvre l'aide (l'action de l'en-tête, ou `F1`). |
| événement | `g421New` | sortie | Pas de partie en cours à l'affichage. |
| événement | `g421Select` | sortie | `{index}` : un clic sur un dé. |
| événement | `g421Propose` | sortie | `{start, end}` : un glisser d'un dé à un autre. |
