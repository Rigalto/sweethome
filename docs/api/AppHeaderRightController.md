# AppHeaderRightController

Classe `AppHeaderRightController` hérite de `WController` · groupe `app-components` · source [`components/app-components/app-header-right.mjs`](../../components/app-components/app-header-right.mjs)

Les actions de l'en-tête qui ne dépendent pas de son affichage.

- **Impression** : `window.print()`.
- **Rafraîchissement** : relit les items de configuration dans Drive (si connecté), les recharge, puis applique de nouveau la
  route courante (`router.resolve()`, qui émet `routeChanged`) pour que les vues se redessinent ; remet à 0 les compteurs d'erreurs (`$global.errors`).
  Les tables des fiches et les statistiques des jeux : les changements qui attendent partent dans Drive ; s'il en reste, une
  confirmation ; puis la mémoire et les copies locales sont vidées, et les tables ouvertes relues depuis Drive, après
  les items (toujours les items d'abord) ; les statistiques des jeux sont relues dans Drive (`gameStats.forget()`).

Une seule instance, `appHeaderRightController`, créée au chargement du module.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `appHeaderRightPrint` | entrée | Imprime la page. |
| événement | `appHeaderRightRefresh` | entrée | Recharge les items de configuration et les tables des fiches. |
| événement | `appHeaderRightRefreshConfirmed` | entrée | La réponse de la confirmation (changements qui n'ont pas pu partir). |
| événement | `appHeaderRightRefreshConfirmed` | sortie | Par la fenêtre de confirmation. |
| événement | `routeChanged` | sortie | Après le rechargement des items (par le routeur). |
