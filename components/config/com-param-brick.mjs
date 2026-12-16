// Fichier de configuration des univers et des briques : toutes les informations relatives aux univers et aux briques
// de SweetHome sont définies par les constantes de ce fichier ; en fin de fichier, l'identifiant client Google et les
// expressions régulières de validation des champs

import {cardScopes} from '/components/config/com-param-fields.mjs'

// définition des icônes associées aux univers et aux briques
export const universBricksIcon = {
  acc: 'object',
  ajx: 'ajax',
  alx: 'ufo',
  arc: 'sitemap',
  arr: 'wateringcan',
  ast: 'comet',
  bko: 'breakout',
  bok: 'book',
  bra: 'brainalt',
  cev: 'signalstream',
  chp: 'chapter',
  chr: 'usercircle',
  cnf: 'tablelist',
  crt: 'dna',
  dev: 'device',
  doc: 'filedoc',
  ele: 'microchip',
  eph: 'clock',
  evt: 'clock',
  flk: 'bird',
  frc: 'fractale',
  fto: 'dicefour',
  gam: 'game',
  gol: 'boardlife',
  grp: 'tag',
  gst: 'gamestat',
  has: 'homeassistant',
  hom: 'home',
  icn: 'icons',
  inv: 'inventory',
  lif: 'checkerboard',
  lis: 'rocket',
  lnk: 'link',
  loc: 'loc',
  met: 'cloudsun',
  min: 'bomb',
  mmd: 'mastermind',
  mqt: 'mqtt',
  not: 'clipboard',
  nov: 'novels',
  obj: 'object',
  ord: 'shoppingcart',
  phy: 'sparkles',
  plf: 'points',
  pli: 'balcony',
  pln: 'plan',
  plt: 'plantation',
  plv: 'plan',
  pot: 'floweralt',
  prg: 'chevroncode',
  puz: 'puzzlepiece',
  rad: 'cog',
  rco: 'ricochet',
  red: 'nodered',
  rom: 'novelsalt',
  scn: 'scene',
  sdk: 'sudoku',
  sim: 'trident',
  spt: 'bolt',
  spi: 'spaceinvaders',
  stk: 'stock',
  stl: 'filestl',
  sxb: 'pickaxe',
  tdp: 'threedprinter',
  tkz: 'takuzu',
  tml: 'timeline',
  tom: 'tome',
  tsk: 'tasks',
  twm: 'twentyminutes',
  wfc: 'pipelinecross',
  woo: 'treealt',
  wrd: 'letterupperw'
}

// Liste des univers
export const universArray = ['hom', 'ele', 'prg', 'gam', 'sim', 'rom', 'inv', 'pot']
export const universString = universArray.join('|')
// les briques par défaut quand on change d'univers
export const universDefaultPath = {
  hom: 'hom/not',
  ele: 'ele/not',
  prg: 'prg/not',
  gam: 'gam/not',
  sim: 'sim/not',
  rom: 'rom/nov',
  inv: 'inv/not',
  pot: 'pot/not'
}

// la liste des briques pour chaque univers
export const brickOfUnivers = {
  hom: ['pln', 'arc', 'dev', 'not', 'met', 'mqt', 'has', 'red'],
  ele: ['not', 'ord', 'tdp', 'obj', 'stl', 'tsk'],
  prg: ['not', 'icn', 'ajx', 'cnf', 'cev', 'mqt', 'tml', 'rco', 'doc'],
  gam: ['not', 'twm', 'wrd', 'fto', 'sdk', 'min', 'puz', 'tkz', 'mmd', 'bko', 'ast', 'alx', 'spi', 'gst', 'sxb'],
  sim: ['not', 'lif', 'bra', 'gol', 'crt', 'wfc', 'plf', 'flk', 'frc', 'phy'],
  rom: ['nov', 'tom', 'chp', 'scn', 'not', 'chr', 'loc', 'acc', 'spt', 'evt', 'rad'], // la recherche : la recherche globale
  inv: ['plv', 'not', 'stk', 'woo', 'bok'],
  pot: ['pli', 'plt', 'arr', 'eph', 'not']
}

export const brickOfUniversString = {
  hom: brickOfUnivers.hom.join('|'),
  ele: brickOfUnivers.ele.join('|'),
  prg: brickOfUnivers.prg.join('|'),
  gam: brickOfUnivers.gam.join('|'),
  sim: brickOfUnivers.sim.join('|'),
  rom: brickOfUnivers.rom.join('|'),
  inv: brickOfUnivers.inv.join('|'),
  pot: brickOfUnivers.pot.join('|'),
  rma: 'nov',
  rmb: 'nov|tom|not|chr|loc|obj|spt|evt',
  rmc: 'nov|tom|chp|not|chr|loc|obj|spt|evt',
  rmd: 'nov|tom|chp|scn|not|chr|loc|obj|spt|evt'
}

// les briques particulières
export const brickIsUrl = {
  twm: 'https://www.20minutes.fr/services/jeux',
  sxb: 'https://rigalto.github.io/sixty-below/', // Sixty-Below, ouvert dans un nouvel onglet
  has: 'http://homeassistant.local:8123', // la console de Home Assistant, sur le réseau local
  // la console de Node-RED : adresse provisoire, à remplacer par l'adresse IP fixe du conteneur (http://192.168.1.x:1880)
  red: 'http://nodered.local:1880'
}
export const brickIsPlan = {
  arc: 'yes',
  pln: 'yes',
  plv: 'yes',
  pli: 'yes'
}
export const brickHasDialog = 'scn|not'
export const brickHasProfil = 'chr'
export const brickHasCalculator = 'acc|ajx|alx|arr|bko|bok|bra|cev|chp|chr|cnf|dev|doc|rco|ele|eph|evt|gam|grp|hom|icn|inv|lif|lis|lnk|loc|mqt|not|nov|obj|ord|pli|pln|plt|pl|pot|rad|rom|scn|sdk|spt|stk|stl|tdp|tml|tom|tsk|woo'
export const brickHasTrigo = 'icn'
export const brickHasEncyclopedia = 'nov|tom|chp|scn|not|chr|loc|obj|acc|spt|evt|eph|wrd'
export const brickHasEpoc = 'ajx|cev|cnf|mqt|tml'
export const brickHasCalendar = 'ord|nov|tom|chp|scn|tdp|arr|not|chr|evt|eph|tsk'
export const brickHasSudoku = 'sdk'
export const brickHasLink = 'dev|arr|not|ord|tdp|nov|tom|chp|scn|chr|loc|obj|acc|spt|evt|eph|plt|stk|woo|bok'
export const brickHasGroup = 'dev|arr|not|ord|tdp|chr|loc|obj|acc|spt|evt|eph|plt|stk|woo|bok'
export const brickIsSearchable = 'acc|bok|chp|chr|dev|evt|loc|not|nov|obj|ord|scn|spt|stk|tdp|tom|woo'
export const universIsSearchable = 'hom|ele|rom|inv|pot'

// les briques réservées à un mode d'affichage (displayMode de Ricochet) : ailleurs, elles n'existent pas (absentes des
// menus ; un chemin vers elles mène à la brique par défaut de l'univers)
export const brickOnlyOnPC = 'ast|sxb'
export const brickOnlyOnPhone = ''

// les briques sans icône dans la ligne des briques de l'en-tête : leurs listes s'ouvrent ailleurs (les romans, tomes,
// chapitres et scènes : la ligne des romans, `app-header-novel`) ; elles existent (chemins, recherche, liens)
export const brickWithoutTile = ['nov', 'tom', 'chp', 'scn']

// les modes réservés au PC : sur téléphone, leur chemin mène au mode par défaut de la brique (l'édition des icônes et
// des images SVG, jamais utilisée sur téléphone)
export const modeOnlyOnPC = ['icon-edit']

/**
 * Si une brique existe dans un mode d'affichage.
 * @param {string} brick - La brique.
 * @param {string} mode - Le mode d'affichage : 'pc' ou 'phone'.
 * @returns {boolean}
 */
export const brickOnDevice = (brick, mode) => !(mode === 'phone' ? brickOnlyOnPC : brickOnlyOnPhone).split('|').includes(brick)

// ////////////////////////////////////////////
// Modes d'affichage
// ////////////////////////////////////////////

// le mode d'affichage des briques qui ont leur propre vue ; les autres ont une liste de fiches ('cards')
export const modeOfBrick = {
  ajx: 'ajax',
  arc: 'planinv',
  alx: 'aliens',
  ast: 'asteroids',
  bko: 'breakout',
  bra: 'brain',
  cev: 'event',
  cnf: 'config',
  crt: 'creatures',
  doc: 'sweethome',
  flk: 'flock',
  frc: 'fractals',
  fto: 'g421',
  gol: 'conway',
  gst: 'game-stats',
  icn: 'icon',
  lif: 'evolution',
  min: 'mines',
  met: 'meteo',
  mmd: 'mastermind',
  mqt: 'mqtt',
  phy: 'physics',
  plf: 'particles',
  pli: 'plantation',
  pln: 'planinv',
  plv: 'planinv',
  puz: 'puzzle',
  rad: 'radar',
  rco: 'ricochet',
  sdk: 'sudoku',
  spi: 'invaders',
  stl: 'stl',
  tkz: 'takuzu',
  tml: 'timeline',
  tsk: 'tasks',
  wfc: 'collapse',
  wrd: 'wordle'
}

// les vues, selon le mode d'affichage : le module à charger (chemin sous '/components/') et la balise du composant à
// afficher dans la zone principale ; 'attributes' : les attributs de la balise (une même vue pour plusieurs briques) ;
// 'header' : la balise du contenu de la zone de gauche de l'en-tête (PC seulement, 'AppHeaderLeft'), un composant du
// même module (une variante, '…-edit', n'a pas d'en-tête sans le déclarer) ; un mode absent de la table laisse la zone
// vide ('AppView')
export const viewOfMode = {
  g421: {module: 'game-components/game-421.mjs', tag: 'game-421-home'}, // l'accueil
  'g421-play': {module: 'game-components/game-421.mjs', tag: 'game-421'}, // le jeu
  ajax: {module: 'view-components/view-ajax.mjs', tag: 'view-ajax', header: 'view-ajax-header'},
  config: {module: 'view-components/view-config.mjs', tag: 'view-config', header: 'view-config-header'},
  event: {module: 'view-components/view-event.mjs', tag: 'view-event', header: 'view-event-header'},
  meteo: {module: 'view-components/view-meteo.mjs', tag: 'view-meteo'},
  mqtt: {module: 'view-components/view-mqtt.mjs', tag: 'view-mqtt'},
  mines: {module: 'game-components/game-mines.mjs', tag: 'game-mines'},
  aliens: {module: 'game-components/game-aliens.mjs', tag: 'game-aliens'},
  asteroids: {module: 'game-components/game-asteroids.mjs', tag: 'game-asteroids'},
  'game-stats': {module: 'game-components/game-stats.mjs', tag: 'game-stats'},
  breakout: {module: 'game-components/game-breakout.mjs', tag: 'game-breakout'},
  invaders: {module: 'game-components/game-invaders.mjs', tag: 'game-invaders'},
  puzzle: {module: 'game-components/game-puzzle.mjs', tag: 'game-puzzle'},
  sudoku: {module: 'game-components/game-sudoku.mjs', tag: 'game-sudoku'},
  'sudoku-edit': {module: 'game-components/game-sudoku.mjs', tag: 'game-sudoku'}, // la saisie de l'énoncé
  mastermind: {module: 'game-components/game-mastermind.mjs', tag: 'game-mastermind'},
  takuzu: {module: 'game-components/game-takuzu.mjs', tag: 'game-takuzu'},
  'takuzu-edit': {module: 'game-components/game-takuzu.mjs', tag: 'game-takuzu'}, // la saisie de l'énoncé
  wordle: {module: 'game-components/game-wordle.mjs', tag: 'game-wordle'},
  timeline: {module: 'view-components/view-timeline.mjs', tag: 'view-timeline', header: 'view-timeline-header'},
  brain: {module: 'simu-components/simu-brain.mjs', tag: 'simu-brain'}, // le réseau de neurones
  conway: {module: 'simu-components/simu-conway.mjs', tag: 'simu-conway'}, // le jeu de la vie
  flock: {module: 'simu-components/simu-flock.mjs', tag: 'simu-flock'}, // la murmuration
  particles: {module: 'simu-components/simu-particles.mjs', tag: 'simu-particles'}, // la vie des particules
  collapse: {module: 'simu-components/simu-collapse.mjs', tag: 'simu-collapse'}, // Wave Function Collapse
  creatures: {module: 'simu-components/simu-creatures.mjs', tag: 'simu-creatures'}, // Créatures (en chantier)
  evolution: {module: 'simu-components/simu-evolution.mjs', tag: 'simu-evolution'}, // Évolution (biosim4)
  fractals: {module: 'simu-components/simu-fractals.mjs', tag: 'simu-fractals'}, // Fractales
  physics: {module: 'simu-components/simu-physics.mjs', tag: 'simu-physics'}, // Physique
  // la documentation générée de Ricochet : 'ricochet-docs/' est dans la carte des imports (index.html)
  ricochet: {
    module: 'view-components/view-apidoc.mjs',
    tag: 'view-apidoc',
    header: 'view-apidoc-header',
    attributes: {docs: 'ricochet-docs/api/', source: 'https://github.com/Rigalto/ricochet/blob/main/'}
  },
  // la documentation générée de SweetHome (docs/api/, régénérée à chaque commit par .githooks/pre-commit)
  sweethome: {
    module: 'view-components/view-apidoc.mjs',
    tag: 'view-apidoc',
    header: 'view-apidoc-header',
    attributes: {docs: '/docs/api/', source: 'https://github.com/Rigalto/sweethome/blob/main/'}
  },
  // les fiches d'une brique (univers-briques de cardScopes) : la liste, la fiche, sa saisie
  cards: {module: 'view-components/view-cards.mjs', tag: 'view-cards', header: 'view-cards-header'},
  'cards-card': {module: 'view-components/view-cards.mjs', tag: 'view-cards-card'},
  'cards-edit': {module: 'view-components/view-cards.mjs', tag: 'view-cards-edit'},
  // le plan des plantations (brique pli), calculé depuis la brique plt du même univers
  plantation: {module: 'view-components/view-plans.mjs', tag: 'view-plans-plantation'},
  // le plan d'un logement (briques plv et pln), l'architecture informatique (arc) : un fichier SVG dans Google Drive
  planinv: {module: 'view-components/view-plans.mjs', tag: 'view-plans-building', header: 'view-plans-building-header'},
  // un objet en 3D (fichier STL d'une fiche Impressions 3D)
  stl: {module: 'view-components/view-stl.mjs', tag: 'view-stl', header: 'view-stl-header'},
  // les outils des Livres (brique rad) : la structure du roman courant…
  radar: {module: 'view-components/view-radar.mjs', tag: 'view-radar'},
  // les tâches de Google Tasks
  tasks: {module: 'view-components/view-tasks.mjs', tag: 'view-tasks', header: 'view-tasks-header'},
  // les icônes : la liste (…/icn/table), l'éditeur d'icône (…/icn/edit)
  icon: {module: 'view-components/view-icons.mjs', tag: 'view-icons', header: 'view-icons-header'},
  'icon-edit': {module: 'view-components/view-icons.mjs', tag: 'view-icons'}
}

// ////////////////////////////////////////////
// Zone des modules
// ////////////////////////////////////////////

// une brique d'une liste 'aaa|bbb|ccc' (comparaison exacte, pas une recherche de sous-chaîne)
const inList = (list, brick) => list.split('|').includes(brick)
// une page de création, de duplication ou de modification d'une fiche
const editing = mode => mode === 'cards-edit'

// les modules de la zone de droite, dans leur ordre d'affichage :
// * 'name' : le nom de l'emplacement du module dans la zone
// * 'module' : le fichier à charger, sous '/components/' (chargé à la première apparition du module)
// * 'visible' : ({univers, brick, mode}) => true si le module est affiché pour cette route (la route complète est
//   passée : univers, brique, mode, chemin…)
// * 'frames' : les cadres <mod-container> du module (un module peut en avoir plusieurs) : 'header' (titre), 'module'
//   (nom : focus du clavier, item d'ouverture), 'content' (balise du contenu)
export const modulesOfZone = [
  {
    name: 'calendar',
    module: 'mod-components/mod-calendar.mjs',
    visible: ({brick}) => inList(brickHasCalendar, brick),
    frames: [{header: 'Calendrier', module: 'calendar', content: 'mod-calendar'}]
  },
  {
    name: 'navigation',
    module: 'mod-components/mod-navigation.mjs',
    visible: () => true,
    frames: [{header: 'Navigation', module: 'navigation', content: 'mod-navigation'}]
  },
  {
    name: 'encyclopedia',
    module: 'mod-components/mod-encyclopedia.mjs',
    visible: ({brick}) => inList(brickHasEncyclopedia, brick),
    frames: [{header: 'Encyclopédie', module: 'encyclopedia', content: 'mod-encyclopedia'}]
  },
  {
    name: 'calculator',
    module: 'mod-components/mod-calculator.mjs',
    visible: ({brick}) => inList(brickHasCalculator, brick),
    frames: [{header: 'Calculatrice', module: 'calculator', content: 'mod-calculator'}]
  },
  {
    name: 'trigo',
    module: 'mod-components/mod-trigo.mjs',
    visible: ({brick}) => inList(brickHasTrigo, brick),
    frames: [{header: 'Trigonométrie', module: 'trigo', content: 'mod-trigo'}]
  },
  {
    name: 'epoc',
    module: 'mod-components/mod-epoc.mjs',
    visible: ({brick}) => inList(brickHasEpoc, brick),
    frames: [{header: 'Epoc', module: 'epoc', content: 'mod-epoc'}]
  },
  {
    name: 'sudoku',
    module: 'mod-components/mod-sudoku.mjs',
    visible: ({brick}) => inList(brickHasSudoku, brick),
    frames: [{header: 'Sudoku', module: 'sudoku', content: 'mod-sudoku'}]
  },
  {
    name: 'markdown',
    module: 'mod-components/mod-markdown.mjs',
    visible: ({mode}) => editing(mode),
    frames: [{header: 'Markdown', module: 'markdown', content: 'mod-markdown'}]
  },
  {
    name: 'incises',
    module: 'mod-components/mod-incises.mjs',
    visible: ({brick, mode}) => editing(mode) && inList(brickHasDialog, brick),
    frames: [{header: 'Incises', module: 'incises', content: 'mod-incises'}]
  },
  {
    name: 'character',
    module: 'mod-components/mod-character.mjs',
    visible: ({brick, mode}) => inList(brickHasProfil, brick),
    frames: [{header: 'Personnage', module: 'character', content: 'mod-character'}]
  },
  {
    name: 'svg',
    module: 'mod-components/mod-svg.mjs',
    visible: ({brick}) => brick === 'icn',
    frames: [{header: 'SVG', module: 'svg', content: 'mod-svg'}]
  },
  {
    name: 'palette-editor',
    module: 'mod-components/mod-palette-editor.mjs',
    visible: ({univers}) => univers === 'prg', // univers « Programmation »
    frames: [{header: 'Éditeur de palette', module: 'palette-editor', content: 'mod-palette-editor'}]
  },
  {
    name: 'palette',
    module: 'mod-components/mod-palette-attributes.mjs',
    visible: ({univers}) => univers === 'prg', // univers « Programmation »
    frames: [{header: 'Attributs', module: 'palette-attributes', content: 'mod-palette-attributes'}]
  }
]

// les actions d'édition d'une fiche, et la partie d'un jeu (chemin de fer) : icône et nom
export const actionOfPath = {
  add: {icon: 'add', label: 'Création'},
  dup: {icon: 'duplicatepencil', label: 'Duplication'},
  edit: {icon: 'edit', label: 'Modification'},
  play: {icon: 'playcircle', label: 'Partie'} // le jeu de 421 (chemin '…/play')
}

// ////////////////////////////////////////////
// Romans
// ////////////////////////////////////////////

// les briques des romans qui n'ont de sens qu'une fois choisi un roman : le niveau courant qu'elles demandent
// (`novelContext` de `com-novels`) ; le calepin est commun à tous les romans
export const novelBrickNeeds = {
  chr: 'novel',
  loc: 'novel',
  acc: 'novel',
  spt: 'novel',
  evt: 'novel',
  rad: 'novel'
}

// ////////////////////////////////////////////
// Actions des en-têtes de vue
// ////////////////////////////////////////////

// Home Assistant : les tables des dispositifs (leurs fiches montrent leurs valeurs), et les routes où se règle la liaison
// (le plan de la Domotique, la liste des dispositifs)
export const HA_DEVICE_SCOPES = ['hom-dev']
export const HA_SETTINGS_SCOPES = ['hom-pln', 'hom-dev']

// toutes les actions des en-têtes de vue (<view-title actions="nom nom …">), communes ou propres à une brique ;
// une action donne un bouton sans fond à droite de l'en-tête :
// * 'icon', 'title' : l'icône et l'infobulle (le libellé dans le menu du téléphone)
// * 'dataXxx' : les attributs data-xxx du bouton, donc son effet (actions de Ricochet) : dataEvent → data-event,
//   dataParam → data-param (un objet est converti en JSON), dataItem/dataValue, dataPath, dataUrl…
// * 'content' : la balise du composant à ouvrir dans un menu déroulant (rc-dropdown), 'contentAttr' ses attributs
// * 'visible' : ({route, items, phone}) => true si le bouton est affiché (par défaut, toujours) : selon la brique, ou
//   selon un item (deux actions de même icône aux conditions contraires font un bouton à deux états) ; 'phone' : true
//   sur téléphone
// * 'disabled' : ({route, items, phone}) => true si le bouton est inactif (par défaut, jamais) : le bouton de la page
//   courante, par exemple
// * une valeur 'dataXxx' peut être une fonction ({route, items, phone}) => valeur : un chemin dans l'univers courant,
//   par exemple
// * 'items' : les items de configuration dont dépend 'visible' (l'en-tête les observe)
// * 'pinned' : true pour une action qui reste visible sur téléphone (sinon, elle est dans le menu ⋮)
export const viewActions = {
  // icônes : les trois pages de la brique, dans l'univers courant (la brique est dans plusieurs univers) ; le bouton de
  // la page courante est inactif ; sur téléphone, seule la liste existe (pas de boutons). La première zone (l'icône en
  // grand) peut être cachée, sur la page de la liste (item 'view-icon-edit-visible')
  iconsTable: {
    icon: 'magnify',
    title: 'Liste des icônes',
    dataPath: ({route}) => `#${route.universe}/icn/table`,
    pinned: true,
    disabled: ({route}) => route.mode === 'icon',
    visible: ({phone}) => !phone
  },
  iconsEdit: {
    icon: 'icnedit',
    title: 'Éditeur d\'icône',
    dataPath: ({route}) => `#${route.universe}/icn/edit`,
    pinned: true,
    disabled: ({route}) => route.mode === 'icon-edit',
    visible: ({phone}) => !phone
  },
  // icônes : les filtres de la liste (aussi dans la zone de gauche de l'en-tête, sur PC), sur la page de la liste
  iconsCategories: {
    icon: 'tags',
    title: 'Filtrer par catégorie',
    content: 'view-icons-categories',
    visible: ({route}) => route.mode === 'icon'
  },
  iconsFilter: {
    icon: 'filter',
    title: 'Filtrer les icônes par leur nom',
    content: 'view-text-filter',
    contentAttr: 'item="icon-filter-term"',
    visible: ({route}) => route.mode === 'icon'
  },
  // icônes : la grille par-dessus l'icône en grand
  iconsGridShow: {
    icon: 'grid',
    title: 'Afficher la grille par-dessus l\'icône',
    dataItem: 'view-icon-edit-grid',
    dataValue: 'yes',
    items: ['view-icon-edit-grid'],
    visible: ({items}) => items['view-icon-edit-grid'] !== 'yes'
  },
  iconsGridHide: {
    icon: 'grid',
    title: 'Cacher la grille',
    dataItem: 'view-icon-edit-grid',
    dataValue: 'no',
    items: ['view-icon-edit-grid'],
    visible: ({items}) => items['view-icon-edit-grid'] === 'yes'
  },
  // icônes : les points des commandes sur le dessin de l'éditeur d'icône
  iconsPointsShow: {
    icon: 'points',
    title: 'Afficher les points des commandes',
    dataItem: 'view-icon-display-points',
    dataValue: 'on',
    items: ['view-icon-display-points'],
    visible: ({route, items}) => route.mode === 'icon-edit' && items['view-icon-display-points'] !== 'on'
  },
  iconsPointsHide: {
    icon: 'points',
    title: 'Cacher les points des commandes',
    dataItem: 'view-icon-display-points',
    dataValue: 'off',
    items: ['view-icon-display-points'],
    visible: ({route, items}) => route.mode === 'icon-edit' && items['view-icon-display-points'] === 'on'
  },
  iconsZoneHide: {
    icon: 'caretup',
    title: 'Cacher l\'icône agrandie',
    dataItem: 'view-icon-edit-visible',
    dataValue: 'no',
    items: ['view-icon-edit-visible'],
    visible: ({route, items}) => route.mode === 'icon' && items['view-icon-edit-visible'] !== 'no'
  },
  iconsZoneShow: {
    icon: 'caretdown',
    title: 'Afficher l\'icône agrandie',
    dataItem: 'view-icon-edit-visible',
    dataValue: 'yes',
    items: ['view-icon-edit-visible'],
    visible: ({route, items}) => route.mode === 'icon' && items['view-icon-edit-visible'] === 'no'
  },
  timelineClear: {icon: 'ban', title: 'Vider la liste des enregistrements', dataEvent: 'viewTimelineClear'},
  timelineRefresh: {icon: 'sync', title: 'Rafraîchir la liste des enregistrements', dataEvent: 'viewTimelineRefresh'},
  timelineFilter: {
    icon: 'filter',
    title: 'Filtrer la liste des enregistrements',
    content: 'view-text-filter',
    contentAttr: 'item="view-timeline-filter"'
  },
  eventClear: {icon: 'ban', title: 'Vider la liste des événements', dataEvent: 'viewEventClear'},
  eventRefresh: {icon: 'sync', title: 'Rafraîchir la liste des événements', dataEvent: 'viewEventRefresh'},
  eventFilter: {
    icon: 'filter',
    title: 'Filtrer la liste des événements',
    content: 'view-text-filter',
    contentAttr: 'item="view-event-filter"'
  },
  // items de configuration : les valeurs ou l'historique des changements (item 'view-config-static', 'yes' : valeurs)
  configClear: {
    icon: 'ban',
    title: 'Vider l\'historique des changements',
    dataEvent: 'viewConfigClear',
    items: ['view-config-static'],
    visible: ({items}) => items['view-config-static'] === 'no'
  },
  configRefresh: {icon: 'sync', title: 'Rafraîchir la liste', dataEvent: 'viewConfigRefresh'},
  configFilter: {icon: 'filter', title: 'Filtrer la liste', content: 'view-text-filter', contentAttr: 'item="view-config-filter"'},
  configHistory: {
    icon: 'axisx',
    title: 'Afficher l\'historique des changements',
    dataItem: 'view-config-static',
    dataValue: 'no',
    pinned: true,
    items: ['view-config-static'],
    visible: ({items}) => items['view-config-static'] !== 'no'
  },
  configValues: {
    icon: 'list',
    title: 'Afficher les valeurs des items',
    dataItem: 'view-config-static',
    dataValue: 'yes',
    pinned: true,
    items: ['view-config-static'],
    visible: ({items}) => items['view-config-static'] === 'no'
  },
  // MQTT : la liaison, l'aide, les abonnements, l'historique (item 'view-mqtt-static', 'yes' : valeurs) ; vider en historique
  mqttSettings: {icon: 'mqtt', title: 'Liaison avec le broker MQTT', content: 'view-mqtt-settings'},
  // l'aide : la fiche du plan de nommage des topics (item 'view-mqtt-help', réglé dans la liaison)
  mqttHelp: {
    icon: 'questioncircle',
    title: 'Plan de nommage des topics',
    dataPath: ({items}) => `#card/${items['view-mqtt-help'] ?? ''}`,
    items: ['view-mqtt-help'],
    disabled: ({items}) => (items['view-mqtt-help'] ?? '').trim() === ''
  },
  mqttSubscriptions: {icon: 'cog', title: 'Abonnements aux topics MQTT', content: 'view-mqtt-subscriptions'},
  mqttClear: {
    icon: 'ban',
    title: 'Vider l\'historique des messages',
    dataEvent: 'viewMqttClear',
    items: ['view-mqtt-static'],
    visible: ({items}) => items['view-mqtt-static'] === 'no'
  },
  mqttHistory: {
    icon: 'axisx',
    title: 'Afficher l\'historique des messages',
    dataItem: 'view-mqtt-static',
    dataValue: 'no',
    pinned: true,
    items: ['view-mqtt-static'],
    visible: ({items}) => items['view-mqtt-static'] !== 'no'
  },
  mqttValues: {
    icon: 'list',
    title: 'Afficher les valeurs des topics',
    dataItem: 'view-mqtt-static',
    dataValue: 'yes',
    pinned: true,
    items: ['view-mqtt-static'],
    visible: ({items}) => items['view-mqtt-static'] === 'no'
  },
  // la documentation générée (Ricochet) : les filtres de la liste, ceux de la brique de la route
  apidocFilter: {icon: 'filter', title: 'Filtrer la liste', content: 'view-apidoc-filters'},
  // les fiches : les colonnes affichées et les filtres de la liste, composants génériques de view-shared.mjs, pour la
  // brique courante
  cardsColumns: {icon: 'tablecol', title: 'Choisir les colonnes affichées', content: 'view-card-columns'},
  cardsFilter: {icon: 'filter', title: 'Filtrer les lignes de la liste', content: 'view-card-filters'},
  // le plan des plantations : les balcons montrés et la grille
  plansLayers: {icon: 'layercheck', title: 'Balcons et grille montrés', content: 'view-plans-layers'},
  // le plan d'un logement : les couches montrées, les dispositifs (le plan de la Domotique), l'envoi du fichier SVG dans
  // Google Drive
  plansBuildingLayers: {icon: 'tile', title: 'Couches montrées', content: 'view-plans-building-layers'},
  plansBuildingDevices: {icon: 'device', title: 'Dispositifs montrés et leurs détails', content: 'view-plans-building-devices'},
  // la liaison avec Home Assistant : le plan de la Domotique et la liste des dispositifs
  haSettings: {
    icon: 'homesignal',
    title: 'Liaison avec Home Assistant',
    content: 'com-home-assistant-settings',
    visible: ({route}) => HA_SETTINGS_SCOPES.includes(`${route?.universe}-${route?.brick}`)
  },
  plansUpload: {icon: 'fileupload', title: 'Envoyer le plan (un fichier SVG) dans Google Drive', dataEvent: 'plansUpload'},
  // la brique STL : la rotation, la caméra, le choix de l'objet
  stlRotate: {icon: 'rotate', title: 'Arrêter ou démarrer la rotation de l\'objet', dataEvent: 'stlRotate'},
  stlCamera: {icon: 'camcorder', title: 'Replacer la caméra comme au chargement de l\'objet', dataEvent: 'stlCamera'},
  stlFiles: {icon: 'filestl', title: 'Choisir l\'objet affiché', content: 'view-stl-files'},
  // les tâches : les listes montrées, le rechargement
  tasksLists: {icon: 'tasks', title: 'Listes de tâches montrées', content: 'view-tasks-lists'},
  tasksStats: {icon: 'chartbar', title: 'Indicateur des tâches terminées', content: 'view-tasks-stats'},
  tasksReload: {icon: 'sync', title: 'Relire les tâches dans Google Tasks', dataEvent: 'tasksReload'},
  // les valeurs des énumérés de la brique : renommer une valeur dans toutes les fiches
  cardsEnums: {icon: 'tags', title: 'Gérer les valeurs des énumérés (renommer une valeur dans toutes les fiches)', content: 'view-card-enums'},
  // la liste des liens d'une fiche (sous la fiche) : les mêmes panneaux, sur la table des liens
  linksAdd: {icon: 'plussquare', title: 'Ajouter un lien avec une autre fiche', dataEvent: 'linksAdd'},
  linksColumns: {icon: 'tablecol', title: 'Choisir les colonnes affichées', content: 'view-card-columns', contentAttr: 'lien'},
  linksFilter: {icon: 'filter', title: 'Filtrer les liens', content: 'view-card-filters', contentAttr: 'lien'},
  linksEnums: {icon: 'tags', title: 'Gérer les valeurs des énumérés des liens (communes à tous les liens)', content: 'view-card-enums', contentAttr: 'lien'},
  // la fiche d'une brique qui a des liens : cacher ou montrer la liste de ses liens
  cardsLinksHide: {
    icon: 'unlink',
    title: 'Cacher les liens de la fiche',
    dataItem: 'view-cards-$-links-visible',
    dataValue: 'no',
    items: ['view-cards-$-links-visible'],
    visible: ({route, items}) => inList(brickHasLink, route?.brick ?? '') && items['view-cards-$-links-visible'] !== 'no'
  },
  cardsLinksShow: {
    icon: 'link',
    title: 'Afficher les liens de la fiche',
    dataItem: 'view-cards-$-links-visible',
    dataValue: 'yes',
    items: ['view-cards-$-links-visible'],
    visible: ({route, items}) => inList(brickHasLink, route?.brick ?? '') && items['view-cards-$-links-visible'] === 'no'
  },
  // la fiche d'un dispositif : cacher ou montrer la vue de ses valeurs dans Home Assistant
  cardsHaHide: {
    icon: 'tachometerslash',
    title: 'Cacher les valeurs Home Assistant du dispositif',
    dataItem: 'view-cards-$-ha-visible',
    dataValue: 'no',
    items: ['view-cards-$-ha-visible'],
    visible: ({route, items}) => HA_DEVICE_SCOPES.includes(`${route?.universe}-${route?.brick}`) && items['view-cards-$-ha-visible'] !== 'no'
  },
  cardsHaShow: {
    icon: 'tachometer',
    title: 'Afficher les valeurs Home Assistant du dispositif',
    dataItem: 'view-cards-$-ha-visible',
    dataValue: 'yes',
    items: ['view-cards-$-ha-visible'],
    visible: ({route, items}) => HA_DEVICE_SCOPES.includes(`${route?.universe}-${route?.brick}`) && items['view-cards-$-ha-visible'] === 'no'
  },
  // la saisie d'une fiche : envoyer des fichiers dans son dossier Google Drive, ou des fichiers de Drive choisis dans le sélecteur de Google, copiés dans son dossier
  cardsPick: {icon: 'folderopen', title: 'Copier dans le dossier de la fiche des fichiers de Google Drive (sélecteur de Google)', dataEvent: 'cardsEditPick'},
  cardsUpload: {icon: 'cloudupload', title: 'Envoyer des fichiers dans le dossier de la fiche (images, pièces jointes)', dataEvent: 'cardsEditUpload'},
  // la fiche : copier son identifiant (pour un lien `#card/<id>` dans un autre texte)
  cardsCopyId: {
    icon: 'copy',
    title: 'Copier l\'identifiant de la fiche dans le presse-papier',
    dataPaste: ({route}) => route.terms[3] ?? '',
    dataEvent: 'cardsIdCopied'
  },
  // la fiche d'une brique de plusieurs univers : la déplacer vers un autre (nouvel identifiant)
  cardsMove: {
    icon: 'transfert',
    title: 'Déplacer la fiche vers un autre univers',
    dataEvent: 'cardsMove',
    visible: ({route}) => cardScopes.filter(scope => scope.endsWith(`-${route?.brick ?? ''}`)).length > 1
  },
  // la fiche : cacher ou montrer ses textes
  cardsTextsHide: {
    icon: 'caretup',
    title: 'Cacher les textes de la fiche',
    dataItem: 'view-cards-$-text-visible',
    dataValue: 'no',
    items: ['view-cards-$-text-visible'],
    visible: ({items}) => items['view-cards-$-text-visible'] !== 'no'
  },
  cardsTextsShow: {
    icon: 'caretdown',
    title: 'Afficher les textes de la fiche',
    dataItem: 'view-cards-$-text-visible',
    dataValue: 'yes',
    items: ['view-cards-$-text-visible'],
    visible: ({items}) => items['view-cards-$-text-visible'] === 'no'
  },
  ajaxClear: {icon: 'ban', title: 'Vider la liste des requêtes', dataEvent: 'viewAjaxClear'},
  ajaxRefresh: {icon: 'sync', title: 'Rafraîchir la liste des requêtes', dataEvent: 'viewAjaxRefresh'},
  ajaxFilter: {
    icon: 'filter',
    title: 'Filtrer la liste des requêtes',
    content: 'view-text-filter',
    contentAttr: 'item="view-ajax-filter"'
  },
  // météo : le lieu par l'adresse IP, la liste des stations (nouvel onglet), la clé d'accès au service, rafraîchir
  meteoHere: {icon: 'locationarrow', title: 'Position déduite de l\'adresse IP', dataEvent: 'viewMeteoHere'},
  meteoStations: {icon: 'globe', title: 'Liste des stations de mesure (aqicn.org)', dataUrl: 'https://aqicn.org/city/all/'},
  meteoKey: {icon: 'key', title: 'Clé d\'accès au service de qualité de l\'air', content: 'view-meteo-key'},
  meteoRefresh: {icon: 'sync', title: 'Rafraîchir les mesures', dataEvent: 'viewMeteoRefresh'},
  // takuzu : les actions sur la grille, selon le mode de la route ('takuzu' : la partie ; 'takuzu-edit' : la saisie de
  // l'énoncé). « Grille vide » ouvre la saisie (la taille se choisit dans un menu) ; « Reprendre », s'il y a une grille
  // sauvegardée (item 'game-takuzu-grid') ; « Modifier l'énoncé », sauf pour une grille générée (item
  // 'game-takuzu-generated', tenu à jour par le contrôleur de la partie)
  takuzuNew: {
    icon: 'borderall',
    title: 'Nouvelle grille vide, pour saisir un énoncé',
    content: 'game-takuzu-size',
    contentAttr: 'event="takuzuNew" path="#gam/tkz/table/edit" label="Grille vide"',
    visible: ({route}) => route.mode === 'takuzu'
  },
  takuzuGenerate: {
    icon: 'magic',
    title: 'Nouvelle grille générée au hasard',
    content: 'game-takuzu-size',
    contentAttr: 'event="takuzuGenerate" label="Grille générée"',
    visible: ({route}) => route.mode === 'takuzu'
  },
  takuzuSave: {icon: 'save', title: 'Sauvegarder la partie', dataEvent: 'takuzuSave', visible: ({route}) => route.mode === 'takuzu'},
  takuzuLoad: {
    icon: 'database',
    title: 'Reprendre la partie sauvegardée',
    dataEvent: 'takuzuLoad',
    items: ['game-takuzu-grid'],
    visible: ({route, items}) => route.mode === 'takuzu' && (items['game-takuzu-grid'] ?? '') !== ''
  },
  takuzuCopy: {icon: 'copy', title: 'Copier l\'énoncé dans le presse-papiers', dataEvent: 'takuzuCopy'},
  takuzuPaste: {icon: 'paste', title: 'Coller un énoncé du presse-papiers', dataEvent: 'takuzuPaste'},
  takuzuEdit: {
    icon: 'pen',
    title: 'Modifier l\'énoncé',
    dataPath: '#gam/tkz/table/edit',
    items: ['game-takuzu-generated'],
    visible: ({route, items}) => route.mode === 'takuzu' && items['game-takuzu-generated'] !== 'yes'
  },
  // sudoku : les actions sur la grille, selon le mode de la route ('sudoku' : la partie ; 'sudoku-edit' : la saisie de
  // l'énoncé). « Grille générée » : le niveau dans un menu ; « Grille vide » ouvre la saisie ; « Reprendre », s'il y a
  // une grille sauvegardée (item 'game-sudoku-saved') ; « Modifier l'énoncé », sauf pour une grille générée (item
  // 'game-sudoku-generated', tenu à jour par le contrôleur de la partie)
  sudokuGenerate: {
    icon: 'magic',
    title: 'Nouvelle grille générée au hasard',
    content: 'game-sudoku-level',
    visible: ({route}) => route.mode === 'sudoku'
  },
  sudokuBlank: {
    icon: 'borderall',
    title: 'Nouvelle grille vide, pour saisir un énoncé',
    dataEvent: 'sudokuBlank',
    dataPath: '#gam/sdk/table/edit',
    visible: ({route}) => route.mode === 'sudoku'
  },
  sudokuSave: {icon: 'save', title: 'Sauvegarder la partie', dataEvent: 'sudokuSave', visible: ({route}) => route.mode === 'sudoku'},
  sudokuLoad: {
    icon: 'database',
    title: 'Reprendre la partie sauvegardée',
    dataEvent: 'sudokuLoad',
    items: ['game-sudoku-saved'],
    visible: ({route, items}) => route.mode === 'sudoku' && (items['game-sudoku-saved'] ?? '') !== ''
  },
  sudokuCopy: {icon: 'copy', title: 'Copier l\'énoncé dans le presse-papiers', dataEvent: 'sudokuCopy'},
  sudokuPaste: {icon: 'paste', title: 'Coller un énoncé du presse-papiers', dataEvent: 'sudokuPaste'},
  sudokuEdit: {
    icon: 'pen',
    title: 'Modifier l\'énoncé',
    dataPath: '#gam/sdk/table/edit',
    items: ['game-sudoku-generated'],
    visible: ({route, items}) => route.mode === 'sudoku' && items['game-sudoku-generated'] !== 'yes'
  },
  // démineur : les réglages (niveau, taille et bombes du niveau personnalisé), dans un menu
  minesSettings: {icon: 'cog', title: 'Réglages : le niveau, la taille et les bombes', content: 'game-mines-settings'},
  // puzzle : les réglages (niveau, lignes, colonnes et images du niveau personnalisé), dans un menu
  // mastermind : une nouvelle partie ; les réglages (colonnes, couleurs, doubles) de la prochaine partie, dans un menu
  mastermindNew: {icon: 'redo', title: 'Nouvelle partie', dataEvent: 'mastermindNew'},
  mastermindSettings: {icon: 'cog', title: 'Réglages de la prochaine partie : colonnes, couleurs, doubles', content: 'game-mastermind-settings'},
  puzzleSettings: {icon: 'cog', title: 'Réglages : le niveau, la taille et les images', content: 'game-puzzle-settings'},
  // statistiques des jeux : la période, dans un menu
  gameStatsSettings: {icon: 'cog', title: 'Réglages : la période des statistiques', content: 'game-stats-settings'},
  // aliens : le son, un bouton à deux états (item 'game-aliens-volume' : 'yes' par défaut, ou 'no')
  aliensSoundOff: {
    icon: 'volume',
    title: 'Couper le son',
    dataItem: 'game-aliens-volume',
    dataValue: 'no',
    items: ['game-aliens-volume'],
    visible: ({items}) => items['game-aliens-volume'] !== 'no'
  },
  aliensSoundOn: {
    icon: 'volumeslash',
    title: 'Remettre le son',
    dataItem: 'game-aliens-volume',
    dataValue: 'yes',
    items: ['game-aliens-volume'],
    visible: ({items}) => items['game-aliens-volume'] === 'no'
  },
  // casse-brique : la triche (K et L au clavier ; la partie est notée « trichée ») et les bruitages (item
  // 'game-breakout-volume' : 'yes' par défaut, ou 'no')
  breakoutCheatLife: {icon: 'heart', title: 'Triche : une vie de plus (K)', dataEvent: 'breakoutCheatLife'},
  breakoutCheatLevel: {icon: 'levelup', title: 'Triche : le tableau suivant (L)', dataEvent: 'breakoutCheatLevel'},
  breakoutSoundOff: {
    icon: 'volume',
    title: 'Couper le son',
    dataItem: 'game-breakout-volume',
    dataValue: 'no',
    items: ['game-breakout-volume'],
    visible: ({items}) => items['game-breakout-volume'] !== 'no'
  },
  breakoutSoundOn: {
    icon: 'volumeslash',
    title: 'Remettre le son',
    dataItem: 'game-breakout-volume',
    dataValue: 'yes',
    items: ['game-breakout-volume'],
    visible: ({items}) => items['game-breakout-volume'] === 'no'
  },
  // asteroids : les bruitages, un bouton à deux états (item 'game-asteroids-volume' : 'yes' par défaut, ou 'no')
  asteroidsSoundOff: {
    icon: 'volume',
    title: 'Couper le son',
    dataItem: 'game-asteroids-volume',
    dataValue: 'no',
    items: ['game-asteroids-volume'],
    visible: ({items}) => items['game-asteroids-volume'] !== 'no'
  },
  asteroidsSoundOn: {
    icon: 'volumeslash',
    title: 'Remettre le son',
    dataItem: 'game-asteroids-volume',
    dataValue: 'yes',
    items: ['game-asteroids-volume'],
    visible: ({items}) => items['game-asteroids-volume'] === 'no'
  },
  // space invaders : la musique et les bruitages, deux boutons à deux états (items 'game-invaders-ambiance' et
  // 'game-invaders-volume' : 'yes' par défaut, ou 'no')
  invadersMusicOff: {
    icon: 'music',
    title: 'Couper la musique',
    dataItem: 'game-invaders-ambiance',
    dataValue: 'no',
    items: ['game-invaders-ambiance'],
    visible: ({items}) => items['game-invaders-ambiance'] !== 'no'
  },
  invadersMusicOn: {
    icon: 'musicslash',
    title: 'Remettre la musique',
    dataItem: 'game-invaders-ambiance',
    dataValue: 'yes',
    items: ['game-invaders-ambiance'],
    visible: ({items}) => items['game-invaders-ambiance'] === 'no'
  },
  invadersSoundOff: {
    icon: 'volume',
    title: 'Couper les bruitages',
    dataItem: 'game-invaders-volume',
    dataValue: 'no',
    items: ['game-invaders-volume'],
    visible: ({items}) => items['game-invaders-volume'] !== 'no'
  },
  invadersSoundOn: {
    icon: 'volumeslash',
    title: 'Remettre les bruitages',
    dataItem: 'game-invaders-volume',
    dataValue: 'yes',
    items: ['game-invaders-volume'],
    visible: ({items}) => items['game-invaders-volume'] === 'no'
  },
  // les jeux : l'aide de la vue affichée, qui écoute l'événement 'gameHelp' et déclare elle-même la touche F1 ; placée en
  // dernier, elle reste visible sur téléphone
  // fractales : l'export de l'image (PNG, ou SVG pour les tracés)
  fractalsExport: {icon: 'download', title: 'Exporter l\'image (PNG, ou SVG pour les tracés)', dataEvent: 'fractalsExport'},
  gameHelp: {icon: 'questioncircle', title: 'Aide (F1)', dataEvent: 'gameHelp', pinned: true}
}

// l'identifiant client OAuth du projet Google Cloud « SweetHome » (application Web) : public par nature, il est
// envoyé à chaque navigateur ; ce n'est pas un secret (il n'y a pas de secret client dans un navigateur)
export const GOOGLE_CLIENT_ID = '992009675220-uat8uf5ph91rdkcqu0cl9v0jkl2cakod.apps.googleusercontent.com'

// les expressions régulières de validation
// Note : en JavaScript, les entiers vont jusqu'à 2*53-1 (9007199254740991)
export const validationPattern = {
  align: /^(baseline|top|middle|bottom|text-top|text-bottom)$/,
  brick: /^[a-z]{3}$/,
  cardref: /^[a-z]{6}([a-z]{3})?$|[1-9][0-9]{0,15}|[a-z]{3}_[_a-z0-9]*/,
  cible: /^(|[0-9]{1,9})$/,
  color: /^(|[0-9A-Fa-f]{6})$/,
  config: /^[a-z]{3}-[a-z]{3}(|-group|-link)$/,
  configSignal: /^config-[-a-z0-9_]*-changed$/,
  coord: /^(|-?(90(\.0{1,7})|[1-8]?[0-9](\.[0-9]{1,7})?),\s?-?(180(\.0{1,7})|1[0-7][0-9](\.[0-9]{1,7})|[1-9]?[0-9](\.[0-9]{1,7})))$/,
  cssvar: /^(|--.+)$/,
  cycle: /^[0-9]*(,[0-9]*)*$/,
  date: /^[0-3][0-9]\/[0-1][0-9]\/[0-9]{4}$/,
  dateorempty: /^(|[0-3][0-9]\/[0-1][0-9]\/[0-9]{4})$/,
  enum: /^(|[^|]{1,32}(\|[^|]{1,32})*)$/,
  eventName: /^[a-z][a-zA-Z0-9.]*$/,
  configEventName: /^config[A-Z][a-zA-Z]*Changed$/,
  field: /^[a-z]{3}_[_a-z0-9]*$/,
  filename: /^[-a-z0-9_./]*$/,
  float: /^[+-]?((\d+\.?\d*)|(\.\d+))$/,
  icon: /^[a-z]*(_[a-z]*)?$/,
  integer: /^(0|-?[1-9][0-9]{0,15})$/,
  integerPingRate: /^(0|5|[1-9][0-9]{0,15}(0|5))$/,
  integerPositive: /^[1-9][0-9]{0,15}$/,
  integerPositiveAndZero: /^(0|[1-9][0-9]{0,15})$/,
  ip: /^(|(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?))$/,
  isbn: /^(97[7-9])?[0-9]{10}$/,
  // un ISBN saisi : ISBN-10 (le dernier caractère peut être X), ISBN-13 (978, 979), pseudo-ISBN 977 ; tirets et espaces
  // permis (retirés à l'enregistrement)
  isbnTyped: /^[\s-]*(?:(?:[0-9][\s-]*){9}[0-9Xx]|9[\s-]*7[\s-]*[7-9](?:[\s-]*[0-9]){10})[\s-]*$/,
  item: /^[-a-z0-9_]+$/,
  label: /^.+$/,
  latlon: /^((-?|\+?)?\d+(\.\d+)?)$/,
  lsystemrule: /^[^=]\s*=\s*([^= ]+)$/,
  // une adresse MAC (6 paires) ou IEEE d'un dispositif Zigbee (8 paires, ou 0x et 16 chiffres comme dans Home Assistant)
  mac: /^(|([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}|([0-9A-Fa-f]{2}[:-]){7}[0-9A-Fa-f]{2}|0x[0-9A-Fa-f]{16})$/,
  map: /^(|[0-9]{1,9},(\s?)[0-9]{1,9})$/,
  // l'étiquette d'une fiche : ni / ni \ ni # ni ? ni % (elle peut aller dans une adresse : #pot/pli/<étiquette>)
  cardLabel: /^[^/\\#?%]+$/,
  mqttTopic: /^[-a-z0-9./]*$/,
  path: /^#[-a-z0-9,/]*[a-z0-9]$/,
  polyline: /^[+-]?((\d+\.?\d*)|(\.\d+))\s+[+-]?((\d+\.?\d*)|(\.\d+))(\s+[+-]?((\d+\.?\d*)|(\.\d+))\s+[+-]?((\d+\.?\d*)|(\.\d+)))*$/,
  profil: /\((ENFJ|ENFP|ENTJ|ENTP|ESFJ|ESFP|ESTJ|ESTP|INFJ|INFP|INTJ|INTP|ISFJ|ISFP|ISTJ|ISTP)\)/,
  rank: /^[1-9][0-9]{0,8}$/,
  shortDate: /^[0-9]{8}$/,
  search: /^.{3,}/,
  string: /^.*$/,
  subscriptionId: /^[a-zA-Z]+_[1-9][0-9]*$/,
  tag: /^(|div|span)$/,
  target: /^(rom(-[0-9]+){1,3}(tom|chp|scn|chr|not|loc|obj|spt|evt|rad)(|grp|lnk)|[a-z]{6}([a-z]{3})?)$/,
  title: /^.*$/,
  topic: /^.*$/,
  univers: /^(|[a-z]{3})$/,
  url: /^(|(ftp|http|https):\/\/(\w+:{0,1}\w*@)?(\S+)(:[0-9]+)?(\/|\/([\w#!:.?+=&%@!\-/]))?)$/i,
  year: /^([1-9][0-9]{0,3})$/,
  zeroun: /^(0|1)$/
}
