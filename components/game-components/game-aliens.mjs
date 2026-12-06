import {WComponent, WController, css, displayMode, keyboard, markdownToHtml} from 'ricochet/ricochet.mjs'
import {random, formatNumber, circlesOverlap, localDateTime, setupCanvas, canvasPoint, loadImages, drawImageCentered,
  SoundBank} from 'ricochet/ricochet-utils.mjs'
import '/components/view-components/view-shared.mjs'

// Aliens, en quatre parties :
// 1. le modèle de la partie (AliensGame) : les règles, sans canvas ni navigateur ;
// 2. le contrôleur (AliensController, l'instance aliensController) : les états, la fin, les statistiques ;
// 3. le texte de l'aide ;
// 4. la vue (<game-aliens>) : le canvas, la boucle de Ricochet, les commandes, les sons.
// Les images et les sons sont dans /assets/aliens/.

// ////////////////////////////////////////////
// Le modèle de la partie
// ////////////////////////////////////////////

/** Le terrain du jeu, en pixels logiques (le canvas est mis à l'échelle). */
export const ALIENS_WIDTH = 1200
export const ALIENS_HEIGHT = 600
/** Le sol : un alien qui le dépasse débarque ; le canon ne vise pas en dessous. */
export const ALIENS_GROUND = ALIENS_HEIGHT - 150
/** L'axe de rotation du canon, et la distance de l'axe à la bouche. */
export const ALIENS_CANNON = {x: ALIENS_WIDTH / 2, y: ALIENS_HEIGHT - 34, mouth: 46}
/** La durée d'une explosion (21 vignettes de 20 ms) : un alien explosé occupe sa place jusqu'à la fin. */
export const ALIENS_EXPLOSION_TIME = 21 * 20

/** Les règles (inchangées depuis l'ancien jeu). */
export const ALIENS_RULES = Object.freeze({
  alienRadius: 32, // le rayon de collision d'un alien
  alienCount: 4, // les aliens à l'écran, au plus (explosions comprises)
  alienTime: 1000, // le délai entre deux apparitions d'alien, en ms
  alienColumnsEasy: [300, 450, 750, 900], // les colonnes d'apparition, score < 50
  alienColumns: [250, 350, 450, 750, 850, 950], // les colonnes d'apparition ensuite
  planeRadius: 32, // le rayon de collision d'un avion
  planeAltitude: [60, 400], // la bande d'altitude des avions
  planeTime: 5000, // le délai avant un avion, après le départ ou après le précédent
  ballCount: 3, // les boulets en vol, au plus
  ballSpeed: 0.3, // la vitesse d'un boulet, en pixels par ms
  ballRadius: 12, // le rayon de collision d'un boulet
  lives: 3, // les vies au départ
  lifeBonus: 12, // une vie de plus chaque fois que le score dépasse un multiple de 12
  alienPoints: 1, // un alien abattu
  planePoints: -10 // un avion abattu
})

// la vitesse des aliens et des avions, qui croît avec le score (tous les 20 points)
const speedOf = score => 0.1 + 0.015 * Math.trunc(score / 20)

/**
 * Une partie d'Aliens, sans canvas ni navigateur : l'état des objets, les règles, le temps. La vue fait avancer la
 * partie à chaque cycle de la boucle (`step(dt)`), transmet la visée et les tirs, et dessine l'état ; les sons
 * viennent des événements que renvoie `step()`.
 *
 * - **Canon** : fixe en bas, au milieu ; il vise le point donné par `aim(x, y)` (pas sous le sol). `fire()` tire un
 *   boulet par sa bouche, au plus 3 en vol.
 * - **Aliens** : un toutes les secondes, au plus 4 à l'écran ; ils tombent dans une des colonnes d'apparition (plus
 *   nombreuses à partir de 50 points), d'autant plus vite que le score est haut. Abattu : +1 et une explosion (il garde
 *   sa place pendant l'explosion) ; au sol : une vie de moins.
 * - **Avion** : 5 s après le départ, puis 5 s après la fin du précédent, il traverse l'écran à une altitude au hasard,
 *   à la vitesse des aliens. Abattu : −10 (le score peut devenir négatif).
 * - **Vies** : 3 au départ ; une de plus quand le score dépasse 12, 24, 36… ; à zéro, la partie est finie.
 * - **Temps** : `time`, la somme des `dt` de la partie (la durée de jeu) ; chaque objet a son âge (`age`), et une
 *   explosion son temps écoulé (`boom`) : la vue en tire la vignette à dessiner.
 *
 * Le hasard vient de `random` de Ricochet : une graine fixe rend une partie reproductible (tests).
 */
export class AliensGame {
  constructor () { this.reset() }

  /** Une nouvelle partie. */
  reset () {
    this.angle = 0 // l'angle du canon, en radians (0 : vertical)
    this.balls = [] // {x, y, vx, vy, radius, age}
    this.aliens = [] // {x, y, vy, radius, exploded, boom}
    this.plane = null // {x, y, vx, radius, fromRight, exploded, boom}
    this.score = 0
    this.lives = ALIENS_RULES.lives
    this.nextLife = ALIENS_RULES.lifeBonus
    this.alienTime = ALIENS_RULES.alienTime
    this.planeTime = ALIENS_RULES.planeTime
    this.time = 0
    this.kills = 0 // les aliens abattus
    this.planesHit = 0 // les avions abattus
    this.over = false
  }

  /** La bouche du canon. */
  get mouth () {
    return {x: ALIENS_CANNON.x + ALIENS_CANNON.mouth * Math.sin(this.angle), y: ALIENS_CANNON.y - ALIENS_CANNON.mouth * Math.cos(this.angle)}
  }

  /**
   * Oriente le canon vers un point (ignoré sous le sol, ou partie finie).
   * @param {number} x - Le point visé.
   * @param {number} y - Le point visé.
   */
  aim (x, y) {
    if (this.over || y >= ALIENS_GROUND) { return }
    this.angle = Math.atan2(x - ALIENS_CANNON.x, ALIENS_CANNON.y - y)
  }

  /**
   * Tire un boulet, s'il en reste (au plus 3 en vol).
   * @returns {boolean} Si un boulet est parti.
   */
  fire () {
    if (this.over || this.balls.length >= ALIENS_RULES.ballCount) { return false }
    const {x, y} = this.mouth
    this.balls.push({x, y, vx: ALIENS_RULES.ballSpeed * Math.sin(this.angle), vy: -ALIENS_RULES.ballSpeed * Math.cos(this.angle), radius: ALIENS_RULES.ballRadius, age: 0})
    return true
  }

  /**
   * Fait avancer la partie.
   * @param {number} dt - Le temps écoulé, en ms.
   * @returns {string[]} Ce qui s'est passé, dans l'ordre : `landed` (un alien au sol), `hit` (un alien abattu),
   *   `plane` (un avion abattu), `bonus` (une vie de plus), `over` (la partie est finie).
   */
  step (dt) {
    if (this.over) { return [] }
    const events = []
    this.time += dt
    // les aliens : la chute, le sol, la fin des explosions
    for (const alien of this.aliens) {
      if (alien.exploded) {
        alien.boom += dt
      } else {
        alien.y += alien.vy * dt
        if (alien.y > ALIENS_GROUND) {
          alien.landed = true
          this.lives--
          events.push('landed')
        }
      }
    }
    this.aliens = this.aliens.filter(alien => !alien.landed && !(alien.exploded && alien.boom >= ALIENS_EXPLOSION_TIME))
    // les boulets : sortis par le haut ou les côtés
    for (const ball of this.balls) {
      ball.x += ball.vx * dt
      ball.y += ball.vy * dt
      ball.age += dt
    }
    this.balls = this.balls.filter(b => b.y + b.radius >= 0 && b.x + b.radius >= 0 && b.x - b.radius <= ALIENS_WIDTH)
    // l'avion : la traversée, puis 5 s avant le suivant
    const plane = this.plane
    if (plane !== null) {
      if (plane.exploded) {
        plane.boom += dt
      } else {
        plane.x += plane.vx * dt
      }
      if ((plane.exploded && plane.boom >= ALIENS_EXPLOSION_TIME) || plane.x + plane.radius < 0 || plane.x - plane.radius > ALIENS_WIDTH) {
        this.plane = null
        this.planeTime = ALIENS_RULES.planeTime
      }
    }
    // un nouvel alien (le délai continue de courir tant que les 4 places sont prises)
    this.alienTime -= dt
    if (this.alienTime < 0 && this.aliens.length < ALIENS_RULES.alienCount) {
      const columns = this.score < 50 ? ALIENS_RULES.alienColumnsEasy : ALIENS_RULES.alienColumns
      this.aliens.push({x: random.pick(columns), y: -ALIENS_RULES.alienRadius, vy: speedOf(this.score), radius: ALIENS_RULES.alienRadius, exploded: false, boom: 0})
      this.alienTime = ALIENS_RULES.alienTime
    }
    // un nouvel avion (pas d'autre tant qu'il vole)
    if (this.plane === null) {
      this.planeTime -= dt
      if (this.planeTime < 0) {
        const fromRight = random.bool()
        this.plane = {
          x: fromRight ? ALIENS_WIDTH + ALIENS_RULES.planeRadius : -ALIENS_RULES.planeRadius,
          y: random.int(ALIENS_RULES.planeAltitude[0], ALIENS_RULES.planeAltitude[1]),
          vx: speedOf(this.score) * (fromRight ? -1 : 1),
          radius: ALIENS_RULES.planeRadius,
          fromRight,
          exploded: false,
          boom: 0
        }
      }
    }
    // les collisions : un boulet n'abat qu'une cible
    this.balls = this.balls.filter(ball => {
      const alien = this.aliens.find(a => !a.exploded && circlesOverlap(ball, a))
      if (alien !== undefined) {
        alien.exploded = true
        this.score += ALIENS_RULES.alienPoints
        this.kills++
        events.push('hit')
        return false
      }
      if (this.plane !== null && !this.plane.exploded && circlesOverlap(ball, this.plane)) {
        this.plane.exploded = true
        this.score += ALIENS_RULES.planePoints
        this.planesHit++
        events.push('plane')
        return false
      }
      return true
    })
    // la fin ; sinon le bonus
    if (this.lives <= 0) {
      this.over = true
      events.push('over')
    } else if (this.score > this.nextLife) {
      this.lives++
      this.nextLife += ALIENS_RULES.lifeBonus
      events.push('bonus')
    }
    return events
  }
}

// ////////////////////////////////////////////
// Le contrôleur de la partie
// ////////////////////////////////////////////

/** Les fonds d'écran, un au hasard par partie. */
export const ALIENS_BACKGROUNDS = 6

/**
 * La partie d'Aliens : le modèle (`AliensGame`), son état, la fin et les statistiques. Créé à l'import du module
 * (`aliensController`) : la partie survit quand on quitte la vue, en pause ; elle est perdue au rechargement de la page.
 *
 * - **États** : `ready` (l'accueil, avant la première partie), `playing`, `paused`, `over` (perdue).
 * - **Avancer** : la vue appelle `update(dt)` à chaque cycle de la boucle (pas d'événement par image) ; elle reçoit
 *   ce qui s'est passé (`landed`, `hit`, `plane`, `bonus`, `over`) pour les sons.
 * - **Viser, tirer** : `aim(x, y)`, `fire()`, appelés par la vue (souris, doigt).
 * - **Ordres** : `aliensStart` (commencer, recommencer après la fin, ou reprendre), `aliensPause`, `aliensNew` (une
 *   nouvelle partie : celle en cours est abandonnée).
 * - **Fin** : `gameEnded` pour les statistiques ; `lost` (une partie se termine toujours par la perte des vies), avec le
 *   score et la durée de jeu (le temps du jeu : il ne compte ni les pauses ni l'onglet masqué) ; `abandoned` pour une
 *   partie commencée remplacée par une autre.
 *
 * @listens aliensStart - Commencer (accueil, fin) ou reprendre (pause).
 * @listens aliensPause - Mettre en pause une partie en cours.
 * @listens aliensNew - Une nouvelle partie, la partie en cours abandonnée.
 * @fires aliensStateChanged - `{state}` : `ready`, `playing`, `paused`, `over`.
 * @fires gameEnded - `{game: 'aliens', outcome, score, duration, at, device, details: {kills, planesHit}}`.
 */
export class AliensController extends WController {
  constructor () {
    super()
    this.game = new AliensGame()
    this.state = 'ready'
    this.background = 1 // le fond de la partie (1 à 6)
    this.listen(['aliensStart', 'aliensPause', 'aliensNew'])
  }

  /** Une partie commencée et pas finie. */
  get started () { return (this.state === 'playing' || this.state === 'paused') && this.game.time > 0 }

  aliensStartDispatched () {
    if (this.state === 'paused') {
      this.#set('playing')
    } else if (this.state === 'ready' || this.state === 'over') {
      this.#newGame()
    }
  }

  aliensPauseDispatched () { if (this.state === 'playing') { this.#set('paused') } }

  aliensNewDispatched () {
    if (this.started) { this.#stats('abandoned') }
    this.#newGame()
  }

  /**
   * Fait avancer la partie en cours.
   * @param {number} dt - Le temps écoulé, en ms.
   * @returns {string[]} Ce qui s'est passé (voir `AliensGame.step()`).
   */
  update (dt) {
    if (this.state !== 'playing') { return [] }
    const events = this.game.step(dt)
    if (this.game.over) {
      this.#stats('lost')
      this.#set('over')
    }
    return events
  }

  /** Oriente le canon (partie en cours). */
  aim (x, y) { if (this.state === 'playing') { this.game.aim(x, y) } }

  /** Tire (partie en cours) ; `true` si un boulet est parti. */
  fire () { return this.state === 'playing' && this.game.fire() }

  #newGame () {
    this.game.reset()
    this.background = random.int(1, ALIENS_BACKGROUNDS)
    this.#set('playing')
  }

  #set (state) {
    this.state = state
    this.emit('aliensStateChanged', {state})
  }

  #stats (outcome) {
    const {score, time, kills, planesHit} = this.game
    this.emit('gameEnded', {
      game: 'aliens',
      outcome,
      score,
      duration: Math.round(time / 1000),
      at: localDateTime(),
      device: displayMode === 'phone' ? 'phone' : 'pc',
      details: {kills, planesHit}
    })
  }
}

/** La partie d'Aliens, créée à l'import. */
export const aliensController = new AliensController()

// ////////////////////////////////////////////
// L'aide
// ////////////////////////////////////////////

const helpText = () => `
### Le but

Des aliens descendent du ciel. Abattez-les avec le canon avant qu'ils ne touchent le sol, mais épargnez les avions qui
traversent l'écran.

### La règle

- Le canon vise ${displayMode === 'phone' ? 'le doigt ; un toucher tire' : 'le pointeur de la souris ; un clic tire'} un boulet.
  **Trois boulets** au plus sont en vol.
- Un alien abattu rapporte **1 point**. Un avion abattu en coûte **10** : le score peut devenir négatif.
- Un alien qui touche le sol coûte **une vie**. On commence avec **3 vies**, et l'on en gagne une chaque fois que le
  score dépasse 12, 24, 36…
- **Quatre aliens** au plus sont à l'écran. Ils tombent d'autant plus vite que le score est haut (tous les 20 points),
  et viennent de plus de colonnes à partir de 50 points.
- La partie se termine quand il n'y a plus de vie.

### Les commandes

${displayMode === 'phone' ? HELP_PHONE : HELP_PC}

Le score et la durée de jeu de chaque partie sont gardés pour les statistiques.
`

const HELP_PC = `| Commande | Action |
| --- | --- |
| Souris | viser |
| Clic | tirer |
| \`Espace\` | commencer, reprendre, rejouer |
| \`P\` ou \`Échap\` | mettre en pause |
| \`F1\` | cette aide |

La partie se met en pause toute seule quand on quitte la vue ou que l'onglet est masqué ; elle reprend là où elle en
était. Le bouton du haut-parleur, dans l'en-tête, coupe ou remet le son.`

const HELP_PHONE = `| Geste | Action |
| --- | --- |
| Toucher le ciel | viser et tirer |
| Toucher l'écran d'accueil | commencer |
| Bouton pause (en haut à gauche) | mettre en pause : reprendre, nouvelle partie, aide |

**Téléphone en travers** : le jeu prend tout l'écran ; remettre le téléphone droit pour retrouver la page (le son, dans
le menu ⋮ de l'en-tête). La partie se met en pause toute seule quand on tourne le téléphone, quand on change
d'application ou quand l'écran s'éteint ; elle reprend là où elle en était.`

// ////////////////////////////////////////////
// La vue
// ////////////////////////////////////////////

const ASSETS = import.meta.resolve('/assets/aliens/') // par la carte des imports (index.html)
const IMAGES = {
  carriage: 'carriage.png',
  barrel: 'barrel.png',
  alien: 'alien.png',
  life: 'life.png',
  planeLeft: 'plane-left.png',
  planeRight: 'plane-right.png',
  ball: 'ball-8x8.png',
  explosion: 'explosion-128x128.png'
}
const SOUNDS = {shot: 'shot.wav', hit: 'alien-hit.mp3', landed: 'alien-landed.mp3', bonus: 'bonus.mp3', over: 'game-over.wav'}
// le son de chaque événement de la partie, et son volume
const EVENT_SOUNDS = {landed: ['landed', 0.8], hit: ['hit', 0.8], plane: ['hit', 0.8], bonus: ['bonus', 1], over: ['over', 0.25]}
const VOLUME_ITEM = 'game-aliens-volume' // 'yes' (par défaut) ou 'no'
const FRAME = 20 // la durée d'une vignette des animations, en ms
const CARRIAGE = {x: ALIENS_WIDTH / 2 - 20, y: ALIENS_HEIGHT - 42} // le coin de l'affût
const BARREL = {width: 32, height: 64, pivotY: 50 / 64} // le fût, et son axe de rotation
const PLANE_SIZE = 64

// une seule fois pour la page : les images (attendues avant de jouer) et les sons (jamais attendus)
let imagesLoading = null
const loadAliensImages = () => {
  imagesLoading ??= loadImages(Object.fromEntries(Object.entries(IMAGES).map(([name, file]) => [name, ASSETS + file])))
  return imagesLoading
}
const sounds = new SoundBank(Object.fromEntries(Object.entries(SOUNDS).map(([name, file]) => [name, ASSETS + file])))

const KEYS = [
  {key: [' ', 'Enter'], action: {event: 'aliensStart'}},
  {key: ['p', 'P', 'Escape'], action: {event: 'aliensPause'}},
  {key: 'F1', action: {event: 'gameHelp'}}
]

// le viseur : une croix rouge de 32 px (bordée de sombre, visible sur tous les fonds), le point chaud au centre
const ALIENS_CURSOR_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" fill="none">
<g stroke="#300" stroke-width="5" stroke-linecap="round"><path d="M16 2v10M16 20v10M2 16h10M20 16h10"/><circle cx="16" cy="16" r="8"/></g>
<g stroke="#f22" stroke-width="2.5" stroke-linecap="round"><path d="M16 2v10M16 20v10M2 16h10M20 16h10"/><circle cx="16" cy="16" r="8"/></g></svg>`
const ALIENS_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(ALIENS_CURSOR_SVG)}") 16 16, crosshair`
// en fin de partie, le délai avant le bouton « Rejouer » : les clics de tir lancés d'avance ne relancent pas une partie
const ALIENS_REPLAY_DELAY = 1500

css(`
game-aliens .al-body { display: grid; justify-items: center; padding: 1rem; }
game-aliens .al-stage { position: relative; width: min(100%, ${ALIENS_WIDTH}px, (100dvh - 11.5rem) * ${ALIENS_WIDTH / ALIENS_HEIGHT}); border-radius: .4rem; overflow: hidden;
  background: #223 center / cover no-repeat; user-select: none; container-type: inline-size; }
game-aliens .al-stage > canvas { display: block; cursor: ${ALIENS_CURSOR}; touch-action: none; }
game-aliens .al-overlay { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: .8rem;
  padding: 1rem; text-align: center; color: #fff; background: rgb(0 0 0 / .45); cursor: pointer; }
game-aliens .al-overlay[hidden] { display: none; }
game-aliens .al-overlay h2 { margin: 0; font: 400 clamp(1.8rem, 8cqw, 6rem)/1 Impact, 'Arial Narrow', sans-serif; letter-spacing: .05em;
  color: #fde68a; text-shadow: 0 .2rem .6rem rgb(0 0 0 / .6); }
game-aliens .al-overlay p { margin: 0; font-size: clamp(.9rem, 2.2cqw, 1.4rem); text-shadow: 0 .1rem .3rem rgb(0 0 0 / .8); }
game-aliens .al-overlay .al-score { font: 400 clamp(1.5rem, 6cqw, 4rem)/1 Impact, 'Arial Narrow', sans-serif; color: #fff; }
game-aliens .al-overlay .al-buttons { display: flex; gap: .6rem; flex-wrap: wrap; justify-content: center; }
game-aliens .al-overlay[data-state="over"] { cursor: default; }
game-aliens .al-overlay .al-late { animation: al-late 0s ${ALIENS_REPLAY_DELAY}ms both; }
@keyframes al-late { from { visibility: hidden; } to { visibility: visible; } }
game-aliens .al-overlay rc-text-button > button { color: var(--rc-text); font-size: 1.1rem; }
game-aliens .al-pause { display: none; }
/* téléphone : le bouton pause en haut à gauche pendant la partie ; des textes plus serrés ; en travers, le jeu prend
   tout l'écran (par-dessus l'en-tête et le bandeau), centré sur fond noir */
[display-mode="phone"] game-aliens .al-body { padding: .5rem; }
[display-mode="phone"] game-aliens .al-overlay { gap: .4rem; padding: .5rem; }
[display-mode="phone"] game-aliens .al-overlay rc-text-button > button { font-size: 1rem; }
[display-mode="phone"] game-aliens .al-stage[data-state="playing"] .al-pause { display: block; position: absolute; top: .3rem; left: .3rem;
  color: #fff; filter: drop-shadow(0 0 .15rem rgb(0 0 0 / .9)); }
@media (orientation: landscape) {
  [display-mode="phone"] game-aliens .al-body { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; padding: 0;
    background: #000; }
  [display-mode="phone"] game-aliens .al-stage { width: min(100dvw, 100dvh * ${ALIENS_WIDTH / ALIENS_HEIGHT}); border-radius: 0; }
  [display-mode="phone"] game-aliens .al-portrait { display: none; }
}
#aliens-help > dialog { width: min(44rem, calc(100vw - 2rem)); }
#aliens-help .al-help { max-height: min(32rem, 70vh); overflow-y: auto; padding: 0 .3rem; line-height: 1.45; }
#aliens-help .al-help h3 { margin: 1rem 0 .4rem; font-size: 1.05em; text-decoration: none; color: var(--rc-text-strong); }
#aliens-help .al-help :is(p, ul) { margin: .4rem 0; }
#aliens-help .al-help table { border-collapse: collapse; margin: .4rem 0; }
#aliens-help .al-help :is(th, td) { padding: .25rem .6rem; border-bottom: 1px solid var(--rc-border); text-align: left; vertical-align: top; }
#aliens-help .al-help code { padding: 0 .25em; border-radius: .25em; background: var(--rc-surface); }
`, {name: 'game-aliens'})

/**
 * Le jeu « Aliens » : un canvas de 1200 × 600 (mis à l'échelle de la largeur disponible), le fond de la partie en fond
 * CSS, les textes d'accueil, de pause et de fin en HTML par-dessus.
 *
 * - **Boucle** : pendant une partie seulement, la vue tient la boucle de Ricochet (`setAnimationFrame`) : `frameUpdate`
 *   fait avancer la partie et joue les sons, `frameRender` dessine. Hors partie (accueil, pause, fin), la boucle est
 *   relâchée : l'horloge de jeu s'arrête, l'image reste.
 * - **Pause automatique** : quand la vue est quittée ou que l'onglet est masqué ; la partie reprend au retour.
 * - **Commandes** : la souris vise (`pointermove`), un clic tire (`pointerdown`) ; le premier clic (« commencer »)
 *   autorise le son. Clavier : `Espace` commencer, reprendre, rejouer ; `P` ou `Échap` pause ; `F1` l'aide.
 * - **Téléphone** : un toucher vise et tire ; un bouton pause en haut à gauche pendant la partie (pas de clavier) ; en
 *   travers, la zone de jeu prend tout l'écran (CSS, `orientation: landscape`) ; tourner le téléphone met en pause.
 * - **En-tête** : le son (deux actions, haut-parleur ou haut-parleur barré, item `game-aliens-volume`) et l'aide.
 * - **Dessin** : le contexte 2D natif, en coordonnées logiques (`setupCanvas` de Ricochet) ; les vignettes du boulet et
 *   de l'explosion d'après l'âge des objets du modèle.
 *
 * ```html
 * <game-aliens></game-aliens>
 * ```
 *
 * @listens aliensStateChanged - Le texte par-dessus le canvas, la boucle tenue ou relâchée.
 * @listens gameHelp - L'aide (bouton de l'en-tête ou `F1`).
 * @fires aliensStart - Un clic sur le texte d'accueil (en fin de partie : le bouton « Rejouer », après 1,5 s, ou `Espace`).
 * @fires aliensPause - L'onglet masqué, la vue quittée, le téléphone tourné, le bouton pause (téléphone).
 */
export class GameAliens extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="alx" label="Aliens" actions="aliensSoundOff aliensSoundOn gameHelp"></view-title>
        <div class="al-body">
          <div class="al-stage">
            <canvas></canvas>
            <rc-icon-button class="al-pause" flat icon="pausecircle" size="2rem" title="Pause" data-event="aliensPause"></rc-icon-button>
            <div class="al-overlay" aria-live="polite"></div>
          </div>
        </div>
      </div>`)
    this.elStage = this.element.querySelector('.al-stage')
    this.elCanvas = this.element.querySelector('canvas')
    this.elOverlay = this.element.querySelector('.al-overlay')
    this.elHelp = null
    this.view = setupCanvas(this.elCanvas, ALIENS_WIDTH, ALIENS_HEIGHT)
    this.images = null
    this.observeDom(this.elCanvas, 'pointermove', 'canvasMoved')
    this.observeDom(this.elCanvas, 'pointerdown', 'canvasPressed')
    this.observeDom(this.elOverlay, 'click', 'overlayClicked')
    this.observeDom(document, 'visibilitychange', 'pageVisibility')
    if (displayMode === 'phone') {
      this.orientation = matchMedia('(orientation: landscape)')
      this.observeDom(this.orientation, 'change', 'orientationChanged')
    }
    keyboard.setViewKeys(KEYS, this)
    this.listen(['aliensStateChanged', 'gameHelp'])
    this.observeItems([VOLUME_ITEM])
    sounds.load()
    this.#overlay('loading')
    loadAliensImages().then(images => {
      if (!this.element.isConnected) { return }
      this.images = images
      this.#show()
    }, error => {
      console.error('Aliens : les images ne peuvent pas être chargées', error)
      this.#overlay('error')
    })
  }

  // la vue quittée : la partie en cours se met en pause (elle reprendra au retour)
  detach () { aliensController.aliensPauseDispatched() }

  itemsChanged (items) { sounds.muted = items[VOLUME_ITEM] === 'no' }

  // ---------------------------------------------------------------- état

  // l'état de la partie : le texte par-dessus, la boucle, l'image
  #show () {
    if (this.images === null) { return }
    const {state, background} = aliensController
    this.elStage.style.backgroundImage = `url(${ASSETS}background-${background}.png)`
    this.#overlay(state)
    if (state === 'playing') {
      this.setAnimationFrame('frameUpdate', 'frameRender')
    } else {
      this.unsetAnimationFrame()
      this.frameRender()
    }
  }

  #overlay (state) {
    const {score, time, kills} = aliensController.game
    const button = (event, label) => `<rc-text-button data-event="${event}">${label}</rc-text-button>`
    const minutes = Math.floor(time / 60000)
    const seconds = String(Math.floor(time / 1000) % 60).padStart(2, '0')
    const phone = displayMode === 'phone'
    const html = {
      loading: '<p>Chargement…</p>',
      error: '<p>Les images du jeu ne peuvent pas être chargées.</p>',
      ready: phone
        ? '<h2>ALIENS</h2><p>Toucher l\'écran pour commencer</p><p class="al-portrait">Plus grand : tourner le téléphone</p>'
        : '<h2>ALIENS</h2><p>Cliquer ou appuyer sur Espace pour commencer</p>',
      paused: `<h2>PAUSE</h2><div class="al-buttons">${button('aliensStart', 'Reprendre')}${button('aliensNew', 'Nouvelle partie')}${phone ? button('gameHelp', 'Aide') : ''}</div>
        ${phone ? '' : '<p>Espace pour reprendre</p>'}`,
      over: `<h2>PARTIE TERMINÉE</h2><div class="al-score">${formatNumber(score, {locale: 'fr-FR'})}</div>
        <p>${kills} alien${kills > 1 ? 's' : ''} abattu${kills > 1 ? 's' : ''} en ${minutes} min ${seconds} s</p>
        <div class="al-buttons al-late">${button('aliensStart', 'Rejouer')}</div>
        ${phone ? '' : '<p class="al-late">Espace pour rejouer</p>'}`,
      playing: ''
    }[state]
    this.elOverlay.hidden = state === 'playing'
    this.elOverlay.dataset.state = state
    this.elStage.dataset.state = state
    this.elOverlay.innerHTML = html
  }

  aliensStateChangedDispatched ({state}) {
    if (state === 'over') { this.#sound('over') }
    this.#show()
  }

  // un clic sur le texte de départ : commencer (les boutons de la pause et de la fin ont leur propre événement ; en fin de
  // partie, un clic ailleurs ne fait rien : le joueur tirait peut-être encore) ; ce clic autorise le son pour la page
  overlayClicked (e) {
    sounds.unlock()
    if (e.target.closest('rc-text-button') !== null || this.images === null || aliensController.state === 'over') { return }
    this.emit('aliensStart')
  }

  pageVisibility () { if (document.hidden) { this.emit('aliensPause') } }

  // le téléphone tourné : la zone de jeu change de taille sous le doigt, la partie se met en pause
  orientationChanged () { this.emit('aliensPause') }

  // ---------------------------------------------------------------- commandes

  canvasMoved (e) {
    const {x, y} = canvasPoint(this.elCanvas, e, ALIENS_WIDTH, ALIENS_HEIGHT)
    aliensController.aim(x, y)
  }

  canvasPressed (e) {
    if (aliensController.state !== 'playing') { return }
    e.preventDefault()
    sounds.unlock()
    this.canvasMoved(e)
    if (aliensController.fire()) { this.#sound('shot') }
  }

  // ---------------------------------------------------------------- boucle

  frameUpdate (time, dt) {
    for (const event of aliensController.update(dt)) { this.#sound(event) }
  }

  #sound (event) {
    if (event === 'shot') {
      sounds.play('shot')
      return
    }
    const [name, volume] = EVENT_SOUNDS[event] ?? []
    if (name !== undefined) { sounds.play(name, {volume}) }
  }

  frameRender () {
    const images = this.images
    if (images === null) { return }
    const {ctx, reset} = this.view
    const game = aliensController.game
    reset()
    for (const alien of game.aliens) {
      if (alien.exploded) {
        this.#explosion(alien)
      } else {
        drawImageCentered(ctx, images.alien, alien.x, alien.y)
      }
    }
    const plane = game.plane
    if (plane !== null) {
      if (plane.exploded) {
        this.#explosion(plane)
      } else {
        drawImageCentered(ctx, plane.fromRight ? images.planeRight : images.planeLeft, plane.x, plane.y, {width: PLANE_SIZE, height: PLANE_SIZE})
      }
    }
    // le canon : le fût tourne autour de son axe, l'affût est fixe
    drawImageCentered(ctx, images.barrel, ALIENS_CANNON.x, ALIENS_CANNON.y, {angle: game.angle, ...BARREL})
    ctx.drawImage(images.carriage, CARRIAGE.x, CARRIAGE.y)
    // les vies, vers la gauche ; le score, à droite
    const life = images.life
    for (let i = 0; i < game.lives; i++) {
      ctx.drawImage(life, ALIENS_WIDTH / 2 - 100 - i * (life.width + 10), ALIENS_HEIGHT - life.height - 10)
    }
    ctx.font = '32px Impact, "Arial Narrow", sans-serif'
    ctx.fillStyle = 'yellow'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(String(game.score), ALIENS_WIDTH / 2 + 100, ALIENS_HEIGHT - 10)
    // les boulets : 5 vignettes de 8 × 8, agrandies 3 fois
    for (const ball of game.balls) {
      const frame = Math.floor(ball.age / FRAME) % 5
      ctx.drawImage(images.ball, frame * 8, 0, 8, 8, ball.x - 12, ball.y - 12, 24, 24)
    }
  }

  // une explosion : 21 vignettes de 128 × 128, réduites aux trois quarts
  #explosion ({x, y, boom}) {
    const frame = Math.min(20, Math.floor(boom / FRAME))
    this.view.ctx.drawImage(this.images.explosion, frame * 128, 0, 128, 128, x - 48, y - 48, 96, 96)
  }

  // ---------------------------------------------------------------- aide

  gameHelpDispatched () {
    if (this.elHelp === null) {
      const help = document.createElement('div')
      this.elementInnerHTML(help, /* html */ `
        <rc-dialog id="aliens-help" label="Aliens : aide" closedby="any">
          <div class="al-help">${markdownToHtml(helpText())}</div>
          <footer><rc-text-button data-close="ok" default>Fermer</rc-text-button></footer>
        </rc-dialog>`)
      this.elHelp = help.firstElementChild
      this.element.append(this.elHelp)
    }
    this.emit('aliensPause')
    this.elHelp.setAttribute('open', '')
  }
}
WComponent.define('game-aliens', GameAliens)
