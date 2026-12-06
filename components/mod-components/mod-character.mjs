import {WComponent, css, escapeHtml, itemStore} from 'ricochet/ricochet.mjs'

const ITEMS = {
  tab: 'modcharacter-tab', // l'onglet affiché
  archetype: 'modcharacter-archetype',
  role: 'modcharacter-role',
  function: 'modcharacter-function'
}
const DEFAULTS = {tab: 'archetype', archetype: 'hero', role: 'mentor', function: 'protagonist'}

// ////////////////////////////////////////////
// Archétypes de personnalité (Carol S. Pearson, d'après Jung)
// ////////////////////////////////////////////

const ARCHETYPE_GROUPS = {
  freedom: 'Besoin de liberté, de sens',
  belonging: 'Besoin d\'appartenance, de lien',
  mastery: 'Besoin de changer les choses',
  stability: 'Besoin de sécurité, de stabilité'
}

const ARCHETYPES = {
  innocent: {
    label: 'Innocent',
    group: 'freedom',
    desire: 'Être heureux, vivre dans un monde juste et simple',
    fear: 'Faire le mal, être puni',
    strategy: 'Bien faire, suivre les règles, faire confiance',
    shadow: 'Naïveté, déni de la réalité, dépendance',
    talent: 'Foi, optimisme, sincérité',
    pressure: 'Nie le problème, s\'en remet à l\'espoir ou à une autorité'
  },
  explorer: {
    label: 'Explorateur',
    group: 'freedom',
    desire: 'La liberté, découvrir le monde et se découvrir',
    fear: 'Être enfermé, se conformer, le vide intérieur',
    strategy: 'Partir, chercher, essayer du nouveau',
    shadow: 'Errance, instabilité, incapacité à s\'engager',
    talent: 'Autonomie, curiosité, fidélité à soi',
    pressure: 'S\'en va, cherche une autre voie plutôt que de se soumettre'
  },
  sage: {
    label: 'Sage',
    group: 'freedom',
    desire: 'La vérité, comprendre le monde',
    fear: 'Être trompé, l\'ignorance',
    strategy: 'S\'informer, réfléchir, analyser',
    shadow: 'Paralysie par l\'analyse, détachement, inaction',
    talent: 'Sagesse, lucidité, intelligence',
    pressure: 'Analyse, demande des preuves, temporise avant d\'agir'
  },
  everyman: {
    label: 'Homme ordinaire',
    group: 'belonging',
    desire: 'Appartenir au groupe, être reconnu comme un égal',
    fear: 'Être exclu, se faire remarquer',
    strategy: 'Être comme tout le monde, la solidarité',
    shadow: 'Conformisme, perte de sa personnalité',
    talent: 'Réalisme, empathie, simplicité',
    pressure: 'Suit le groupe, cherche le consensus, évite de se démarquer'
  },
  lover: {
    label: 'Amoureux',
    group: 'belonging',
    desire: 'L\'intimité, la relation, le plaisir',
    fear: 'La solitude, ne pas être aimé',
    strategy: 'Séduire, se rendre attirant, s\'attacher',
    shadow: 'Se perdre dans l\'autre, jalousie, dépendance',
    talent: 'Passion, dévouement, gratitude',
    pressure: 'Agit pour l\'être aimé, quitte à tout sacrifier'
  },
  jester: {
    label: 'Bouffon',
    group: 'belonging',
    desire: 'Vivre l\'instant, s\'amuser',
    fear: 'L\'ennui, être ennuyeux',
    strategy: 'Jouer, plaisanter, surprendre',
    shadow: 'Frivolité, fuite du sérieux, cruauté de la moquerie',
    talent: 'Joie, légèreté, regard décalé',
    pressure: 'Plaisante, dédramatise, refuse de prendre la situation au sérieux'
  },
  hero: {
    label: 'Héros',
    group: 'mastery',
    desire: 'Prouver sa valeur par l\'action',
    fear: 'La faiblesse, la lâcheté',
    strategy: 'Devenir fort, compétent, affronter l\'épreuve',
    shadow: 'Arrogance, besoin d\'un ennemi, obsession de gagner',
    talent: 'Courage, détermination',
    pressure: 'Fonce, affronte de face, refuse l\'aide'
  },
  outlaw: {
    label: 'Rebelle',
    group: 'mastery',
    desire: 'Renverser ce qui ne fonctionne pas, la révolution',
    fear: 'L\'impuissance, la résignation',
    strategy: 'Perturber, provoquer, détruire',
    shadow: 'Glisse vers la violence ou le crime',
    talent: 'Liberté radicale, audace',
    pressure: 'Transgresse la règle, provoque l\'affrontement'
  },
  magician: {
    label: 'Magicien',
    group: 'mastery',
    desire: 'Comprendre les lois cachées et transformer la réalité',
    fear: 'Les conséquences imprévues de ses actes',
    strategy: 'Développer une vision et la réaliser',
    shadow: 'Manipulation, pouvoir qui corrompt',
    talent: 'Vision, solutions où chacun gagne',
    pressure: 'Change les règles du jeu, manipule la situation'
  },
  caregiver: {
    label: 'Protecteur',
    group: 'stability',
    desire: 'Protéger et prendre soin des autres',
    fear: 'L\'égoïsme, l\'ingratitude',
    strategy: 'Se dévouer, aider',
    shadow: 'Sacrifice de soi, culpabilisation, étouffement des autres',
    talent: 'Compassion, générosité',
    pressure: 'S\'occupe des autres avant soi, jusqu\'à s\'épuiser'
  },
  creator: {
    label: 'Créateur',
    group: 'stability',
    desire: 'Créer une œuvre qui dure',
    fear: 'La médiocrité, une vision non réalisée',
    strategy: 'Concevoir, construire, maîtriser son art',
    shadow: 'Perfectionnisme, ego, isolement dans son projet',
    talent: 'Imagination, sens de l\'esthétique',
    pressure: 'Invente une solution originale, s\'enferme dans son projet'
  },
  ruler: {
    label: 'Souverain',
    group: 'stability',
    desire: 'Le contrôle, l\'ordre',
    fear: 'Le chaos, être renversé',
    strategy: 'Exercer le pouvoir, organiser',
    shadow: 'Autoritarisme, méfiance, refus de déléguer',
    talent: 'Responsabilité, leadership',
    pressure: 'Prend le commandement, impose l\'ordre'
  }
}

// ////////////////////////////////////////////
// Rôles narratifs (Christopher Vogler, Le Guide du scénariste)
// ////////////////////////////////////////////

const ROLES = {
  hero: {
    label: 'Héros',
    purpose: 'Celui à travers qui le lecteur vit l\'histoire ; il part, change, apprend, se sacrifie',
    when: 'Tout au long du récit',
    use: 'Un personnage secondaire peut être le héros de sa propre sous-intrigue'
  },
  mentor: {
    label: 'Mentor',
    purpose: 'Aide, enseigne, donne un don (objet, conseil, motivation) ; conscience du héros',
    when: 'Avant le passage du premier seuil, puis aux moments de doute',
    use: 'Un ancien, un voisin, un collègue ; il peut être défaillant ou déchu, ou disparaître pour obliger le héros à agir seul'
  },
  guardian: {
    label: 'Gardien du seuil',
    purpose: 'Teste le héros à l\'entrée d\'un monde nouveau ; obstacle, pas forcément ennemi',
    when: 'Aux passages : premier seuil, approche de l\'épreuve',
    use: 'Portier, garde, bureaucrate, rival ; une fois compris ou contourné, il peut devenir un allié'
  },
  herald: {
    label: 'Messager',
    purpose: 'Annonce le changement, apporte l\'appel à l\'aventure',
    when: 'Au début (l\'appel), puis aux relances de l\'intrigue',
    use: 'Un inconnu, une lettre, un appel ; il peut être bienveillant, neutre ou au service de l\'ennemi'
  },
  shapeshifter: {
    label: 'Changeforme',
    purpose: 'Change d\'apparence ou d\'allégeance ; installe le doute chez le héros et le lecteur',
    when: 'À tout moment : il entretient le suspense',
    use: 'Souvent l\'être aimé, un associé, un allié douteux ; tout personnage peut porter ce masque un temps'
  },
  shadow: {
    label: 'Ombre',
    purpose: 'Le côté obscur : l\'antagoniste, ou ce que le héros refoule en lui ; un défi à sa hauteur',
    when: 'Présence croissante, jusqu\'à l\'épreuve suprême',
    use: 'Les lieutenants du méchant ; l\'Ombre peut aussi être intérieure, ou un allié qui se retourne'
  },
  ally: {
    label: 'Allié',
    purpose: 'Compagnon de route : aide, conseille, sert de conscience ou d\'humour ; humanise le héros',
    when: 'Après le premier seuil, pendant les épreuves',
    use: 'Ami, acolyte, animal ; permet au héros de dire ce qu\'il pense'
  },
  trickster: {
    label: 'Filou',
    purpose: 'Provoque le rire, dégonfle les ego, appelle au changement par le désordre',
    when: 'Après une tension, pour détendre ; quand tout se fige',
    use: 'Clown, farceur, malin ; il peut servir le héros comme l\'Ombre'
  }
}

// ////////////////////////////////////////////
// Fonctions dramatiques (Dramatica) : 8 archétypes, chacun une fonction d'action et une de décision
// ////////////////////////////////////////////

const FUNCTIONS = {
  protagonist: {
    label: 'Protagoniste',
    action: ['Poursuivre', 'Poursuit le but de l\'histoire ; il est le moteur de l\'effort'],
    decision: ['Faire réfléchir', 'Pousse les autres à peser le pour et le contre, à adopter son plan'],
    opposite: 'antagonist',
    note: 'Généralement le personnage principal'
  },
  antagonist: {
    label: 'Antagoniste',
    action: ['Empêcher', 'Veut que le but ne soit pas atteint'],
    decision: ['Faire reconsidérer', 'Pousse chacun, le protagoniste compris, à revenir sur son soutien à la quête'],
    opposite: 'protagonist',
    note: 'Généralement le méchant de l\'histoire'
  },
  guardian: {
    label: 'Gardien',
    action: ['Aider', 'Participe directement à l\'effort, protège le protagoniste'],
    decision: ['Conscience', 'Rappelle la morale ; renonce à un bénéfice immédiat à cause de ses conséquences'],
    opposite: 'contagonist',
    note: 'Souvent un mentor : il éduque, initie, apporte un code moral'
  },
  contagonist: {
    label: 'Contagoniste',
    action: ['Entraver', 'Détourne le protagoniste de sa route, le ralentit, sans s\'opposer au but lui-même'],
    decision: ['Tentation', 'Pousse à saisir un bénéfice en croyant pouvoir éviter les conséquences'],
    opposite: 'guardian',
    note: 'Ambigu (ami ou ennemi ?), souvent du côté de l\'antagoniste'
  },
  reason: {
    label: 'Raison',
    action: ['Maîtrise', 'Se concentre sur une tâche, un domaine, à l\'exclusion de tout le reste'],
    decision: ['Logique', 'Décide par le raisonnement seul, calmement, sans émotion'],
    opposite: 'emotion',
    note: 'Peu sympathique au lecteur : on lui ajoute souvent une part d\'émotion'
  },
  emotion: {
    label: 'Émotion',
    action: ['Absence de maîtrise', 'Réagit à tout en même temps, brouillon, impulsif'],
    decision: ['Sentiment', 'Décide selon ce qu\'il ressent, sans penser aux conséquences ni à une autre voie'],
    opposite: 'reason',
    note: 'Passionné, immodéré'
  },
  sidekick: {
    label: 'Acolyte',
    action: ['Soutenir', 'Appuie l\'effort sans y participer directement : il fournit la pelle, il ne creuse pas'],
    decision: ['Foi', 'Croit sans preuve ; sa conviction inspire, mais il ne sait pas lire un obstacle comme un signe'],
    opposite: 'skeptic',
    note: 'Fidèle ; l\'antagoniste a aussi ses acolytes, qui peuvent se retourner'
  },
  skeptic: {
    label: 'Sceptique',
    action: ['S\'opposer', 'Dénigre chaque action, persuadé qu\'elle échouera, mais participe par loyauté'],
    decision: ['Incrédulité', 'Certain que quelque chose est faux, refuse d\'accepter'],
    opposite: 'sidekick',
    note: 'Montre le côté négatif d\'un effort (Han Solo face à Luke)'
  }
}

const TABS = {
  archetype: {
    label: 'Archétype',
    url: 'https://ecrireetinspirer.com/personnages-et-archetypes-de-jung/',
    title: 'Personnages et archétypes de Jung (Écrire et inspirer)'
  },
  role: {
    label: 'Rôle',
    url: 'https://en.wikipedia.org/wiki/Mythic_structure',
    title: 'Le Guide du scénariste de Christopher Vogler (Wikipédia)'
  },
  function: {
    label: 'Fonctions',
    url: 'https://www.scenarmag.fr/dramatica-theorie-expliquee/',
    title: 'Dramatica : la théorie expliquée (Scenar Mag)'
  }
}

// les lignes d'une fiche : [titre, texte]
const field = (title, text) => `<dt>${escapeHtml(title)}</dt><dd>${escapeHtml(text)}</dd>`

const CARDS = {
  archetype: key => {
    const a = ARCHETYPES[key]
    return field('Désir', a.desire) + field('Peur', a.fear) + field('Stratégie', a.strategy) + field('Ombre', a.shadow) +
      field('Talent', a.talent) + field('Sous pression', a.pressure)
  },
  role: key => {
    const r = ROLES[key]
    return field('Fonction', r.purpose) + field('Quand', r.when) + field('Usage', r.use)
  },
  function: key => {
    const f = FUNCTIONS[key]
    return field(`Action : ${f.action[0]}`, f.action[1]) + field(`Décision : ${f.decision[0]}`, f.decision[1]) +
      field('Opposé', FUNCTIONS[f.opposite].label) + field('Note', f.note)
  }
}
const LISTS = {archetype: ARCHETYPES, role: ROLES, function: FUNCTIONS}

// les options des listes : les archétypes groupés par besoin
const archetypeOptions = () => Object.entries(ARCHETYPES)
  .map(([value, {label, group}]) => ({value, label, group: ARCHETYPE_GROUPS[group]}))
const plainOptions = list => Object.entries(list).map(([value, {label}]) => `${label}#${value}`).join('|')

css(`
mod-character { display: grid; gap: .5rem; }
mod-character rc-tabs > [role="tablist"] > button { padding: .4em .45em; }
mod-character rc-tab { display: grid; gap: .5rem; padding-top: .5rem; }
mod-character rc-tab[hidden] { display: none; }
mod-character dl {
  display: grid; gap: .1rem; margin: 0; padding: .4rem .5rem; border-radius: .4rem;
  background: var(--rc-surface-raised); font-size: .9em; line-height: 1.35;
}
mod-character dt { color: var(--rc-text-strong); font-weight: 600; }
mod-character dt:not(:first-child) { margin-top: .3rem; }
mod-character dd { margin: 0; }
mod-character .mc-note { font-size: .8em; color: var(--rc-text-muted); }
`, {name: 'mod-character'})

/**
 * Le module « Personnage » : une aide à la création des fiches de personnage d'un roman, surtout pour les personnages
 * secondaires, en trois onglets (remplace le module des profils MBTI).
 *
 * - **Archétype** : les 12 archétypes de personnalité de Carol S. Pearson (d'après Jung), groupés par besoin ; pour
 *   chacun, désir, peur, stratégie, ombre, talent, et sa réaction sous pression.
 * - **Rôle** : les 8 rôles narratifs de Christopher Vogler (voyage du héros) ; pour chacun, sa fonction dans le
 *   parcours du héros, le moment où il intervient, et son usage pour un personnage secondaire.
 * - **Fonctions** : les 8 archétypes de Dramatica, chacun une fonction d'action et une fonction de décision (16 en
 *   tout) ; pour chacun, ses deux fonctions, son opposé et une remarque.
 *
 * L'en-tête du module porte le lien externe de l'onglet affiché. Une fiche n'est réécrite que quand son choix change.
 *
 * ```html
 * <mod-container header="Personnage" module="character" content="mod-character"></mod-container>
 * ```
 *
 * @item {in,out} modcharacter-tab - L'onglet : `archetype`, `role`, `function`.
 * @item {in,out} modcharacter-archetype - L'archétype affiché.
 * @item {in,out} modcharacter-role - Le rôle affiché.
 * @item {in,out} modcharacter-function - L'archétype Dramatica affiché.
 */
export class ModCharacter extends WComponent {
  attach () {
    const links = Object.entries(TABS).map(([tab, {url, title}]) =>
      `<rc-icon-button flat size="18" icon="globe" title="${escapeHtml(title)}" data-url="${url}" data-tab="${tab}" hidden></rc-icon-button>`).join('')
    const tab = (key, extra = '') => `
      <rc-tab value="${key}" label="${TABS[key].label}">
        <rc-select data-item="${ITEMS[key]}" label="${TABS[key].label}"${key === 'archetype' ? '' : ` options="${plainOptions(LISTS[key])}"`}></rc-select>
        <dl name="${key}"></dl>${extra}
      </rc-tab>`
    this.innerHTML(/* html */ `
      <span slot="module-actions">${links}</span>
      <rc-tabs data-item="${ITEMS.tab}">
        ${tab('archetype')}
        ${tab('role')}
        ${tab('function', '<div class="mc-note">Une histoire complète attribue les 16 fonctions. Un personnage complexe en ' +
          'réunit plusieurs, venues d\'archétypes différents, mais jamais deux fonctions opposées.</div>')}
      </rc-tabs>`)
    const element = this.element
    element.querySelector(`[data-item="${ITEMS.archetype}"]`)._component.options = archetypeOptions()
    this.elLinks = [...element.querySelectorAll('[data-tab]')]
    this.elCards = Object.fromEntries(Object.keys(TABS).map(key => [key, element.querySelector(`dl[name="${key}"]`)]))
    this.shown = {}
    const missing = Object.keys(ITEMS).filter(key => itemStore().get(ITEMS[key]) === undefined)
    if (missing.length > 0) { this.setItems(missing.map(key => ({item: ITEMS[key], value: DEFAULTS[key]}))) }
    this.observeItems(Object.values(ITEMS))
  }

  itemsChanged (items) {
    const tab = TABS[items[ITEMS.tab]] === undefined ? DEFAULTS.tab : items[ITEMS.tab]
    if (tab !== this.shown.tab) {
      this.shown.tab = tab
      for (const link of this.elLinks) { link.hidden = link.dataset.tab !== tab }
    }
    for (const key of Object.keys(TABS)) {
      const value = LISTS[key][items[ITEMS[key]]] === undefined ? DEFAULTS[key] : items[ITEMS[key]]
      if (value === this.shown[key]) { continue }
      this.shown[key] = value
      this.elCards[key].innerHTML = CARDS[key](value)
    }
  }
}
WComponent.define('mod-character', ModCharacter)
