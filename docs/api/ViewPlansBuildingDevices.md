# ViewPlansBuildingDevices

Classe `ViewPlansBuildingDevices` hérite de `WComponent` · élément `<view-plans-building-devices>` · groupe `view-components` · source [`components/view-components/view-plans.mjs`](../../components/view-components/view-plans.mjs)

Le menu des dispositifs du plan d'un logement qui en a (`devices` de `BUILDING_PLANS`), en trois colonnes (l'une
sous l'autre sur un écran étroit) ; dans le bandeau de la vue (action `plansBuildingDevices`) et à gauche de
l'en-tête.

- **Montrés** : une case par nature des dispositifs gérés (`deviceNatures`), qui émet `plansNature` ; « Tous » et
  « Aucun » (`plansNatureAll`) les règlent d'un coup. Un dispositif est montré si sa nature est cochée.
- **Détails** : les champs de la fiche écrits à côté de chaque point (`DEVICE_TEXTS`), chacun son item
  (`devicesItem`).
- **Valeurs (Home Assistant)** : les grandeurs écrites sous les détails (`HA_QUANTITIES`, aucune par défaut), une
  ligne par valeur, chacune son item.

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `cardsChanged` | entrée | `{scope: string}` | La table des dispositifs a changé : les natures sont refaites. |
| événement | `plansNature` | sortie | `{nature: string, value: string}` | Une nature montrée (`yes`) ou cachée (`no`). |
| événement | `plansNatureAll` | sortie | `{value: string}` | Toutes les natures montrées (`yes`) ou cachées (`no`). |
| item | `view-plans-$-pc-devices-hidden` | entrée |  | Les natures cachées (voir `devicesItem`). |
