# ViewIconsEditInsert

Classe `ViewIconsEditInsert` hérite de `WComponent` · élément `<view-icons-edit-insert>` · groupe `view-components` · source [`components/view-components/view-icons.mjs`](../../components/view-components/view-icons.mjs)

Le menu d'insertion d'une commande, ouvert par le bouton « + » d'une ligne de la table : une commande au choix
(`l`, `h`, `v`, `a` relatives, `L`, `H`, `V`, `A` absolues, `M`, `z`), insérée juste après la ligne, sans effet sur
le dessin tant qu'elle n'est pas modifiée (longueur nulle, ou point courant).

```html
<rc-dropdown icon="add" content="view-icons-edit-insert" content-attr='index="3"'></rc-dropdown>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| attribut | `index` | entrée | `number` | La ligne après laquelle insérer. |
| événement | `iconEditInsert` | sortie |  | `{index, command}`. |
