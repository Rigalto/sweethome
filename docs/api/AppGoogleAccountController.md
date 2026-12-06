# AppGoogleAccountController

Classe `AppGoogleAccountController` hérite de `WController` · groupe `app-components` · source [`components/app-components/app-header-right.mjs`](../../components/app-components/app-header-right.mjs)

La connexion au compte Google de l'utilisateur, par `googleAccount` de Ricochet (`ricochet/adapters/google.mjs`) :
configurée au chargement du module (identifiant client `GOOGLE_CLIENT_ID`, autorisation `drive.file`), elle reprend
le compte gardé dans ce navigateur. Rien ne se connecte tout seul : l'utilisateur clique sur le bouton du compte.

Une seule instance, `appGoogleAccountController`, créée au chargement du module.

Les ordres arrivent par le bus, dans le clic lui-même (le bus est synchrone) : le navigateur accepte d'ouvrir la
fenêtre de Google.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `appGoogleSignIn` | entrée | Se connecter, ou se reconnecter après l'expiration. |
| événement | `appGoogleSignOut` | entrée | `{revoke}` : se déconnecter, après avoir envoyé dans Drive les changements qui attendent (items et tables) ; s'il en reste (Drive injoignable), une confirmation d'abord ; avec `revoke`, retirer aussi l'accès chez Google. |
| événement | `appGoogleSignOutConfirmed` | entrée | La réponse de la confirmation. |
| événement | `appGoogleSyncNow` | entrée | Envoyer dans Drive, tout de suite, les modifications qui attendent. |
| événement | `googleDisconnected` | entrée | Déconnecté : les copies locales sont effacées, celle des items de configuration (`driveConfig.forget()`) et celles des tableurs des briques à fiches (`forgetCards()`). |
| événement | `appGoogleSignOutConfirmed` | sortie | Par la fenêtre de confirmation. |
| événement | `appGoogleAccountChanged` | sortie | La bibliothèque de Google est chargée, ou n'a pas pu l'être. |

## Méthodes

### get state

`loading`, `unavailable`, ou l'état de `googleAccount` : `signed-out`, `connected`, `expired`.
