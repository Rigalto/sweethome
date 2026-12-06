# ViewCardsGoogle

Classe `ViewCardsGoogle` hérite de `WComponent` · élément `<view-cards-google>` · groupe `view-components` · source [`components/view-components/view-cards.mjs`](../../components/view-components/view-cards.mjs)

Une mention, tant que le compte Google n'est pas connecté : son texte (le contenu de la balise) dit ce qui manque
à la vue ; elle disparaît dès la connexion, et revient à la déconnexion ou à l'expiration du jeton. Les listes, les
fiches et leur saisie en ont une.

```html
<view-cards-google>Compte Google non connecté : les images de la fiche ne peuvent pas être lues.</view-cards-google>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `googleConnected` | entrée | Connecté : la mention disparaît. |
| événement | `googleExpired` | entrée | Le jeton a expiré : la mention revient. |
| événement | `googleDisconnected` | entrée | Déconnecté : la mention revient. |
