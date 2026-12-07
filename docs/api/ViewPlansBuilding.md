# ViewPlansBuilding

Classe `ViewPlansBuilding` hérite de `WComponent` · élément `<view-plans-building>` · groupe `view-components` · source [`components/view-components/view-plans.mjs`](../../components/view-components/view-plans.mjs)

Le plan d'un logement (briques `plv` et `pln`, mode `planinv`) : le fichier SVG de Google Drive (`BUILDING_PLANS`,
lu une fois par page, `readPlan`), à la largeur de la vue ; la page défile verticalement.

- **Couches** (action `plansBuildingLayers` du bandeau de la vue, et à gauche de l'en-tête) : les groupes du SVG
  montrés ou cachés.
- **Dispositifs** (action `plansBuildingDevices`, et à gauche de l'en-tête ; seulement pour un plan qui en a) : les
  natures montrées et les détails écrits à côté des points.
- **Home Assistant** (action `haSettings`, la première ; et à gauche de l'en-tête ; un plan qui a des dispositifs) :
  l'adresse du boîtier et le jeton ; la liaison s'ouvre à l'affichage du plan (`startHomeAssistant`).
- **Marque** : `#<univers>/plv/<x,y>` ou `#hom/pln/<x,y>` (l'icône des coordonnées d'une fiche) : la marque du
  fichier (`#mapmarker`), sa pointe sur ce point ; la vue défile jusqu'à elle. Sans coordonnées : pas de marque.
- **Couche des dispositifs** (le plan de la Domotique, `devices` de `BUILDING_PLANS`) : dessinée par SweetHome
  (`devicesSvg`) : un point par dispositif géré dont la nature est montrée, ses détails choisis dans le menu des
  dispositifs ; un clic sur un dispositif ouvre sa fiche.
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
| événement | `plansNatureAll` | entrée | `{value: string}` | Toutes les natures montrées (`yes`) ou cachées (`no`). |
| événement | `haStatesChanged` | entrée | `{}` | Les valeurs de Home Assistant ont changé : la couche des dispositifs est redessinée. |
| item | `view-plans-$-pc-wall` | entrée |  | Une couche montrée (un item par couche, `-pc-` ou `-phone-`, voir `layerItem`). |
| item | `view-plans-$-pc-devices-hidden` | entrée |  | Les natures cachées, et les textes écrits (voir `devicesItem`). |
