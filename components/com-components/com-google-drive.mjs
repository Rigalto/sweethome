import {IndexedDBAdapter} from 'ricochet/ricochet.mjs'
import {googleAccount} from 'ricochet/adapters/google.mjs'
import {DriveConfigAdapter} from 'ricochet/adapters/drive-config.mjs'

/**
 * L'accès de SweetHome à Google Drive pour les items de configuration, par l'adaptateur `DriveConfigAdapter` de
 * Ricochet (les fiches ont leurs tableurs, voir `com-cards.mjs`).
 *
 * - **Copie locale** : la base IndexedDB `sweethome` du navigateur ; l'application démarre toujours d'elle, avec ou sans
 *   Google, et chaque changement y est écrit tout de suite.
 * - **Drive** : le fichier `configuration.json` du dossier `SweetHome` du Drive de l'utilisateur, la référence. Lu une
 *   fois par page, dès que le compte est connecté (au lancement, ou à la connexion) ; les changements y partent
 *   quelques secondes après ; sans connexion, ils attendent dans la copie locale. Le bouton de rafraîchissement de
 *   l'en-tête le relit (`driveConfig.pull()`).
 * - **Déconnexion** : `driveConfig.forget()` efface la copie locale (voir `AppGoogleAccountController`).
 *
 * L'objet `driveConfig` est donné à `start()` dans `index.html`.
 */
/**
 * La base IndexedDB de SweetHome : les items de configuration (magasin `items`) et les copies locales des tableurs des
 * briques à fiches (magasin `tables`, voir `com-cards.mjs`).
 */
export const LOCAL_DATABASE = 'sweethome'

export const driveConfig = new DriveConfigAdapter({
  name: 'sweethome',
  local: new IndexedDBAdapter(LOCAL_DATABASE),
  account: googleAccount,
  folder: 'SweetHome'
})
