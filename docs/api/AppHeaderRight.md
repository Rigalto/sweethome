# AppHeaderRight

Classe `AppHeaderRight` hérite de `WComponent` · élément `<app-header-right>` · groupe `app-components` · source [`components/app-components/app-header-right.mjs`](../../components/app-components/app-header-right.mjs)

La partie droite de l'en-tête. Deux versions, selon le mode d'affichage choisi au démarrage (`displayMode` de
Ricochet) :

- **PC** : toutes les actions, en grille de 5 × 2 ; le compte Google à droite de la première ligne, le bouton des
  modules dessous ;
- **téléphone** : l'action épinglée (item `header-right-pinned`, « page précédente » par défaut), le compte Google
  (toujours visible) et une flèche qui ouvre la liste des autres actions, chacune avec son libellé et une punaise pour
  l'épingler. La flèche devient orange quand il y a une erreur ; la dernière ligne de la liste est le compteur de
  débogage.

| Action | Effet |
| --- | --- |
| recherche | la recherche dans les fiches de tous les univers et dans la documentation (voir `AppSearch`) |
| impression | `appHeaderRightPrint`, traité par `AppHeaderRightController` |
| débogage | erreurs et abonnements (voir `AppSubscriptionCount`) |
| affichage | le mode jour, nuit ou automatique (voir `AppThemeButton`) |
| rafraîchissement | `appHeaderRightRefresh`, traité par `AppHeaderRightController` |
| page précédente | `appHeaderRightHistory`, traité par `AppHeaderHistoryController` ; désactivée quand l'historique est vide |
| compte Google | se connecter, se déconnecter, se reconnecter (voir `AppGoogleAccount`) |
| modules | affiche ou cache la zone des modules |
| fiche | affiche une fiche dont on connaît l'identifiant (voir `AppCardGoto`) |

Les boutons sont des `rc-icon-button` : leurs clics passent par les actions `data-*` de Ricochet. Le panneau est un
`rc-panel` dans la palette `header` de Ricochet (posée sur l'en-tête), nuance `medium` : il suit le jour et la nuit.
Une action épinglée qui est désactivée reste affichée, grisée.

```html
<app-header-right></app-header-right>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `historyEmpty` | entrée | `{empty: string}` | L'historique devient vide (`yes`) ou non (`no`). |
| événement | `appHeaderRightPrint` | sortie |  | Clic sur l'impression. |
| événement | `appHeaderRightRefresh` | sortie |  | Clic sur le rafraîchissement. |
| événement | `appHeaderRightHistory` | sortie |  | Clic sur la page précédente. |
| item | `modules-pc-visible` | entrée/sortie |  | PC : `yes`, la zone des modules est affichée. |
| item | `modules-phone-visible` | entrée/sortie |  | Téléphone : `yes`, la zone des modules est affichée. |
| item | `header-right-pinned` | entrée/sortie |  | Téléphone : l'action épinglée (`history`, `search`, `print`, `refresh`, `modules`, `theme` ou `card`). |
