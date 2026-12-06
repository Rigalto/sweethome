import {WComponent, css, escapeHtml} from 'ricochet/ricochet.mjs'
import {universBricksIcon} from '/components/config/com-param-brick.mjs'

const TOPIC_ITEM = 'modincise-topic-$' // le thème affiché, propre à chaque brique
const NOTE_ITEM = 'modincise-note' // l'identifiant de la feuille du calepin sur les incises ; '0' : aucune
const GUIDE_URL = 'http://ffnetmodedemploi.free.fr/dialogue.php'

// les verbes des incises, par thème puis par groupe : [nom du groupe, verbes]
const TOPICS = {
  dia: {
    label: 'Dialogue',
    groups: [
      ['Neutre', 'Affirmer, affranchir (apprendre à qqun), apprendre, assurer, aviser, commenter, considérer, conter, déclarer, décrire, dire, émettre (un son), exprimer, formuler, narrer, observer, parler, penser tout haut, préciser, raconter, relater, remarquer, rappeler, (se) souvenir'],
      ['Échange', 'Bavarder, confier, converser, deviser, dialoguer, discourir, papoter, parler, saluer'],
      ['Question', 'Demander, interroger, questionner, (s\')enquérir, (s\')instruire'],
      ['Réponse', 'Conseiller, éluder, expliciter, expliquer, indiquer, répliquer, répondre, triompher'],
      ['Promesse', 'Jurer, mentir, prétendre, promettre'],
      ['Déroulement', 'Achever, (s\')adresser, ajouter, arrêter, compléter, conclure, couper, entamer, entrer en matière, finir, interrompre, intervenir, poursuivre, répéter, répondre, reprendre la parole, terminer']
    ]
  },
  dis: {
    label: 'Discussion',
    groups: [
      ['Argumentation', 'Alléguer, apprendre (à quelqu\'un), arguer, argumenter, assener, assurer, avancer, (se) dédouaner, (se) défendre, détailler, distinguer, égrener, émettre (une opinion), énumérer, exagérer, exposer, faire miroiter, faire remarquer, garantir, glisser, indiquer, innocenter, insinuer, insister, intercéder, inventorier, juger, lister, mettre en garde, minimiser, plaider, présenter, rajouter, rappeler, rapporter, récapituler, requérir, résumer, révéler, signaler, souligner, soutenir, tenter de convaincre'],
      ['Approuver', 'Accorder, acquiescer, adhérer, admettre, approuver, capituler, composer, concéder, confirmer, croire, choisir, féliciter, flatter, (s\')incliner, louer (faire un compliment), obtempérer, opiner, préférer, réaliser, reconnaître, remercier, renchérir, réviser (son opinion), souscrire'],
      ['Désaccord', 'Accuser, combattre, contester, contredire, critiquer, démentir, dénoncer, discuter, douter, huer, infirmer, (s\')insurger, maudire, nier, (s\')offusquer, protester, râler, récriminer, rectifier, remettre en question, renâcler, reprendre (contredire), réprouver, rétorquer, riposter, rouspéter, tempérer'],
      ['Deviner', 'Avancer, deviner, énoncer, estimer, examiner, imaginer, hasarder, hésiter, jauger, proposer, supputer'],
      ['Admettre', 'Admettre, concéder, (se) décider, lâcher, regretter']
    ]
  },
  int: {
    label: 'Intonation',
    groups: [
      ['Crier', 'Acclamer, appeler, beugler, brailler, bramer, clamer, crier, (s\')égosiller, héler, hurler, meugler, mugir, rugir, tonitruer'],
      ['Chuchoter', 'Chuchoter, murmurer, susurrer'],
      ['Articuler', 'Ânonner, articuler, babiller, bafouiller, balbutier, baragouiner, bégayer, bredouiller, cafouiller, chantonner, chanter, couiner, crachoter, crépiter, débiter, déclamer, dégoiser, entonner, épeler, éternuer, faire glapir, haleter, miauler, minauder, piailler, postillonner, psalmodier, susurrer, zézayer'],
      ['Disserter', 'Annoter, commenter, disserter, fanfaronner, (se) gargariser, (se) glorifier, gloser, monologuer, palabrer, pérorer, philosopher, plastronner, pontifier, prophétiser, rabâcher, réciter, seriner, soliloquer, traduire']
    ]
  },
  rdf: {
    label: 'Rapport de force',
    groups: [
      ['Demander une faveur', 'Adjurer, demander, exhorter, implorer, négocier, parlementer, pleurer, prier, quémander, réclamer, revendiquer, solliciter, suggérer, supplier'],
      ['Oser', 'Essayer, (se) lancer, oser, risquer, tenter, vérifier'],
      ['Permettre', 'Accepter, encourager, permettre, proposer'],
      ['Interdire', 'Interdire, prohiber, refuser, résister'],
      ['Exiger', 'Exiger, intimer (quelqu\'un de parler), obliger, ordonner, sommer'],
      ['Se moquer', 'Ironiser, (se) moquer, narguer, persifler, railler']
    ]
  },
  sen: {
    label: 'Sentiments',
    groups: [
      ['Honte', 'Avouer, confesser, (s\')excuser, marmonner, souffler'],
      ['Douleur', 'Compatir, geindre, gémir, (s\')inquiéter, (se) lamenter, (se) plaindre, râler, pleurer, rassurer, sangloter'],
      ['Surprise', 'Surprendre, (s\')étonner, (s\')étouffer, (s\')exclamer, manquer de…'],
      ['Colère', 'Aboyer, apostropher, bougonner, cracher, (s\')enflammer, (s\')emporter, (s\')étrangler, enguirlander, exploser, fulminer, grincer, grogner, grommeler, gronder, gueuler, (s\')impatienter, injurier, insulter, menacer, pester, piaffer (d\'impatience), proférer (des menaces), râler, réprimander, ronchonner, siffler, (s\')offusquer, tempêter, tonner, vilipender, vitupérer, vociférer, vomir des injures'],
      ['Hésitation', 'Décider, hésiter, risquer'],
      ['Joie', 'Exulter, jubiler, (se) réjouir, sourire, triompher'],
      ['Humour', 'Badiner, blaguer, éclater de rire, (s\')esclaffer, glousser, gouailler, moquer, plaisanter, pouffer, rire, sourire']
    ]
  }
}

// le texte d'un thème : un paragraphe par groupe, son nom en tête
const topicHtml = topic => TOPICS[topic].groups.map(([name, verbs]) =>
  `<p><b>${escapeHtml(name)}</b>${escapeHtml(verbs)}</p>`).join('')

css(`
mod-incises { display: grid; gap: .5rem; }
mod-incises .incises-text {
  max-height: 24rem; overflow-y: auto; padding: .4rem .5rem; border-radius: .4rem;
  background: var(--rc-surface-raised); font-size: .9em; line-height: 1.4;
}
mod-incises .incises-text > p { margin: 0 0 .4rem; }
mod-incises .incises-text > p:last-child { margin-bottom: 0; }
mod-incises .incises-text b { display: block; color: var(--rc-text-strong); }
mod-incises-config { display: grid; gap: .4rem; width: 13rem; }
mod-incises-config > span { font-size: .85em; color: var(--rc-text-muted); }
`, {name: 'mod-incises'})

/**
 * Le module « Incises » : les verbes utilisables dans les incises des dialogues, par thème (dialogue, discussion,
 * intonation, rapport de force, sentiments), puis par groupe.
 *
 * - **Thème** : une liste ; le choix est l'item `modincise-topic-$`, propre à chaque brique.
 * - **En-tête du module** : un lien vers un guide d'écriture des dialogues (nouvel onglet), un lien vers la feuille du
 *   calepin sur les incises (affiché si l'item `modincise-note` donne une fiche), et la configuration de cette fiche.
 *
 * Le texte d'un thème n'est réécrit qu'au changement de thème ; le lien de la feuille, qu'au changement de fiche.
 *
 * ```html
 * <mod-container header="Incises" module="incises" content="mod-incises"></mod-container>
 * ```
 *
 * @item {in,out} modincise-topic-$ - Le thème : `dia`, `dis`, `int`, `rdf`, `sen`.
 * @item {in} modincise-note - L'identifiant de la feuille du calepin sur les incises ; `0` : aucune.
 */
export class ModIncises extends WComponent {
  attach () {
    const options = Object.entries(TOPICS).map(([key, {label}]) => `${label}#${key}`).join('|')
    this.innerHTML(/* html */ `
      <span slot="module-actions">
        <rc-icon-button flat size="18" icon="globe" title="Écrire un dialogue (par Alixe)" data-url="${GUIDE_URL}"></rc-icon-button>
        <rc-icon-button flat size="18" icon="${universBricksIcon.not}" title="La feuille du calepin sur les incises" name="note" hidden></rc-icon-button>
        <rc-dropdown flat size="18" icon="cog" title="Feuille associée aux incises"><mod-incises-config></mod-incises-config></rc-dropdown>
      </span>
      <rc-select data-item="${TOPIC_ITEM}" options="${options}" label="Thème"></rc-select>
      <div class="incises-text"></div>`)
    this.elText = this.element.querySelector('.incises-text')
    this.elNote = this.element.querySelector('[name="note"]')
    this.topic = null
    this.note = null
    this.observeItems([TOPIC_ITEM, NOTE_ITEM])
  }

  itemsChanged (items) {
    const topic = TOPICS[items[TOPIC_ITEM]] === undefined ? 'dia' : items[TOPIC_ITEM]
    if (topic !== this.topic) {
      this.topic = topic
      this.elText.innerHTML = topicHtml(topic)
      this.elText.scrollTop = 0
    }
    const note = items[NOTE_ITEM] ?? '0'
    if (note !== this.note) {
      this.note = note
      this.elNote.hidden = note === '0' || note === ''
      this.elNote.dataset.path = `#card/${note}`
    }
  }
}
WComponent.define('mod-incises', ModIncises)

/**
 * La configuration du module « Incises », dans le menu de son en-tête : l'identifiant de la feuille du calepin sur les
 * incises (`0` : aucune). `Entrée` l'enregistre (item `modincise-note`) et ferme le menu.
 *
 * ```html
 * <rc-dropdown icon="cog"><mod-incises-config></mod-incises-config></rc-dropdown>
 * ```
 *
 * @item {in,out} modincise-note - L'identifiant de la feuille.
 * @listens modIncisesNote - `{value}` : l'identifiant tapé.
 * @fires dropdownClose - L'identifiant est enregistré.
 */
export class ModIncisesConfig extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <rc-input type="number" min="0" required commit="enter" label="Identifiant de la feuille" data-event="modIncisesNote"></rc-input>
      <span>Identifiant de la feuille du calepin, puis Entrée ; 0 : aucune feuille.</span>`)
    this.elInput = this.element.querySelector('rc-input')
    this.listen('modIncisesNote')
    this.observeItems([NOTE_ITEM])
  }

  itemsChanged (items) { this.elInput.setAttribute('value', items[NOTE_ITEM] ?? '0') }

  modIncisesNoteDispatched ({value}) {
    this.setItem(NOTE_ITEM, String(Number(value)))
    this.emit('dropdownClose', {})
  }
}
WComponent.define('mod-incises-config', ModIncisesConfig)
