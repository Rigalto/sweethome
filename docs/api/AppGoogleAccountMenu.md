# AppGoogleAccountMenu

Classe `AppGoogleAccountMenu` hérite de `WComponent` · élément `<app-google-account-menu>` · groupe `app-components` · source [`components/app-components/app-header-right.mjs`](../../components/app-components/app-header-right.mjs)

Le menu du compte Google connecté, créé à chaque ouverture : l'adresse du compte, l'heure jusqu'à laquelle la
connexion est valable (elle est prolongée par un clic dans ses 5 dernières minutes), ce qui attend d'être envoyé dans
Drive (mis à jour pendant que le menu est ouvert) et « Envoyer maintenant » s'il y a quelque chose, et la
déconnexion, avec ou sans retrait de l'accès de SweetHome chez Google.

```html
<app-google-account-menu></app-google-account-menu>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `pendingChanged` | entrée | Ce qui attend d'être envoyé dans Drive. |
| événement | `appGoogleSyncNow` | sortie | « Envoyer maintenant ». |
| événement | `appGoogleSignOut` | sortie | `{revoke}` : un des deux boutons de déconnexion. |
