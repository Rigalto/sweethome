# ModEncyclopedia

Classe `ModEncyclopedia` hérite de `WComponent` · élément `<mod-encyclopedia>` · groupe `mod-components` · source [`components/mod-components/mod-encyclopedia.mjs`](../../components/mod-components/mod-encyclopedia.mjs)

Le module « Encyclopédie » : des encyclopédies et dictionnaires ouverts directement sur un terme (dix sites au plus).

- **Terme** : un champ (item `modencyclopedia-term-$`, propre à chaque brique).
- **Sites** : un bouton par site configuré ; il ouvre, dans un nouvel onglet, l'adresse du site où `$$` est remplacé
  par le terme. Les boutons sont inactifs tant que le terme est vide. Les dix boutons restent dans la page : un site
  sans nom est masqué.
- **Configuration** : l'engrenage de l'en-tête du module ouvre `<mod-encyclopedia-config>`, un site à la fois.

```html
<mod-container header="Encyclopédie" module="encyclopedia" content="mod-encyclopedia"></mod-container>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| item | `modencyclopedia-term-$` | entrée | Le terme cherché. |
| item | `modencyclopedia-label-<n>` | entrée | Le nom du site n (1 à 10) ; vide : pas de site. |
| item | `modencyclopedia-link-<n>` | entrée | L'adresse du site n, où `$$` est remplacé par le terme. |
