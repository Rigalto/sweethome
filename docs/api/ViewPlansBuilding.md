# ViewPlansBuilding

Classe `ViewPlansBuilding` hérite de `WComponent` · élément `<view-plans-building>` · groupe `view-components` · source [`components/view-components/view-plans.mjs`](../../components/view-components/view-plans.mjs)

Le plan d'un logement (briques `plv` et `pln`, mode `planinv`) : le fichier SVG de Google Drive (`BUILDING_PLANS`,
lu une fois par page, `readPlan`), à la largeur de la vue ; la page défile verticalement.

- **Couches** (action `plansBuildingLayers` du bandeau de la vue, et à gauche de l'en-tête) : les groupes du SVG
  montrés ou cachés.
- **Marque** : `#<univers>/plv/<x,y>` ou `#hom/pln/<x,y>` (l'icône des coordonnées d'une fiche) : la marque du
  fichier (`#mapmarker`), sa pointe sur ce point ; la vue défile jusqu'à elle. Sans coordonnées : pas de marque.
- **Dispositifs** (le plan de la Domotique, `devices` de `BUILDING_PLANS`) : une couche dessinée par SweetHome
  (`devicesSvg`), cachée par défaut : un point par dispositif géré, ses textes choisis dans le menu des couches, ses
  natures montrées ou cachées ; un clic sur un dispositif ouvre sa fiche.
- **Clic** sur le plan : ses coordonnées en unités du SVG (celles de la couche Coordonnées), en rouge sur le plan
  (elles défilent avec lui), et copiées dans le presse-papiers ; un autre clic les déplace.
- **Envoyer le plan** (action `plansUpload`) : un fichier SVG choisi remplace celui de Drive.

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `routeChanged` | entrée | `{scope: string, terms: string[]}` | La route : le plan, les coordonnées de la marque. |
| événement | `plansUpload` | entrée |  | Le bouton « Envoyer le plan » du bandeau. |
| événement | `googleConnected` | entrée |  | Connecté : le plan est lu. |
| événement | `cardsChanged` | entrée | `{scope: string}` | La table des dispositifs a changé : la couche est redessinée. |
| événement | `plansNature` | entrée | `{nature: string, value: string}` | Une nature des dispositifs montrée ou cachée (le menu). |
| item | `view-plans-$-pc-wall` | entrée |  | Une couche montrée (un item par couche, `-pc-` ou `-phone-`, voir `layerItem`). |
| item | `view-plans-$-pc-devices` | entrée |  | La couche Dispositifs, ses textes et ses natures cachées (voir `devicesItem`). |
