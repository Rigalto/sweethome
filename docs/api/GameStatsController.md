# GameStatsController

Classe `GameStatsController` hérite de `WController` · groupe `game-components` · source [`components/game-components/game-stats.mjs`](../../components/game-components/game-stats.mjs)

Le contrôleur des statistiques : écrit chaque fin de partie dans l'onglet de son jeu.

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `gameEnded` | entrée | `{game: string, outcome: string, score: ?number, duration: number, at: string, device: string, details: object}` | Une partie finie. |
| événement | `googleConnected` | entrée | `{}` | Les onglets qui ont des lignes en attente sont ouverts. |
| événement | `gameStatsChanged` | sortie |  | `{game}` : une partie écrite dans la copie locale ; `{game: null}` : tout est à relire (`forget`). |

## Méthodes

### rows(game)

Les lignes d'un jeu : celles de Drive à la première demande de la session (compte connecté), sinon la copie
locale.

| Paramètre | Type | Description |
| --- | --- | --- |
| `game` | string | Le nom du jeu. |

**Renvoie** `Promise<object[]>` 

### idle()

Attend la fin des écritures en cours (tests).

### sync()

Envoie dans Drive les parties qui attendent (« Mettre à jour toutes les informations », avant d'oublier les
copies locales).

**Renvoie** `Promise<void>` 

### forget()

Après l'oubli des copies locales (« Mettre à jour toutes les informations », `DriveSheet.forgetAll`) : chaque
onglet sera relu dans Drive à sa prochaine demande ; la vue est prévenue (`gameStatsChanged {game: null}`) et
relit tout.

**Renvoie** `Promise<void>` 
