# ComCardsController

Classe `ComCardsController` hérite de `WController` · groupe `com-components` · source [`components/com-components/com-cards.mjs`](../../components/com-components/com-cards.mjs)

Le contrôleur des tables : il relit Drive quand les items de configuration y ont été lus (au lancement, à la
connexion, au rafraîchissement), et annonce les changements.

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `driveConfigPulled` | entrée | `{ok: boolean}` | Les items ont été lus dans Drive (ou Drive est injoignable) : les tables qui les attendaient sont lues, les tables ouvertes sont relues. |
| événement | `cardsChanged` | sortie | `{scope: string, state: string}` | Une table a changé : son état, ou ses fiches. |
| événement | `cardsFieldRefused` | sortie | `{scope: string, id: string, name: string, errors: string[]}` | Une valeur refusée par la table d'un `data-field` (une modification dans la liste) : les raisons. |
