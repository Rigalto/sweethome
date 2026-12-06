# ViewIconsEditCommands

Classe `ViewIconsEditCommands` hérite de `WComponent` · élément `<view-icons-edit-commands>` · groupe `view-components` · source [`components/view-components/view-icons.mjs`](../../components/view-components/view-icons.mjs)

Le tableau des commandes de la copie de travail, forme par forme. L'en-tête d'une forme la monte ou la descend,
la tourne d'un quart de tour ou la retourne en miroir (autour du centre de l'icône), inverse son sens de tracé, ajoute une nouvelle forme juste après (le curseur va dans son M), la supprime, la replie
ou la déplie,
la cache ou l'affiche sur le dessin (sans la supprimer), et l'édite en table ou en texte (une zone de texte à hauteur
automatique avec le chemin de la forme, validée par `Enter` ou en quittant le champ, `Maj+Enter` va à la ligne ; un
texte illisible est signalé et ne change rien). En table,
une ligne par commande :
le numéro, la lettre (un clic passe la commande d'absolue à relative et inversement, sans changer le dessin), ses
valeurs modifiables (validées par `Enter` ou en quittant le champ), son point d'arrivée en absolu (pour placer les
suivantes), et trois boutons : insérer une commande juste après (menu `view-icons-edit-insert` : la commande au
choix), dupliquer (la copie est insérée juste après) et supprimer. La table défile dans sa
zone, calée sur le bas de la fenêtre (recalée quand la fenêtre ou la largeur de la vue change, ou qu'un panneau
s'ouvre : `iconEditLayout`). Un clic sur une ligne choisit
la commande (mise en évidence sur le dessin), un second la libère. Vide tant que le chemin a une erreur de lecture.

```html
<view-icons-edit-commands></view-icons-edit-commands>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `iconEditChanged` | entrée | La copie de travail a changé. |
| événement | `iconEditSelect` | sortie | `{segment}` : la commande choisie. |
| événement | `iconEditSegment` | sortie | `{index, values}` : les valeurs modifiées. |
| événement | `iconEditToggle,` | sortie | iconEditDuplicate, iconEditDelete - `{index}`. |
| événement | `iconEditShape` | sortie | `{shape, state}` : une bascule de l'en-tête d'une forme. |
| événement | `iconEditShapeText` | sortie | `{shape, value}` : le texte d'une forme. |
