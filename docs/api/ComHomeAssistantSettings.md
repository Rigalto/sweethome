# ComHomeAssistantSettings

Classe `ComHomeAssistantSettings` hérite de `WComponent` · élément `<com-home-assistant-settings>` · groupe `com-components` · source [`components/com-components/com-home-assistant.mjs`](../../components/com-components/com-home-assistant.mjs)

La liaison avec Home Assistant, dans le bandeau du plan de la Domotique et de la liste des dispositifs (action
`haSettings`) et à gauche de l'en-tête du plan : son état, son adresse (item `home-assistant-url` : l'adresse IP ou le nom du boîtier, `192.168.1.20`),
le jeton longue durée (secret `home-assistant` : gardé dans ce navigateur, jamais dans un item ni dans Drive), à
créer dans Home Assistant (profil, onglet Sécurité, « Jetons d'accès longue durée »).

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `haStatesChanged` | entrée | `{}` | L'état de la liaison a pu changer. |
| événement | `secretChanged` | entrée | `{name: string}` | Le jeton a été enregistré ou supprimé. |
| item | `home-assistant-url` | entrée |  | L'adresse de Home Assistant. |
