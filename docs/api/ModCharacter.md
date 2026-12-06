# ModCharacter

Classe `ModCharacter` hérite de `WComponent` · élément `<mod-character>` · groupe `mod-components` · source [`components/mod-components/mod-character.mjs`](../../components/mod-components/mod-character.mjs)

Le module « Personnage » : une aide à la création des fiches de personnage d'un roman, surtout pour les personnages
secondaires, en trois onglets (remplace le module des profils MBTI).

- **Archétype** : les 12 archétypes de personnalité de Carol S. Pearson (d'après Jung), groupés par besoin ; pour
  chacun, désir, peur, stratégie, ombre, talent, et sa réaction sous pression.
- **Rôle** : les 8 rôles narratifs de Christopher Vogler (voyage du héros) ; pour chacun, sa fonction dans le
  parcours du héros, le moment où il intervient, et son usage pour un personnage secondaire.
- **Fonctions** : les 8 archétypes de Dramatica, chacun une fonction d'action et une fonction de décision (16 en
  tout) ; pour chacun, ses deux fonctions, son opposé et une remarque.

L'en-tête du module porte le lien externe de l'onglet affiché. Une fiche n'est réécrite que quand son choix change.

```html
<mod-container header="Personnage" module="character" content="mod-character"></mod-container>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| item | `modcharacter-tab` | entrée | L'onglet : `archetype`, `role`, `function`. |
| item | `modcharacter-archetype` | entrée | L'archétype affiché. |
| item | `modcharacter-role` | entrée | Le rôle affiché. |
| item | `modcharacter-function` | entrée | L'archétype Dramatica affiché. |
