# ModCalculator

Classe `ModCalculator` hérite de `WComponent` · élément `<mod-calculator>` · groupe `mod-components` · source [`components/mod-components/mod-calculator.mjs`](../../components/mod-components/mod-calculator.mjs)

Le module « Calculatrice », sur le modèle de la calculatrice standard de Windows : un écran de deux lignes (le
calcul, la valeur) et 24 touches. Les calculs sont faits par le moteur `Calculator` ; le composant lui passe les
touches et ne réécrit que les lignes de l'écran qui ont changé.

- **Touches** : un clic (événement `modCalculatorKey {key}`), ou le clavier quand le module a le focus (clic sur son
  titre) : chiffres, `,` ou `.`, `+ - * /`, `Entrée` ou `=`, `%`, `Retour arrière` (dernier chiffre), `Suppr` (CE),
  `r` (1/x), `q` (x²), `@` (√), `F9` (±), `Ctrl+C` (copier). `Escape` rend le clavier à la page.
- **Copier** : un bouton dans l'en-tête du module (`data-paste`, mis à jour à chaque valeur) et `Ctrl+C` copient la
  valeur affichée, avec la virgule décimale.
- **Session** : l'état du calcul est gardé dans la session de Ricochet (`mod-calculator`) : il survit à un
  rechargement de la page.

```html
<mod-container header="Calculatrice" module="calculator" content="mod-calculator"></mod-container>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| attribut | `module` | entrée | `string` | Le nom du module (ses touches du clavier). |
| événement | `modCalculatorKey` | entrée |  | Une touche, cliquée ou tapée. |
| événement | `modCalculatorCopy` | entrée |  | `Ctrl+C` : copie la valeur affichée. |
