/* global GPUBufferUsage, GPUShaderStage */
import {WComponent, WController, css, keyboard, markdownToHtml} from 'ricochet/ricochet.mjs'
import {random, formatNumber, toInteger} from 'ricochet/ricochet-utils.mjs'
import '/components/view-components/view-shared.mjs'

// Créatures (brique 'crt', mode 'creatures') : une vie artificielle, EN CHANTIER. Seuls sont faits les données
// partagées entre le processeur et le GPU, l'affichage (processeur ou WebGPU) d'une population tirée au hasard et le
// sol (terreau, humus) ; la simulation elle-même (énergie, déplacements, cerveau, reproduction) reste à écrire.
// Le code d'origine est conservé tel quel ; seule l'interface a été portée sur Ricochet :
// 1. les constantes ;
// 2. le génome (à écrire), les données partagées, le GPU, l'affichage (creaturesDrawer) ;
// 3. le contrôleur (simuCreaturesController) : les réglages lus dans les items, la population, le sol ;
// 4. la vue (<simu-creatures>) : l'image (<simu-creatures-board>) et, à sa droite, le panneau
//    (<simu-creatures-panel>), qui ne parle qu'à travers les items et les événements ; l'aide.

// ////////////////////////////////////////////
// 1. Les constantes
// ////////////////////////////////////////////

const CREATURES_MIN_WIDTH = 64 // multiples de 8
const CREATURES_MAX_WIDTH = 1000 // multiples de 8
const CREATURES_MIN_HEIGHT = 64 // multiples de 8
const CREATURES_MAX_HEIGHT = 600 // multiples de 8
const CREATURES_MIN_POPULATION = 1
const CREATURES_MAX_POPULATION = 1000

// largeur / hauteur des créatures lors de leur affichage
const CREATURES_DISPLAY_SIZE = 12 // 12

const CREATURES_CELLS_SIZE = 8
const CREATURES_CELLS_SIZE_SQUARED = CREATURES_CELLS_SIZE * CREATURES_CELLS_SIZE
const CREATURES_MAX_CELLS_WIDTH = CREATURES_MAX_WIDTH / CREATURES_CELLS_SIZE
const CREATURES_MAX_CELLS_HEIGHT = CREATURES_MAX_HEIGHT / CREATURES_CELLS_SIZE
const CREATURES_MAX_CELLS = CREATURES_MAX_CELLS_WIDTH * CREATURES_MAX_CELLS_HEIGHT // 9375
const CREATURES_MAX_TERREAU = 10 // strictement inférieur à 256
const CREATURES_MAX_HUMUS = 10 // strictement inférieur à 256
const CREATURES_MAX_PHEROMONE = 100 // strictement inférieur à 256
const CREATURES_DELETE_PHEROMONE = 8 // inférieur à CREATURES_MAX_PHEROMONE

const CREATURES_ALIVE_EMPTY = 0x0
const CREATURES_ALIVE_ALIVE = 0x1
const CREATURES_ALIVE_DEAD = 0x2

const CREATURES_FOOD_SUN = 0x1
const CREATURES_FOOD_TERREAU = 0x2
const CREATURES_FOOD_HUMUS = 0x4
const CREATURES_FOOD_PLANT = 0x8
const CREATURES_FOOD_CREATURES = 0x10
const CREATURES_FOOD_ALL = 0x1f

const CREATURES_TYPE_ALGUE = 0x1
const CREATURES_TYPE_CHAMP = 0x2
const CREATURES_TYPE_PLANT = 0x4
const CREATURES_TYPE_DETRI = 0x8
const CREATURES_TYPE_HERBI = 0x10
const CREATURES_TYPE_CARNI = 0x20

const CREATURES_GENOME_MAX_NEURONS = 6
const CREATURES_GENOME_MAX_LINKS = 40

// ///////////
// COULEURS //
// ///////////

const CREATURES_COLOR_BACKGROUND_CPU = '#292524' // gris chaud foncé
const CREATURES_COLOR_BACKGROUND_GPU = {r: 0, g: 0, b: 0, a: 1}

const COLORS_64_CPU = [
  '#cccccc', '#cccc99', '#cccc66', '#cccc33', '#99cccc', '#99cc99', '#99cc66', '#99cc33',
  '#cc99cc', '#cc9999', '#cc9966', '#cc9933', '#9999cc', '#999999', '#999966', '#999933',
  '#cc66cc', '#cc6699', '#cc6666', '#cc6633', '#9966cc', '#996699', '#996666', '#996633',
  '#cc33cc', '#cc3399', '#cc3366', '#cc3333', '#9933cc', '#993399', '#993366', '#993333',
  '#66cccc', '#66cc99', '#66cc66', '#66cc33', '#33cccc', '#33cc99', '#33cc66', '#33cc33',
  '#6699cc', '#669999', '#669966', '#669933', '#3399cc', '#339999', '#339966', '#339933',
  '#6666cc', '#666699', '#666666', '#666633', '#3366cc', '#336699', '#336666', '#336633',
  '#6633cc', '#663399', '#663366', '#663333', '#3333cc', '#333399', '#333366', '#333333'
]

// /////////////
// STRUCTURES //
// /////////////

// configFloat
const CREATURES_OFFSET_WIDTH = 0
const CREATURES_OFFSET_HEIGHT = CREATURES_OFFSET_WIDTH + 1
const CREATURES_OFFSET_POPULATION = CREATURES_OFFSET_HEIGHT + 1
const CREATURES_STRUCT_CONFIG = CREATURES_OFFSET_POPULATION + 1

// creaturesFloat
const CREATURES_OFFSET_STATUS = 0
const CREATURES_OFFSET_SHAPE = CREATURES_OFFSET_STATUS + 1
const CREATURES_OFFSET_X = CREATURES_OFFSET_SHAPE + 1
const CREATURES_OFFSET_Y = CREATURES_OFFSET_X + 1
const CREATURES_STRUCT_CREATURE = CREATURES_OFFSET_Y + 1

// genomeFloat
const CREATURES_OFFSET_XXX = 0
const CREATURES_OFFSET_YYY = CREATURES_OFFSET_XXX + 1
const CREATURES_STRUCT_GENOME = CREATURES_OFFSET_YYY + 1

let CreaturesFPS = 0
const creaturesTimeDraw = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]

// https://dev.to/n8python/attempting-and-sort-of-succeeding-to-implement-neat-in-javascript-2ea6


const CREATURES_INFO_OPTIONS = [{
  item: 'Créatures',
  value: 'creature'
}, {
  item: 'Terreau',
  value: 'terreau'
}, {
  item: 'Humus',
  value: 'humus'
}]

const CREATURES_DISPLAY_OPTIONS = [{
  item: 'CPU',
  value: 'cpu'
}, {
  item: 'GPU',
  value: 'gpu'
}]

const CREATURES_TYPE_OPTIONS = [{
  item: 'Algues',
  value: CREATURES_TYPE_ALGUE
}, {
  item: 'Champignons',
  value: CREATURES_TYPE_ALGUE | CREATURES_TYPE_CHAMP
}, {
  item: 'Plantes',
  value: CREATURES_TYPE_ALGUE | CREATURES_TYPE_CHAMP | CREATURES_TYPE_PLANT
}, {
  item: 'Herbivores',
  value: CREATURES_TYPE_ALGUE | CREATURES_TYPE_CHAMP | CREATURES_TYPE_PLANT | CREATURES_TYPE_HERBI
}, {
  item: 'Détritivores',
  value: CREATURES_TYPE_ALGUE | CREATURES_TYPE_CHAMP | CREATURES_TYPE_PLANT | CREATURES_TYPE_HERBI | CREATURES_TYPE_DETRI
}, {
  item: 'Carnivores',
  value: CREATURES_TYPE_ALGUE | CREATURES_TYPE_CHAMP | CREATURES_TYPE_PLANT | CREATURES_TYPE_HERBI | CREATURES_TYPE_DETRI | CREATURES_TYPE_CARNI
}]

const CREATURES_GROUND_OPTIONS = [{
  item: 'Stérile (0-0)',
  value: '0-0'
}, {
  item: 'Très pauvre (10-0)',
  value: '10-0'
}, {
  item: 'Pauvre (20-10)',
  value: '20-10'
}, {
  item: 'Équilibré (30-20)',
  value: '30-20'
}, {
  item: 'Fertile (40-30)',
  value: '40-30'
}, {
  item: 'Très fertile (50-40)',
  value: '50-40'
}, {
  item: 'Riche (60-50)',
  value: '60-50'
}, {
  item: 'Très riche (70-60)',
  value: '70-60'
}, {
  item: 'Saturé (80-70)',
  value: '80-70'
}]


// ////////////////////////////////////////////
// 2. Le génome, les données, le GPU, l'affichage
// ////////////////////////////////////////////

// Component : GameCreaturesGenome
// ///////////////////////////////
//
// Fonction
//   Gère le génome des créatures du jeu 'Créatures", une simulation de vie artificielle.<br>
//   <br>
//   Le génome permet de déterminer les caractéristiques physiques de la créature, qui lui
//     permettent d'interagir avec son environnement (capteur, ationneur, nourriture, reproduction)
//     ainsi que les poids des neurones constituant son cerveau.<br>
//   Les caractéristiques physiques sont définies par deux entiers de 32 bits tandis que les
//     poids des neurones sont définis par XXX nombres réels de 32 bits.
//   <br>
//   **Input / Output / Energie**<br>
//   La description d'une créature peut être entièrement effectuée en listant ses entrées et ses
//     sorties.<br>
//   Les 'inputs' permettent à la créature de percevoir le monde qui l'entoure :<br>
//   * la luminosité (cycle circadien)<br>
//   * son âge : 0 lorsqu'elle nait et 1 lorsqu'elle a atteint sa durée de vie maximale (ce qui
//     ne la fait pas mourir pour autant, mais le chiffre plafonne à 1).<br>
//   * sassiété : 0 quand elle n'a plus d'énergie (techniquement, elle est morte) à 1 lorsque ses
//     réserves sont au maximum possible du fait de sa morphologie.<br>
//   Les 'outputs' permettent à la créature de se nourrir, de se déplacer et de se reproduire :
//   * photosynthèse : l'énergie interne augmente en fonction de la luminosité (cycle circadien).
//     La valeur est à interpréter comme la proportion d'énergie récupérée par rapport à l'énergie
//     maximale récupérable, dépendant de la morphologie.<br>
//   * broutage : des créatures immobiles (algues, champignons, plantes) sont consommées
//     et 90% de leur énergie interne est transférée à l'herbivore. Les 10% restant sont transformé
//     en terreau. La valeur est à interpréter comme
//     la proportion d'énergie récupérée par rapport à l'énergie récupérable, dépendant de la morphologie.<br>
//   * prédation : de créatures mobiles (herbivores, carnivores, détritivores) sont consommées
//     et 90% de leur énergie est transférée au prédateur. Les 10% restant sont transformés en humus.
//     La valeur est à interpréter comme la proportion d'énergie récupérée par rapport à l'énergie
//     maximale récupérable, dépendant de la morphologie.<br>
//   * déplacement horizontal : 0 pour 100% de sa vitesse maximale à gauche et 1 pour 100%
//     de sa vitesse maximale à droite. La vitesse maximale dépend de sa morphologie.<br>
//   * déplacement vertical : 0 pour 100% de sa vitesse maximale en bas et 1 pour 100%
//     de sa vitesse maximale en ggaut. La vitesse maximale dépend de sa morphologie.<br>
//   * reproduction : la reproduction consomme de l'énergie et produit une ou plusieurs nouvelles créatures.
//     Les nouvelles créatures partagent le génotype de la créature qui se reproduit et le génotype
//     d'une autre créature de la même espèce.<br>
//   <br>
//   **Caractéristiques physiques**<br>
//   Le premier entier de 32 bits du génome correspond à la présence ou non d'organes
//     dans la créatures :<br>
//   *  'bit 0' : feuilles (permettant la photosynthèse)<br>
//   *  'bit ?' : muscles (permettant le déplacement)<br>
//   *  'bit ?' : nez (permettant l'odorat qui détecte le terreau et l'humus)<br>
//   *  'bit ?' : oeil (permettant la vision)<br>
//   <br>
//   **Réseau de neurones**<br>
//   On utilise une méthode proche de NEAT, avec des tailles de tableaux fixes pour pouvoir
//     paralléliser les traitements.<br>
//   Il y a un maximum de CREATURES_GENOME_MAX_NEURONS neurones. Un neurone est
//     décrit par un entier non signé de 32 bites :<br>
//   * bits '0-1' : '0' inutilisé, '1' entrée, '2' sortie, '3' caché<br>
//   * bits '4-15' : code correspondant à l'entrée ou à la sortie (inutilisé pour caché)<br>
//   * bits '16-31' : indentifiant du neurone, utilisé dans les connexions<br>
//   __Note__ : dans le phénotype, un nombre réel de 32 bits contient la valeur
//     du neurone pendant le calcul. Faut-il l'ajouter au génome ?<br>
//   Il y a CREATURES_GENOME_MAX_LINKS connexions entre les neurones. Chaque connexion
//     est décrite par la structure suivante :<br>
//   * bits '0-15' d'un premier entier non signé de 32 bits : identifiant du neurone d'entrée<br>
//   * bits '16-31' d'un premier entier non signé de 32 bits : identifiant du neurone de sortie<br>
//   * bits '0-1' d'un deuxième entier non signé de 32 bits : '0' ou '2' inutilisé, '1' disabled, '3' enabled<br>
//   * bits '16-31' d'un deuxième entier non signé de 32 bits : indice d'innovation<br>
//   * nombre réel de 32 bits : poids de la connexion<br>
//   ** Taille du génome**
//   La taille du génome d'une créature est donc de :
//   * ?? octets : description physique
//   * CREATURES_GENOME_MAX_NEURONS * 4 octets : liste des neurones
//   * CREATURES_GENOME_MAX_LINKS * 12 octets : liste des connexions
//   <br>
//   **Mutation**<br>
//   <br>
//   **Reproduction sexuée**<br>
//
// Heritage : Class
//
// Props
//   * Aucune
//
// Items
//   * Aucun
//
// Signals
//   * 'simuCreaturesNew' (E)
//
// Classes
//   * Aucune
//

class GameCreaturesGenome {
  constructor () {
    this.width = 512
    this.height = 512
  }
}
const gameCreaturesGenome = new GameCreaturesGenome()

// Component : GameCreaturesData
// /////////////////////////////
//
// Fonction
//   Cette classe implémente les informations qui sont partagées entre le CPU et le GPU. Ces informations :<br>
//   * sont créées dans le CPU sous forme de tableaux typés.<br>
//   * sont accessibles par l'intermédiaire de setters et de getters.<br>
//   * disposent d'un équivalent dans le GPU sous forme de 'storage' ou 'uniform'.<br>
//   * sont copiables dans le GPU par l'intermédiaire d'une méthode (creaturesData.update) qui doit être appelée
//     avant chaque itération de calcul () ou d'affichage (creaturesGpuRenderCreature.render).
//     La copie est optimisée et seuls les tableaux ayant été modifiés sont copiés dans le GPU.<br>
//   __Note__ : cette classe n'est pas responsable de la copie des tableaux depuis le GPU. Cette
//     option est en cours d'analyse.<br>
//   <br>
//   **Initialisation**<br>
//   Lors de l'initialisation de l'instance (singleton) de cette classe, les tableaux sont créés
//     côté CPU et les getters/setters sont actifs. Par contre, aucune opération coté GPU ne
//     peut être effectuée.<br>
//   Ce n'est qu'après initialisation du GPU et récupération du 'GPUdevice', que la méthode
//     'initDevice' de cette classe est appelée en lui passant le device GPU. Elle va alors créer
//     les buffers côté GPU, sans pour autant y copier les informations. Cependant, tous les
//     tableaux sont marqués comme étant à copier dans le GPU, ce qui sera effectué lors de
//     l'appel de la méthode 'update'.<br>
//   __Note__ : les tableaux typés ne sont pas dimmensionnés en fonction de la configuration
//     courante, mais en fonction des valeurs maximum possibles.<br>
//     Cela permet de ne rien re-créer lors des modifications des paramètres de configuration.<br>
//   <br>
//   **Synchronisation des modifications**<br>
//   Lorsque des calculs sont effectués en boucle par le GPU, avant l'exécution d'un shader par
//     le GPU, le composant 'CreaturesGpu' appelle la méthode 'update' du singleton 'creaturesData'.<br>
//   Les modifications des données peuvent ainsi être effectuées de façon asynchrone côté CPU,
//     tout en étant synchrones côté GPU.<br>
//   Si l'on veut effectuer plusieurs modidications qui sont corrélées et doivent, par
//     conséquent être copiées dans le GPU en une seule fois, il ajouter '1' dans
//     'creaturesData.locked', effectuer les modifications qui restent locales au CPU, puis
//     soustraire '1' dans 'creaturesData.locked'. Les modifications seront reportées dans le
//     GPU lors du prochain appel de 'creaturesData.update', à condition que 'creaturesData.locked'
//     soit égale à '0'.<br>
//   <br>
//   **Tableau de la configuration (configUniform)**<br>
//   Les paramètres de l'application sont passés au GPU par l'intermédiaire d'un tableau
//     de nombres réels 32 bits (configFloat), également accessible avec
//     un tableau d'entiers 32 bits (configInteger).<br>
//   La structure de ce tableau est la suivante :<br>
//   * const width = this.configInteger[0] : largeur de la zone de simulation<br>
//   * const height = this.configInteger[1] : hauteur de la zone de simulation<br>
//   * const population = this.configInteger[2] : nombre de créatures<br>
//   Côté GPU, l'uniform 'configUniform' est en lecture seule.<br>
//   Les fonctions permettant l'accès aux données sont 'getWidth', 'setWidth',
//     'getHeight', 'setHeight', 'getPopulation', 'setPopulation'.<br>
//   <br>
//   **Phénotype des créatures (creaturesStorage)**<br>
//   Ce tableau défini l'aspect physique des créatures. Il est le tableau qui rassemble toutes les
//     informations sur une créature, hormis son génotype et son réseau de neurones.<br>
//   Il est défini en tant que tableau de nombres réels 32 bits (creaturesFloat), également accessible avec
//     un tableau d'entiers 32 bits (creaturesInteger).<br>
//   * 'status' : le premier élément est un entier de 32 bits décomposé en quatre octets :<br>
//   - 'alive' / CREATURES_ALIVE_... : indique si l'item dans le tableau est vide, s'il correspond à une
//     créature vivante ou un créature morte.<br>
//   - 'food' / CREATURES_FOOD_... : déduit de son phénotype, indique quels sont les organes
//     dont la créature dispose pour manger (exprimés en usage).<br>
//   - 'device' / CREATURES_DEVICE_... : déduit de son phénotype, indique quels sont les organes
//     dont la créature dispose pour percevoir son environnement et pour agir dans son environnement.<br>
//   - 'type' / CREATURES_TYPE_... : Type de la créature, déduit de ses organes ('food' et 'device').<br>
//   * 'shape' : le deuxième élément est un entier de 32 bits indiquant la position des quatre triangles
//     constituant la forme de la créature ainsi que la couleur de chacun de ces triangles (forme et couleurs
//     sont déduites de son génotype, soit directement, soit par l'intermédiaire de son cerveau, de ses
//     capteurs et de sesactionneurs).<br>
//   * 'x' : le troisième élément est un nombre réel de 32 bits contenant l'abscisse de la position de la particule.<br>
//   * 'y' : le quatrième élément est un nombre réel de 32 bits contenant l'ordonnée de la position de la particule.<br>
//   Côté GPU, le storage 'creaturesStorage' est en lecture/écriture.<br>
//   Les fonctions permettant l'accès aux données sont 'getAlive', 'setAlive', 'getFood', 'setFood',
//     'getType', 'setType', 'getShape', 'setShape', 'getPosition, 'setPosition'.<br>
//   <br>
//   **Forme et couleur des créatures**<br>
//   La forme et la couleur d'affichage des créatures dépendent uniquement de son génotype.<br>
//   Chaque créature est affichée sous la forme de 4 triangles équilatéraux. Chaque triangle a sa propre
//     couleur (64 valeurs possibles, codées sur 6 bits, donc 24 bits pour coder les quatre couleurs).<br>
//   La disposition des triangles est définie par un code variant de 0 à 63 (donc défini sur 6 bits).<br>
//   Le codage de cet entier non signé et son interpréation lors de l'affichage sont décrits dans cette
//     [[#card/4404||page]].<br>
//   La forme et de la couleur d'une créature est figé lors de sa naissance, puisqu'elles ne dépendent
//     que du génotype. C'est la méthode '_computeShape' qui est chargée de ce calcul. Elle est donc appelée
//     automatiquement lors du stockage d'un nouveau génotype.<br>
//   <br>
//   **Génotype des créatures (genomeStorage)**<br>
//   Ce tableau contient le génome des créatures. C'est lui qui est transmis d'une génération à l'autre
//     et qui subit des mutations. Il est principalement géré par la classe 'GameCreaturesGenome' où se
//     trouvent toutes les informations concernant la façon dont le génome est encodé.<br>
//   Il est défini en tant que de nombres réels 32 bits (genomeFloat), également accessible avec
//     un tableau d'entiers 32 bits (genomeInteger).<br>
//   Côté GPU, le storage 'genomeStorage' est en lecture/écriture.<br>
//   Les fonctions permettant l'accès aux données sont '_getGenome', '_setGenome', '_getWeigths', '_getOrgans'.<br>
//   <br>
//   **Cerveau des créatures**<br>
//   Le cerveau des créatures est constitué de trois couches de 6 neurones :<br>
//   * la première couche est reliée aux senseurs dont la créature est équipées. Chaque créature possède donc 6 senseurs
//     parmi tous les senseurs disponibles.<br>
//   * chacun des six neurons de la deuxième couche est relié aux six sorties de la première couche.<br>
//   * chacun des six neurons de la troisième couche est relié aux six sorties de la deuxième couche. Les
//     sorties de ces neurones sont relié à 6 actionneurs parmi les actionneurs disponibles.<br>
//   <br>
//   **Senseurs des créatures**<br>
//   * PHAX : intensité de la phéromone A selon l'axe X<br>
//   * PHAY : intensité de la phéromone A selon l'axe Y<br>
//   * PHBX : intensité de la phéromone B selon l'axe X<br>
//   * PHBY : intensité de la phéromone B selon l'axe Y<br>
//   <br>
//   **Actionneurs des créatures**<br>
//   * PHA : dépose une dose de phéromone A dans la case occupée avant tout mouvement(< 0 pas de dépôt, > 0 dépot d'une
//     quantié de phéromone égale à la sortie du neurone multiplié par 10 et arrondi à l'entier le plus proche.<br>
//   * PHB : dépose une dose de phéromone B dans la case occupée avant tout mouvement(< 0 pas de dépôt, > 0 dépot d'une
//     quantié de phéromone égale à la sortie du neurone multiplié par 10 et arrondi à l'entier le plus proche.<br>
//   <br>
//   **Tableau du sol (groundStorage)**<br>
//   Le sol contient quatre types de ressources : le terreau, l'humus, la phéromone A et la phéromone B.<br>
//   L'aire de jeu est décomposée en cellules de 8 pixels de côté (CREATURES_CELLS_SIZE).<br>
//   Chacune de ces cellules peut contenir un certain montant de chacune de ces quatre substances
//     (avec un maximum de CREATURES_MAX_TERREAU, CREATURES_MAX_HUMUS, CREATURES_MAX_PHEROMONA, CREATURES_MAX_PHEROMONB).<br>
//   Le contenu de chaque cellule est codée dans un entier non signé de 32bits, découpé en quatre octets non signés :<br>
//   * 'pheromonA' : quantité de phéromone A<br>
//   * 'pheromonB' : quantité de phéromone B<br>
//   * 'humus' : quantité d'humus<br>
//   * 'terreau' : quantité de terreau<br>
//   __Note__ : les coordonnées sont déductibles de l'indice de la cellule dans le tableau.<br>
//   Côté CPU, le tableau typé est de type entier 32 bits non signé (groundArray) et contient autant de cases qu'il y en
//     a dans l'aire de jeu de taille maximale (CREATURES_MAX_CELLS).<br>
//   Les fonctions permettant l'accès aux données sont 'getPheromonA', 'setPheromonA', 'getPheromonB', 'setPheromonB', 'getTerreau', 'setTerreau', 'getHumus', 'setHumus'. Les méthodes '_groundIndex' et 'groundXY' permettent la conversion entre indice et coordonnées.<br>
//   Côté GPU, le storage 'groundStorage' est en lecture/écriture.<br>
//   <br>
//   **Listes liées**<br>
//   De façon à ne pas multiplier les tableaux au risque de dépasser les limites des 'compute shaders', un seul tableau
//     est utilisé pour les listes suivantes :<br>
//   * 'cells : le terrain est découpé en cellules carrées de 8 pixels de côté (CREATURES_CELLS_SIZE). Pour chacune de
//     ces cellules, une liste chaînée permet de parcourir les créatures qui s'y trouvent.<br>
//   * 'species' : une liste chaînée est utilisée pour parcourir toutes les créatures d'une espèce donnée, au
//     sens de l'algorithme NEAT.<br>
//   * 'types' : une liste chaînée est utilisée pour parcourir toutes les créatures d'un type donné, type qui
//     dépend des 'input' ou 'output'.<br>
//   <br>
//
// Heritage : Class
//

class GameCreaturesData {
  constructor () {
    this.gpuDevice = null
    this.createArrays()
    this.width = 512 // pour éviter de regarder dans l'uniform de configuration
    this.height = 512 // pour éviter de regarder dans l'uniform de configuration
    this.locked = 0
  }

  // initialisation du device GPU : création des 'uniform' et 'storage'
  initDevice (device) {
    this.gpuDevice = device
    this.createStorage()
  }

  // création des tableaux typés en mémoire
  createArrays () {
    // tableau de la configuration
    this.configFloat = new Float32Array(CREATURES_STRUCT_CONFIG)
    this.configInteger = new Int32Array(this.configFloat.buffer)
    this.configUniform = null
    // tableau des créatures
    this.creaturesFloat = new Float32Array(CREATURES_STRUCT_CREATURE * CREATURES_MAX_POPULATION)
    this.creaturesInteger = new Int32Array(this.creaturesFloat.buffer)
    this.creaturesStorage = null
    // tableau des génomes
    this.genomeFloat = new Float32Array(CREATURES_STRUCT_GENOME * CREATURES_MAX_POPULATION)
    this.genomeInteger = new Int32Array(this.genomeFloat.buffer)
    this.genomeStorage = null
    // Tableau du sol
    this.groundArray = new Uint32Array(CREATURES_MAX_CELLS)
    this.groundStorage = null
  }

  // création des uniforms et storage dans le GPU
  createStorage () {
    if (this.gpuDevice == null) { return }
    // tableau de la configuration
    this.configUniform = this.gpuDevice.createBuffer({
      label: 'configuration uniform',
      size: this.configFloat.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
    })
    this.configUniformChanged = true
    // tableau des créatures
    this.creaturesStorage = this.gpuDevice.createBuffer({
      label: 'phenotype storage',
      size: this.creaturesFloat.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_DST
    })
    this.creaturesStorageChanged = true
    // tableau des génomes
    this.genomeStorage = this.gpuDevice.createBuffer({
      label: 'genome storage',
      size: this.genomeFloat.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_DST
    })
    this.genomeStorageChanged = true
    // Tableau du sol
    this.groundStorage = this.gpuDevice.createBuffer({
      label: 'ground storage',
      size: this.groundArray.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST
    })
    this.groundStorageChanged = true
  }

  update () {
    if ((this.gpuDevice == null) || (this.locked !== 0)) { return }
    // tableau de la configuration
    if (this.configUniformChanged) {
      this.configUniformChanged = false
      this.gpuDevice.queue.writeBuffer(this.configUniform, 0, this.configFloat)
    }
    // tableau des créatures
    if (this.creaturesStorageChanged) {
      this.creaturesStorageChanged = false
      this.gpuDevice.queue.writeBuffer(this.creaturesStorage, 0, this.creaturesFloat)
    }
    // Tableau du sol
    if (this.groundStorageChanged) {
      this.groundStorageChanged = false
      this.gpuDevice.queue.writeBuffer(this.groundStorage, 0, this.groundArray)
    }
  }

  // tableau de la configuration
  getWidth () { return this.configInteger[CREATURES_OFFSET_WIDTH] }

  setWidth (value) {
    this.configInteger[CREATURES_OFFSET_WIDTH] = value
    this.width = value // optimisation
    this.configUniformChanged = true
  }

  getHeight () { return this.configInteger[CREATURES_OFFSET_HEIGHT] }

  setHeight (value) {
    this.configInteger[CREATURES_OFFSET_HEIGHT] = value
    this.height = value // optimisation
    this.configUniformChanged = true
  }

  getPopulation () { return this.configInteger[CREATURES_OFFSET_POPULATION] }

  setPopulation (value) {
    this.configInteger[CREATURES_OFFSET_POPULATION] = value
    this.configUniformChanged = true
  }

  // tableau des créatures
  getAlive (x) {
    if ((x < 0) || (x > CREATURES_MAX_POPULATION)) { return }
    return (this.creaturesInteger[CREATURES_STRUCT_CREATURE * x + CREATURES_OFFSET_STATUS] & 0xff)
  }

  setAlive (value, x) {
    if ((x < 0) || (x > CREATURES_MAX_POPULATION)) { return }
    const index = CREATURES_STRUCT_CREATURE * x + CREATURES_OFFSET_STATUS
    this.creaturesInteger[index] = (this.creaturesInteger[index] & 0xffffff00) | (value & 0xff)
    this.creaturesStorageChanged = true
  }

  getFood (x) {
    if ((x < 0) || (x > CREATURES_MAX_POPULATION)) { return }
    return ((this.creaturesInteger[CREATURES_STRUCT_CREATURE * x + CREATURES_OFFSET_STATUS] >>> 8) & 0xff)
  }

  setFood (value, x) {
    if ((x < 0) || (x > CREATURES_MAX_POPULATION)) { return }
    const index = CREATURES_STRUCT_CREATURE * x + CREATURES_OFFSET_STATUS
    this.creaturesInteger[index] = (this.creaturesInteger[index] & 0xffff00ff) | ((value & 0xff) << 8)
    this.creaturesStorageChanged = true
  }

  getDevice (x) {
    if ((x < 0) || (x > CREATURES_MAX_POPULATION)) { return }
    return ((this.creaturesInteger[CREATURES_STRUCT_CREATURE * x + CREATURES_OFFSET_STATUS] >>> 16) & 0xff)
  }

  setDevice (value, x) {
    if ((x < 0) || (x > CREATURES_MAX_POPULATION)) { return }
    const index = CREATURES_STRUCT_CREATURE * x + CREATURES_OFFSET_STATUS
    this.creaturesInteger[index] = (this.creaturesInteger[index] & 0xff00ffff) | ((value & 0xff) << 16)
    this.creaturesStorageChanged = true
  }

  getType (x) {
    if ((x < 0) || (x > CREATURES_MAX_POPULATION)) { return }
    return (this.creaturesInteger[CREATURES_STRUCT_CREATURE * x + CREATURES_OFFSET_STATUS] >>> 24)
  }

  setType (value, x) {
    if ((x < 0) || (x > CREATURES_MAX_POPULATION)) { return }
    const index = CREATURES_STRUCT_CREATURE * x + CREATURES_OFFSET_STATUS
    this.creaturesInteger[index] = (this.creaturesInteger[index] & 0x00ffffff) | ((value & 0xff) << 24)
    this.creaturesStorageChanged = true
  }

  getShape (x) {
    if ((x < 0) || (x > CREATURES_MAX_POPULATION)) { return }
    const value = this.creaturesInteger[CREATURES_STRUCT_CREATURE * x + CREATURES_OFFSET_SHAPE]
    return {
      triangles: value & 0x3f,
      color1: (value >>> 6) & 0x3f,
      color2: (value >>> 12) & 0x3f,
      color3: (value >>> 18) & 0x3f,
      color4: (value >>> 24) & 0x3f
    }
  }

  setShape (value, x) {
    if ((x < 0) || (x > CREATURES_MAX_POPULATION)) { return }
    const triangles = value.triangles & 0x3f
    const color1 = (value.color1 & 0x3f) << 6
    const color2 = (value.color2 & 0x3f) << 12
    const color3 = (value.color3 & 0x3f) << 18
    const color4 = (value.color4 & 0x3f) << 24

    this.creaturesInteger[CREATURES_STRUCT_CREATURE * x + CREATURES_OFFSET_SHAPE] = triangles | color1 | color2 | color3 | color4
    this.creaturesStorageChanged = true
  }

  getPosition (i) {
    if ((i < 0) || (i > CREATURES_MAX_POPULATION)) { return }
    const x = this.creaturesFloat[CREATURES_STRUCT_CREATURE * i + CREATURES_OFFSET_X]
    const y = this.creaturesFloat[CREATURES_STRUCT_CREATURE * i + CREATURES_OFFSET_Y]
    return {x, y}
  }

  // modifie la position de la créature, en traitant la géométrie toroïde
  // pour ne modifier qu'une coordonnées, mettre 'undefined' pour celle qui reste inchangée
  setPosition (x, y, i) {
    if ((i < 0) || (i > CREATURES_MAX_POPULATION)) { return }
    if ((x !== undefined)) {
      // gestion toroïde
      if (x < 0) { x += this.width }
      if (x > this.width) { x -= this.width }
      this.creaturesFloat[CREATURES_STRUCT_CREATURE * i + CREATURES_OFFSET_X] = x
    }
    if ((y !== undefined)) {
      // gestion toroïde
      if (y < 0) { y += this.height }
      if (y > this.height) { y -= this.height }
      this.creaturesFloat[CREATURES_STRUCT_CREATURE * i + CREATURES_OFFSET_Y] = y
    }
    this.creaturesStorageChanged = true
  }

  // Tableau du sol
  getTerreau (x) {
    if ((x < 0) || (x > CREATURES_MAX_CELLS)) { return }
    return this.groundArray[x] & 0xff
  }

  setTerreau (value, x, y) {
    const index = this.groundIndex(x, y)
    if ((index < 0) || (index > CREATURES_MAX_CELLS) || (value < 0) || (value > 0xff)) { return }
    this.groundArray[index] = (this.groundArray[index] & 0xffffff00) + value
    this.groundStorageChanged = true
  }

  getHumus (x) {
    if ((x < 0) || (x > CREATURES_MAX_CELLS)) { return }
    return (this.groundArray[x] & 0xff00) >>> 8
  }

  setHumus (value, x, y) {
    const index = this.groundIndex(x, y)
    if ((index < 0) || (index > CREATURES_MAX_CELLS) || (value < 0) || (value > 0xff)) { return }
    this.groundArray[index] = (this.groundArray[index] & 0xffff00ff) + (value << 8)
    this.groundStorageChanged = true
  }

  getPheromonB (x) {
    if ((x < 0) || (x > CREATURES_MAX_CELLS)) { return }
    return (this.groundArray[x] & 0xff0000) >>> 16
  }

  setPheromonB (value, x, y) {
    const index = this.groundIndex(x, y)
    if ((index < 0) || (index > CREATURES_MAX_CELLS) || (value < 0) || (value > 0xff)) { return }
    this.groundArray[index] = (this.groundArray[index] & 0xff00ffff) + (value << 16)
    this.groundStorageChanged = true
  }

  getPheromonA (x) {
    if ((x < 0) || (x > CREATURES_MAX_CELLS)) { return }
    return (this.groundArray[x] & 0xff000000) >>> 24
  }

  setPheromonA (value, x, y) {
    const index = this.groundIndex(x, y)
    if ((index < 0) || (index > CREATURES_MAX_CELLS) || (value < 0) || (value > 0xff)) { return }
    this.groundArray[index] = (this.groundArray[index] & 0x00ffffff) | (value << 24)
    this.groundStorageChanged = true
  }

  // conversion entre position d'une cellule dans le tableau et ses coordonnées
  groundXY (index) {
    const width = this.width / CREATURES_CELLS_SIZE
    const x = index % width
    const y = (index / width) | 0
    return {x, y}
  }

  // conversion entre les coordonnées d'une cellule et sa position dans le tableau
  groundIndex (x, y) { return y === undefined ? x : y * this.width / CREATURES_CELLS_SIZE + x }
}
const creaturesData = new GameCreaturesData()

// Component : GameCreaturesGpu
// ////////////////////////////
//
// Fonction
//   Cette classe implémente le GPU :<br>
//   * initialisation du GPU ('initializeAPI', 'initBindGroups', 'initPipeline')<br>
//   * calculs effectués dans le GPU (compute shader) avec mise à jour éventuelle des buffers avant le calcul
//     (par appel de 'creaturesData.update') et mise à jour éventuelle des buffers de sortie.<br>
//   * nettoyage lors du démontage du composant ('destroy')<br>
//
// Heritage : Class
//

class GameCreaturesGpu {
  constructor () {
    this.gpuDevice = null
  }

  // supprime toutes les ressources allouées dans le GPU
  destroy () {
    if (this.gpuDevice !== null) {
      const device = this.gpuDevice
      this.gpuDevice = null
      console.log('<-> this.gpuDevice = null')
      setTimeout(() => {
        device.destroy() // libération mémoire du GPU
        console.log('<-> device.destroy()')
      }, 40)
    }
  }

  // sortie : this.gpuAdapter, this.gpuDevice, this.canvasContextGPU, this.canvasFormat
  async initializeAPI (elCanvasGPU) {
    this.gpuAdapter = null
    this.canvasContextGPU = null // GPUCanvasContext
    this.canvasFormat = null

    if (!navigator.gpu) {
      console.error('WebGPU not supported on this browser (not available for local servers).')
      return
    }
    this.gpuAdapter = await navigator.gpu.requestAdapter({
      powerPreference: 'high-performance' // 'high-performance' ou 'low-power'
    })
    if (!this.gpuAdapter) {
      console.error('WebGPU - No appropriate GPUAdapter found')
      return
    }
    this.gpuAdapter.features.forEach(feature => console.log('Adpater feature :', feature)) // debug
    this.gpuDevice = await this.gpuAdapter.requestDevice()

    this.gpuDevice.lost.then(info => {
      if (this.gpuDevice !== null) {
        console.error(info) // affiche une erreur si on perd le device
        this.destroy() // tentative d'arrêt propre
      }
    })
    // association canvas => sortie du GPU
    creaturesGpuRenderCreature.initCanvas(this.gpuDevice, elCanvasGPU)
    // initialisation de la gestion des données entre GPU et CPU (storages)
    creaturesData.initDevice(this.gpuDevice)
  }

  initBindGroups () {
    const start = window.performance.now()
    // pour la phase de rendering
    creaturesGpuRenderCreature.initBindGroups()
    console.log('GameCreaturesGpu.initBindGroups', (window.performance.now() - start).toFixed(1))
  }

  initPipeline () {
    const start = window.performance.now()
    // pour la phase de rendering
    creaturesGpuRenderCreature.initPipeline()
    console.log('GameCreaturesGpu.initPipeline', (window.performance.now() - start).toFixed(1))
  }
}
export const creaturesGpu = new GameCreaturesGpu()

// Component : GameCreaturesGpuRenderCreature
// //////////////////////////////////////////
//
// Fonction
//   Cette classe implémente le rendering des créatures lorsqu'il est effectué par le GPU :<br>
//   * initialisation du canvas ('initCanvas')<br>
//   * initialisation des binding groups ('initBindGroups')<br>
//   * initialisation des pipelines ('initPipeline')<br>
//   * affichage ('render')<br>
//   <br>
//   **Tableaux en entrée**<br>
//   * creaturesData.configUniform
//   * creaturesData.creaturesStorage : 'alive', 'type', 'color', 'x' et 'y'
//   * creaturesData.groundStorage
//   <br>
//   **Tableaux en sortie**<br>
//   Aucun, la sortie est effectuée dans le canvas<br>
//   <br>
//   **Paramètres de l'affichage**<br>
//   __Affichage des créatures__
//     * 'bindGroupLayout' : indice 0
//     * 'bindGroup' : indice 0
//     * 'pipeline' : indice 0
//     * shader :
//     * Entry point :
//   __Affichage du terreau__
//     * 'bindGroupLayout' : indice 1
//     * 'bindGroup' : indice 1
//     * 'pipeline' : indice 1
//     * shader :
//     * Entry point : 'terreau'
//   __Affichage de l'humus__
//     * 'bindGroupLayout' : indice 1
//     * 'bindGroup' : indice 1
//     * 'pipeline' : indice 1
//     * shader :
//     * Entry point : 'humus'//
// Heritage : Class
//

const PARTICLES_RADIUS = 3
const PARTICLES_DIAMETER = PARTICLES_RADIUS * 2

class GameCreaturesGpuRenderCreature {
  constructor () {
    this.canvasContextGPU = null
    this.canvasFormat = null
    this.gpuDevice = null
  }

  rendershaderCreaturesCode () {
    return /* wgsl */`
    struct ConfigStruct {
      width: u32,
      height: u32,
      population: u32,
      colors: u32,
      acceleration: f32,
      diameter: f32,
      geometry: u32,
      runs: u32,
    };

    struct VertexOut {
      @builtin(position) position : vec4<f32>,
      @location(0) color : vec4<f32>,
      @location(1) @interpolate(flat) index : u32,
    };

    const vertices: array<vec2f, 4> = array(
      vec2f(-0.5, -0.5),
      vec2f(-0.5, 0.5),
      vec2f(0.5, -0.5),
      vec2f(0.5, 0.5),
    );

    const couleurs: array<vec4f, 8> = array(
      vec4f(0.0, 0.0, 1.0, 1.0), // 0 = 'blue'
      vec4f(0.0, 0.5, 0.0, 1.0), // 0 = 'green'
      vec4f(1.0, 1.0, 0.0, 1.0), // 0 = 'yellow'
      vec4f(1.0, 0.0, 0.0, 1.0), // 0 = 'red'
      vec4f(0.5, 0.0, 0.5, 1.0), // 0 = 'purple'
      vec4f(0.75, 0.75, 0.75, 1.0), // 0 = 'silver'
      vec4f(0.5, 0.0, 0.0, 1.0), // 0 = 'maroon'
      vec4f(1.0, 0.65, 0.0, 1.0), // 0 = 'orange'
    );

    @binding(0) @group(0) var<uniform> config: ConfigStruct;
    @binding(1) @group(0) var<storage> color: array<u32>;

    @vertex
    fn vert_stage(@builtin(vertex_index) vertexIndex : u32, @builtin(instance_index) instanceIndex : u32) -> VertexOut {
        let aspect = f32(config.width) / f32(config.height);
        var vertice = vertices[vertexIndex];

        vertice.x *= ${PARTICLES_DIAMETER}f * 2 / f32(config.width);
        vertice.y *= ${PARTICLES_DIAMETER}f * 2 / f32(config.height);

        // if (aspect > 1.0) {
        //   vertice.x /= aspect;
        // } else {
        //   vertice.y *= aspect;
        // }
        vertice.x += (2.0 * posA[instanceIndex].x / f32(config.width)) - 1.0;
        vertice.y -= (2.0 * posA[instanceIndex].y / f32(config.height)) - 1.0;

        var output : VertexOut;
        output.index = instanceIndex;
        output.position = vec4f(vertice, 0.0, 1.0);
        let c = color[instanceIndex] & 7;
        output.color = couleurs[c]; // force entre 0 et 7 pour ne pas déborder du tableau
        return output;
    }

    @fragment
    // fn frag_stage(fragData: VertexOut) -> @location(0) vec4f {
    fn frag_stage(@location(1) @interpolate(flat) index : u32, @builtin(position) position: vec4f) -> @location(0) vec4f {
      // let c = fragData.color;
      let x = color[index] & 7;
      var c = couleurs[x];
      // let x = fragData.position.x;
      // if (l > ${PARTICLES_DIAMETER}) { c.x = 0.0; }

      let center = posA[index].xy;
      let p = vec2f(position.x, position.y);
      let l = length(p - center);
      if (l > ${PARTICLES_RADIUS}) { c = vec4f(41.0 / 255.0, 37.0 / 255.0, 36.0 / 255.0, 0.0); }
      return c;
      // return vec4f(x, 0.0, 0.0, 1.0);
    }
    `
  }

  rendershaderGroundCode () {
    return /* wgsl */`
    struct ConfigStruct {
      width: u32,
      height: u32,
      population: u32
    };

    struct VertexOut {
      @builtin(position) position : vec4<f32>,
      @location(0) color : vec4<f32>,
    };

    const vertices: array<vec2f, 4> = array(
      vec2f(0, 0),
      vec2f(0, 1),
      vec2f(1, 0),
      vec2f(1, 1),
    );

    @binding(0) @group(0) var<uniform> config: ConfigStruct;
    @binding(1) @group(0) var<storage> ground: array<i32>;

    fn compute_output(vertexIndex : u32, instanceIndex : u32, color : f32) -> VertexOut {
      let width = config.width / ${CREATURES_CELLS_SIZE};
      let x = f32(instanceIndex % width);
      let y = f32(instanceIndex / width);

      // positionnement du carré en haut à gauche
      var vertice = vertices[vertexIndex];

      // décalage
      vertice.x += x;
      vertice.y += y;
      // mise à l'échelle
      vertice *= ${CREATURES_CELLS_SIZE}f * 2;
      vertice.x /=  f32(config.width);
      vertice.y /=  f32(config.height);
      // décalage de l'origine
      vertice -= 1.0;
      vertice.y *= -1.0;

      var output : VertexOut;
      if (color == 0) {
        output.position = vec4f(-10.0, -10.0, 0.0, 1.0); // suppression du vertex
      } else {
        output.position = vec4f(vertice, 0.0, 1.0);
        output.color = vec4f(color, color, color, 1.0);
      }
      return output;
    }

    @vertex
    fn humus_vert_stage(@builtin(vertex_index) vertexIndex : u32, @builtin(instance_index) instanceIndex : u32) -> VertexOut {
        // récupération des données relatives à la cellule
        let g = u32(ground[instanceIndex]);
        var color = f32((g >> 8) & 0xff) / ${CREATURES_MAX_HUMUS}f;

        return compute_output(vertexIndex, instanceIndex, color);
    }

    @vertex
    fn terreau_vert_stage(@builtin(vertex_index) vertexIndex : u32, @builtin(instance_index) instanceIndex : u32) -> VertexOut {
        // récupération des données relatives à la cellule
        let g = u32(ground[instanceIndex]);
        var color = f32(g & 0xff) / ${CREATURES_MAX_TERREAU}f;

        return compute_output(vertexIndex, instanceIndex, color);
    }

    @fragment
    fn frag_stage(@location(0) color : vec4<f32>) -> @location(0) vec4f {
      return color;
    }
    `
  }

  initCanvas (gpuDevice, elCanvasGPU) {
    this.gpuDevice = gpuDevice
    const canvasContextGPU = elCanvasGPU.getContext('webgpu')
    if (!canvasContextGPU) {
      console.error('WebGPU - No canvas context found')
      return
    }
    this.canvasContextGPU = canvasContextGPU
    this.canvasFormat = navigator.gpu.getPreferredCanvasFormat()
    if (this.canvasFormat !== 'bgra8unorm') {
      console.warn('WebGPU - Le format du canvas n\'étant pas bgra8unorm, la sortie du shader fragment pourrait poser des problèmes')
    }
    this.canvasContextGPU.configure({
      device: this.gpuDevice,
      format: this.canvasFormat,
      alphaMode: 'opaque' // 'opaque' par défaut, 'premultiplied' autre valeur
    })
    // initialisation des shaders
    // this.rendershaderCreatures = this.gpuDevice.createShaderModule({
    //   code: this.rendershaderCreaturesCode()
    // })
    this.rendershaderGround = this.gpuDevice.createShaderModule({
      code: this.rendershaderGroundCode()
    })
  }

  initBindGroups () {
    this.bindGroupLayout = []
    this.bindGroup = []
    // if (this.canvasContextGPU === null) {
    //   console.error('GameCreaturesGpuRenderCreature.initBindGroups Le canvas doit être initialisé en premier')
    //   return
    // }
    // if (this.bindGroupLayout.length !== 0) {
    //   console.error('GameCreaturesGpuRenderCreature.initBindGroups doit être appelé une seule fois')
    //   return
    // }

    // 0 : pour les créatures
    this.bindGroupLayout.push(this.gpuDevice.createBindGroupLayout({
      entries: [{
        // configuration for creatures
        binding: 0,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: {type: 'uniform'}
      }, {
        // colors for creatures
        binding: 1,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: {type: 'read-only-storage'}
      }]
    }))

    this.bindGroup.push(this.gpuDevice.createBindGroup({
      layout: this.bindGroupLayout[0],
      entries: [{
        // creatures configuration
        binding: 0,
        resource: {
          label: 'Creatures Configuration',
          buffer: creaturesData.configUniform,
          size: creaturesData.configFloat.byteLength
        }
      }, {
        // creatures phenotype
        binding: 1,
        resource: {
          label: 'Creatures Phenotype',
          buffer: creaturesData.creaturesStorage,
          size: creaturesData.creaturesFloat.byteLength
        }
      }]
    }))

    // 1 : pour le sol
    this.bindGroupLayout.push(this.gpuDevice.createBindGroupLayout({
      entries: [{
        // configuration for creatures
        binding: 0,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: {type: 'uniform'}
      }, {
        // ground for creatures
        binding: 1,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: {type: 'read-only-storage'}
      }]
    }))

    this.bindGroup.push(this.gpuDevice.createBindGroup({
      layout: this.bindGroupLayout[1],
      entries: [{
        // creatures configuration
        binding: 0,
        resource: {
          label: 'Creatures Configuration',
          buffer: creaturesData.configUniform,
          size: creaturesData.configFloat.byteLength
        }
      }, {
        // creatures phenotype
        binding: 1,
        resource: {
          label: 'Creatures Ground',
          buffer: creaturesData.groundStorage,
          size: creaturesData.groundArray.byteLength
        }
      }]
    }))
  }

  async initPipeline () {
    this.pipeline = []

    if (this.bindGroup === null) {
      console.error('GameCreaturesGpuRenderCreature.initPipeline Les bindiggroups doivent être initialisés avant')
      return
    }

    // 0 : créatures
    this.pipeline.push(null)

    // 1 : humus
    this.pipeline.push(await this.gpuDevice.createRenderPipelineAsync({
      layout: this.gpuDevice.createPipelineLayout({
        bindGroupLayouts: [this.bindGroupLayout[0]]
      }),
      colorStates: [
        {
          format: this.canvasFormat
        }],
      vertex: {
        module: this.rendershaderGround,
        entryPoint: 'humus_vert_stage'
      },
      fragment: {
        module: this.rendershaderGround,
        entryPoint: 'frag_stage',
        targets: [{
          format: this.canvasFormat // 'bgra8unorm'
        }]
      },
      primitive: /* GPUPrimitiveState */ {
        // TOPOLOGY
        // 'point-list' : 1 coordonnée donnent un point (1 pixel)
        // 'line-list' : 2 coordonnées donnent une ligne
        //               1-2, 3-4, 5-6
        // 'line-strip' : les deux premières coordonnées donnent une ligne, chaque coordonnée suivante donne une ligne (polyline)
        //                1-2, 2-3, 3-4, 4-5...
        // 'triangle-list' : 3 coordonnées donnent un triangle plein
        //                1-2-3, 4-5-6, 7-8-9...
        // 'triangle-strip' : les 3 premières coordonnées donnent un triangle plein, chaque coordonnée suivante donne un triangle
        //                1-2-3, 2-3-4, 3-4-5...
        topology: 'triangle-strip'
      }
    }))

    // 2 : terreau
    this.pipeline.push(await this.gpuDevice.createRenderPipelineAsync({
      layout: this.gpuDevice.createPipelineLayout({
        bindGroupLayouts: [this.bindGroupLayout[0]]
      }),
      colorStates: [
        {
          format: this.canvasFormat
        }],
      vertex: {
        module: this.rendershaderGround,
        entryPoint: 'terreau_vert_stage'
      },
      fragment: {
        module: this.rendershaderGround,
        entryPoint: 'frag_stage',
        targets: [{
          format: this.canvasFormat // 'bgra8unorm'
        }]
      },
      primitive: /* GPUPrimitiveState */ {
        topology: 'triangle-strip'
      }
    }))
  }

  // Write commands to send to the GPU (render creatures)
  async encodeCreaturesCommands () {
    if (this.gpuDevice === null) { return }
  }

  // Write commands to send to the GPU (render humus)
  async encodeHumusCommands () {
    if (this.gpuDevice === null) { return }
    const commandEncoder = this.gpuDevice.createCommandEncoder()
    const passEncoder = commandEncoder.beginRenderPass({
      colorAttachments: [
        {
          view: this.canvasContextGPU.getCurrentTexture().createView(),
          clearValue: CREATURES_COLOR_BACKGROUND_GPU,
          loadOp: 'clear', // 'load' pour ajouter à l'image précédente
          storeOp: 'store' // 'discard' pour ignorer l'information de couleur (par exemple depth uniquement)
        }
      ]
    })
    passEncoder.setPipeline(this.pipeline[1])
    passEncoder.setBindGroup(0, this.bindGroup[1])
    const count = creaturesData.getWidth() * creaturesData.getHeight() / CREATURES_CELLS_SIZE_SQUARED
    passEncoder.draw(4, count)

    passEncoder.end()
    // console.log('GameCreaturesGpuRenderCreature.encodeHumusCommands')

    this.gpuDevice.queue.submit([commandEncoder.finish()])
    await this.gpuDevice.queue.onSubmittedWorkDone() // pour (tenter) de mesurer le temps
  }

  // Write commands to send to the GPU (render creatures)
  async encodeTerreauCommands () {
    if (this.gpuDevice === null) { return }
    const commandEncoder = this.gpuDevice.createCommandEncoder()
    const passEncoder = commandEncoder.beginRenderPass({
      colorAttachments: [
        {
          view: this.canvasContextGPU.getCurrentTexture().createView(),
          clearValue: CREATURES_COLOR_BACKGROUND_GPU,
          loadOp: 'clear', // 'load' pour ajouter à l'image précédente
          storeOp: 'store' // 'discard' pour ignorer l'information de couleur (par exemple depth uniquement)
        }
      ]
    })
    passEncoder.setPipeline(this.pipeline[2])
    passEncoder.setBindGroup(0, this.bindGroup[1])
    const count = creaturesData.getWidth() * creaturesData.getHeight() / CREATURES_CELLS_SIZE_SQUARED
    passEncoder.draw(4, count)

    passEncoder.end()
    // console.log('GameCreaturesGpuRenderCreature.encodeHumusCommands')

    this.gpuDevice.queue.submit([commandEncoder.finish()])
    await this.gpuDevice.queue.onSubmittedWorkDone() // pour (tenter) de mesurer le temps
  }

  // affiche les informations définies par 'type' ('creature, 'terreau' ou 'humus')
  render (type) {
    if (!this.pipeline || this.pipeline.length === 0) { return }
    creaturesData.update()

    if (type === 'creature') {
      this.encodeCreaturesCommands()
    } else if (type === 'humus') {
      this.encodeHumusCommands()
    } else if (type === 'terreau') {
      this.encodeTerreauCommands()
    }
  }
}
export const creaturesGpuRenderCreature = new GameCreaturesGpuRenderCreature()

// Component : GameCreaturesDrawer
// ///////////////////////////////
//
// Fonction
//   Ce controller gère l'affichage des créatures du jeu 'Créatures', bien qu'il soit un WController.<br>
//   Les informations lui permettant d'effectuer l'affichage lui sont fournies pendant une phase
//     d'initialisation :<br>
//   * L'élément 'canvas' présent dans le DOM qui sera utilisé par le CPU pour effectuer l'affichage (initElements),
//   * L'élément 'canvas' présent dans le DOM qui sera utilisé par le GPU pour effectuer l'affichage (initElements),
//   * L'objet singleton permettant de récupérer les informations à afficher (creaturesData), aucune initialisation
//     n'est nécessaire.<br>
//   * Un objet permettant de faire afficher les informations par le GPU (_initGPU).<br>
//   <br>
//   **Boucle d'affichage**<br>
//   L'affichage s'effectue à chaque 'frame' par la méthode 'draw'.<br>
//   Cette boucle est lancée lors du montage du composant (appel de 'creaturesDrawer.initElements') et arrêtée
//     lors du démontage du composant (appel de 'creaturesDrawer.destroy').<br>
//   Cette boucle tourne tant que le composant est monté. Néanmoins, il est possible d'arrêter et de relancer
//     l'affichage par l'intermédiaire du booléen '_paused', mis à jour sur réception des événements
//     'simuCreaturesPause' et 'simuCreaturesPlay'.<br>
//   Le canvas de sortie (CPU/GPU) est mémorisé dans '_display' et mis à jour
//     par l'intermédiaire de l'item de configuration 'simu-creatures-display'.<br>
//   Les informations affichées dépendent du mode d'affichage, mémorisé dans '_info' et mis à jour
//     par l'intermédiaire de l'item de configuration 'simu-creatures-info'.<br>
//   Cette boucle met à jour le compteur global 'creaturesTimeDraw' qui permet d'afficher le FPS.<br>
//   <br>
//   **Item de configuration**<br>
//   Les items de configuration suivants sont pris en compte :<br>
//   * taille de la zone d'affichage ('simu-creatures-width' et 'simu-creatures-height') : la taille des zones
//     d'affichage (canvas) sont modifiées quel que soit le mode d'affichage.<br>
//   * mode d'affichage (creatures-display) : le nouveau mode ('gpu' ou 'cpu') est automatiquement pris en compte lors du
//     prochain affichage.<br>
//   * les informations à afficher (creatures-info) : les nouvelles informations ('creature, 'terreau' ou 'humus')
//     sont automatiquement prises en compte lors du prochain affichage.<br>
//   <br>
//   **Mesure du FPS**<br>
//   Le panneau affiche le nombre d'images par seconde (une mesure par seconde) et le temps de dessin, moyenne mobile sur 10 images.<br>
//   Son calcul est effectué par l'intermédiaire du tableau 'creaturesTimeDraw'.<br>
//
// Heritage : WController
//
// Items
//   * 'simu-creatures-display' (E/S)
//   * 'simu-creatures-info' (E/S)
//   * 'simu-creatures-width' (E/S)
//   * 'simu-creatures-height' (E/S)
//
// Signals
//   * 'simuCreaturesPause' (E)
//   * 'simuCreaturesPlay' (E)
//

const CREATURES_SHAPE_CPU = [
  // 0 //
  [0, 0, -0.5, 0, -0.25, 0.432,
    0, 0, -0.25, 0.432, 0.25, 0.432,
    0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, 0.25, -0.432, -0.25, -0.432],
  // 1 //
  [0, 0, -0.25, 0.432, 0.25, 0.432,
    0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, 0.5, 0, 0.25, -0.432,
    0, 0, -0.25, -0.432, -0.5, 0],
  // 2 //
  [0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, 0.5, 0, 0.25, -0.432,
    0, 0, 0.25, -0.432, -0.25, -0.432,
    0, 0, -0.5, 0, -0.25, 0.432],
  // 3 //
  [0, 0, 0.5, 0, 0.25, -0.432,
    0, 0, 0.25, -0.432, -0.25, -0.432,
    0, 0, -0.25, -0.432, -0.5, 0,
    0, 0, -0.25, 0.432, 0.25, 0.432],
  // 4 //
  [0, 0, 0.25, -0.432, -0.25, -0.432,
    0, 0, -0.25, -0.432, -0.5, 0,
    0, 0, -0.5, 0, -0.25, 0.432,
    0, 0, 0.25, 0.432, 0.5, 0],
  // 5 //
  [0, 0, -0.25, -0.432, -0.5, 0,
    0, 0, -0.5, 0, -0.25, 0.432,
    0, 0, -0.25, 0.432, 0.25, 0.432,
    0, 0, 0.5, 0, 0.25, -0.432],
  // 6 //
  [0, 0, -0.5, 0, -0.25, 0.432,
    0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, -0.25, -0.432, -0.5, 0,
    0, 0, 0.5, 0, 0.25, -0.432],
  // 7 //
  [0, 0, -0.25, 0.432, 0.25, 0.432,
    0, 0, 0.5, 0, 0.25, -0.432,
    0, 0, 0.25, -0.432, -0.25, -0.432,
    0, 0, -0.5, 0, -0.25, 0.432],
  // 8 //
  [0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, 0.25, -0.432, -0.25, -0.432,
    0, 0, -0.25, -0.432, -0.5, 0,
    0, 0, -0.25, 0.432, 0.25, 0.432],
  // 9 //
  [-0.25, 0, -0.5, 0.432, 0, 0.432,
    0.25, 0, 0, 0.432, 0.5, 0.432,
    -0.25, 0, 0, -0.432, -0.5, -0.432,
    0.25, 0, 0.5, -0.432, 0, -0.432],
  // 10 //
  [0.125, 0.216, -0.375, 0.216, -0.125, 0.648,
    0.125, 0.216, 0.625, 0.216, 0.375, -0.216,
    -0.125, -0.216, -0.625, -0.216, -0.375, 0.216,
    -0.125, -0.216, 0.375, -0.216, 0.125, -0.648],
  // 11 //
  [-0.125, 0.216, 0.125, 0.648, 0.375, 0.216,
    -0.125, 0.216, -0.375, -0.216, -0.625, 0.216,
    0.125, -0.216, 0.375, 0.216, 0.625, -0.216,
    0.125, -0.216, -0.125, -0.648, -0.375, -0.216],
  // 12 //
  [0, 0, -0.25, 0.432, 0.25, 0.432,
    0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, 0.5, 0, 0.25, -0.432,
    0, 0, 0.25, -0.432, -0.25, -0.432],
  // 13 //
  [0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, 0.5, 0, 0.25, -0.432,
    0, 0, 0.25, -0.432, -0.25, -0.432,
    0, 0, -0.25, -0.432, -0.5, 0],
  // 14 //
  [0, 0, 0.5, 0, 0.25, -0.432,
    0, 0, 0.25, -0.432, -0.25, -0.432,
    0, 0, -0.25, -0.432, -0.5, 0,
    0, 0, -0.5, 0, -0.25, 0.432],
  // 15 //
  [0, 0, 0.25, -0.432, -0.25, -0.432,
    0, 0, -0.25, -0.432, -0.5, 0,
    0, 0, -0.5, 0, -0.25, 0.432,
    0, 0, -0.25, 0.432, 0.25, 0.432],
  // 16 //
  [0, 0, -0.5, 0, -0.25, 0.432,
    0, 0, -0.25, 0.432, 0.25, 0.432,
    0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, -0.25, -0.432, -0.5, 0],
  // 17 //
  [0, 0, -0.5, 0, -0.25, 0.432,
    0, 0, -0.25, 0.432, 0.25, 0.432,
    0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, 0.5, 0, 0.25, -0.432],
  // 18 //
  [0, 0, -0.25, -0.432, -0.5, 0,
    0, 0, 0.25, -0.432, 0.5, 0,
    0, 0, -0.25, 0.432, 0.25, 0.432,
    -0.25, 0.432, 0, 0.864, 0.25, 0.432],
  // 19 //
  [0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, -0.5, 0, -0.25, 0.432,
    0, 0, 0.25, -0.432, -0.25, -0.432,
    0.5, 0, 0.25, 0.432, 0.75, 0.432],
  // 20 //
  [0, 0, -0.25, -0.432, -0.5, 0,
    0, 0, 0.25, -0.432, 0.5, 0,
    0, 0, -0.25, 0.432, 0.25, 0.432,
    0.5, 0, 0.75, -0.432, 0.25, -0.432],
  // 21 //
  [0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, -0.5, 0, -0.25, 0.432,
    0, 0, 0.25, -0.432, -0.25, -0.432,
    0, -0.864, -0.25, -0.432, 0.25, -0.432],
  // 22 //
  [0, 0, -0.25, -0.432, -0.5, 0,
    0, 0, 0.25, -0.432, 0.5, 0,
    0, 0, -0.25, 0.432, 0.25, 0.432,
    -0.5, 0, -0.75, -0.432, -0.25, -0.432],
  // 23 //
  [0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, -0.5, 0, -0.25, 0.432,
    0, 0, 0.25, -0.432, -0.25, -0.432,
    -0.5, 0, -0.25, 0.432, -0.75, 0.432],
  // 24 //
  [-0.25, 0.216, 0, 0.648, 0.25, 0.216,
    -0.25, 0.216, 0, -0.216, -0.5, -0.216,
    0.25, 0.216, 0.5, -0.216, 0, -0.216,
    -0.25, -0.216, 0.25, -0.216, 0, -0.648],
  // 25 //
  [-0.25, -0.216, -0.5, 0.216, 0, 0.216,
    0.25, -0.216, 0, 0.216, 0.5, 0.216,
    -0.25, -0.216, 0.25, -0.216, 0, -0.648,
    -0.375, 0, -0.125, -0.432, -0.625, -0.432],
  // 26 //
  [-0.25, 0.216, 0, 0.648, 0.25, 0.216,
    -0.25, 0.216, 0, -0.216, -0.5, -0.216,
    0.25, 0.216, 0.5, -0.216, 0, -0.216,
    -0.375, 0, -0.625, 0.432, -0.125, 0.432],
  // 27 //
  [-0.25, -0.216, -0.5, 0.216, 0, 0.216,
    0.25, -0.216, 0, 0.216, 0.5, 0.216,
    -0.25, -0.216, 0.25, -0.216, 0, -0.648,
    0.25, 0.216, -0.25, 0.216, 0, 0.648],
  // 28 //
  [-0.25, 0.216, 0, 0.648, 0.25, 0.216,
    -0.25, 0.216, 0, -0.216, -0.5, -0.216,
    0.25, 0.216, 0.5, -0.216, 0, -0.216,
    0.375, 0, 0.625, 0.432, 0.125, 0.432],
  // 29 //
  [-0.25, -0.216, -0.5, 0.216, 0, 0.216,
    0.25, -0.216, 0, 0.216, 0.5, 0.216,
    -0.25, -0.216, 0.25, -0.216, 0, -0.648,
    0.375, 0, 0.125, -0.432, 0.625, -0.432],
  // 30 //
  [-0.25, -0.216, -0.5, 0.216, 0, 0.216,
    0.25, -0.216, 0, 0.216, 0.5, 0.216,
    -0.25, -0.216, 0.25, -0.216, 0, -0.648,
    0, -0.648, 0.25, -1.08, -0.25, -1.08],
  // 31 //
  [-0.25, 0.216, 0, 0.648, 0.25, 0.216,
    -0.25, 0.216, 0, -0.216, -0.5, -0.216,
    0.25, 0.216, 0.5, -0.216, 0, -0.216,
    -0.5, -0.216, -0.75, -0.648, -1, -0.216],
  // 32 //
  [-0.25, -0.216, -0.5, 0.216, 0, 0.216,
    0.25, -0.216, 0, 0.216, 0.5, 0.216,
    -0.25, -0.216, 0.25, -0.216, 0, -0.648,
    -0.5, 0.216, -1, 0.216, -0.75, 0.648],
  // 33 //
  [-0.25, 0.216, 0, 0.648, 0.25, 0.216,
    -0.25, 0.216, 0, -0.216, -0.5, -0.216,
    0.25, 0.216, 0.5, -0.216, 0, -0.216,
    0, 0.648, -0.25, 1.08, 0.25, 1.08],
  // 34 //
  [-0.25, -0.216, -0.5, 0.216, 0, 0.216,
    0.25, -0.216, 0, 0.216, 0.5, 0.216,
    -0.25, -0.216, 0.25, -0.216, 0, -0.648,
    0.5, 0.216, 1, 0.216, 0.75, 0.648],
  // 35 //
  [-0.25, 0.216, 0, 0.648, 0.25, 0.216,
    -0.25, 0.216, 0, -0.216, -0.5, -0.216,
    0.25, 0.216, 0.5, -0.216, 0, -0.216,
    0.5, -0.216, 0.75, -0.648, 1, -0.216],
  // 36 //
  [0, 0, -0.5, 0, -0.25, 0.432,
    0, 0, -0.25, 0.432, 0.25, 0.432,
    0, 0, 0.25, 0.432, 0.5, 0,
    -0.25, 0, 0.25, 0, 0, -0.432],
  // 37 //
  [0, 0, -0.25, 0.432, 0.25, 0.432,
    0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, 0.5, 0, 0.25, -0.432,
    -0.125, 0.216, 0.125, -0.216, -0.375, -0.216],
  // 38 //
  [0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, 0.5, 0, 0.25, -0.432,
    0, 0, 0.25, -0.432, -0.25, -0.432,
    0.125, 0.216, -0.125, -0.216, -0.375, 0.216],
  // 39 //
  [0, 0, 0.5, 0, 0.25, -0.432,
    0, 0, 0.25, -0.432, -0.25, -0.432,
    0, 0, -0.25, -0.432, -0.5, 0,
    -0.25, 0, 0, 0.432, 0.25, 0],
  // 40 //
  [0, 0, 0.25, -0.432, -0.25, -0.432,
    0, 0, -0.25, -0.432, -0.5, 0,
    0, 0, -0.5, 0, -0.25, 0.432,
    -0.125, 0.216, 0.375, 0.216, 0.125, -0.216],
  // 41 //
  [0, 0, -0.25, -0.432, -0.5, 0,
    0, 0, -0.5, 0, -0.25, 0.432,
    0, 0, -0.25, 0.432, 0.25, 0.432,
    0.125, 0.216, 0.375, -0.216, -0.125, -0.216],
  // 42 //
  [0, 0, -0.25, -0.432, -0.5, 0,
    0, 0, 0.25, -0.432, 0.5, 0,
    0, 0, -0.25, 0.432, 0.25, 0.432,
    -0.25, 0.864, 0.25, 0.864, 0, 0.432],
  // 43 //
  [0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, -0.5, 0, -0.25, 0.432,
    0, 0, 0.25, -0.432, -0.25, -0.432,
    0.375, 0.216, 0.625, 0.648, 0.875, 0.216],
  // 44 //
  [0, 0, -0.25, -0.432, -0.5, 0,
    0, 0, 0.25, -0.432, 0.5, 0,
    0, 0, -0.25, 0.432, 0.25, 0.432,
    0.375, -0.216, 0.875, -0.216, 0.625, -0.648],
  // 45 //
  [0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, -0.5, 0, -0.25, 0.432,
    0, 0, 0.25, -0.432, -0.25, -0.432,
    0, -0.432, 0.25, -0.864, -0.25, -0.864],
  // 46 //
  [0, 0, -0.25, -0.432, -0.5, 0,
    0, 0, 0.25, -0.432, 0.5, 0,
    0, 0, -0.25, 0.432, 0.25, 0.432,
    -0.375, -0.216, -0.625, -0.648, -0.875, -0.216],
  // 47 //
  [0, 0, 0.25, 0.432, 0.5, 0,
    0, 0, -0.5, 0, -0.25, 0.432,
    0, 0, 0.25, -0.432, -0.25, -0.432,
    -0.375, 0.216, -0.875, 0.216, -0.625, 0.648],
  // 48 //
  [-0.125, 0.216, 0.125, -0.216, -0.375, -0.216,
    -0.125, 0.216, 0.375, 0.216, 0.125, -0.216,
    0.375, 0.216, 0.125, 0.648, 0.625, 0.648,
    -0.375, -0.216, -0.125, -0.648, -0.625, -0.648],
  // 49 //
  [-0.125, 0.216, 0.125, -0.216, -0.375, -0.216,
    -0.125, 0.216, 0.375, 0.216, 0.125, -0.216,
    0.375, 0.216, 0.875, 0.216, 0.625, -0.216,
    -0.375, -0.216, -0.875, -0.216, -0.625, 0.216],
  // 50 //
  [-0.375, 0.216, 0.125, 0.216, -0.125, -0.216,
    -0.125, -0.216, 0.125, 0.216, 0.375, -0.216,
    -0.375, 0.216, -0.625, 0.648, -0.125, 0.648,
    0.375, -0.216, 0.625, -0.648, 0.125, -0.648],
  // 51 //
  [-0.375, 0.216, 0.125, 0.216, -0.125, -0.216,
    -0.125, -0.216, 0.125, 0.216, 0.375, -0.216,
    -0.375, 0.216, -0.625, -0.216, -0.875, 0.216,
    0.375, -0.216, 0.625, 0.216, 0.875, -0.216],
  // 52 //
  [-0.25, 0, 0, 0.432, 0.25, 0,
    -0.25, 0, 0, -0.432, 0.25, 0,
    0, 0.432, 0.25, 0.864, 0.5, 0.432,
    0, -0.432, -0.25, -0.864, -0.5, -0.432],
  // 53 //
  [-0.25, 0, 0, 0.432, 0.25, 0,
    -0.25, 0, 0, -0.432, 0.25, 0,
    0, 0.432, -0.25, 0.864, -0.5, 0.432,
    0, -0.432, 0.25, -0.864, 0.5, -0.432],
  // 54 //
  [-0.375, 0.216, 0.125, 0.216, -0.125, -0.216,
    -0.125, -0.216, 0.125, 0.216, 0.375, -0.216,
    -0.5, 0, -0.75, 0.432, -0.25, 0.432,
    0.25, -0.432, 0.5, 0, 0.75, -0.432],
  // 55 //
  [-0.375, 0.216, 0.125, 0.216, -0.125, -0.216,
    -0.125, -0.216, 0.125, 0.216, 0.375, -0.216,
    -0.375, 0.216, -0.875, 0.216, -0.625, 0.648,
    0.375, -0.216, 0.875, -0.216, 0.625, -0.648],
  // 56 //
  [-0.25, 0, 0, 0.432, 0.25, 0,
    -0.25, 0, 0, -0.432, 0.25, 0,
    -0.25, 0.432, 0, 0.864, 0.25, 0.432,
    -0.25, -0.432, 0.25, -0.432, 0, -0.864],
  // 57 //
  [-0.25, 0, 0, 0.432, 0.25, 0,
    -0.25, 0, 0, -0.432, 0.25, 0,
    0, 0.432, -0.25, 0.864, 0.25, 0.864,
    -0.25, -0.864, 0, -0.432, 0.25, -0.864],
  // 58 //
  [-0.125, 0.216, 0.125, -0.216, -0.375, -0.216,
    -0.125, 0.216, 0.375, 0.216, 0.125, -0.216,
    0.25, 0.432, 0.75, 0.432, 0.5, 0,
    -0.5, 0, -0.25, -0.432, -0.75, -0.432],
  // 59 //
  [-0.125, 0.216, 0.125, -0.216, -0.375, -0.216,
    -0.125, 0.216, 0.375, 0.216, 0.125, -0.216,
    0.375, 0.216, 0.625, 0.648, 0.875, 0.216,
    -0.375, -0.216, -0.625, -0.648, -0.875, -0.216],
  // 60 //
  [-0.25, 0.216, 0, 0.648, 0.25, 0.216,
    -0.25, 0.216, 0, -0.216, -0.5, -0.216,
    0.25, 0.216, 0.5, -0.216, 0, -0.216,
    -0.25, 0.216, 0.25, 0.216, 0, -0.216],
  // 61 //
  [-0.25, -0.216, -0.5, 0.216, 0, 0.216,
    0.25, -0.216, 0, 0.216, 0.5, 0.216,
    -0.25, -0.216, 0.25, -0.216, 0, -0.648,
    -0.25, -0.216, 0, 0.216, 0.25, -0.216],
  // 62 //
  [-0.25, 0.432, 0, 0.864, 0.25, 0.432,
    -0.25, 0, 0, 0.432, 0.25, 0,
    -0.25, -0.432, 0, 0, 0.25, -0.432,
    -0.25, -0.864, 0, -0.432, 0.25, -0.864],
  // 63 //
  [-0.25, 0.864, 0.25, 0.864, 0, 0.432,
    -0.25, 0.432, 0.25, 0.432, 0, 0,
    -0.25, 0, 0.25, 0, 0, -0.432,
    -0.25, -0.432, 0.25, -0.432, 0, -0.864]
]


class GameCreaturesDrawer extends WController {
  constructor () {
    super()
    this.elCanvasCPU = null
    this.elCanvasGPU = null
    this.canvasContext2D = null
    this.display = ''
    this.width = 512
    this.height = 512
    this.info = 'creature'
    this.paused = true // 'true' n'affiche rien, mais la boucle continue de tourner
    this.frames = 0 // images dessinées depuis la dernière mesure
    this.measured = 0 // l'instant de la dernière mesure

    this.listen(['simuCreaturesPause', 'simuCreaturesPlay'])
    this.observeItems([CREATURES_ITEMS.display, CREATURES_ITEMS.width, CREATURES_ITEMS.height, CREATURES_ITEMS.info])
  }

  // arrêt de la boucle sans fin d'affichage
  destroy () {
    this.unsetAnimationFrame()
    this.elCanvasCPU = null
    this.elCanvasGPU = null
    this.canvasContext2D = null
    this.simuCreaturesPauseDispatched()
  }

  simuCreaturesPauseDispatched () {
    this.paused = true
    creaturesTimeDraw.fill(0.0)
    this.announce(0)
  }

  simuCreaturesPlayDispatched () {
    this.paused = false
    this.frames = 0
    this.measured = window.performance.now()
    this.announce(0)
  }

  // l'état et les mesures, pour le panneau
  announce (fps) {
    this.emit('simuCreaturesState', {playing: !this.paused, fps, time: creaturesTimeDraw.reduce((t, v) => t + v, 0) / creaturesTimeDraw.length})
  }

  // initialise les éléments d'affichage
  initElements (elCanvasCPU, elCanvasGPU) {
    this.elCanvasCPU = elCanvasCPU
    this.elCanvasGPU = elCanvasGPU
    // affichage du bon canvas en fonction du mode d'affichage
    this.updateDisplay()
    this.updateSize()
    // initialisation du canvas pour l'affichage par le CPU
    this.canvasContext2D = this.elCanvasCPU.getContext('2d', {alpha: false})
    // lancement de la boucle sans fin
    this.setAnimationFrame('draw')
  }

  itemsChanged (items) {
    const s = creaturesSettings(items)
    if (this.display !== s.display) {
      this.display = s.display
      this.updateDisplay()
    }
    if (this.width !== s.width || this.height !== s.height) {
      this.width = s.width
      this.height = s.height
      this.updateSize()
    }
    this.info = s.info
  }

  // permute l'affichage entre le CPU et le GPU
  updateDisplay () {
    if ((this.elCanvasCPU === null) || (this.elCanvasGPU === null) || (this.display === '')) { return }
    this.elCanvasCPU.hidden = this.display !== 'cpu'
    this.elCanvasGPU.hidden = this.display === 'cpu'
  }

  // change la taille des deux canvas
  updateSize () {
    if ((this.elCanvasCPU === null) || (this.elCanvasGPU === null)) { return }
    for (const canvas of [this.elCanvasCPU, this.elCanvasGPU]) {
      canvas.setAttribute('width', `${this.width}`)
      canvas.setAttribute('height', `${this.height}`)
    }
  }

  // affichage pendant une frame
  draw () {
    if (this.display === '' || this.paused) { return }
    const start = window.performance.now()
    if (this.display === 'cpu') {
      if (this.canvasContext2D !== null) {
        if (this.info === 'creature') {
          this.drawCreature()
        } else if (this.info === 'terreau') {
          this.drawTerreau()
        } else if (this.info === 'humus') {
          this.drawHumus()
        }
      }
    } else if (creaturesGpu.gpuDevice !== null) {
      creaturesGpuRenderCreature.render(this.info) // 'creature, 'terreau' ou 'humus'
    }
    const end = window.performance.now()
    this.frames += 1
    creaturesTimeDraw.push(end - start)
    creaturesTimeDraw.shift()
    // une mesure par seconde
    if (end - this.measured >= 1000) {
      this.announce(Math.round(this.frames * 1000 / (end - this.measured)))
      this.frames = 0
      this.measured = end
    }
  }

  drawCreature () {
    const {ctx} = this.clearContext()
    for (let i = 0; i < CREATURES_MAX_POPULATION; i++) {
      const alive = creaturesData.getAlive(i)
      if (alive === CREATURES_ALIVE_ALIVE) {
        const type = creaturesData.getType(i)
        const {triangles, color1, color2, color3, color4} = creaturesData.getShape(i)
        const {x, y} = creaturesData.getPosition(i)

        if (type === CREATURES_TYPE_ALGUE) {
          const shape = CREATURES_SHAPE_CPU[triangles]
          ctx.fillStyle = COLORS_64_CPU[color1]
          ctx.strokeStyle = COLORS_64_CPU[color1]
          ctx.beginPath()
          ctx.moveTo(x + CREATURES_DISPLAY_SIZE * shape[0], y - CREATURES_DISPLAY_SIZE * shape[1])
          ctx.lineTo(x + CREATURES_DISPLAY_SIZE * shape[2], y - CREATURES_DISPLAY_SIZE * shape[3])
          ctx.lineTo(x + CREATURES_DISPLAY_SIZE * shape[4], y - CREATURES_DISPLAY_SIZE * shape[5])
          ctx.closePath()
          ctx.fill()
          ctx.fillStyle = COLORS_64_CPU[color2]
          ctx.strokeStyle = COLORS_64_CPU[color2]
          ctx.beginPath()
          ctx.moveTo(x + CREATURES_DISPLAY_SIZE * shape[6], y - CREATURES_DISPLAY_SIZE * shape[7])
          ctx.lineTo(x + CREATURES_DISPLAY_SIZE * shape[8], y - CREATURES_DISPLAY_SIZE * shape[9])
          ctx.lineTo(x + CREATURES_DISPLAY_SIZE * shape[10], y - CREATURES_DISPLAY_SIZE * shape[11])
          ctx.closePath()
          ctx.fill()
          ctx.fillStyle = COLORS_64_CPU[color3]
          ctx.strokeStyle = COLORS_64_CPU[color3]
          ctx.beginPath()
          ctx.moveTo(x + CREATURES_DISPLAY_SIZE * shape[12], y - CREATURES_DISPLAY_SIZE * shape[13])
          ctx.lineTo(x + CREATURES_DISPLAY_SIZE * shape[14], y - CREATURES_DISPLAY_SIZE * shape[15])
          ctx.lineTo(x + CREATURES_DISPLAY_SIZE * shape[16], y - CREATURES_DISPLAY_SIZE * shape[17])
          ctx.closePath()
          ctx.fill()
          ctx.fillStyle = COLORS_64_CPU[color4]
          ctx.strokeStyle = COLORS_64_CPU[color4]
          ctx.beginPath()
          ctx.moveTo(x + CREATURES_DISPLAY_SIZE * shape[18], y - CREATURES_DISPLAY_SIZE * shape[19])
          ctx.lineTo(x + CREATURES_DISPLAY_SIZE * shape[20], y - CREATURES_DISPLAY_SIZE * shape[21])
          ctx.lineTo(x + CREATURES_DISPLAY_SIZE * shape[22], y - CREATURES_DISPLAY_SIZE * shape[23])
          ctx.closePath()
          ctx.fill()
        }
        if (type === CREATURES_TYPE_PLANT) {
          ctx.fillRect(x - CREATURES_DISPLAY_SIZE / 2, y - CREATURES_DISPLAY_SIZE / 4, CREATURES_DISPLAY_SIZE, CREATURES_DISPLAY_SIZE / 2)
        }
        if ((type === CREATURES_TYPE_CHAMP) || (type === CREATURES_TYPE_PLANT)) {
          ctx.fillRect(x - CREATURES_DISPLAY_SIZE / 4, y - CREATURES_DISPLAY_SIZE / 2, CREATURES_DISPLAY_SIZE / 2, CREATURES_DISPLAY_SIZE)
        }
        if (type === CREATURES_TYPE_HERBI) {
          ctx.fillRect(x - CREATURES_DISPLAY_SIZE / 2, y - CREATURES_DISPLAY_SIZE / 2, CREATURES_DISPLAY_SIZE, CREATURES_DISPLAY_SIZE)
        }
        if (type === CREATURES_TYPE_DETRI) {
          ctx.beginPath()
          ctx.moveTo(x - CREATURES_DISPLAY_SIZE / 2, y - CREATURES_DISPLAY_SIZE / 2)
          ctx.lineTo(x + CREATURES_DISPLAY_SIZE / 2, y - CREATURES_DISPLAY_SIZE / 2)
          ctx.lineTo(x, y + CREATURES_DISPLAY_SIZE / 2)
          ctx.closePath()
          ctx.fill()
        }
        if (type === CREATURES_TYPE_CARNI) {
          ctx.beginPath()
          ctx.moveTo(x - CREATURES_DISPLAY_SIZE / 2, y + CREATURES_DISPLAY_SIZE / 2)
          ctx.lineTo(x, y - CREATURES_DISPLAY_SIZE / 2)
          ctx.lineTo(x + CREATURES_DISPLAY_SIZE / 2, y + CREATURES_DISPLAY_SIZE / 2)
          ctx.closePath()
          ctx.fill()
        }
      }
    }
  }

  // affichage de la quantité de terreau dans chaque case avec un niveau de gris
  drawTerreau () {
    const {ctx, width, height} = this.clearContext()
    const count = width * height / CREATURES_CELLS_SIZE_SQUARED
    for (let i = 0; i < count; i++) {
      const terreau = creaturesData.getTerreau(i) / CREATURES_MAX_TERREAU * 255
      const {x, y} = creaturesData.groundXY(i)
      ctx.fillStyle = `rgb(${terreau}, ${terreau}, ${terreau})`
      ctx.fillRect(x * CREATURES_CELLS_SIZE, y * CREATURES_CELLS_SIZE, CREATURES_CELLS_SIZE, CREATURES_CELLS_SIZE)
    }
  }

  // affichage de la quantité d'humus dans chaque case avec un niveau de gris
  drawHumus () {
    const {ctx, width, height} = this.clearContext()
    const count = width * height / CREATURES_CELLS_SIZE_SQUARED
    for (let i = 0; i < count; i++) {
      const humus = creaturesData.getHumus(i) / CREATURES_MAX_HUMUS * 255
      const {x, y} = creaturesData.groundXY(i)
      ctx.fillStyle = `rgb(${humus}, ${humus}, ${humus})`
      ctx.fillRect(x * CREATURES_CELLS_SIZE, y * CREATURES_CELLS_SIZE, CREATURES_CELLS_SIZE, CREATURES_CELLS_SIZE)
    }
  }

  clearContext () {
    const ctx = this.canvasContext2D
    const width = creaturesData.getWidth()
    const height = creaturesData.getHeight()
    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = CREATURES_COLOR_BACKGROUND_CPU
    ctx.fillRect(0, 0, width, height)
    return {ctx, width, height}
  }

  // _index (x, y) { return y === undefined ? x : y * this.width + x }
}

// ////////////////////////////////////////////
// 3. Le contrôleur
// ////////////////////////////////////////////

/** Les items de configuration. */
export const CREATURES_ITEMS = {
  width: 'simu-creatures-width',
  height: 'simu-creatures-height',
  population: 'simu-creatures-population',
  type: 'simu-creatures-type',
  ground: 'simu-creatures-ground',
  info: 'simu-creatures-info',
  display: 'simu-creatures-display'
}

/**
 * Les réglages, lus dans les items (valeurs par défaut si absents, bornés sinon).
 * @param {object} [items] - Les items `simu-creatures-*`.
 * @returns {{width: number, height: number, population: number, type: number, ground: string, info: string, display: string}} Les réglages.
 */
export const creaturesSettings = (items = {}) => {
  const type = toInteger(items[CREATURES_ITEMS.type], {fallback: CREATURES_TYPE_ALGUE, min: CREATURES_TYPE_ALGUE, max: 0x3f})
  const ground = items[CREATURES_ITEMS.ground]
  const info = items[CREATURES_ITEMS.info]
  return {
    // les dimensions : multiples de 8
    width: toInteger(items[CREATURES_ITEMS.width], {fallback: 512, min: CREATURES_MIN_WIDTH, max: CREATURES_MAX_WIDTH, step: 8}),
    height: toInteger(items[CREATURES_ITEMS.height], {fallback: 512, min: CREATURES_MIN_HEIGHT, max: CREATURES_MAX_HEIGHT, step: 8}),
    population: toInteger(items[CREATURES_ITEMS.population], {fallback: 100, min: CREATURES_MIN_POPULATION, max: CREATURES_MAX_POPULATION}),
    type,
    ground: CREATURES_GROUND_OPTIONS.some(o => o.value === ground) ? ground : '40-30',
    info: ['creature', 'terreau', 'humus'].includes(info) ? info : 'creature',
    display: items[CREATURES_ITEMS.display] === 'gpu' ? 'gpu' : 'cpu'
  }
}

/**
 * La population et le sol (anciennement dans le composant 'GameCreatures') : une nouvelle population quand la
 * taille ou la population change, un nouveau sol quand sa fertilité change.
 * @listens simuCreaturesNew - Une nouvelle population, tirée au hasard.
 * @item {in} simu-creatures-* - Les réglages (`CREATURES_ITEMS`).
 */
export class SimuCreaturesController extends WController {
  constructor () {
    super()
    this.width = 0
    this.height = 0
    this.population = 0
    this.ground = ''
    this.type = CREATURES_TYPE_ALGUE
    this.listen('simuCreaturesNew')
    this.observeItems(Object.values(CREATURES_ITEMS))
  }

  itemsChanged (items) {
    const s = creaturesSettings(items)
    let rerun = false
    if (this.width !== s.width) {
      this.width = s.width
      creaturesData.setWidth(s.width)
      rerun = true
    }
    if (this.height !== s.height) {
      this.height = s.height
      creaturesData.setHeight(s.height)
      rerun = true
    }
    if (this.population !== s.population) {
      this.population = s.population
      creaturesData.setPopulation(s.population)
      rerun = true
    }
    this.type = s.type
    if (this.ground !== s.ground) {
      this.ground = s.ground
      if (!rerun) { this.creaturesNewGround() }
    }
    if (rerun) { this.simuCreaturesNewDispatched() }
  }

  typeFromFood (food) {
    if (food & CREATURES_FOOD_CREATURES) { return CREATURES_TYPE_CARNI }
    if (food & CREATURES_FOOD_PLANT) { return CREATURES_TYPE_HERBI }
    if (food & CREATURES_FOOD_HUMUS) { return CREATURES_TYPE_DETRI }

    if (food & CREATURES_FOOD_TERREAU) {
      if (food & CREATURES_FOOD_SUN) {
        return CREATURES_TYPE_PLANT
      } else {
        return CREATURES_TYPE_CHAMP
      }
    } else {
      return CREATURES_TYPE_ALGUE
    }
  }

  // crée une nouvelle population
  // entrée uniform : width, height, population
  simuCreaturesNewDispatched () {
    const start = window.performance.now()
    const width = creaturesData.getWidth()
    const height = creaturesData.getHeight()
    const population = creaturesData.getPopulation()

    // supprime toutes les créatures du tableau des créatures
    for (let i = 0; i < CREATURES_MAX_POPULATION; i++) { creaturesData.setAlive(CREATURES_ALIVE_EMPTY, i) }
    // initialisation des créatures
    for (let i = 0; i < population; i++) {
      // génération du génotype
      // contrainte du génotype en fonction des paramètres de configuration
      let ok = false
      let food = 0
      let type = 0
      while (!ok) {
        food = random.int(CREATURES_FOOD_SUN, CREATURES_FOOD_ALL) // DEBUG
        type = this.typeFromFood(food)
        ok = type & this.type
      }
      // traduction génotype => brain
      // traduction génotype => phénotype
      creaturesData.setAlive(CREATURES_ALIVE_ALIVE, i)
      creaturesData.setFood(food, i)
      creaturesData.setType(type, i)
      // debug : forme et couleurs complètement aléatoires
      creaturesData.setShape({
        triangles: random.int(0, 63),
        color1: random.int(0, 63),
        color2: random.int(0, 63),
        color3: random.int(0, 63),
        color4: random.int(0, 63)
      }, i)
      // position initiale aléatoire
      const x = random.float(0, width)
      const y = random.float(0, height)
      creaturesData.setPosition(x, y, i)
    }
    this.creaturesNewGround()
    console.log('SimuCreaturesController.simuCreaturesNewDispatched', {width, height, population, time: (window.performance.now() - start).toFixed(1)})
  }

  // initialisation du sol
  creaturesNewGround () {
    const start = window.performance.now()
    const p = this.ground.split('-')
    const ph = parseInt(p[0], 10)
    const pc = parseInt(p[1], 10)
    creaturesData.locked += 1

    const count = creaturesData.getWidth() * creaturesData.getHeight() / CREATURES_CELLS_SIZE_SQUARED

    for (let i = 0; i < count; i++) {
      const terreau = random.int(0, 100) >= ph ? 0 : random.int(0, CREATURES_MAX_TERREAU / 2)
      const humus = random.int(0, 100) >= pc ? 0 : random.int(0, CREATURES_MAX_HUMUS / 2)
      const {x, y} = creaturesData.groundXY(i)
      creaturesData.setPheromonA(0, x, y)
      creaturesData.setPheromonB(0, x, y)
      creaturesData.setHumus(humus, x, y)
      creaturesData.setTerreau(terreau, x, y)
    }

    creaturesData.locked -= 1
    console.log('SimuCreaturesController.creaturesNewGround', (window.performance.now() - start).toFixed(1))
  }
}
export const simuCreaturesController = new SimuCreaturesController()

export const creaturesDrawer = new GameCreaturesDrawer()

// ////////////////////////////////////////////
// 4. La vue
// ////////////////////////////////////////////

css(/* css */ `
simu-creatures { display: block; }
simu-creatures-board { display: block; min-width: 0; }
simu-creatures-board .scr-stage { display: flex; justify-content: center; }
simu-creatures-board canvas { display: block; max-width: 100%; height: auto; border-radius: .3rem;
  box-shadow: var(--rc-elevation-1); background: ${CREATURES_COLOR_BACKGROUND_CPU}; }
simu-creatures-panel .scr-warning { margin: 0; padding: .4rem .6rem; border-radius: .4rem; font-size: .85rem;
  color: var(--rc-text-strong); background: light-dark(oklch(95% .05 85), oklch(32% .06 85)); }
`, {name: 'simu-creatures'})

/**
 * L'image : deux canvas (affichage par le processeur ou par le GPU), à leur taille en pixels, réduits si la place
 * manque. Démarre la boucle d'affichage et le GPU au montage, les arrête au démontage.
 */
export class SimuCreaturesBoard extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="scr-stage">
        <canvas name="cpu" width="512" height="512"></canvas>
        <canvas name="gpu" width="512" height="512" hidden></canvas>
      </div>`)
    const elCanvasCPU = this.element.querySelector('[name="cpu"]')
    const elCanvasGPU = this.element.querySelector('[name="gpu"]')
    creaturesDrawer.initElements(elCanvasCPU, elCanvasGPU)
    // initialisation du GPU :
    // creaturesGpu..gpuAdapter, creaturesGpu..gpuDevice, creaturesGpu..canvasContextGPU, creaturesGpu..canvasFormat
    // creaturesData.configUniform, creaturesData.creaturesStorage, creaturesData.genomeStorage, creaturesData.groundStorage
    creaturesGpu.initializeAPI(elCanvasGPU).then(() => {
      if (creaturesGpu.gpuDevice === null) { return }
      creaturesGpu.initBindGroups() // creaturesGpuXXX.bindGroupLayout, creaturesGpuXXX.bindGroups
      creaturesGpu.initPipeline() // creaturesGpuXXX.pipeline
    })
  }

  detach () {
    creaturesDrawer.destroy() // arrête l'affichage
    creaturesGpu.destroy() // libère les ressources utilisées par le GPU
  }
}
WComponent.define('simu-creatures-board', SimuCreaturesBoard)

const options = list => list.map(o => `${o.item}#${o.value}`).join('|')

/**
 * Le panneau, à droite de l'image (dessous sur téléphone) : les commandes, les mesures, les réglages. Il ne connaît
 * la simulation que par les items et les événements.
 * @fires simuCreaturesPlay - Lance la simulation.
 * @fires simuCreaturesPause - Arrête la simulation.
 * @fires simuCreaturesNew - Une nouvelle population, tirée au hasard.
 * @listens simuCreaturesState - La lecture et les mesures.
 * @item {in/out} simu-creatures-* - Les réglages (`CREATURES_ITEMS`).
 */
export class SimuCreaturesPanel extends WComponent {
  attach () {
    const slider = (key, label, min, max, step, value, unit = '') =>
      `<label class="simu-row"><span>${label}</span><rc-slider data-item="${CREATURES_ITEMS[key]}" min="${min}" max="${max}" step="${step}" value="${value}" unit="${unit}" label="${label}"></rc-slider></label>`
    const select = (key, label, list, value) =>
      `<label class="simu-row"><span>${label}</span><rc-select data-item="${CREATURES_ITEMS[key]}" value="${value}" options="${options(list)}"></rc-select></label>`
    this.innerHTML(/* html */ `
      <section>
        <h3>Commandes</h3>
        <p class="scr-warning">En chantier : les créatures sont tirées au hasard et ne bougent pas encore.</p>
        <div class="simu-buttons">
          <rc-text-button name="play" data-event="simuCreaturesPlay" title="Lance l'affichage"><rc-icon icon="remoteplay"></rc-icon>Lecture</rc-text-button>
          <rc-text-button name="pause" data-event="simuCreaturesPause" title="Arrête l'affichage" hidden><rc-icon icon="remotepause"></rc-icon>Pause</rc-text-button>
          <rc-text-button data-event="simuCreaturesNew" title="Une nouvelle population, tirée au hasard"><rc-icon icon="dices"></rc-icon>Nouvelle</rc-text-button>
        </div>
      </section>
      <section>
        <h3>Mesures</h3>
        <div class="simu-line"><span>Images par seconde</span><span name="fps">0</span></div>
        <div class="simu-line"><span>Dessin (ms)</span><span name="time">0</span></div>
      </section>
      <section>
        <h3>Affichage</h3>
        ${select('info', 'Affiché', CREATURES_INFO_OPTIONS, 'creature')}
        ${select('display', 'Dessin', CREATURES_DISPLAY_OPTIONS, 'cpu')}
      </section>
      <section>
        <h3>Population</h3>
        <p class="simu-note">Une nouvelle population est tirée quand un de ces réglages change.</p>
        ${slider('width', 'Largeur', CREATURES_MIN_WIDTH, CREATURES_MAX_WIDTH, 8, 512, 'px')}
        ${slider('height', 'Hauteur', CREATURES_MIN_HEIGHT, CREATURES_MAX_HEIGHT, 8, 512, 'px')}
        ${slider('population', 'Population', CREATURES_MIN_POPULATION, CREATURES_MAX_POPULATION, 1, 100)}
        ${select('type', 'Créatures', CREATURES_TYPE_OPTIONS, CREATURES_TYPE_ALGUE)}
      </section>
      <section>
        <h3>Sol</h3>
        ${select('ground', 'Fertilité', CREATURES_GROUND_OPTIONS, '40-30')}
      </section>`)
    const q = selector => this.element.querySelector(selector)
    this.elPlay = q('[name="play"]')
    this.elPause = q('[name="pause"]')
    this.elFps = q('[name="fps"]')
    this.elTime = q('[name="time"]')
    this.listen('simuCreaturesState')
  }

  simuCreaturesStateDispatched ({playing, fps, time}) {
    this.elPlay.hidden = playing
    this.elPause.hidden = !playing
    this.elFps.textContent = formatNumber(fps, {locale: 'fr-FR', decimals: 0})
    this.elTime.textContent = formatNumber(time, {locale: 'fr-FR', decimals: 1})
  }
}
WComponent.define('simu-creatures-panel', SimuCreaturesPanel)

// l'aide : deux onglets (principe, mode d'emploi), repris de l'ancienne aide
const HELP_PRINCIPLE = `
### Une vie artificielle (en chantier)

Les créatures doivent évoluer dans un environnement infini (un tore) :

- elles se nourrissent, en absorbant la lumière solaire, en décomposant le terreau et l'humus, ou en se dévorant
  entre elles ;
- elles se reproduisent (reproduction asexuée ou sexuée) ;
- elles possèdent un génome qui se transmet d'une génération à l'autre, avec des mutations ;
- elles possèdent un cerveau, un réseau de neurones dont les poids sont définis par leur génome ;
- elles possèdent des caractéristiques physiques (le phénotype) qui dépendent de leur génome : déplacement,
  perception de leur environnement… ;
- elles peuvent mourir, de vieillesse ou dévorées par une autre créature.

Les calculs doivent être faits par le GPU et par le processeur (selon qu'ils se parallélisent ou non).

### Ce qui est fait

Les données partagées entre le processeur et le GPU, le tirage d'une population au hasard (des types choisis) et
l'affichage des créatures et du sol, par le processeur ou par le GPU. La simulation elle-même (énergie, déplacements,
cerveau, reproduction) reste à écrire : les créatures ne bougent pas.
`

const HELP_GUIDE = `
### Les commandes

- **Lecture** / **Pause** : lance ou arrête l'affichage.
- **Nouvelle** : une nouvelle population, tirée au hasard.

### Les mesures

- **Images par seconde** : la fluidité de l'affichage.
- **Dessin** : le temps de dessin d'une image, en millisecondes (moyenne des dix dernières).

### L'affichage

- **Affiché** : les créatures, ou la quantité de terreau ou d'humus de chaque case du sol (de 8 × 8 pixels).
- **Dessin** : par le processeur (CPU) ou par la carte graphique (GPU).

### La population

Une nouvelle population est tirée quand un de ces réglages change :

- **Largeur**, **Hauteur** : la taille de la zone, en pixels (multiples de 8).
- **Population** : le nombre de créatures.
- **Créatures** : les types de créatures tirés (des algues seules jusqu'à l'écosystème complet, avec les carnivores).

### Le sol

La **fertilité** : entre parenthèses, le pourcentage de cases contenant du terreau, puis celui des cases contenant de
l'humus. Elle est prise en compte aussitôt.
`

const KEYS = [{key: 'F1', action: {event: 'gameHelp'}}]

/**
 * Créatures (chemin `#…/crt`, mode `creatures`) : l'en-tête, l'image et, à sa droite (dessous sur téléphone), le
 * panneau. L'aide (action `gameHelp` de l'en-tête, ou `F1`) : deux onglets, le principe et le mode d'emploi.
 * @listens gameHelp - Ouvre l'aide.
 */
export class SimuCreatures extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="crt" label="Créatures" actions="gameHelp"></view-title>
        <div class="simu-body">
          <simu-creatures-board></simu-creatures-board>
          <simu-creatures-panel class="simu-panel"></simu-creatures-panel>
        </div>
      </div>`)
    this.elHelp = null
    this.listen('gameHelp')
    keyboard.setViewKeys(KEYS, this)
  }

  gameHelpDispatched () {
    if (this.elHelp === null) {
      const tab = (value, label, icon, text) => `<rc-tab value="${value}" label="${label}" icon="${icon}"><div class="simu-help">${markdownToHtml(text)}</div></rc-tab>`
      const help = document.createElement('div')
      this.elementInnerHTML(help, /* html */ `
        <rc-dialog class="simu-help-dialog" label="Créatures : aide" closedby="any">
          <rc-tabs>
            ${tab('principle', 'Principe', 'graduationcap', HELP_PRINCIPLE)}
            ${tab('guide', "Mode d'emploi", 'bookopen', HELP_GUIDE)}
          </rc-tabs>
          <footer><rc-text-button data-close="ok" default>Fermer</rc-text-button></footer>
        </rc-dialog>`)
      this.elHelp = help.firstElementChild
      this.element.append(this.elHelp)
    }
    this.elHelp.setAttribute('open', '')
  }
}
WComponent.define('simu-creatures', SimuCreatures)
