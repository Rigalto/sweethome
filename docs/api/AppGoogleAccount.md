# AppGoogleAccount

Classe `AppGoogleAccount` hérite de `WComponent` · élément `<app-google-account>` · groupe `app-components` · source [`components/app-components/app-header-right.mjs`](../../components/app-components/app-header-right.mjs)

Le bouton du compte Google, dans la partie droite de l'en-tête. Une seule icône, qui change de forme et de couleur :

| État | Icône | Couleur | Clic |
| --- | --- | --- | --- |
| pas connecté | `userslash` | celle du bandeau | se connecter (fenêtre de Google) |
| connecté | `usercheck` | vert | menu : l'adresse, l'heure d'expiration, se déconnecter (avec ou sans retrait de l'accès) |
| expiré | `userclock` | orange | se reconnecter (un clic, sans question si la session Google du navigateur est ouverte) |

Pendant le chargement de la bibliothèque de Google, ou si elle n'a pas pu être chargée (hors ligne), le bouton est
désactivé.

**Pastille** : le nombre de modifications pas encore dans Drive (`pendingWrites` de Ricochet), affichée dès la
modification et retirée quand Drive a tout reçu — on peut alors fermer la page. Bleue quand elles partent, orange
quand elles attendent la connexion, rouge quand Google est injoignable. L'info-bulle le dit en clair.

```html
<app-google-account></app-google-account>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `googleConnected` | entrée | Connecté. |
| événement | `googleExpired` | entrée | Expiré. |
| événement | `googleDisconnected` | entrée | Déconnecté. |
| événement | `appGoogleAccountChanged` | entrée | La bibliothèque de Google est chargée (ou inaccessible). |
| événement | `pendingChanged` | entrée | Les modifications qui attendent : la pastille, l'info-bulle. |
| événement | `appGoogleSignIn` | sortie | Clic quand on n'est pas connecté, ou expiré. |
