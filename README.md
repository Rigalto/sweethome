# SweetHome

SweetHome est mon application personnelle « à tout faire », dans le navigateur : domotique, bricolage, programmation,
jeux, simulations, écriture de romans, inventaire, potager. Elle est bâtie sur [Ricochet](https://github.com/Rigalto/ricochet),
un kernel JavaScript sans dépendance, et garde ses données dans le Google Drive de l'utilisateur (tableurs, fichiers,
items de configuration), avec une copie locale dans le navigateur.

**Cette application n'a pas vocation à être utilisée telle quelle.** Elle est faite pour mes propres besoins : ses
univers, ses briques, ses champs et ses plans sont les miens. Elle est publiée comme exemple d'application Ricochet,
et comme point de départ : copiez-la chez vous et ajustez-la à vos besoins.

## Organisation

| Dossier | Contenu |
| --- | --- |
| `index.html` | la page : écran de démarrage, carte des imports, démarrage de Ricochet |
| `components/` | les composants, rangés par famille (`app-`, `view-`, `mod-`, `com-`, `game-`, `simu-`…) |
| `components/config/` | la configuration : univers et briques (`com-param-brick.mjs`), champs des fiches (`com-param-fields.mjs`), textes |
| `css/` | les styles communs (titres, polices, espacements) |
| `assets/` | les images et les sons des jeux |
| `tp/` | les bibliothèques tierces : three.js (images STL), DOMPurify (nettoyage du HTML) |
| `tests/` | les tests unitaires des algorithmes (règles des jeux, calculs…) |
| `docs/` | la documentation générée (`docs/api`) et les guides (`DEBOGAGE.md`) |

## Lancer en local

Le dépôt de Ricochet doit être cloné **à côté** de celui de SweetHome :

```
dossier/
  ricochet/
  sweethome/
```

Puis, avec Node 20 ou plus (aucune dépendance à installer) :

```
node sweethome/dev-server.mjs
```

et ouvrir `http://localhost:8080`. Le serveur sert SweetHome à la racine et Ricochet sous `/ricochet/`.

La connexion à Google demande un projet Google Cloud dont le client OAuth autorise l'origine de la page
(`http://localhost:8080`, l'adresse de publication) : son identifiant est `GOOGLE_CLIENT_ID`, dans
`components/config/com-param-brick.mjs`. Pour votre copie, créez votre propre projet et remplacez cet identifiant.

## Tests et documentation

```
node tests/run.mjs                 # tous les tests
node tests/run.mjs Takuzu          # un module, chaque vérification affichée
node ../ricochet/tools/doc.mjs --lang fr --documented --guides docs --search components   # la documentation
```

La documentation est aussi régénérée à chaque commit par le hook `.githooks/pre-commit`, à activer une fois par
clone : `git config core.hooksPath .githooks`. Dans VS Code, Ctrl+Maj+B la régénère, et la tâche de test lance les
tests. Elle se lit dans l'application (brique « Documentation » de l'univers Programmation).

## Publication

L'application est publiée par GitHub Pages : <https://rigalto.github.io/sweethome/>. La carte des imports
d'`index.html` calcule la racine du site (`/` en local, `/sweethome/` sur GitHub Pages) : rien n'est à changer pour
publier sous un autre nom de dépôt. Ricochet est chargé depuis <https://rigalto.github.io/ricochet/>.

## Licence

MIT : voir [LICENSE](LICENSE). Vous pouvez l'utiliser, la copier et la modifier comme vous le voulez, en gardant la
mention du copyright.
