# ModMarkdown

Classe `ModMarkdown` hérite de `WComponent` · élément `<mod-markdown>` · groupe `mod-components` · source [`components/mod-components/mod-markdown.mjs`](../../components/mod-components/mod-markdown.mjs)

Le module « Markdown » : les syntaxes du Markdown de Ricochet, par thème, et la table des accents.

- **Thème** : une liste ; le choix est l'item `modmarkdown-item`.
- **Lignes** : la syntaxe de Ricochet, puis ce qu'elle donne (pour le texte, le résultat même de la conversion par
  Ricochet).
- **En-tête du module** : lien vers la documentation du Markdown de Ricochet ; pour LaTeX seulement, les liens vers
  l'aide de Wikipédia et le LaTeX Project.

Le texte n'est réécrit qu'au changement de thème, et les liens de l'en-tête ne sont que masqués ou affichés.

```html
<mod-container header="Markdown" module="markdown" content="mod-markdown"></mod-container>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| item | `modmarkdown-item` | entrée | Le thème : `acc`, `bas`, `lst`, `imp`, `pre`, `lat`. |
