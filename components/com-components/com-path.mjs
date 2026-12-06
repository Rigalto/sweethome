import {isCardScope} from '/components/config/com-param-fields.mjs'
import {universArray, brickOfUnivers, brickIsPlan, brickOnDevice, modeOfBrick, modeOnlyOnPC, viewOfMode} from '/components/config/com-param-brick.mjs'
import {displayMode, router, universeBrickResolver} from 'ricochet/ricochet.mjs'
import {showAlert} from 'ricochet/ui/all.mjs'

// Module : com-path
// //////////////////
//
// Fonction
//  Le chemin courant est la **route** du routeur de Ricochet. Les composants la reçoivent avec l'événement
//    'routeChanged' (this.listen('routeChanged') : la route courante arrive en fin de tâche, puis à chaque
//    changement) ; pour la lire à un autre moment (un clic, un autre événement), ils utilisent 'router.current'
//    (import {router} from 'ricochet/ricochet.mjs').<br>
//  La route comporte, en plus des champs de Ricochet ('path', 'terms', 'universe', 'brick', 'rest', 'scope' : le
//    '$' des identifiants d'items, '<univers>-<brique>'), les champs de SweetHome, ajoutés par le résolveur :<br>
//  * 'univers' : l'univers courant, premier niveau dans l'arborescence des pages.<br>
//  * 'brick' : la brique courante, deuxième niveau dans l'arborescence des pages. La même brique peut
//    appartenir à plusieurs univers.<br>
//  * 'entid' et 'brickId' : l'identifiant de la fiche du chemin ('<u>/<b>/table/<id>/…', `prgnotmw1abc2d4e`), 0 sans
//    fiche. Un identifiant qui ne correspond à aucune fiche (`3976`) est gardé tel quel : la vue de la fiche le dit.<br>
//  * 'action' : le dernier terme du chemin ('table', 'card', 'edit', 'dup', 'add'…)<br>
//  * 'mode' : indique ce qui doit être affiché dans la vue principale (app-view.mjs),
//    la partie gauche du bandeau (app-header-left.mjs) et les modules (app-modules).<br>
//  **Liste des modes**<br>
//  * les listes de fiches : 'cards', 'cards-card', 'cards-edit'<br>
//  * les vues propres des briques : 'modeOfBrick' de 'com-param-brick.mjs' ('ajax', 'config', 'icon', 'planinv',
//    'sudoku'…), et leurs variantes '<mode>-<dernier terme>' décrites par 'viewOfMode' ('icon-edit', 'takuzu-edit'…)<br>
//  <br>
//  **Roman, tome et chapitre courants**<br>
//  Ce ne sont pas des données du chemin mais des items de configuration ('NOVEL_ITEMS' de 'com-novels.mjs').<br>
//  <br>
//  **Routeur**<br>
//  Le chemin est résolu par le routeur de Ricochet, avec le résolveur 'sweetHomeResolver' (voir plus bas), au
//    démarrage ('start()' dans 'index.html') puis à chaque changement d'adresse.<br>
//  <br>
//  **Fonctions disponibles**<br>
//  __pathAfterAction__<br>
//    Renvoie le chemin de la liste ('undotable') ou de la fiche ('undocard') du chemin courant (route du routeur),
//      ou de celui passé en paramètre.<br>
//

// renvoie le chemin de la liste ('undotable') ou de la fiche ('undocard') ; le troisième paramètre permet de partir
// d'un autre chemin que le chemin courant (route du routeur)
export const pathAfterAction = function (action, id = 0, path = '') {
  if (path === '') { path = router.current?.path ?? '' }
  const [u, b, , card] = path.split('/')
  if (action === 'undotable') { return `#${u}/${b}/table` } // la liste des fiches
  if (action === 'undocard') { return `#${u}/${b}/table/${card}/card` } // la fiche affichée
  return path
}

// //////////////////
// Traitement du path
// //////////////////

// Le chemin est résolu par le routeur de Ricochet ('ricochet/core/router.mjs') avec le résolveur 'sweetHomeResolver',
//   construit sur le résolveur univers/brique ('ricochet/routing/universe-brick.mjs') :<br>
//  * règles propres à SweetHome, appliquées avant la structure : pseudo chemin 'card/<id>', brique réservée à
//    l'autre mode d'affichage, mode réservé au PC ;<br>
//  * redirections par défaut (univers, brique, mode) faites par le résolveur univers/brique ;<br>
//  * la route reçoit les champs de SweetHome (mode, entid…) et le scope des items de configuration.<br>
//  Les redirections remplacent l'adresse ('location.replace') : elles ne laissent pas d'entrée dans l'historique.<br>

// le mode d'affichage par défaut d'une brique
const defaultMode = (brick) => {
  if (brickIsPlan[brick] !== undefined) { return 'plan' }
  return 'table'
}

// renvoie le mode d'affichage en fonction des termes du chemin
export const modeFromTerms = (terms) => {
  // les fiches : la liste, la fiche, et sa saisie ('table/add', 'table/<id>/edit', 'table/<id>/dup',
  // 'table/<id>/card/edit', 'table/<id>/card/dup')
  if (terms[2] === 'table' && isCardScope(terms[0], terms[1])) {
    if (terms.length <= 3) { return 'cards' }
    if (terms[3] === 'add' || ['edit', 'dup'].includes(terms[terms.length - 1])) { return 'cards-edit' }
    return 'cards-card'
  }
  const mode = modeOfBrick[terms[1]]
  if (mode !== undefined) {
    // une brique qui a sa propre vue : '<mode>-<dernier terme>' si la vue de ce mode existe (la saisie de l'énoncé du
    // takuzu, '…/edit' → 'takuzu-edit' ; le jeu de 421, '…/play' → 'g421-play' ; pas 'edit-<mode>', réservé aux fiches)
    const last = terms[terms.length - 1]
    return viewOfMode[`${mode}-${last}`] !== undefined ? `${mode}-${last}` : mode
  }
  return terms[terms.length - 1] // une brique sans vue (une adresse ouverte dans un onglet) : aucune vue ne s'affiche
}

// le chemin par défaut de l'application
const defaultPath = () => {
  const u = universArray[0]
  const b = brickOfUnivers[u][0]
  return `${u}/${b}/${defaultMode(b)}`
}

// ////////////////////////////////////////////
// Règles de SweetHome, avant la structure
// ////////////////////////////////////////////

let firstNavigation = true // jusqu'à la première route appliquée

// pseudo chemin 'card/<id>' : l'univers et la brique d'une fiche sont les six premières lettres de son identifiant
// (`prgnotmw1abc2d4e`) ; un identifiant d'une autre forme ne mène à aucune fiche
const ruleCard = ({terms}) => {
  if (terms[0] !== 'card') { return undefined }
  const entid = terms[1] ?? ''
  if (/^[a-z]{6}[0-9a-z]{10}$/.test(entid)) { return {redirect: `${entid.slice(0, 3)}/${entid.slice(3, 6)}/table/${entid}/card`} }
  showAlert({title: 'Fiche', message: `Aucune fiche d'identifiant « ${entid} ».`})
  if (firstNavigation) { return {redirect: defaultPath()} }
  throw new Error(`fiche ${entid} non trouvée`) // la route précédente reste affichée
}

// une brique réservée à l'autre mode d'affichage (brickOnlyOnPC, brickOnlyOnPhone) n'existe pas : comme une brique
// inconnue, le chemin mène à la brique par défaut de l'univers (le mode d'affichage n'est connu qu'après start() :
// une règle, et non la liste des briques du résolveur)
const ruleDevice = ({terms}) => {
  if (!universArray.includes(terms[0]) || terms[1] === undefined || brickOnDevice(terms[1], displayMode)) { return undefined }
  return {redirect: terms[0]}
}

// un mode réservé au PC (modeOnlyOnPC), sur téléphone : le chemin mène au mode par défaut de la brique (l'édition des
// icônes, par exemple, jamais utilisée sur téléphone)
const rulePhoneMode = ({terms}) => {
  if (displayMode !== 'phone' || !universArray.includes(terms[0]) || terms[1] === undefined) { return undefined }
  if (!modeOnlyOnPC.includes(modeFromTerms(terms))) { return undefined }
  return {redirect: `${terms[0]}/${terms[1]}/${defaultMode(terms[1])}`}
}

// ////////////////////////////////////////////
// Résolveur
// ////////////////////////////////////////////

const bricks = {}
for (const u of universArray) {
  for (const b of brickOfUnivers[u]) { bricks[b] = {mode: defaultMode(b)} }
}
const universes = Object.fromEntries(universArray.map(u => [u, {bricks: brickOfUnivers[u]}]))
const universeBrick = universeBrickResolver({universes, bricks, rules: [ruleCard, ruleDevice, rulePhoneMode]})

// ajoute à une route les champs de SweetHome
const completeRoute = (route) => {
  const {terms} = route
  // l'identifiant de la fiche : '<u>/<b>/table/<id>/card', '…/<id>/card/edit', '…/<id>/edit', '…/<id>/dup'
  const entid = terms[2] === 'table' && terms[3] !== undefined && terms[3] !== 'add' ? terms[3] : 0
  return {
    ...route,
    univers: route.universe,
    brickId: entid,
    mode: modeFromTerms(terms),
    entid,
    action: terms[terms.length - 1],
    scope: `${route.universe}-${route.brick}` // remplace le '$' dans les identifiants des items de configuration
  }
}

export const sweetHomeResolver = async (request) => {
  const result = await universeBrick(request)
  if (result.redirect !== undefined) { return result }
  firstNavigation = false
  return completeRoute(result)
}
