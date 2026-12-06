# ModIncises

Classe `ModIncises` hérite de `WComponent` · élément `<mod-incises>` · groupe `mod-components` · source [`components/mod-components/mod-incises.mjs`](../../components/mod-components/mod-incises.mjs)

Le module « Incises » : les verbes utilisables dans les incises des dialogues, par thème (dialogue, discussion,
intonation, rapport de force, sentiments), puis par groupe.

- **Thème** : une liste ; le choix est l'item `modincise-topic-$`, propre à chaque brique.
- **En-tête du module** : un lien vers un guide d'écriture des dialogues (nouvel onglet), un lien vers la feuille du
  calepin sur les incises (affiché si l'item `modincise-note` donne une fiche), et la configuration de cette fiche.

Le texte d'un thème n'est réécrit qu'au changement de thème ; le lien de la feuille, qu'au changement de fiche.

```html
<mod-container header="Incises" module="incises" content="mod-incises"></mod-container>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| item | `modincise-topic-$` | entrée | Le thème : `dia`, `dis`, `int`, `rdf`, `sen`. |
| item | `modincise-note` | entrée | L'identifiant de la feuille du calepin sur les incises ; `0` : aucune. |
