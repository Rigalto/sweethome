# ViewMeteoKey

Classe `ViewMeteoKey` hérite de `WComponent` · élément `<view-meteo-key>` · groupe `view-components` · source [`components/view-components/view-meteo.mjs`](../../components/view-components/view-meteo.mjs)

La clé d'accès au service de qualité de l'air : la procédure pour l'obtenir (lien vers aqicn.org dans un nouvel
onglet), le champ pour la donner, l'état (clé enregistrée ou non) et sa suppression. Affiché dans la vue quand la clé
manque, et dans le menu de l'action « clé » de l'en-tête.

La clé est gardée par le magasin des secrets de Ricochet (nom `aqicn`) : dans ce navigateur, sur cet ordinateur
seulement ; elle est à donner de nouveau dans un autre navigateur ou sur un autre ordinateur. Elle n'est jamais
affichée en entier (seulement ses 4 derniers caractères).

```html
<view-meteo-key></view-meteo-key>
```

La clé tapée ne passe pas par le bus (le journal des événements la montrerait) : `Entrée` dans le champ et le
bouton « Enregistrer » sont des événements du DOM, traités par le composant lui-même.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `viewMeteoKeyRemove` | entrée | Clic sur « Supprimer la clé ». |
| événement | `secretChanged` | entrée | L'état affiché suit la clé. |
| événement | `dropdownClose` | sortie | La clé est enregistrée : le menu se ferme. |
