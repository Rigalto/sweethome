# Calculator

Classe `Calculator` · groupe `mod-components` · source [`components/mod-components/mod-calculator.mjs`](../../components/mod-components/mod-calculator.mjs)

Le moteur de la calculatrice, sur le modèle de la calculatrice standard de Windows : il reçoit des touches et tient
l'écran (la ligne du calcul et la valeur). Il ne connaît ni le DOM, ni les événements : le composant lui passe les
touches et affiche ce qu'il renvoie. Son état est un objet simple, que le composant garde dans la session.

| Touche | Effet |
| --- | --- |
| `0` à `9`, `.` | le nombre tapé ; après un résultat, un nouveau nombre |
| `+`, `-`, `*`, `/` | l'opération ; une opération en attente est d'abord calculée |
| `=` | le résultat ; répété, refait la dernière opération (`2 + 3 = = =` : 5, 8, 11) |
| `%` | pour `+` et `−` : ce pourcentage de la première valeur ; pour `×` et `÷` : la valeur divisée par 100 |
| `inv`, `sqr`, `sqrt` | 1/x, x², √x de la valeur affichée |
| `neg` | change le signe de la valeur affichée |
| `back` | efface le dernier chiffre tapé (après un résultat : efface la ligne du calcul) |
| `ce` | efface la valeur affichée |
| `c` | efface tout |

Les résultats sont arrondis à 15 chiffres significatifs. Une division par zéro, la racine d'un nombre négatif
affichent un message ; seuls un chiffre, `back`, `ce` et `c` sont alors acceptés, et repartent de zéro.

## Méthodes

### constructor(state = null)

| Paramètre | Type | Description |
| --- | --- | --- |
| `state` | object | Un état gardé (voir `state`) ; par défaut, une calculatrice vide. |

### get display

La valeur affichée, mise en forme, ou le message d'erreur.

### get expression

La ligne du calcul.

### get copyText

La valeur à copier : le nombre affiché, virgule décimale, sans espaces ; vide en cas d'erreur.

### press(key)

Traite une touche.

| Paramètre | Type | Description |
| --- | --- | --- |
| `key` | string | La touche (voir le tableau). |

**Renvoie** `boolean` Vrai si l'écran a pu changer.
