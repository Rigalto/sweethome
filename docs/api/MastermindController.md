# MastermindController

Classe `MastermindController` hérite de `WController` · groupe `game-components` · source [`components/game-components/game-mastermind.mjs`](../../components/game-components/game-mastermind.mjs)

La partie de Mastermind : le modèle (`MastermindGame`), gardé dans la session, relié à la vue par des événements.
Sans DOM : la vue envoie des ordres, le contrôleur répond par des événements qui disent ce qui change.

Le contrôleur est créé à l'import du module (`mastermindController`) : la partie survit quand on quitte la vue et
qu'on y revient. À l'affichage, la vue lit la partie (`game`), puis suit les événements.

- **Réglages** (items `game-mastermind-columns`, `-colors`, `-doubles`, écrits par le menu de l'engrenage) : gardés
  (`settings`) et pris par la **prochaine** partie ; la partie en cours continue avec les siens.
- **Partie en cours** : gardée dans la session de Ricochet après chaque action : réglages, secret, essais, saisie,
  curseur et temps de jeu. Un rechargement la reprend ; un nouvel onglet commence une nouvelle partie.
- **Temps de jeu** (`stopwatch`) : il part de la première couleur posée et ne compte que lorsque l'onglet est visible.
- **Fin de partie** : gagnée quand tous les pions sont bien placés ; jamais perdue. Une nouvelle partie demandée
  pendant une partie commencée l'abandonne. `Entrée` après la fin commence une nouvelle partie.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `mastermindColor` | entrée | `{color}` (ou `{key}`, une touche du clavier : `1` à `8`) : une couleur posée sous le curseur. |
| événement | `mastermindSelect` | entrée | `{index}` : le curseur sur une case de la ligne en cours. |
| événement | `mastermindMove` | entrée | `{step}` : le curseur d'une case à gauche (-1) ou à droite (1). |
| événement | `mastermindErase` | entrée | Vide la case du curseur (ou la précédente). |
| événement | `mastermindSubmit` | entrée | Propose la saisie ; après la fin, une nouvelle partie. |
| événement | `mastermindNew` | entrée | Une nouvelle partie, avec les réglages en cours. |
| événement | `mastermindStarted` | sortie | Une nouvelle partie : la vue repart de zéro. |
| événement | `mastermindInput` | sortie | `{input, cursor}` : la saisie de la ligne en cours, et son curseur. |
| événement | `mastermindGuess` | sortie | `{row, code, exact, misplaced}` : un essai accepté, à la ligne `row` (de 0). |
| événement | `mastermindRejected` | sortie | `{reason}` : la saisie est refusée (`incomplete`). |
| événement | `mastermindEnded` | sortie | `{state, secret}` : la fin de partie (`won`). |
| événement | `gameEnded` | sortie | `{game: 'mastermind', outcome, score, duration, at, device, details: {columns, colors, doubles, attempts}}` : pour les statistiques ; `won` ou `abandoned` ; le score est le nombre d'essais d'une partie gagnée, `null` sinon ; `device` : `pc` ou `phone`. |
| item | `game-mastermind-columns` | entrée | Le nombre de colonnes (4 à 6) des prochaines parties. |
| item | `game-mastermind-colors` | entrée | Le nombre de couleurs (5 à 8) des prochaines parties. |
| item | `game-mastermind-doubles` | entrée | `yes` : le secret des prochaines parties peut répéter une couleur. |
