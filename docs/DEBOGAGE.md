# Le débogage de SweetHome

SweetHome utilise les outils de débogage de Ricochet : des interrupteurs qui affichent des messages dans la console,
des journaux, des compteurs d'erreurs et d'abonnements. Ce guide dit comment s'en servir dans SweetHome ; le guide
`docs/DEBUG.md` de Ricochet les décrit en détail.

## L'objet `$global`

Ricochet crée lui-même `$global`, l'état du débogage : il est exporté par `ricochet/ricochet.mjs` et visible dans la
console du navigateur sous le nom `$global`. SweetHome ne le déclare pas : `index.html` ne contient aucune variable
globale.

| Clé | Contenu |
| --- | --- |
| `$global.debug` | les interrupteurs, `true` ou `false` |
| `$global.logs` | les 100 derniers événements (`events`), changements d'items (`items`), requêtes (`ajax`), et la `timeline` qui les mêle |
| `$global.errors` | le nombre d'erreurs (`error`) et d'assertions en échec (`assert`) depuis le chargement de la page |
| `$global.memoryLeak` | les compteurs des composants et des abonnements vivants |

Le code ne dépend jamais de `$global` pour fonctionner : les vues de débogage le lisent, rien d'autre.

## Les interrupteurs

Ils sont tous à `false` : la console reste silencieuse. Ils ne changent **que la console** : les journaux, les
compteurs et les vues de débogage marchent de la même façon qu'ils soient allumés ou non.

| Interrupteur | Dans la console, quand il vaut `true` |
| --- | --- |
| `lifecycle` | chaque composant monté (`attach`) et démonté (`detach`) |
| `eventbus` | chaque événement émis sur le bus, avec son contenu (sauf les événements fréquents de `quietEvents`) |
| `ajax` | chaque requête vers un service extérieur (Google Drive, météo…) : `AJAX - adresse (statut - durée)` |
| `tasks` | les microtâches non déclarées et les images qui dépassent leur budget |
| `strict` | une erreur de l'application est levée au lieu d'être signalée (une balise sans composant, par exemple) |

### Les allumer pendant une session

Dans la console du navigateur :

```javascript
$global.debug.eventbus = true   // effet immédiat
$global.debug.eventbus = false  // retour au silence
```

L'effet est immédiat et dure jusqu'au rechargement de la page.

### Les allumer dès le démarrage

Pour voir aussi ce qui se passe au chargement (le montage de l'interface, les premiers événements), il faut allumer
l'interrupteur avant `start()`, dans le module de démarrage d'`index.html` :

```javascript
import {$global, start} from 'ricochet/ricochet.mjs'
$global.debug.lifecycle = true
```

Ricochet a déjà créé `$global.debug` à l'import : il suffit de changer la valeur. Le faire dans le premier composant
monté serait trop tard : les composants montés avant lui ne seraient pas affichés. Cette modification est réservée au
développement, elle ne doit pas être publiée.

## Les vues de débogage

| Vue | Ce qu'elle montre |
| --- | --- |
| Custom events | `$global.logs.events` : les derniers événements, les plus récents en haut |
| Timeline | `$global.logs.timeline` : événements, items et requêtes, mêlés dans l'ordre |
| Ajax | `$global.logs.ajax` : les dernières requêtes vers les services extérieurs |
| Configuration (historique) | `$global.logs.items` : les derniers changements d'items |

Dans l'en-tête, le compteur de débogage affiche le nombre d'erreurs (en orange), ou, sans erreur, le nombre
d'abonnements vivants : un nombre qui grandit à chaque changement de vue signale une fuite. Le bouton de
rafraîchissement de l'en-tête remet les compteurs d'erreurs à 0.
