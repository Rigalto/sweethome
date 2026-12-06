# ModSvg

Classe `ModSvg` hérite de `WComponent` · élément `<mod-svg>` · groupe `mod-components` · source [`components/mod-components/mod-svg.mjs`](../../components/mod-components/mod-svg.mjs)

Le module « SVG » : les principales commandes des images SVG, par thème (formes, chemins, courbes, styles, texte,
transformations, divers) ; chaque ligne donne la syntaxe et sa description.

- **Thème** : une liste ; le choix est l'item `modsvg-item`.
- **Documentation** : sous le texte, les liens vers DevDocs du thème affiché (jusqu'à cinq : ils ne tiendraient pas
  dans l'en-tête du module) ; les autres sont masqués.

Le texte n'est réécrit qu'au changement de thème.

```html
<mod-container header="SVG" module="svg" content="mod-svg"></mod-container>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| item | `modsvg-item` | entrée | Le thème : `for`, `pat`, `crv`, `sty`, `tex`, `tra`, `div`. |
