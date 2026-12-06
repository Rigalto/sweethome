# AppHeaderHistoryController

Classe `AppHeaderHistoryController` hérite de `WController` · groupe `app-components` · source [`components/app-components/app-header-right.mjs`](../../components/app-components/app-header-right.mjs)

L'historique des pages affichées, pour le bouton « page précédente » de l'en-tête. Les pages qui ne sont qu'une
redirection (adresse de 7 caractères, `#univers`) et les fiches (`#card/…`) n'y entrent pas.

`empty()` dit si l'historique est vide (`yes`) ou non (`no`) : le bouton est alors désactivé.

Une seule instance, `appHeaderHistoryController`, créée au chargement du module.

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `appHeaderRightHistory` | entrée |  | Retour à la page précédente. |
| événement | `historyEmpty` | sortie | `{empty: string}` | L'historique devient vide (`yes`) ou ne l'est plus (`no`). |
| fenêtre | `popstate` | entrée |  | Une nouvelle page est affichée : elle entre dans l'historique. |

## Méthodes

### empty()

L'état de l'historique.

**Renvoie** `string` `yes` s'il est vide (seulement la page courante), `no` sinon.
