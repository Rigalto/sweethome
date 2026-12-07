import {WComponent, css, displayMode, escapeHtml, keyboard, markdownTargets, markdownToHtml, markdownToText, router, session} from 'ricochet/ricochet.mjs'
import {defineChecks, defineImageSources, forgetImages, showAlert, showConfirm, showProgress} from 'ricochet/ui/all.mjs'
import {googleAccount} from 'ricochet/adapters/google.mjs'
import {convertDate, formatNumber, urlHost} from 'ricochet/ricochet-utils.mjs'
import {paramText} from '/components/config/com-param-text.mjs'
import {brickHasLink, universBricksIcon} from '/components/config/com-param-brick.mjs'
import {
  LINK_SCOPE, brokenLink, brokenLinks, cardFileRef, cardFiles, cardFolder, cardLayout, citingCards, deleteCard, fileNames, filesCell, recordCardFiles, cardTable, checkCard, copyCard, editableFields, enumValues,
  fileMarkdown, finishCard, fold, isYes, newCard, listItems, listSort, listedCards,
  cardCaption, cleanIsbn, datedCard, datedLabel, uniqueLabel, linkListRows, linkPickLists, openLibraryBook, realIsbn, refRow, linkRows, linkTargetErrors, linkedCard, listEditableFields, listKind, moveCard, moveUniverses, movedCardId, newLink, openCards,
  NOVELS, openMoveTables, shownColumns, today
} from '/components/com-components/com-cards.mjs'
import {brickFields, cardBricks, cardScopes} from '/components/config/com-param-fields.mjs'
import {
  NOVEL_ITEM_LIST, cardContextKnown, contextScopes, currentNovel, followCard, levelContext, levelOf, novelContext, novelDefaults, novelRows, novelScenes, setNovelContext,
  withTotals
} from '/components/com-components/com-novels.mjs'
import {HA_DEVICE_SCOPES, haCardSection, haValuesHtml, startHomeAssistant} from '/components/com-components/com-home-assistant.mjs'
import '/components/view-components/view-shared.mjs'

// le nom, dans la session, du dernier univers d'arrivée d'un déplacement de fiche
const MOVE_SESSION = 'card-move-univers'

/**
 * La liste des fiches d'une brique (mode `cards`, pour les univers-briques de
 * `cardScopes`) : la table entière en mémoire (`com-cards.mjs`), filtrée et triée ici.
 *
 * @module view-cards
 */

// le texte affiché d'une valeur, selon le format du champ
const cell = (field, value) => {
  switch (field.kind) {
    case 'date': {
      const date = convertDate(value ?? '', 'yyyy-MM-dd', 'dd/MM/yyyy')
      // l'icône qui met la date dans la date courante du module Calendrier
      return date === ''
        ? ''
        : `${escapeHtml(date)}<rc-icon icon="calendar" size="18" class="not-printable vc-calendar"` +
        ` data-item="calendar-date" data-value="${escapeHtml(date)}" title="Positionne la date courante du module Calendrier"></rc-icon>`
    }
    case 'checkbox': return isYes(value)
      ? `<rc-icon icon="checksquare" size="20" class="vc-yes" title="${escapeHtml(field.labels[0])}"></rc-icon>`
      : `<rc-icon icon="square" size="20" class="vc-no" title="${escapeHtml(field.labels[1])}"></rc-icon>`
    case 'integer': return escapeHtml(formatNumber(value ?? ''))
    case 'textarea': return escapeHtml(markdownToText(value ?? '').replace(/\s+/g, ' ').trim()) // dans la liste : le texte seul, sur une ligne
    case 'isbn': { // l'ISBN, puis l'icône qui ouvre le livre sur Open Library (pas pour un pseudo-ISBN 977)
      const isbn = String(value ?? '').trim()
      return !realIsbn(isbn)
        ? escapeHtml(isbn)
        : `${escapeHtml(isbn)} <a class="not-printable vc-url" href="https://openlibrary.org/isbn/${encodeURIComponent(cleanIsbn(isbn))}" target="_blank"` +
          ' rel="noopener" title="Voir le livre sur Open Library, dans un autre onglet"><rc-icon icon="globe" size="18"></rc-icon></a>'
    }
    case 'geo': { // latitude,longitude, puis l'icône qui montre le lieu dans Google Maps, dans un autre onglet
      const place = String(value ?? '').trim()
      return place === ''
        ? ''
        : `${escapeHtml(place)} <a class="not-printable vc-url" href="https://www.google.fr/maps?q=${encodeURIComponent(place.replace(/\s+/g, ''))}"` +
          ' target="_blank" rel="noopener" title="Voir le lieu dans Google Maps, dans un autre onglet"><rc-icon icon="globeeurope" size="18"></rc-icon></a>'
    }
    case 'url': {
      const url = String(value ?? '').trim()
      if (url === '') { return '' }
      const href = /^[a-z][a-z\d+.-]*:/i.test(url) ? url : `https://${url}`
      // à l'écran, une icône qui ouvre l'adresse dans un autre onglet ; à l'impression, l'adresse
      return /^https?:/i.test(href)
        ? `<span class="print-only-inline">${escapeHtml(url)}</span><a class="not-printable vc-url" href="${escapeHtml(href)}" target="_blank"` +
          ` rel="noopener" title="Voir '${escapeHtml(urlHost(href))}' dans un autre onglet"><rc-icon icon="globe" size="20"></rc-icon></a>`
        : escapeHtml(url)
    }
    default: return escapeHtml(value ?? '')
  }
}

// des coordonnées sur le plan (format `coord`) : « x,y », puis l'icône qui montre le pot de la fiche sur le plan de la
// brique pli du même univers (celui de la fiche, donc celui de la route), par son étiquette
const coordCell = (value, row) => {
  const text = String(value ?? '').trim()
  const label = String(row.label ?? '').trim()
  if (text === '' || label === '' || String(row.id ?? '').length < 3) { return escapeHtml(text) }
  const href = `#${String(row.id).slice(0, 3)}/pli/${encodeURIComponent(label)}`
  return `${escapeHtml(text)} <a class="not-printable vc-url" href="${escapeHtml(href)}" title="Voir le pot « ${escapeHtml(label)} » sur le plan">` +
    '<rc-icon icon="loc" size="18"></rc-icon></a>'
}

// des coordonnées sur un plan de l'univers (format `map|plv`) : « x,y », puis l'icône qui ouvre ce plan, la marque à
// ces coordonnées : `#<univers de la fiche>/<brique du plan>/<x>,<y>`
const mapCell = (field, value, id) => {
  const text = String(value ?? '').trim()
  const couple = /^(\d+)\s*,\s*(\d+)$/.exec(text)
  if (couple === null || field.plan === '' || String(id ?? '').length < 3) { return escapeHtml(text) }
  return `${escapeHtml(text)} <a class="not-printable vc-url" href="#${String(id).slice(0, 3)}/${escapeHtml(field.plan)}/${couple[1]},${couple[2]}"` +
    ' title="Voir sur le plan"><rc-icon icon="loc" size="18"></rc-icon></a>'
}

// les tables citées par les champs `ref`
const refScopes = fields => [...new Set(fields.filter(f => f.kind === 'ref' && cardScopes.includes(f.ref.scope)).map(f => f.ref.scope))]

// une autre fiche (format `ref`) : le champ montré de la fiche citée ; une plantation : suivi de l'icône vers le plan ;
// « … » tant que sa table n'est pas lue ; « ⚠ fiche absente » si elle n'y est pas
const refCell = (field, value) => {
  const id = String(value ?? '').trim()
  if (id === '') { return '' }
  const row = refRow(field, id)
  if (row === null) {
    const table = cardScopes.includes(field.ref.scope) ? cardTable(field.ref.scope) : null
    return table !== null && ['ready', 'cache', 'absent'].includes(table.state) ? '⚠ fiche absente' : '…'
  }
  const text = String(row[field.ref.field] ?? '')
  return field.ref.scope.endsWith('-plt') ? coordCell(text, row) : escapeHtml(text)
}

// les options d'un champ `ref` : les fiches de la table citée, par le champ montré (ordre alphabétique) ; les Livres :
// les tomes ou les chapitres du roman courant seulement (les étiquettes calculées se répètent d'un roman à l'autre),
// par leur nom affiché (étiquette - intitulé), et la fiche citée par la valeur actuelle, même d'un autre roman
const refOptions = (field, current = '') => {
  if (!cardScopes.includes(field.ref.scope)) { return [] }
  const brick = field.ref.scope.split('-')[1]
  const novel = field.ref.scope.startsWith(`${NOVELS}-`) && ['tom', 'chp'].includes(brick) ? currentNovel().novel : ''
  const rows = cardTable(field.ref.scope).rows
  const kept = novel === ''
    ? rows
    : [...new Set([...novelRows(brick, rows, {novel, tome: '', chapter: ''}, novelTables()), ...rows.filter(row => row.id === current)])]
  return kept.map(row => ({label: (novel === '' ? String(row[field.ref.field] ?? '') : cardCaption(row)) || row.id, value: row.id}))
    .sort((a, b) => fold(a.label).localeCompare(fold(b.label), 'fr', {numeric: true}))
}

// une valeur de l'en-tête de la fiche : une date comme dans la liste, une autre fiche (ref) par son nom, le reste tel quel
const head = (field, value) => field.kind === 'date' ? cell(field, value) : field.kind === 'ref' ? refCell(field, value) : escapeHtml(value ?? '')

// les messages, selon l'état de la table
const MESSAGES = {
  loading: 'Chargement de la liste…',
  absent: 'Le tableur de cette liste n\'existe pas encore dans Google Drive : le créer, vide ?',
  creating: 'Création du tableur dans Google Drive…',
  'signed-out': 'Connectez-vous à votre compte Google (en haut à droite) pour charger la liste depuis Google Drive.',
  error: 'La liste ne peut pas être lue dans Google Drive'
}

// les Livres : les items du roman courant (le filtre des listes), et les tables des ancêtres des fiches
const novelItems = scope => scope.startsWith(`${NOVELS}-`) ? NOVEL_ITEM_LIST : []
const novelTables = () => ({tomes: cardTable('rom-tom').rows, chapters: cardTable('rom-chp').rows, scenes: cardTable('rom-scn').rows})

// les fiches d'une liste : celles du roman courant pour les Livres, avec les totaux des romans, tomes et chapitres
const contextRows = (scope, brick, rows, items) => scope.startsWith(`${NOVELS}-`)
  ? withTotals(brick, novelRows(brick, rows, novelContext(items), novelTables()), novelTables())
  : rows

// la liste des liens d'une fiche : ses messages propres
const LINK_MESSAGES = {
  ...MESSAGES,
  loading: 'Chargement des liens…',
  absent: 'Le tableur des liens entre fiches (SweetHome/data/lnk/liens) n\'existe pas encore dans Google Drive : le créer, vide ?',
  'signed-out': 'Connectez-vous à votre compte Google (en haut à droite) pour charger les liens depuis Google Drive.',
  error: 'Les liens ne peuvent pas être lus dans Google Drive'
}

css(`
view-cards { display: block; }
view-cards[hidden] { display: none; }
view-cards .vc-create { margin-top: .5rem; }
view-cards .vc-table th[data-event] { cursor: pointer; user-select: none; }
view-cards .vc-table th .vc-arrow { margin-left: .3em; font-size: .8em; }
view-cards .vc-table td.vc-message { padding: 1rem; text-align: center; color: var(--rc-text-muted); }
view-cards .vc-table .vc-center { text-align: center; }
view-cards .vc-table .vc-right { text-align: right; }
view-cards .vc-table td.vc-strong { font-weight: 600; }
view-cards .vc-table .vc-url { display: inline-flex; vertical-align: middle; } /* la couleur des liens des tables */
view-cards .vc-table .vc-yes { color: oklch(72% .15 150); vertical-align: middle; }
view-cards .vc-table .vc-no { color: oklch(60% .15 270); vertical-align: middle; }
view-cards .vc-table .vc-calendar { margin-left: .3em; vertical-align: middle; color: var(--rc-link); cursor: pointer; }
view-cards .vc-table [data-field] { cursor: pointer; }
view-cards[lien] { margin-top: var(--spacing-4, 1rem); }
view-cards .vc-table .vc-linked { cursor: pointer; color: var(--rc-link); }
view-cards .vc-table .vc-linked > rc-icon { vertical-align: middle; margin-right: .3em; }
view-cards .vc-table .vc-unlinked { color: var(--rc-text-muted); font-style: italic; }
view-cards .vc-table .vc-link-actions { white-space: nowrap; text-align: center; }
view-cards .vc-table .vc-link-actions > rc-icon { cursor: pointer; color: var(--rc-link); margin: 0 .2em; }
view-cards .vc-link-form { display: grid; gap: .25rem; min-width: min(28rem, 80vw); }
view-cards .vc-link-form > label { margin-top: .4rem; font-size: .85rem; color: var(--rc-text-muted); }
view-cards .vc-link-target { font-size: .9em; min-height: 1.3em; }
view-cards .vc-link-field { display: flex; align-items: center; gap: .3rem; }
view-cards .vc-link-field > rc-input { flex: 1; min-width: 0; }
view-cards .vc-link-pick { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .3rem;
  margin: .1rem 0 .3rem; padding: .3rem 0 .4rem .6rem; border-left: 3px solid var(--rc-focus); }
view-cards .vc-link-pick[hidden] { display: none; }
view-cards .vc-link-pick > label { grid-column: 1 / -1; font-size: .85rem; color: var(--rc-text-muted); }
view-cards .vc-link-pick > rc-select { min-width: 0; }
view-cards .vc-link-errors { color: oklch(60% .18 25); white-space: pre-line; }
view-cards .vc-table td:is([data-event="cardsCellEdit"], [data-event="linksCellEdit"]) { position: relative; cursor: pointer; }
view-cards .vc-table .vc-cell-editor { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; }
view-cards .vc-table .vc-cell-editor > :is(select, input) { width: 100%; height: 100%; box-sizing: border-box; }
view-cards .vc-editable { margin: .4rem .6rem; }
view-cards .vc-state { padding: .3rem .6rem; font-size: .85rem; color: var(--rc-text-muted); }
view-cards rc-floating-group[name="cards-delete"] { --rc-floating: oklch(65% .18 25); }
view-cards rc-floating-group[name="cards"] { --rc-floating: light-dark(oklch(78% .1 275), oklch(62% .12 275)); }
/* l'aide (notices, pied de fiche) et le libellé d'un champ, partout dans les vues des fiches */
.vc-help, .vc-label { margin: var(--spacing-2) 0 .125rem 0; padding: 0; font-size: var(--font-size-xs);
  line-height: var(--line-height-xs); color: var(--rc-text-muted); user-select: none; text-shadow: none; }
.vc-help { font-family: var(--font-serif); font-style: italic; }
.vc-label { font-family: var(--font-sans); }
`, {name: 'view-cards'})

/**
 * La liste des fiches d'un univers et d'une brique (la brique et le scope de la route).
 *
 * - **Chargement** : la copie locale tout de suite, puis Google Drive ; tant qu'il n'y a rien à montrer, un message
 *   (chargement, compte Google à connecter, erreur) et les actions de l'en-tête
 *   inactives.
 * - **Pas de tableur** (table `absent` : nouvelle brique) : le message l'explique, et le bouton « Créer le tableur » le
 *   crée avec ses seuls en-têtes (`createSheet`) ; le clic vaut confirmation.
 * - **Colonnes** : celles choisies par l'action `cardsColumns` (par appareil), sinon celles de la définition.
 * - **Tri** : un clic sur le titre d'une colonne triable ; un second clic inverse l'ordre.
 * - **Filtres** : le panneau de l'action `cardsFilter`, et le filtre rapide de l'en-tête de l'application (PC). Les
 *   Livres : d'abord le roman courant (`novelRows` de `com-novels`), choisi dans la ligne des romans de l'en-tête.
 * - **Ligne choisie** : un clic la choisit, un second clic ou `Échap` la libère ; un double clic affiche la fiche. Au
 *   retour de la fiche, la ligne de la fiche affichée est choisie, et visible. Les romans, les tomes, les chapitres :
 *   la ligne choisie est le niveau courant (`levelOf`, `levelContext` de `com-novels`) ; la choisir ou la libérer le
 *   change, comme enregistrer une fiche ajoutée, modifiée ou dupliquée, ou supprimer la fiche choisie.
 * - **Rappel** : sous la liste, les colonnes modifiables directement dans la liste, d'un clic (énumérés, dates, cases
 *   à cocher modifiables).
 * - **Boutons flottants** : sans ligne choisie, ajouter une fiche ; avec une ligne choisie, la supprimer (à gauche),
 *   l'afficher, la modifier, la dupliquer.
 * - **Suppression** (`deleteCard`) : une confirmation dit le nombre de fichiers du dossier de la fiche (colonne
 *   « Fichiers ») et nomme les fiches des briques à fiches qui la citent, elle ou ses fichiers (colonne « Liens »,
 *   `citingCards`) ; puis son dossier va à la corbeille de Google Drive (récupérable 30 jours) et sa ligne est
 *   retirée du tableur. Il faut le compte Google connecté. L'ajout, la modification et la duplication ouvrent la saisie
 *   (`view-cards-edit`, chemins `table/add`, `table/<id>/edit`, `table/<id>/dup`), qui revient à la liste.
 * - **Compte Google** non connecté : une mention en tête (`view-cards-google`), jusqu'à la connexion.
 * - **Modification dans la liste** (un raccourci, `listEditableFields`) : une case se coche ou se décoche d'un clic
 *   (l'icône porte `data-field` et la valeur contraire) ; un clic sur un énuméré pose sur la cellule un `rc-select`
 *   des valeurs existantes (ni nouvelle valeur, ni valeur vide), avec `data-field` ; le choix l'écrit, Échap ou un clic
 *   ailleurs l'annule. Un clic sur une date (pas sur son icône de calendrier) pose de même un `view-date-input`, avec
 *   ses raccourcis (`-`, `+`, `*`) : Entrée ou la sortie du champ écrit une date valide, Échap annule. La table contrôle la valeur comme la saisie (`fieldErrors`) et l'enregistre avec la date de
 *   modification, sans redessiner la liste : seules les cellules de la fiche changent (`fieldsChanged`), la ligne
 *   n'est ni retriée ni refiltrée. « Appliquer » du panneau des filtres redessine toujours la liste (refiltre et
 *   retrie), même avec des filtres inchangés. Une valeur refusée : un message (`cardsFieldRefused`).
 *
 * ```html
 * <view-cards></view-cards>
 * ```
 *
 * @item {in/out} view-cards-$-sort - Le tri.
 * @item {in} view-cards-$-filter-<champ> - Les filtres (voir `CARD_ITEMS` de `view-shared.mjs`).
 * @item {in} view-cards-$-pc-columns - Les colonnes affichées (`view-cards-$-phone-columns` sur téléphone).
 * @item {in} current-novel - Les Livres : le roman courant ; avec `current-tome` et `current-chapter`, le filtre.
 * @listens routeChanged - La brique et le scope de la table.
 * @listens {{scope: string}} cardsChanged - La table a changé (état, fiches).
 * @listens {{selected: string}} cardsRowSelected - Un clic sur une ligne (`''` : aucune).
 * @listens {{key: string}} cardsSort - Un clic sur le titre d'une colonne.
 * @listens {{action: string}} cardsAction - Un bouton flottant : `add`, `show`, `edit`, `dup`.
 * @listens {{selected: string}} cardsRowOpened - Un double clic sur une ligne : sa fiche.
 * @listens cardsDelete - Le bouton de suppression : demande la confirmation.
 * @listens {{value: string, id: string}} cardsDeleteConfirmed - La réponse de la confirmation.
 * @listens cardsCreateSheet - Le bouton « Créer le tableur » d'une table sans tableur (état `absent`).
 * @listens {{id: string, name: string}} cardsCellEdit - Un clic sur un énuméré ou une date modifiable de la liste : son
 *   éditeur.
 * @listens {{table: string, record?: string, field?: string}} fieldsChanged - Des champs ont changé (Ricochet) : les
 *   cellules de la fiche.
 * @listens {{scope: string, errors: string[]}} cardsFieldRefused - Une valeur refusée par la table : le message.
 * @listens cardsFiltersApply - « Appliquer » du panneau des filtres : la liste refiltrée et retriée.
 *
 * **La liste des liens d'une fiche** (attribut `lien`, sous la fiche : `ViewCardsCard`) : la même liste, sur la table
 * des liens (`LINK_SCOPE`), avec ses items `view-links-$-…` (le `$` est l'univers et la brique de la fiche) et ses
 * événements préfixés `links` (`linksSort`, `linksCellEdit`, `linksCreateSheet`, `linksFiltersApply`) ; son bandeau a
 * les actions énumérés, colonnes et filtres (panneaux avec l'attribut `lien`), sans filtre rapide ; pas de choix de
 * ligne ni de boutons flottants ; sans lien montré, elle a la classe `no-link` et n'est pas imprimée. Les lignes sont
 * les liens de la fiche (`linkListRows`) : la colonne « Fiche » montre
 * l'icône de la brique et l'étiquette de la fiche liée (un clic : l'afficher ; survol : son titre ; une fiche
 * inconnue : son identifiant), la colonne « Date » sa date. Nature et Catégorie se modifient d'un clic. L'icône d'ajout du
 * bandeau (`linksAdd`) et l'icône de crayon d'une ligne (`linksEdit`) ouvrent la fenêtre de saisie d'un lien : la
 * fiche liée par son identifiant collé, contrôlé à la frappe (`linkTargetErrors` : son étiquette, ou pourquoi elle
 * n'est pas acceptée), ou choisie par un parcours en cascade, montré par l'icône à droite du champ (`linkPickLists` :
 * univers, brique, groupe, fiche ; au départ l'univers et la brique de la fiche liée, ou de la fiche affichée ; les
 * briques à fiches qui ont des liens ; la fiche choisie remplit le champ), la
 * note, la nature et la catégorie (valeurs existantes proposées, nouvelles permises) ; la
 * corbeille d'une ligne (`linksDelete`) supprime le lien, après confirmation. Il faut la table des liens lue dans Drive.
 */
export class ViewCards extends WComponent {
  attach () {
    this.phone = displayMode === 'phone'
    this.lien = this.element.hasAttribute('lien')
    const {items, events} = listKind(this.lien)
    this.ITEMS = items
    this.ev = events // le préfixe des événements de la liste : cards, links
    this.innerHTML(this.lien
      ? /* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="${LINK_SCOPE}" label="Liens de la fiche" actions="linksAdd linksEnums linksColumns linksFilter" disabled></view-title>
        <div class="vc-state" hidden></div>
        <table class="rc-table rc-table-grid rc-table-striped vc-table">
          <thead><tr></tr></thead>
          <tbody></tbody>
        </table>
        <div class="vc-help not-printable vc-editable" hidden></div>
      </div>
      <rc-dialog name="link-form" label="Lien" closedby="none">
        <div class="vc-link-form">
          <label>Fiche liée</label>
          <div class="vc-link-field">
            <rc-input name="target" label="Fiche liée" placeholder="Identifiant de la fiche (le coller)" commit="input"
              data-event="linksFormTarget"></rc-input>
            <rc-icon-button icon="linktree" flat title="Choisir la fiche liée par univers, brique et groupe" data-event="linksPickToggle"></rc-icon-button>
          </div>
          <div class="vc-link-target"></div>
          <div class="vc-link-pick" hidden>
            <label>Choisir la fiche liée</label>
            <rc-select name="pick-univers" label="Univers" none="Univers…" data-event="linksPick" data-param='{"level": "univers"}'></rc-select>
            <rc-select name="pick-brick" label="Brique" none="Brique…" data-event="linksPick" data-param='{"level": "brick"}'></rc-select>
            <rc-select name="pick-group" label="Groupe" none="Groupe…" data-event="linksPick" data-param='{"level": "group"}'></rc-select>
            <rc-select name="pick-card" label="Fiche" none="Fiche…" data-event="linksPick" data-param='{"level": "card"}'></rc-select>
          </div>
          <label>Note</label>
          <rc-input name="note" label="Note"></rc-input>
          <label>Nature</label>
          <rc-combobox name="nature" label="Nature"></rc-combobox>
          <label>Catégorie</label>
          <rc-combobox name="category" label="Catégorie"></rc-combobox>
          <div class="vc-link-errors"></div>
        </div>
        <footer>
          <rc-text-button data-close="cancel">Annuler</rc-text-button>
          <rc-text-button data-event="linksFormSave" default palette="action">Valider</rc-text-button>
        </footer>
      </rc-dialog>`
      : /* html */ `
      <div class="view-frame" palette="view">
        <view-title actions="haSettings cardsEnums cardsColumns cardsFilter" disabled></view-title>
        <view-cards-google>Compte Google non connecté : la liste vient de la copie de ce navigateur, sans les changements faits
          ailleurs ; elle sera relue dans Google Drive dès la connexion (icône en haut à droite).</view-cards-google>
        <div class="vc-state" hidden></div>
        <table class="rc-table rc-table-grid rc-table-striped rc-table-select rc-table-sticky vc-table">
          <thead><tr></tr></thead>
          <tbody></tbody>
        </table>
        <div class="vc-help not-printable vc-editable" hidden></div>
      </div>
      <rc-floating-bar${this.phone ? ' size="22"' : ''}>
        <rc-floating-group name="cards-delete">
          <rc-floating-button name="delete" icon="trash" key="Delete" data-event="cardsDelete" hidden></rc-floating-button>
        </rc-floating-group>
        <rc-floating-group name="cards" side="right">
          <rc-floating-button name="add" icon="add" key="Ctrl-Shift-F" data-event="cardsAction" data-param='{"action": "add"}' hidden></rc-floating-button>
          <rc-floating-button name="dup" icon="duplicatepencil" key="Ctrl-d" data-event="cardsAction" data-param='{"action": "dup"}' hidden></rc-floating-button>
          <rc-floating-button name="edit" icon="edit" key="Ctrl-m" data-event="cardsAction" data-param='{"action": "edit"}' hidden></rc-floating-button>
          <rc-floating-button name="show" icon="eye" key="Ctrl-Enter" data-event="cardsAction" data-param='{"action": "show"}' hidden></rc-floating-button>
        </rc-floating-group>
      </rc-floating-bar>`)
    this.elTitle = this.element.querySelector('view-title')
    this.elState = this.element.querySelector('.vc-state')
    this.elHeader = this.element.querySelector('thead tr')
    this.elBody = this.element.querySelector('tbody')
    this.elEditable = this.element.querySelector('.vc-editable')
    this.buttons = Object.fromEntries([...this.element.querySelectorAll('rc-floating-button')].map(b => [b.getAttribute('name'), b]))
    this.scope = ''
    this.brick = ''
    this.fields = []
    this.items = {}
    this.rows = []
    this.selected = ''
    this.columns = []
    this.editable = new Set() // les noms des champs modifiables dans la liste
    this.editor = null // le rc-select posé sur une cellule
    this.elForm = this.element.querySelector('rc-dialog[name="link-form"]') // la liste des liens : la saisie d'un lien
    this.editing = '' // le lien modifié ('' : un nouveau lien)
    this.cardScope = '' // la liste des liens : la fiche
    this.cardId = ''
    const ev = this.ev
    this.listen(['routeChanged', 'cardsChanged', 'fieldsChanged', 'cardsFieldRefused', `${ev}Sort`, `${ev}CreateSheet`, `${ev}CellEdit`,
      `${ev}FiltersApply`, ...(this.lien ? ['linksAdd', 'linksEdit', 'linksDelete', 'linksDeleteConfirmed', 'linksFormTarget', 'linksFormSave', 'linksPick', 'linksPickToggle'] : ['cardsRowSelected', 'cardsRowOpened', 'cardsAction', 'cardsDelete', 'cardsDeleteConfirmed'])])
    if (!this.lien) { keyboard.setViewKeys([{key: 'Escape', action: {event: 'cardsRowSelected', param: {selected: ''}}}], this) }
  }

  routeChangedDispatched ({scope, brick, terms}) {
    if (!cardScopes.includes(scope)) { return } // une route d'une autre brique, reçue avant que la vue soit retirée
    if (this.lien) { return this.#linksOf(scope, terms[3] ?? '') }
    if (scope === this.scope) { return }
    this.scope = scope
    this.brick = brick
    this.fields = brickFields(brick)
    this.selected = cardTable(scope).selected // la fiche affichée en dernier, retrouvée au retour de la fiche
    this.reveal = this.selected !== ''
    this.#titles()
    // les colonnes modifiables directement dans la liste
    this.editable = new Set(listEditableFields(this.fields).map(f => f.name))
    const editable = listEditableFields(this.fields)
    this.elEditable.textContent = `Colonnes modifiables directement dans la liste, d'un clic : ${editable.map(f => `'${f.label}'`).join(', ')}`
    this.elEditable.hidden = editable.length === 0
    this.#observe()
    openCards(scope)
    for (const other of [...refScopes(this.fields), ...contextScopes(brick)]) { openCards(other) } // les fiches citées (format ref), les ancêtres
    this.update()
  }

  // la liste des liens : ceux de la fiche de la route
  #linksOf (scope, id) {
    if (scope === this.cardScope && id === this.cardId) { return }
    const changed = scope !== this.cardScope
    this.cardScope = scope
    this.cardId = id
    if (this.scope === '') {
      this.scope = LINK_SCOPE
      this.brick = LINK_SCOPE
      this.fields = brickFields(LINK_SCOPE)
      this.editable = new Set(listEditableFields(this.fields).map(f => f.name))
      const editable = listEditableFields(this.fields)
      this.elEditable.textContent = `Colonnes modifiables directement dans la liste, d'un clic : ${editable.map(f => `'${f.label}'`).join(', ')}`
      this.elEditable.hidden = editable.length === 0
    }
    if (changed) { this.#observe() } // les items de la brique de la fiche (le $)
    openCards(LINK_SCOPE)
    openCards(scope)
    this.update()
  }

  #observe () {
    this.unobserveItems()
    this.observeItems([this.ITEMS.columns(this.phone), ...listItems(this.fields, this.ITEMS), ...(this.lien ? [] : novelItems(this.scope))])
  }

  itemsChanged (items) {
    this.items = items
    this.update()
  }

  // la liste des liens suit aussi les tables des fiches (les étiquettes et les dates des fiches liées)
  cardsChangedDispatched ({scope}) {
    if (scope === this.scope || (this.lien && cardScopes.includes(scope)) || refScopes(this.fields ?? []).includes(scope) ||
      (!this.lien && contextScopes(this.brick).includes(scope))) { this.update() }
  }

  // les titres des boutons flottants, d'après les textes de la brique
  #titles () {
    const card = paramText.cardLowerSingularLong[this.brick] ?? 'fiche'
    const titles = {
      add: `Ajout d'une ${card} (Ctrl-Maj-F)`,
      dup: `Duplication de la ${card} sélectionnée (Ctrl-D)`,
      edit: `Modification de la ${card} sélectionnée (Ctrl-M)`,
      show: `Informations détaillées sur la ${card} sélectionnée (Ctrl-Entrée)`,
      delete: `Suppression de la ${card} sélectionnée (Suppr)`
    }
    for (const [name, title] of Object.entries(titles)) { this.buttons[name].setAttribute('title', title) }
  }

  /** Refait l'en-tête et les lignes, filtrées et triées, selon l'état de la table. */
  update () {
    if (this.scope === '') { return }
    const table = cardTable(this.scope)
    const shown = table.state === 'cache' || table.state === 'ready' || (table.state === 'error' && table.rows.length > 0)
    this.elTitle.toggleAttribute('disabled', !shown)
    this.#state(table)
    const columns = shownColumns(this.fields, this.items[this.ITEMS.columns(this.phone)])
    this.columns = columns
    this.#closeEditor() // la liste redessinée : plus d'éditeur
    const sort = listSort(this.items, this.brick, this.ITEMS)
    this.#header(columns, sort)
    if (this.lien) { this.element.classList.toggle('no-link', !shown) } // rien à imprimer
    if (!shown) {
      const messages = this.lien ? LINK_MESSAGES : MESSAGES
      const message = messages[table.state] ?? messages.loading
      const create = table.state === 'absent' ? `<div class="vc-create"><rc-text-button data-event="${this.ev}CreateSheet" label="Créer le tableur"></rc-text-button></div>` : ''
      this.elBody.innerHTML = `<tr><td class="vc-message" colspan="${columns.length + (this.lien ? 1 : 0)}">${escapeHtml(table.error === '' ? message : `${message} (${table.error})`)}${create}</td></tr>`
      this.elTitle.removeAttribute('displayed')
      this.elTitle.removeAttribute('total')
      this.#select('')
      for (const button of Object.values(this.buttons)) { button.hidden = true }
      return
    }
    const all = this.lien ? linkListRows(table.rows, this.#card()) : contextRows(this.scope, this.brick, table.rows, this.items)
    // les romans, les tomes, les chapitres : la ligne choisie est le niveau courant
    const level = this.lien || !this.scope.startsWith(`${NOVELS}-`) ? undefined : levelOf(this.brick, novelContext(this.items))
    if (level !== undefined && level !== this.selected) {
      this.selected = level
      this.reveal = level !== ''
    }
    this.rows = listedCards(all, this.fields, this.items, this.brick, this.ITEMS)
    if (this.selected !== '' && !this.rows.some(row => row.id === this.selected)) { this.selected = '' }
    const empty = this.lien
      ? (all.length === 0 ? 'Aucun lien pour cette fiche.' : 'Aucun lien ne correspond aux filtres.')
      : (all.length === 0 ? 'La liste est vide.' : 'Aucune fiche ne correspond aux filtres.')
    if (this.lien) { this.element.classList.toggle('no-link', this.rows.length === 0) } // aucun lien montré : pas imprimée
    this.elBody.innerHTML = this.rows.length === 0
      ? `<tr><td class="vc-message" colspan="${columns.length + (this.lien ? 1 : 0)}">${empty}</td></tr>`
      : this.rows.map(row => this.#row(row, columns)).join('')
    this.elTitle.setAttribute('displayed', this.rows.length)
    this.elTitle.setAttribute('total', all.length)
    this.#select(this.selected)
  }

  // une ligne d'état sous l'en-tête : la copie locale montrée en attendant Drive, ou une erreur de Drive
  #state (table) {
    const text = table.state === 'cache'
      ? (table.error === '' ? 'Copie locale : lecture de Google Drive en cours, ou compte Google à connecter.' : `Copie locale : ${table.error}`)
      : table.state === 'error' && table.rows.length > 0 ? `Copie locale : ${table.error}` : ''
    this.elState.hidden = text === ''
    this.elState.textContent = text
  }

  // les titres des colonnes, avec la flèche du tri
  #header (columns, sort) {
    const key = sort.replace(/^-/, '')
    this.elHeader.innerHTML = columns.map(field => {
      const align = field.align === 'center' ? ' class="vc-center"' : field.align === 'right' ? ' class="vc-right"' : ''
      if (!field.sortable) { return `<th${align} title="${escapeHtml(field.tooltip)}">${escapeHtml(field.label)}</th>` }
      const arrow = field.name === key ? `<span class="vc-arrow">${sort.startsWith('-') ? '▼' : '▲'}</span>` : ''
      const title = `${field.tooltip}\nTrier par ${field.label.toLowerCase()}${field.name === key ? ' (un clic : l\'ordre inverse)' : ''}`
      return `<th${align} data-event="${this.ev}Sort" data-param='${escapeHtml(JSON.stringify({key: field.name}))}' title="${escapeHtml(title)}">${escapeHtml(field.label)}${arrow}</th>`
    }).join('') + (this.lien ? '<th class="vc-center not-printable" title="Modifier ou supprimer le lien"></th>' : '')
  }

  #row (row, columns) {
    const cells = columns.map(field => this.#cell(field, row)).join('')
    if (this.lien) { // ni choix ni ouverture d'une ligne : ses icônes de modification et de suppression
      const param = escapeHtml(JSON.stringify({id: row.id}))
      const actions = '<td class="vc-link-actions not-printable"><rc-icon icon="pen" size="18" title="Modifier le lien" data-event="linksEdit"' +
        ` data-param='${param}'></rc-icon><rc-icon icon="trash" size="18" title="Supprimer le lien" data-event="linksDelete" data-param='${param}'></rc-icon></td>`
      return `<tr data-id="${escapeHtml(row.id)}">${cells}${actions}</tr>`
    }
    return `<tr data-event="cardsRowSelected" data-dblclick="cardsRowOpened" data-param='${escapeHtml(JSON.stringify({selected: row.id}))}'` +
      ` data-id="${escapeHtml(row.id)}"` +
      `${row.id === this.selected ? ' class="selected"' : ''}>${cells}</tr>`
  }

  // une cellule ; modifiable dans la liste : la case porte `data-field` et la valeur contraire, l'énuméré ouvre son
  // éditeur
  #cell (field, row) {
    const classes = [field.align === 'center' ? 'vc-center' : field.align === 'right' ? 'vc-right' : '', field.layout.includes('bold') ? 'vc-strong' : '']
      .filter(c => c !== '').join(' ')
    let attributes = ` data-name="${field.name}"${classes === '' ? '' : ` class="${classes}"`}`
    let content = field.kind === 'coord'
      ? coordCell(row[field.name], row)
      : field.kind === 'ref'
        ? refCell(field, row[field.name])
        : field.kind === 'map'
          ? mapCell(field, row[field.name], row.id)
          : cell(field, row[field.name])
    if (this.lien && field.name === 'card') { content = linkedCell(row.linked) }
    if (this.editable.has(field.name)) {
      const address = escapeHtml(`${this.scope}/${row.id}/${field.name}`)
      if (field.kind === 'checkbox') {
        const yes = isYes(row[field.name])
        const title = `${yes ? field.labels[0] : field.labels[1]} (un clic : ${yes ? field.labels[1] : field.labels[0]})`
        content = `<rc-icon icon="${yes ? 'checksquare' : 'square'}" size="20" class="${yes ? 'vc-yes' : 'vc-no'}" title="${escapeHtml(title)}"` +
          ` data-field="${address}" data-value="${yes ? 'no' : 'yes'}"></rc-icon>`
      } else { // un énuméré, une date
        attributes += ` data-event="${this.ev}CellEdit" data-param='${escapeHtml(JSON.stringify({id: row.id, name: field.name}))}'` +
          ` title="Un clic : changer ${escapeHtml(field.label.toLowerCase())}"`
      }
    }
    return `<td${attributes}>${content}</td>`
  }

  // un énuméré ou une date modifiable : un rc-select des valeurs existantes, ou un view-date-input, posé sur la
  // cellule, avec `data-field`
  cardsCellEditDispatched ({id, name}) {
    this.#closeEditor()
    const line = [...this.elBody.rows].find(row => row.dataset.id === id)
    const td = line === undefined ? undefined : [...line.cells].find(c => c.dataset.name === name)
    const field = this.fields.find(f => f.name === name)
    if (td === undefined || field === undefined) { return }
    const date = field.kind === 'date'
    const editor = document.createElement(date ? 'view-date-input' : 'rc-select')
    editor.className = 'vc-cell-editor'
    editor.setAttribute('label', field.label)
    if (date) {
      editor.setAttribute('commit', 'change') // à la sortie du champ, ou avec Entrée
      editor.setAttribute('placeholder', 'JJ/MM/AAAA, - ou +')
      if (field.compulsory) { editor.setAttribute('required', '') }
    } else {
      const current = String(cardTable(this.scope).rows.find(row => row.id === id)?.[name] ?? '')
      if (current.trim() === '') { editor.setAttribute('none', '—') } // sans valeur : le choix d'une valeur la change
    }
    editor.dataset.field = `${this.scope}/${id}/${name}`
    td.append(editor)
    if (!date) { editor._component.options = enumValues(cardTable(this.scope).rows, field).map(({value}) => ({label: value, value})) }
    this.editor = editor
    const input = editor._component.elField
    this.observeDom(input, 'keydown', 'cellEditorKey')
    this.observeDom(input, 'blur', 'cellEditorLeft')
    input.focus()
    if (date) {
      queueMicrotask(() => input.select()) // la date montrée (à la fin de la tâche) : remplacée par la frappe
    } else {
      try { input.showPicker?.() } catch { /* sans geste de l'utilisateur, ou pas permis : le champ seul */ }
    }
  }

  // Échap : annulé (la touche ne va pas plus loin) ; un clic ailleurs aussi
  cellEditorKey (e) {
    if (e.key !== 'Escape') { return }
    e.stopPropagation()
    e.preventDefault()
    this.#closeEditor()
  }

  cellEditorLeft () { this.#closeEditor() }

  #closeEditor () {
    const editor = this.editor
    if (editor === null) { return }
    this.editor = null // avant de le retirer : la perte du focus qui suit ne refait rien
    const select = editor._component?.elField
    if (select !== undefined) {
      this.unobserveDom(select, 'keydown', 'cellEditorKey')
      this.unobserveDom(select, 'blur', 'cellEditorLeft')
    }
    editor.remove()
  }

  // des champs d'une fiche ont changé : ses cellules seules (pas de redessin, la ligne reste à sa place)
  fieldsChangedDispatched ({table, record, field}) {
    if (table !== this.scope || record === undefined) { return } // toute la table : cardsChanged la redessine
    const line = [...this.elBody.rows].find(row => row.dataset.id === record)
    const link = cardTable(this.scope).rows.find(r => r.id === record)
    const row = this.lien && link !== undefined ? linkListRows([link], this.#card())[0] : link
    if (line === undefined || row === undefined) { return }
    const index = this.rows.findIndex(r => r.id === record)
    if (index >= 0) { this.rows[index] = row }
    for (const td of [...line.cells]) {
      if (field !== undefined && td.dataset.name !== field) { continue }
      const column = this.columns.find(f => f.name === td.dataset.name)
      if (column === undefined) { continue }
      if (this.editor !== null && td.contains(this.editor)) { this.#closeEditor() }
      td.outerHTML = this.#cell(column, row)
    }
  }

  cardsFieldRefusedDispatched ({scope, errors}) {
    if (scope !== this.scope) { return }
    showAlert({title: 'Modification refusée', message: errors.join('\n')})
  }

  // « Appliquer » : la liste refiltrée et retriée, même si les filtres n'ont pas changé (après les items écrits)
  cardsFiltersApplyDispatched () { queueMicrotask(() => this.update()) }

  // la ligne choisie (`''` : aucune), et les boutons flottants
  #select (id) {
    if (this.lien) { return } // la liste des liens : pas de ligne choisie
    this.selected = id
    if (this.scope !== '') { cardTable(this.scope).selected = id }
    for (const row of this.elBody.querySelectorAll('tr.selected')) { row.classList.remove('selected') }
    const line = id === '' ? undefined : [...this.elBody.rows].find(row => row.dataset.id === id)
    line?.classList.add('selected')
    if (line !== undefined && this.reveal) { // au retour de la fiche : la ligne visible
      this.reveal = false
      line.scrollIntoView({block: 'nearest'})
    }
    const ready = this.elTitle.hasAttribute('disabled') === false
    this.buttons.add.hidden = !ready || id !== ''
    for (const name of ['delete', 'dup', 'edit', 'show']) { this.buttons[name].hidden = !ready || id === '' }
  }

  cardsRowSelectedDispatched ({selected}) {
    this.#select(selected !== '' && selected === this.selected ? '' : selected) // second clic : libérée
    this.#level()
  }

  // les romans, les tomes, les chapitres : la ligne choisie (ou libérée) devient le niveau courant
  #level () {
    if (!this.lien && this.scope.startsWith(`${NOVELS}-`) && levelOf(this.brick, currentNovel()) !== undefined) {
      setNovelContext(levelContext(this.brick, this.selected, currentNovel()))
    }
  }

  cardsSortDispatched ({key}) {
    const sort = listSort(this.items, this.brick, this.ITEMS)
    this.setItem(this.ITEMS.sort, sort === key ? `-${key}` : key)
  }

  // la liste des liens : ses événements
  linksSortDispatched (payload) { this.cardsSortDispatched(payload) }
  linksCreateSheetDispatched () { this.cardsCreateSheetDispatched() }
  linksCellEditDispatched (payload) { this.cardsCellEditDispatched(payload) }
  linksFiltersApplyDispatched () { this.cardsFiltersApplyDispatched() }

  // ---------------------------------------------------------------- la saisie d'un lien (une fenêtre)

  linksAddDispatched () { this.#openForm(null) }

  linksEditDispatched ({id}) {
    const link = cardTable(LINK_SCOPE).rows.find(row => row.id === id)
    if (link !== undefined) { this.#openForm(link) }
  }

  // la fenêtre : vide pour un nouveau lien ; un lien modifié : ses valeurs (la fiche liée : l'autre)
  #openForm (link) {
    if (!this.#writable('Lien')) { return }
    this.editing = link?.id ?? ''
    const other = link === null ? '' : String(linkRows([link], this.#card())[0]?.other ?? '')
    const field = name => this.elForm.querySelector(`[name="${name}"]`)._component
    const rows = cardTable(LINK_SCOPE).rows
    for (const name of ['nature', 'category']) {
      field(name).options = enumValues(rows, this.fields.find(f => f.name === name)).map(({value}) => ({label: value, value}))
    }
    this.elForm.setAttribute('label', link === null ? 'Nouveau lien' : 'Modifier le lien')
    field('target').value = other
    field('note').value = link?.note ?? ''
    field('nature').value = link?.nature ?? ''
    field('category').value = link?.category ?? ''
    this.elForm.querySelector('.vc-link-errors').textContent = ''
    this.#showTarget(other)
    // le parcours : l'univers et la brique de la fiche liée (un nouveau lien : ceux de la fiche affichée), son groupe
    const start = /^[a-z]{6}[0-9a-z]{10}$/.test(other) ? other : this.cardId
    const target = cardTable(`${start.slice(0, 3)}-${start.slice(3, 6)}`).rows.find(row => row.id === other)
    this.pick = {univers: start.slice(0, 3), brick: start.slice(3, 6), group: String(target?.group ?? ''), card: target?.id ?? ''}
    this.#fillPick()
    this.elForm.querySelector('.vc-link-pick').hidden = true
    this.elForm.setAttribute('open', '')
    queueMicrotask(() => field('target').elField.focus()) // après le focus donné par la fenêtre (son premier bouton)
  }

  linksFormTargetDispatched ({value}) { this.#showTarget(value) }

  // l'icône à droite de la fiche liée : montre ou cache le parcours, qui remplit ce même champ
  linksPickToggleDispatched () {
    const box = this.elForm.querySelector('.vc-link-pick')
    box.hidden = !box.hidden
  }

  // un choix du parcours : les listes suivantes refaites ; une fiche choisie devient la fiche liée
  async linksPickDispatched ({level, value = ''}) {
    const pick = this.pick
    if (level === 'univers') { Object.assign(pick, {univers: value, brick: '', group: '', card: ''}) }
    if (level === 'brick') { Object.assign(pick, {brick: value, group: '', card: ''}) }
    if (level === 'group') { Object.assign(pick, {group: value, card: ''}) }
    if (level === 'card') { pick.card = value }
    if (level === 'card' && value !== '') {
      this.elForm.querySelector('[name="target"]')._component.value = value
      this.#showTarget(value)
      return
    }
    this.#fillPick()
    if (pick.univers !== '' && pick.brick !== '' && level !== 'group') { // la table de la brique, lue au besoin
      await openCards(`${pick.univers}-${pick.brick}`).catch(() => {})
      if (this.pick === pick) { this.#fillPick() }
    }
  }

  // les quatre listes du parcours, d'après les choix ; une seule brique : choisie d'office
  #fillPick () {
    const pick = this.pick
    let lists = linkPickLists(pick, this.cardId)
    if (pick.brick === '' && lists.bricks.length === 1) {
      pick.brick = lists.bricks[0]
      lists = linkPickLists(pick, this.cardId)
    }
    const select = name => this.elForm.querySelector(`[name="pick-${name}"]`)
    const fill = (name, options, value) => {
      select(name)._component.options = options
      select(name)._component.value = options.some(o => o.value === value) ? value : ''
    }
    fill('univers', lists.universes.map(u => ({label: paramText.universLong[u] ?? u, value: u})), pick.univers)
    fill('brick', lists.bricks.map(b => ({label: paramText.brickUpperPluralLong[b] ?? b, value: b})), pick.brick)
    select('group').hidden = !lists.grouped
    fill('group', lists.groups.map(g => ({label: g, value: g})), pick.group)
    const waiting = pick.brick !== '' && lists.state === 'loading'
    const missing = pick.brick !== '' && !waiting && lists.state !== 'ready' && lists.state !== 'cache'
    fill('card', waiting ? [{label: 'Chargement…', value: ''}] : missing ? [{label: 'Aucune fiche lisible', value: ''}] : lists.cards, pick.card)
  }

  // la fiche liée sous son champ : son étiquette, ou pourquoi elle n'est pas acceptée
  #showTarget (ref) {
    const box = this.elForm.querySelector('.vc-link-target')
    if (String(ref ?? '').trim() === '') {
      box.textContent = 'Copier l\'identifiant de l\'autre fiche (icône du bandeau de sa fiche), puis le coller ici.'
      return
    }
    const errors = linkTargetErrors(cardTable(LINK_SCOPE).rows, this.#card(), ref, this.editing)
    box.textContent = errors.length > 0 ? `⚠ ${errors[0]}` : `→ ${linkedCard(String(ref).trim()).label}`
  }

  async linksFormSaveDispatched () {
    const field = name => this.elForm.querySelector(`[name="${name}"]`)._component
    const ref = String(field('target').elField.value ?? '').trim()
    const values = {note: field('note').value ?? '', nature: field('nature').value ?? '', category: field('category').value ?? ''}
    const table = cardTable(LINK_SCOPE)
    const card = this.#card()
    const errors = linkTargetErrors(table.rows, card, ref, this.editing)
    if (errors.length > 0) {
      this.elForm.querySelector('.vc-link-errors').textContent = errors.join('\n')
      return
    }
    const old = table.rows.find(row => row.id === this.editing)
    const link = old === undefined
      ? newLink(card.id, ref, values)
      : {...old, ...Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()])), changed: today(), ...this.#ends(old, card, ref)}
    this.elForm.removeAttribute('open')
    await table.save(link)
  }

  // un lien modifié : la fiche affichée garde sa place (card1 ou card2), l'autre devient la fiche saisie
  #ends (link, card, ref) {
    const mine = value => String(value ?? '').trim() !== '' && value === card.id
    return mine(link.card1) ? {card1: card.id, card2: ref} : {card1: ref, card2: card.id}
  }

  linksDeleteDispatched ({id}) {
    if (!this.#writable('Suppression')) { return }
    const row = this.rows.find(r => r.id === id)
    if (row === undefined) { return }
    showConfirm({
      title: 'Suppression',
      message: `Supprimer le lien avec « ${row.card} » ? Seul le lien est supprimé : les deux fiches restent.`,
      ok: 'Supprimer',
      cancel: 'Annuler',
      event: 'linksDeleteConfirmed',
      param: {id}
    })
  }

  async linksDeleteConfirmedDispatched ({value, id}) {
    if (value === 'ok') { await cardTable(LINK_SCOPE).remove(id) }
  }

  // la table des liens lue dans Drive : sinon, un message (une copie locale peut ignorer des liens changés ailleurs)
  #writable (title) {
    if (cardTable(LINK_SCOPE).state === 'ready') { return true }
    showAlert({title, message: 'Les liens ne sont pas encore lus dans Google Drive (compte Google à connecter ?) : ils ne peuvent pas être changés pour l\'instant.'})
    return false
  }

  // la fiche dont la liste montre les liens (absente de sa table : son seul identifiant)
  #card () { return cardTable(this.cardScope).rows.find(row => row.id === this.cardId) ?? {id: this.cardId} }

  // un double clic sur une ligne : sa fiche
  cardsRowOpenedDispatched ({selected}) { this.#open(selected) }

  // la fiche (bouton), sa modification, sa duplication, l'ajout d'une fiche (chemins de l'ancienne application)
  cardsActionDispatched ({action}) {
    const [univers, brick] = this.scope.split('-')
    if (action === 'add') { return router.navigate(`${univers}/${brick}/table/add`) }
    if (this.selected === '') { return }
    if (action === 'show') { return this.#open(this.selected) }
    if (action === 'edit' || action === 'dup') { return router.navigate(`${univers}/${brick}/table/${this.selected}/${action}`) }
  }

  #open (id) {
    this.#select(id)
    const [univers, brick] = this.scope.split('-')
    router.navigate(`${univers}/${brick}/table/${id}/card`)
  }

  async cardsDeleteDispatched () {
    const row = this.rows.find(r => r.id === this.selected)
    if (row === undefined) { return }
    const card = paramText.cardLowerSingularLong[this.brick] ?? 'fiche'
    if (!googleAccount.connected) {
      showAlert({
        title: 'Suppression',
        message: `Compte Google non connecté : la ${card} ne peut pas être supprimée (son dossier dans ` +
        'Google Drive part à la corbeille avec elle). Se connecter avec l\'icône en haut à droite.'
      })
      return
    }
    // les autres briques à fiches, pour savoir qui cite la fiche : leurs tables, quelques secondes au plus
    const others = cardScopes.filter(scope => cardTable(scope).state === 'loading').map(scope => openCards(scope).catch(() => {}))
    if (others.length > 0) { await Promise.race([Promise.all(others), new Promise(resolve => setTimeout(resolve, 4000))]) }
    await Promise.race([openCards(LINK_SCOPE).catch(() => {}), new Promise(resolve => setTimeout(resolve, 4000))]) // ses liens
    const linkTable = cardTable(LINK_SCOPE)
    const links = linkTable.state === 'ready' ? linkRows(linkTable.rows, row).length : 0
    const files = fileNames(row.files)
    const citing = citingCards(row.id)
    const names = citing.map(({card: other, files}) => `« ${cardCaption(other)} »${files.length === 0 ? '' : ` (${files.join(', ')})`}`)
    showConfirm({
      title: 'Suppression',
      message: [
        `Supprimer la ${card} « ${cardCaption(row)} » ?`,
        'Elle sera retirée du tableur dans Google Drive, et son dossier mis à la corbeille de Drive',
        files.length === 0 ? '(récupérable 30 jours).' : `avec ${files.length === 1 ? 'son fichier' : `ses ${files.length} fichiers`} (récupérable 30 jours).`,
        links === 0 ? '' : `${links === 1 ? 'Son lien' : `Ses ${links} liens`} avec d'autres fiches ${links === 1 ? 'sera supprimé' : 'seront supprimés'}.`,
        citing.length === 0
          ? ''
          : `Attention, ${citing.length === 1 ? 'cette fiche la cite' : 'ces fiches la citent'} : ${names.join(', ')} ; ` +
          'ces liens ne mèneront plus à rien.'
      ].filter(text => text !== '').join(' '),
      ok: 'Supprimer',
      cancel: 'Annuler',
      event: 'cardsDeleteConfirmed',
      param: {id: row.id}
    })
  }

  // une table sans tableur : le clic sur « Créer le tableur » vaut confirmation
  cardsCreateSheetDispatched () { if (this.scope !== '') { cardTable(this.scope).createSheet() } }

  async cardsDeleteConfirmedDispatched ({value, id}) {
    if (value !== 'ok') { return }
    try {
      await deleteCard(id)
      if (this.selected === id) {
        this.#select('')
        this.#level()
      }
    } catch (error) {
      showAlert({title: 'Suppression', message: `La fiche n'est pas supprimée : ${error.message}.`})
    }
  }
}
WComponent.define('view-cards', ViewCards)

/**
 * La zone de gauche de l'en-tête (PC) pour une liste de fiches : le filtre rapide de la brique courante.
 *
 * ```html
 * <view-cards-header></view-cards-header>
 * ```
 */
export class ViewCardsHeader extends WComponent {
  attach () {
    this.innerHTML('<view-card-filter-bar></view-card-filter-bar>')
  }
}
WComponent.define('view-cards-header', ViewCardsHeader)

// ////////////////////////////////////////////
// Le compte Google
// ////////////////////////////////////////////

css(/* css */ `
view-cards-google.vc-help { display: block; margin: .75rem 1rem 0; padding: .4rem .75rem;
  border-left: 3px solid var(--rc-danger, #c0392b); background: color-mix(in oklch, var(--rc-danger, #c0392b) 8%, transparent); }
view-cards-google[hidden] { display: none; }
@media print { view-cards-google { display: none; } }
@media print { view-cards[lien].no-link { display: none; } } /* la liste des liens d'une fiche, vide */
`, {name: 'view-cards-google'})

/**
 * Une mention, tant que le compte Google n'est pas connecté : son texte (le contenu de la balise) dit ce qui manque
 * à la vue ; elle disparaît dès la connexion, et revient à la déconnexion ou à l'expiration du jeton. Les listes, les
 * fiches et leur saisie en ont une.
 *
 * ```html
 * <view-cards-google>Compte Google non connecté : les images de la fiche ne peuvent pas être lues.</view-cards-google>
 * ```
 *
 * @listens googleConnected - Connecté : la mention disparaît.
 * @listens googleExpired - Le jeton a expiré : la mention revient.
 * @listens googleDisconnected - Déconnecté : la mention revient.
 */
export class ViewCardsGoogle extends WComponent {
  attach () {
    this.element.classList.add('vc-help', 'not-printable')
    this.listen(['googleConnected', 'googleExpired', 'googleDisconnected'])
    this.#show()
  }

  googleConnectedDispatched () { this.#show() }

  googleExpiredDispatched () { this.#show() }

  googleDisconnectedDispatched () { this.#show() }

  #show () { this.element.hidden = googleAccount.connected }
}
WComponent.define('view-cards-google', ViewCardsGoogle)

// ////////////////////////////////////////////
// La fiche en visualisation
// ////////////////////////////////////////////

/** L'item qui cache ou montre les textes des fiches (`no` : cachés). */
export const TEXTS_ITEM = 'view-cards-$-text-visible'

// la liste des liens sous la fiche : montrée (`yes`, par défaut) ou cachée (`no`), par univers-brique
export const LINKS_ITEM = 'view-cards-$-links-visible'
export const HA_ITEM = 'view-cards-$-ha-visible'

// un lien qui ne mène à rien (brokenLink), dans la fiche
const BROKEN = 'Lien cassé : la fiche citée, ou son fichier, n\'existe plus'

// les images des fichiers des fiches : <rc-image source="card" ref="<dossier>/<nom>">
defineImageSources({card: cardFiles.imageSource()})

/**
 * Le HTML d'un texte Markdown d'une fiche : ses images et ses liens vers les fichiers de la fiche (ou d'une autre
 * fiche : `<id>/<nom>`, voir `cardFileRef`) lus dans Google Drive, les images par `rc-image` (source `card`), les
 * fichiers ouverts dans la visionneuse de Drive (événement `cardsFileOpen`) ; sans fiche (`id` vide : un texte de
 * l'ancienne base), les adresses telles quelles. Un lien cassé (`brokenLink` : fiche supprimée, fichier absent de sa
 * colonne « Fichiers ») est montré barré, sans lien.
 * @param {string} text - Le texte.
 * @param {string} id - L'identifiant de la fiche, ou `''`.
 * @returns {string}
 */
export const cardMarkdown = (text, id) => markdownToHtml(String(text ?? ''), id === ''
  ? {}
  : {
      image: (src, alt, width) => {
        const ref = cardFileRef(src, id)
        if (ref === null) { return undefined }
        if (brokenLink(src, id)) { return `<span class="vc-broken" title="${BROKEN}">${escapeHtml(alt || ref.name)}</span>` }
        return `<rc-image source="card" ref="${escapeHtml(`${ref.folder}/${ref.name}`)}" alt="${escapeHtml(alt)}"` +
      `${width === undefined ? '' : ` width="${escapeHtml(width)}"`}></rc-image>`
      },
      link: (href, html) => {
        if (brokenLink(href, id)) { return `<span class="vc-broken" title="${BROKEN}">${html}</span>` }
        const ref = cardFileRef(href, id)
        if (ref === null) { return undefined }
        return `<a class="vc-file" tabindex="0" title="Ouvrir « ${escapeHtml(ref.name)} » dans Google Drive" data-event="cardsFileOpen"` +
      ` data-param="${escapeHtml(JSON.stringify(ref))}">${html}</a>`
      }
    })

// la fiche liée, dans la liste des liens : l'icône de sa brique et son étiquette, un lien vers elle (survol : son
// titre) ; inconnue, supprimée, en chargement : le texte seul
const linkedCell = linked => {
  if (linked === undefined) { return '' }
  if (linked.state !== 'ok') { return `<span class="vc-unlinked">${escapeHtml(linked.label)}</span>` }
  const title = linked.title === '' ? '' : ` title="${escapeHtml(linked.title)}"`
  return `<span class="vc-linked" data-path="#${escapeHtml(linked.path)}"${title}><rc-icon icon="${universBricksIcon[linked.brick] ?? 'file'}"` +
    ` size="18"></rc-icon>${escapeHtml(linked.label)}</span>`
}

// la valeur d'un champ dans la fiche ; id : la fiche, pour les fichiers de son texte ('' : pas de fichiers) ; address :
// une case modifiable d'un clic (`data-field`, avec la valeur contraire) ; label : l'étiquette (le pot sur le plan) ;
// cardId : l'identifiant de la fiche (son univers, pour un plan)
const cardValue = (field, value, id = '', address = '', label = '', cardId = id) => {
  switch (field.kind) {
    case 'checkbox': {
      const yes = isYes(value)
      const edit = address === ''
        ? ''
        : ` data-field="${escapeHtml(address)}" data-value="${yes ? 'no' : 'yes'}"` +
        ` title="${escapeHtml(`Un clic : ${yes ? field.labels[1] : field.labels[0]}`)}"`
      return `<rc-icon icon="${yes ? 'checksquare' : 'square'}" size="18" class="not-printable ${yes ? 'vc-yes' : 'vc-no'}"${edit}></rc-icon> ` +
        escapeHtml(yes ? field.labels[0] : field.labels[1])
    }
    case 'url': {
      const url = String(value).trim()
      const href = /^[a-z][a-z\d+.-]*:/i.test(url) ? url : `https://${url}`
      return /^https?:/i.test(href)
        ? `${escapeHtml(url)} <a class="not-printable vc-url" href="${escapeHtml(href)}" target="_blank" rel="noopener"` +
          ` title="Voir '${escapeHtml(urlHost(href))}' dans un autre onglet"><rc-icon icon="globe" size="18"></rc-icon></a>`
        : escapeHtml(url)
    }
    case 'textarea': return cardMarkdown(value, id)
    case 'coord': return coordCell(value, {id, label})
    case 'ref': return refCell(field, value)
    case 'map': return mapCell(field, value, cardId) // l'univers de la fiche
    default: return cell(field, value)
  }
}

css(`
view-cards-card { display: block; }
view-cards-card .vcc-card { box-shadow: var(--rc-elevation-2); padding: var(--spacing-4); margin-top: var(--spacing-2);
  font-family: var(--rc-font-serif); font-size: var(--font-size-sm); line-height: var(--line-height-sm); }
view-cards-card .vcc-head { display: flex; justify-content: space-between; gap: 1rem; margin-bottom: var(--spacing-2); color: var(--rc-text-muted); }
view-cards-card .vcc-cells { display: grid; grid-template-columns: 1fr 1fr; border-top: 1px solid var(--rc-border); border-left: 1px solid var(--rc-border); }
view-cards-card .vcc-cells > div { padding: var(--spacing-2); border-right: 1px solid var(--rc-border); border-bottom: 1px solid var(--rc-border); min-width: 0; overflow-wrap: anywhere; }
view-cards-card .vcc-cells > .vcc-long { grid-column: 1 / -1; }
view-cards-card .vcc-cells > .vcc-bold { font-weight: 600; }
view-cards-card .vcc-cells .vc-url { color: var(--rc-link); display: inline-flex; vertical-align: middle; }
view-cards-card .vcc-cells .vc-yes { color: oklch(72% .15 150); vertical-align: middle; }
view-cards-card .vcc-cells .vc-no { color: oklch(60% .15 270); vertical-align: middle; }
view-cards-card .vcc-cells .vc-calendar { margin-left: .3em; vertical-align: middle; color: var(--rc-link); cursor: pointer; }
view-cards-card .vcc-text a.vc-file { color: var(--rc-link); text-decoration: underline; cursor: pointer; }
view-cards-card .vcc-text .vc-broken { color: var(--rc-danger, #c0392b); text-decoration: line-through; cursor: help; }
view-cards-card .vcc-toast { position: fixed; left: 50%; bottom: 1.5rem; transform: translateX(-50%); z-index: 10; padding: .4rem .9rem;
  border-radius: .4rem; background: var(--rc-text, #222); color: var(--rc-bg, #fff); font-size: .9rem; box-shadow: 0 2px 8px rgb(0 0 0 / .3); }
view-cards-card .vcc-toast[hidden] { display: none; }
view-cards-card .vcc-move { display: grid; gap: .3rem; min-width: min(28rem, 80vw); }
view-cards-card .vcc-move > label { font-size: .85rem; color: var(--rc-text-muted); }
view-cards-card .vcc-move-text { margin: .4rem 0 0; font-size: .9em; white-space: pre-line; }
view-cards-card .vcc-cells .vcc-text > :first-child { margin-top: .3rem; }
view-cards-card .vcc-text p { margin: .35rem 0; }
view-cards-card .vcc-text :is(ul, ol) { margin: .35rem 0; padding-left: 1.6rem; }
view-cards-card .vcc-text li.task { list-style: none; margin-left: -1.2rem; }
view-cards-card .vcc-text blockquote { margin: .5rem 0; padding: .1rem .8rem; border-left: 4px solid var(--rc-border); font-style: italic; }
view-cards-card .vcc-text hr { border: none; border-top: 1px solid var(--rc-border); margin: .8rem 0; }
view-cards-card .vcc-text table { border-collapse: collapse; margin: .5rem 0; display: block; max-width: 100%; overflow-x: auto; }
view-cards-card .vcc-text :is(th, td) { border: 1px solid var(--rc-border); padding: .2rem .5rem; overflow-wrap: normal; }
view-cards-card .vcc-text pre { padding: .5rem .7rem; border-radius: .3rem; background: var(--rc-surface-2, rgb(0 0 0 / .05)); overflow-x: auto; }
view-cards-card .vcc-text :is(h1, h2, h3, h4) { text-decoration: none; margin: .8rem 0 .4rem; }
view-cards-card .vcc-text img { max-width: 100%; }
view-cards-card .vcc-cells [data-field] { cursor: pointer; }
view-cards-card .vcc-old { font-size: .85rem; color: var(--rc-text-muted); font-style: italic; }
view-cards-card .vcc-foot { margin-top: var(--spacing-2); }
view-cards-card .vcc-message { padding: 1rem; text-align: center; color: var(--rc-text-muted); }
view-cards-card rc-floating-group[name="card-moves"] { --rc-floating: oklch(70% .15 10); }
view-cards-card rc-floating-group[name="cards-card"] { --rc-floating: light-dark(oklch(78% .1 275), oklch(62% .12 275)); }
@media (max-width: 640px) { view-cards-card .vcc-cells { grid-template-columns: 1fr; } }
`, {name: 'view-cards-card'})

css(/* css */ `
view-cards-ha { margin-top: var(--spacing-4, 1rem); }
view-cards-ha .vch-values { padding: .5rem 1rem; }
`)

/**
 * Les valeurs Home Assistant d'un dispositif, sous sa fiche et avant ses liens (`view-cards-card` lui dit la fiche
 * montrée) : ses grandeurs, formatées et colorées, puis ses autres entités telles quelles (`haValuesHtml`) ; refaites
 * à chaque changement des valeurs.
 *
 * @listens {{}} haStatesChanged - Les valeurs de Home Assistant ont changé.
 */
export class ViewCardsHa extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title icon="tachometer" label="Valeurs Home Assistant"></view-title>
        <div class="vch-values"></div>
      </div>`)
    this.elValues = this.element.querySelector('.vch-values')
    this.scope = ''
    this.id = ''
    this.listen('haStatesChanged')
  }

  /**
   * Montre les valeurs d'une fiche.
   * @param {string} scope - La table des dispositifs.
   * @param {string} id - L'identifiant de la fiche.
   */
  show (scope, id) {
    this.scope = scope
    this.id = id
    this.#render()
  }

  haStatesChangedDispatched () { this.#render() }

  #render () {
    const card = this.scope === '' ? undefined : cardTable(this.scope).rows.find(row => row.id === this.id)
    this.elValues.innerHTML = card === undefined ? '' : haValuesHtml(card)
  }
}
WComponent.define('view-cards-ha', ViewCardsHa)

/**
 * Une fiche, en visualisation (mode `cards-card`, chemin
 * `<univers>/<brique>/table/<id>/card`) : les champs dans l'ordre de la définition, placés selon leur `layout`
 * (`cardLayout` de `com-cards.mjs`) : l'en-tête (étiquette à gauche, groupe à droite), les cellules sur deux colonnes
 * (une seule sur téléphone), le pied (le nombre de mots).
 *
 * - **Textes** : en Markdown (de Ricochet) ; l'action de l'en-tête de la vue les cache ou les montre (item `view-cards-$-text-visible`).
 * - **Fichiers** (`cardMarkdown`) : les images du texte qui citent un fichier de la fiche (`![Plan](plan.png)`), ou
 *   d'une autre fiche (`<id>/plan.png`), sont lues dans son dossier Google Drive ; un lien vers un fichier
 *   (`[Notice](notice.pdf)`) l'ouvre dans la visionneuse de Drive, qui le montre ou propose de le télécharger.
 * - **Boutons flottants** : à gauche, la fiche précédente et la suivante, dans l'ordre et avec les filtres de la liste
 *   (une scène au bout de son chapitre : la dernière scène du chapitre précédent, la première du suivant) ; à droite, le retour à la liste (`Retour arrière`), la duplication et la modification (la saisie,
 *   `view-cards-edit`, chemins `table/<id>/card/dup` et `table/<id>/card/edit`).
 * - **Dates** : l'icône du calendrier, après une date, en fait la date courante du module Calendrier.
 * - **Liens** : sous la fiche, la liste de ses liens avec les autres fiches (`<view-cards lien>`, avec son propre
 *   bandeau), pour les briques qui ont des liens (`brickHasLink`) ; l'icône de lien du bandeau de la fiche la cache ou
 *   la montre (item `view-cards-$-links-visible`).
 * - **Cases à cocher** modifiables : un clic sur la case la coche ou la décoche (`data-field` de Ricochet, comme dans
 *   la liste) ; seule sa cellule est refaite (`fieldsChanged`). Les autres champs ne se modifient que par la saisie.
 * - **Identifiant** : l'action `cardsCopyId` du bandeau le copie dans le presse-papier (pour un lien `#card/<id>`), un
 *   bref message le confirme.
 * - **Déplacement** vers un autre univers (action `cardsMove` du bandeau, pour une brique à fiches dans plusieurs
 *   univers) : une fenêtre propose tout de suite les univers d'arrivée (d'abord le dernier choisi dans la session,
 *   `session` `card-move-univers`, s'il est possible), puis, les tables lues (une fois par page), dit ce qui va changer (nouvel
 *   identifiant, dossier, fiches qui la citent, liens) ; puis `moveCard` de `com-cards.mjs`, étape par étape dans une
 *   fenêtre d'attente, et la fiche sous son nouvel identifiant. Après une erreur, le relancer depuis la fiche le termine.
 * - **Compte Google** non connecté : une mention en tête (`view-cards-google`), jusqu'à la connexion.
 * - **Les Livres** : la fiche d'un roman, d'un tome, d'un chapitre ou d'une scène devient le niveau courant, avec ses
 *   ancêtres ; celle d'un personnage, d'un lieu… d'un autre roman change le roman courant (`followCard`).
 * - **Les dispositifs** (`HA_DEVICE_SCOPES`) : la section « Home Assistant » en fin de fiche (`haCardSection` :
 *   l'appareil, ses entités) ; ses valeurs dans la vue `view-cards-ha`, entre la fiche et les liens, cachée ou montrée
 *   par les actions `cardsHaHide` et `cardsHaShow` (item `view-cards-$-ha-visible`).
 *
 * ```html
 * <view-cards-card></view-cards-card>
 * ```
 *
 * @item {in} view-cards-$-text-visible - `no` : les textes sont cachés.
 * @item {in} view-cards-$-links-visible - `no` : la liste des liens est cachée.
 * @item {in} view-cards-$-ha-visible - `no` : les valeurs Home Assistant d'un dispositif sont cachées.
 * @item {in} view-cards-$-sort - Le tri et les filtres de la liste (voir `CARD_ITEMS`) : l'ordre de « précédente » et
 *   « suivante ».
 * @item {in/out} current-novel - Les Livres : le roman courant (avec `current-tome` et `current-chapter`), changé par la
 *   fiche ouverte.
 * @listens routeChanged - L'univers, la brique et l'identifiant de la fiche.
 * @listens {{scope: string}} cardsChanged - La table a changé.
 * @listens {{id: string}} cardsGo - La fiche précédente ou suivante.
 * @listens cardsBack - Le retour à la liste.
 * @listens {{action: string}} cardsCardAction - Dupliquer ou modifier (`dup`, `edit`).
 * @listens {{folder: string, name: string}} cardsFileOpen - Un lien vers un fichier de fiche : la visionneuse de Drive.
 * @listens cardsIdCopied - L'identifiant de la fiche a été copié (action `cardsCopyId`).
 * @listens cardsMove - Déplacer la fiche vers un autre univers (action `cardsMove`) : la fenêtre de choix.
 * @listens {{value: string}} cardsMoveUnivers - L'univers d'arrivée choisi : ce qui va changer.
 * @listens cardsMoveConfirmed - Le déplacement confirmé.
 * @listens {{table: string, record?: string, field?: string}} fieldsChanged - Des champs ont changé (Ricochet) : la
 *   case de la fiche.
 * @listens {{scope: string, errors: string[]}} cardsFieldRefused - Une valeur refusée par la table : le message.
 * @listens {{}} haStatesChanged - Les valeurs de Home Assistant ont changé : la section d'un dispositif.
 * @fires {{entid: string, label: string}} cardLabel - L'étiquette de la fiche affichée, quand elle change (le module
 *   Navigation la montre dans ses pages).
 */
export class ViewCardsCard extends WComponent {
  attach () {
    this.phone = displayMode === 'phone'
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title actions="cardsCopyId cardsMove cardsHaHide cardsHaShow cardsLinksHide cardsLinksShow cardsTextsHide cardsTextsShow" disabled></view-title>
        <view-cards-google>Compte Google non connecté : les images et les fichiers de la fiche ne peuvent pas être lus, et la
          fiche vient de la copie de ce navigateur ; tout sera relu dans Google Drive dès la connexion (icône en haut à
          droite).</view-cards-google>
        <div class="vcc-card"></div>
      </div>
      <view-cards-ha hidden></view-cards-ha>
      <view-cards lien hidden></view-cards>
      <rc-floating-bar${this.phone ? ' size="22"' : ''}>
        <rc-floating-group name="card-moves">
          <rc-floating-button name="previous" icon="caretleft" key="Ctrl-ArrowLeft" data-event="cardsGo" hidden></rc-floating-button>
          <rc-floating-button name="next" icon="caretright" key="Ctrl-ArrowRight" data-event="cardsGo" hidden></rc-floating-button>
        </rc-floating-group>
        <rc-floating-group name="cards-card" side="right">
          <rc-floating-button name="back" icon="undo" key="Backspace" title="Retour à la liste (Retour arrière)" data-event="cardsBack" hidden></rc-floating-button>
          <rc-floating-button name="dup" icon="duplicatepencil" key="Ctrl-d" data-event="cardsCardAction" data-param='{"action": "dup"}' hidden></rc-floating-button>
          <rc-floating-button name="edit" icon="edit" key="Ctrl-m" data-event="cardsCardAction" data-param='{"action": "edit"}' hidden></rc-floating-button>
        </rc-floating-group>
      </rc-floating-bar>
      <rc-dialog name="card-move" label="Déplacer la fiche vers un autre univers" closedby="none">
        <div class="vcc-move">
          <label>Univers d'arrivée</label>
          <rc-select name="univers" label="Univers d'arrivée" data-event="cardsMoveUnivers"></rc-select>
          <p class="vcc-move-text"></p>
        </div>
        <footer>
          <rc-text-button data-close="cancel">Annuler</rc-text-button>
          <rc-text-button data-event="cardsMoveConfirmed" default palette="action">Déplacer</rc-text-button>
        </footer>
      </rc-dialog>`)
    this.elTitle = this.element.querySelector('view-title')
    this.elCard = this.element.querySelector('.vcc-card')
    this.elMove = this.element.querySelector('rc-dialog[name="card-move"]')
    this.elLinks = this.element.querySelector('view-cards[lien]')
    this.elHa = this.element.querySelector('view-cards-ha')
    this.buttons = Object.fromEntries([...this.element.querySelectorAll('rc-floating-button')].map(b => [b.getAttribute('name'), b]))
    this.scope = ''
    this.brick = ''
    this.id = ''
    this.fields = []
    this.items = {}
    this.request = 0 // les textes de l'ancienne base : seule la dernière demande compte
    this.listen(['routeChanged', 'cardsChanged', 'cardsGo', 'cardsBack', 'cardsCardAction', 'cardsFileOpen', 'cardsIdCopied', 'fieldsChanged',
      'cardsFieldRefused', 'cardsMove', 'cardsMoveUnivers', 'cardsMoveConfirmed', 'haStatesChanged'])
  }

  routeChangedDispatched ({scope, brick, terms}) {
    const id = terms[3] ?? ''
    if (!cardScopes.includes(scope)) { return } // une route d'une autre brique, reçue avant que la vue soit retirée
    if (scope !== this.scope) {
      this.scope = scope
      this.brick = brick
      this.fields = brickFields(brick)
      this.elTitle.setAttribute('brick', brick)
      this.elTitle.setAttribute('label', paramText.cardUpperSingularLong[brick] ?? '')
      const card = paramText.cardLowerSingularLong[brick] ?? 'fiche'
      this.buttons.previous.dataset.title = `${upper(card)} précédente de la liste (Ctrl-Flèche gauche)`
      this.buttons.next.dataset.title = `${upper(card)} suivante de la liste (Ctrl-Flèche droite)`
      this.buttons.dup.setAttribute('title', `Duplication de la ${card} (Ctrl-D)`)
      this.buttons.edit.setAttribute('title', `Modification de la ${card} (Ctrl-M)`)
      this.unobserveItems()
      this.observeItems([TEXTS_ITEM, LINKS_ITEM, HA_ITEM, ...listItems(this.fields), ...novelItems(scope)])
      openCards(scope)
      for (const other of [...refScopes(this.fields), ...contextScopes(brick)]) { openCards(other) } // les fiches citées (format ref), les ancêtres
      if (HA_DEVICE_SCOPES.includes(scope)) { startHomeAssistant() }
    }
    this.followed = '' // chaque ouverture d'une fiche des Livres en fait le niveau courant
    this.id = id
    this.update()
  }

  itemsChanged (items) {
    this.items = items
    // la liste des liens : pour une brique qui a des liens, si elle n'est pas cachée
    this.elLinks.hidden = !brickHasLink.split('|').includes(this.brick) || items[LINKS_ITEM] === 'no'
    // les valeurs Home Assistant : la fiche d'un dispositif, si elles ne sont pas cachées
    this.elHa.hidden = !HA_DEVICE_SCOPES.includes(this.scope) || items[HA_ITEM] === 'no'
    this.update()
  }

  cardsChangedDispatched ({scope}) {
    if (scope === this.scope || refScopes(this.fields ?? []).includes(scope) || contextScopes(this.brick).includes(scope)) { this.update() }
  }

  // un dispositif : seule sa section « Home Assistant » est refaite (l'appareil relié a pu changer)
  haStatesChangedDispatched () {
    const section = this.elCard?.querySelector('.ha-section')
    const card = cardTable(this.scope).rows.find(row => row.id === this.id)
    if (section && card !== undefined) { section.outerHTML = haCardSection(card) }
  }

  /** Refait la fiche, selon l'état de la table. */
  update () {
    if (this.scope === '') { return }
    const table = cardTable(this.scope)
    const ready = table.state === 'cache' || table.state === 'ready' || (table.state === 'error' && table.rows.length > 0)
    this.elTitle.toggleAttribute('disabled', !ready)
    for (const button of Object.values(this.buttons)) { button.hidden = !ready }
    if (!ready) {
      const message = MESSAGES[table.state] ?? MESSAGES.loading
      this.elCard.innerHTML = `<div class="vcc-message">${escapeHtml(table.error === '' ? message : `${message} : ${table.error}`)}</div>`
      return
    }
    const card = table.rows.find(row => row.id === this.id)
    if (card === undefined) {
      this.elCard.innerHTML = '<div class="vcc-message">Cette fiche n\'existe pas, ou plus.</div>'
      this.buttons.previous.hidden = this.buttons.next.hidden = this.buttons.dup.hidden = this.buttons.edit.hidden = true
      return
    }
    table.selected = card.id // retrouvée au retour à la liste
    // les Livres : la fiche ouverte devient le niveau courant (avec ses ancêtres), une fois : un autre roman choisi
    // ensuite dans l'en-tête, la fiche restant affichée, reste choisi
    if (this.scope.startsWith(`${NOVELS}-`) && this.followed !== card.id) {
      const before = JSON.stringify(currentNovel())
      followCard(this.brick, card, novelTables())
      // ses ancêtres pas encore lus : réessayé à la prochaine mise à jour
      if (JSON.stringify(currentNovel()) !== before || cardContextKnown(this.brick, card, novelTables())) { this.followed = card.id }
    }
    // la précédente et la suivante, dans l'ordre et avec les filtres de la liste
    const listed = listedCards(contextRows(this.scope, this.brick, table.rows, this.items), this.fields, this.items, this.brick)
    const index = listed.findIndex(row => row.id === card.id)
    const [previous, next] = [index > 0 ? listed[index - 1] : undefined, index !== -1 && index < listed.length - 1 ? listed[index + 1] : undefined]
    // une scène, au bout de son chapitre : la dernière du chapitre précédent, la première du suivant
    const [before, after] = this.brick === 'scn' ? this.#crossing(card) : []
    this.#move(this.buttons.previous, previous ?? before, previous === undefined && before !== undefined ? 'Dernière scène du chapitre précédent' : '')
    this.#move(this.buttons.next, next ?? after, next === undefined && after !== undefined ? 'Première scène du chapitre suivant' : '')
    this.#show(this.scope.startsWith(`${NOVELS}-`) ? withTotals(this.brick, [card], novelTables())[0] : card) // les totaux d'un roman…
  }

  // les scènes voisines d'une scène dans le livre, si elles sont dans un autre chapitre
  #crossing (card) {
    const novel = currentNovel().novel
    if (novel === '') { return [] }
    const scenes = novelScenes(novel, novelTables())
    const index = scenes.findIndex(row => row.id === card.id)
    if (index === -1) { return [] }
    const other = row => row !== undefined && row.parent !== card.parent ? row : undefined
    return [other(scenes[index - 1]), other(scenes[index + 1])]
  }

  #move (button, row, title = '') {
    button.hidden = row === undefined
    if (row !== undefined) { button.dataset.param = JSON.stringify({id: row.id}) }
    // le titre d'origine, gardé pour revenir à la fiche voisine dans la liste
    if (button.dataset.title === undefined) { button.dataset.title = button.getAttribute('title') ?? '' }
    button.setAttribute('title', title === '' ? button.dataset.title : `${title} (${button.dataset.title.match(/\(([^)]*)\)$/)?.[1] ?? ''})`)
  }

  #path (id) {
    const [univers, brick] = this.scope.split('-')
    return `${univers}/${brick}/table/${id}/card`
  }

  // la fiche ; le texte d'une scène vient du fichier de son chapitre
  #show (card) {
    const texts = this.fields.filter(f => f.kind === 'textarea' && f.cardable)
    const chapter = texts.some(f => f.chapterText) && (card.parent ?? '') !== ''
    this.#render(card, chapter ? 'chapter' : '')
    if (!chapter) { return }
    const request = ++this.request
    cardTable(this.scope).withText(card).then(full => {
      if (request === this.request && this.element !== null) { this.#render(full, '') }
    }, error => {
      if (request === this.request && this.element !== null) { this.#render(card, `chapter:${error.message}`) }
    })
  }

  // state : '' (textes de la fiche), 'chapter' (le texte de la scène attendu), 'chapter:<message>'
  #render (card, state) {
    // l'étiquette de la fiche, pour ceux qui l'affichent (le module Navigation) : à chaque changement
    const labelled = `${card.id}|${cardCaption(card)}`
    if (labelled !== this.labelled) {
      this.labelled = labelled
      this.emit('cardLabel', {entid: card.id, label: cardCaption(card)})
    }
    const {headerLeft, headerRight, cells, footer} = cardLayout(this.fields, card)
    const hidden = this.items[TEXTS_ITEM] === 'no'
    const notice = state === 'chapter'
      ? 'Lecture du texte de la scène…'
      : state.startsWith('chapter:') ? `Le texte de la scène ne peut pas être lu (${state.slice(8)}).` : ''
    const html = cells.map(({field, long}) => {
      if (field === null) { return '<div></div>' }
      const classes = [long ? 'vcc-long' : '', field.layout.includes('bold') ? 'vcc-bold' : '', field.kind === 'textarea' ? 'vcc-text' : ''].filter(c => c !== '').join(' ')
      if (field.kind === 'textarea' && hidden) { return '' }
      const label = field.layout.includes('bold') ? '' : `<span class="vc-label">${escapeHtml(field.label)} : </span>`
      return `<div class="${classes}" data-name="${field.name}">${label}${this.#value(field, card, state)}</div>`
    })
    if (notice !== '' && !hidden) { html.push(`<div class="vcc-long vcc-old">${escapeHtml(notice)}</div>`) }
    if (HA_DEVICE_SCOPES.includes(this.scope)) { // un dispositif : son appareil dans Home Assistant ; ses valeurs, sous la fiche
      html.push(`<div class="vcc-long">${haCardSection(card)}</div>`)
      this.elHa._component?.show(this.scope, card.id)
    }
    this.elementInnerHTML(this.elCard, /* html */ `
      <div class="vcc-head"><div>${headerLeft.map(f => head(f, card[f.name])).join(' ')}</div>
        <div>${headerRight.map(f => head(f, card[f.name])).join(' ')}</div></div>
      <div class="vcc-cells">${html.join('')}</div>
      ${footer.length === 0 ? '' : `<div class="vc-help vcc-foot">${footer.map(f => `${escapeHtml(f.label)} : ${cell(f, card[f.name])}`).join(' — ')}</div>`}`)
    if (globalThis.MathJax?.typeset !== undefined) { setTimeout(() => globalThis.MathJax.typeset([this.elCard]), 100) } // les formules LaTeX
  }

  // la valeur d'un champ ; une case modifiable : d'un clic (`data-field`)
  #value (field, card, state) {
    const address = field.kind === 'checkbox' && field.editable ? `${this.scope}/${card.id}/${field.name}` : ''
    return cardValue(field, card[field.name], card.id, address, card.label, card.id)
  }

  // une case de la fiche a changé : sa cellule seule (la fiche n'est pas refaite)
  fieldsChangedDispatched ({table, record, field}) {
    if (table !== this.scope || record !== this.id || field === undefined) { return }
    const box = this.elCard.querySelector(`.vcc-cells > [data-name="${field}"]`)
    const column = this.fields.find(f => f.name === field)
    const card = cardTable(this.scope).rows.find(row => row.id === this.id)
    if (box === null || column?.kind !== 'checkbox' || card === undefined) { return }
    const label = column.layout.includes('bold') ? '' : `<span class="vc-label">${escapeHtml(column.label)} : </span>`
    box.innerHTML = label + this.#value(column, card, '')
  }

  cardsFieldRefusedDispatched ({scope, id, errors}) {
    if (scope === this.scope && id === this.id) { showAlert({title: 'Modification refusée', message: errors.join('\n')}) }
  }

  // l'identifiant copié (action cardsCopyId du bandeau) : un message bref
  cardsIdCopiedDispatched () {
    let toast = this.element.querySelector('.vcc-toast')
    if (toast === null) {
      toast = document.createElement('div')
      toast.className = 'vcc-toast not-printable'
      toast.setAttribute('role', 'status')
      this.element.append(toast)
    }
    toast.textContent = `Identifiant copié : ${this.id}`
    toast.hidden = false
    clearTimeout(this.toastTimer)
    this.toastTimer = setTimeout(() => { toast.hidden = true }, 2000)
  }

  // le déplacement vers un autre univers (action cardsMove du bandeau) : les tables lues dans Drive, puis la fenêtre
  // qui dit ce qui va changer
  async cardsMoveDispatched () {
    const id = this.id
    const row = cardTable(this.scope).rows.find(card => card.id === id)
    const universes = moveUniverses(id)
    if (row === undefined || universes.length === 0) { return }
    // la fenêtre tout de suite (les univers sont des constantes) ; ce qui va changer une fois les tables lues (une
    // seule fois par page : déjà lues, aussitôt)
    this.moving = row
    this.moveReady = false
    const select = this.elMove.querySelector('rc-select')._component
    select.options = universes.map(univers => ({label: paramText.universLong[univers] ?? univers, value: univers}))
    // le dernier univers d'arrivée de la session, s'il est possible ; sinon le premier
    const kept = session.get(MOVE_SESSION, '')
    select.value = universes.includes(kept) ? kept : universes[0]
    this.elMove.querySelector('.vcc-move-text').textContent = 'Lecture des tables dans Google Drive…'
    this.elMove.querySelector('[data-event="cardsMoveConfirmed"]').setAttribute('disabled', '')
    this.elMove.setAttribute('open', '')
    try {
      await openMoveTables()
    } catch (error) {
      if (this.moving !== row) { return }
      this.elMove.removeAttribute('open')
      this.moving = undefined
      showAlert({title: 'Déplacement', message: `La fiche ne peut pas être déplacée : ${error.message}.`})
      return
    }
    if (this.moving !== row) { return } // fenêtre fermée, ou une autre fiche
    this.moveReady = true
    this.elMove.querySelector('[data-event="cardsMoveConfirmed"]').removeAttribute('disabled')
    this.cardsMoveUniversDispatched({value: select.value})
  }

  // l'univers d'arrivée choisi : ce qui va changer
  cardsMoveUniversDispatched ({value = ''}) {
    const row = this.moving
    if (row === undefined || !this.moveReady || value === '') { return }
    const card = paramText.cardLowerSingularLong[this.brick] ?? 'fiche'
    const files = fileNames(row.files).length
    const citing = citingCards(row.id)
    const linkTable = cardTable(LINK_SCOPE)
    const links = linkTable.state === 'ready' ? linkRows(linkTable.rows, row).length : 0
    const names = citing.map(({card: other}) => `« ${cardCaption(other)} »`)
    this.elMove.querySelector('.vcc-move-text').textContent = [
      `La ${card} « ${cardCaption(row)} » prendra l'identifiant ${movedCardId(row.id, value)}.`,
      files === 0 ? '' : `Son dossier dans Google Drive (${files === 1 ? '1 fichier' : `${files} fichiers`}) sera déplacé avec elle.`,
      citing.length === 0 ? '' : `${citing.length === 1 ? 'La fiche qui la cite sera mise' : `Les ${citing.length} fiches qui la citent seront mises`} à jour : ${names.join(', ')}.`,
      links === 0 ? '' : `${links === 1 ? 'Son lien' : `Ses ${links} liens`} avec d'autres fiches ${links === 1 ? 'sera mis' : 'seront mis'} à jour.`,
      'Aucune date de création ou de modification ne change. Une adresse de l\'ancien identifiant gardée ailleurs (favori…) ne mènera plus à rien.'
    ].filter(text => text !== '').join('\n')
  }

  // le déplacement confirmé : les étapes dans une fenêtre d'attente, puis la fiche sous son nouvel identifiant
  async cardsMoveConfirmedDispatched () {
    const row = this.moving
    const univers = this.elMove.querySelector('rc-select')._component.value
    if (row === undefined || !this.moveReady) { return }
    this.elMove.removeAttribute('open')
    this.moving = undefined
    if ((univers ?? '') === '') { return }
    session.set(MOVE_SESSION, univers)
    const progress = showProgress({title: 'Déplacement', message: 'Déplacement…', done: 0, total: 5})
    try {
      const to = await moveCard(row.id, univers, (number, label) => progress.update({message: `${upper(label)}…`, done: number - 1, total: 5}))
      progress.close()
      router.navigate(`${to.slice(0, 3)}/${to.slice(3, 6)}/table/${to}/card`)
    } catch (error) {
      progress.close()
      showAlert({title: 'Déplacement', message: `Le déplacement n'est pas terminé (${error.message}). Le relancer depuis cette fiche le terminera.`})
    }
  }

  // un fichier de la fiche : la visionneuse de Drive, dans un onglet ouvert tout de suite (au clic : sinon bloqué),
  // son adresse donnée une fois le fichier trouvé ; elle le montre, ou propose de le télécharger
  cardsFileOpenDispatched ({folder, name}) {
    if (folder === undefined || name === undefined) { return }
    const tab = window.open('', '_blank')
    cardFiles.find(folder, name).then(file => {
      if (file === null) { throw new Error(`« ${name} » n'est pas dans le dossier de la fiche`) }
      const url = cardFiles.viewerUrl(file)
      if (tab === null) { window.open(url, '_blank') } else { tab.location.href = url }
    }).catch(error => {
      tab?.close()
      showAlert({title: 'Fichier', message: `Le fichier ne peut pas être ouvert : ${error.message}.`})
    })
  }

  cardsGoDispatched ({id}) { if (id !== undefined) { router.navigate(this.#path(id)) } }

  cardsBackDispatched () {
    const [univers, brick] = this.scope.split('-')
    router.navigate(`${univers}/${brick}/table`)
  }

  cardsCardActionDispatched ({action}) {
    if ((action === 'edit' || action === 'dup') && this.id !== '') { router.navigate(cardPath(this.scope, this.id, action)) }
  }
}
WComponent.define('view-cards-card', ViewCardsCard)

const upper = text => text.charAt(0).toUpperCase() + text.slice(1)

// le chemin d'une fiche d'un univers et d'une brique
const cardPath = (scope, id, action = '') => {
  const [univers, brick] = scope.split('-')
  return `${univers}/${brick}/table/${id}/card${action === '' ? '' : `/${action}`}`
}

// ////////////////////////////////////////////
// La fiche en modification
// ////////////////////////////////////////////

// les contrôles d'un format (les expressions régulières de 'validationPattern', déclarées par 'app-main.mjs') ; un
// champ peut donner le sien (`pattern`, un nom de 'validationPattern')
const CHECKS = {url: 'url', integer: 'integer'}
// le texte d'un champ vide, selon son format, quand le champ n'en donne pas
const PLACEHOLDERS = {url: 'Entrer une URL (https://...)', integer: 'Entrer un nombre', geo: 'Latitude,longitude (48.8566,2.3522)'}

// une valeur déjà prise par une autre fiche (champ `uniq`) : les valeurs repliées des autres fiches sont dans la
// propriété `uniqValues` du champ de saisie
defineChecks({cardUniq: (value, element) => !(element.uniqValues?.has(fold(value.trim())) ?? false)})

// le champ de saisie d'un champ, selon son format
const editor = field => {
  const name = `name="${field.name}"`
  const checks = [field.pattern ?? CHECKS[field.kind], field.uniq ? 'cardUniq' : undefined].filter(c => c !== undefined)
  const placeholder = field.placeholder === '' ? PLACEHOLDERS[field.kind] ?? '' : field.placeholder
  const common = `${name} label="${escapeHtml(field.label)}"${placeholder === '' ? '' : ` placeholder="${escapeHtml(placeholder)}"`}` +
    `${field.compulsory ? ' required' : ''}${checks.length === 0 ? '' : ` check="${checks.join(' ')}"`}`
  switch (field.kind) {
    case 'checkbox': return `<rc-checkbox ${name}>${escapeHtml(field.labels[0])}</rc-checkbox>`
    case 'ref': return `<rc-select ${common} none="—"></rc-select>` // une autre fiche : liste fermée, facultative
    case 'enum': return field.fixed ? `<rc-select ${common}${field.compulsory ? '' : ' none="—"'}></rc-select>` : `<rc-combobox ${common}></rc-combobox>`
    case 'date': return `<view-date-input ${common}></view-date-input>`
    case 'textarea': return `<rc-textarea rows="12" max-rows="40" ${common}></rc-textarea>`
    case 'isbn': // l'ISBN, et le bouton qui remplit les champs depuis Open Library
      return `<div class="vce-isbn"><rc-input ${common}></rc-input><rc-icon-button icon="download" flat` +
        ' title="Compléter depuis Open Library (titre, auteur, éditeur, publication)" data-event="cardsEditIsbn"></rc-icon-button></div>'
    default: return `<rc-input ${common}></rc-input>`
  }
}

// le message des envois et des copies de fichiers
const WAIT = 'Cela peut prendre quelques secondes.'

// le titre de la vue, selon la saisie
const TITLES = {edit: 'Modification de la', dup: 'Duplication de la', add: 'Ajout d\'une'}

// une date de la fiche (AAAA-MM-JJ) dans le champ de saisie (JJ/MM/AAAA), et retour
const toInput = value => convertDate(value ?? '', 'yyyy-MM-dd', 'dd/MM/yyyy')
const fromInput = value => value === '' ? '' : convertDate(value, 'dd/MM/yyyy', 'yyyy-MM-dd')

css(`
view-cards-edit { display: block; }
view-cards-edit .vce-card { box-shadow: var(--rc-elevation-2); padding: var(--spacing-4); margin-top: var(--spacing-2); }
view-cards-edit .vce-fields { display: grid; gap: var(--spacing-3); }
view-cards-edit .vce-field { display: grid; gap: .2rem; align-content: start; min-width: 0; }
view-cards-edit .vce-field > :is(rc-input, rc-textarea, rc-combobox, rc-select, view-date-input) { width: 50%; }
view-cards-edit .vce-field.vce-long > :is(rc-input, rc-textarea, rc-combobox, rc-select, view-date-input) { width: 100%; }
view-cards-edit .vce-isbn { display: flex; align-items: center; gap: .3rem; width: 50%; }
view-cards-edit .vce-isbn > rc-input { flex: 1; min-width: 0; }
view-cards-edit .vce-field > rc-textarea textarea { font-family: var(--rc-font-mono, monospace); font-size: .9rem; }
view-cards-edit .vce-notice { margin-bottom: var(--spacing-3); }
view-cards-edit .vce-files { margin-top: var(--spacing-3); display: flex; flex-wrap: wrap; align-items: center; gap: var(--spacing-1) var(--spacing-2); }
view-cards-edit .vce-files:empty { display: none; }
view-cards-edit button.vce-file { font: inherit; font-size: .85rem; padding: .1rem .5rem; border: 1px solid var(--rc-border, currentColor); border-radius: 1rem; background: transparent; color: var(--rc-link); cursor: pointer; }
view-cards-edit .vce-field.vce-drop > rc-textarea textarea { outline: 2px dashed var(--rc-link); outline-offset: 2px; }
view-cards-edit .vce-message { padding: 1rem; text-align: center; color: var(--rc-text-muted); }
view-cards-edit rc-floating-group[name="edit"] { --rc-floating: light-dark(oklch(78% .1 275), oklch(62% .12 275)); }
@media (max-width: 640px) { view-cards-edit .vce-field > :is(rc-input, rc-textarea, rc-combobox, rc-select, view-date-input, .vce-isbn) { width: 100%; } }
`, {name: 'view-cards-edit'})

/**
 * La saisie d'une fiche (mode `cards-edit`) : sa modification, sa
 * duplication, ou l'ajout d'une fiche. Un champ de saisie par champ modifiable (`editableFields`), dans l'ordre de la
 * définition, les uns sous les autres ; les champs courts sur la moitié de la largeur (toute la largeur sur
 * téléphone), les textes et les champs longs sur toute la largeur. Le bandeau de la vue dit la saisie.
 *
 * | Chemin (`<univers>/<brique>/…`) | Saisie | Bandeau | Après validation, et retour |
 * | --- | --- | --- | --- |
 * | `table/<id>/card/edit` | la fiche | « Modification de la … » | la fiche |
 * | `table/<id>/edit` | la fiche | « Modification de la … » | la liste, la fiche choisie |
 * | `table/<id>/card/dup` | une copie (`copyCard`) | « Duplication de la … » | validation : la liste, la copie choisie ; retour : la fiche |
 * | `table/<id>/dup` | une copie (`copyCard`) | « Duplication de la … » | la liste, la copie (ou l'original) choisie |
 * | `table/add` | une nouvelle fiche (`newCard` : valeurs par défaut des champs ; les Livres : rattachée au niveau courant, en dernier, `novelDefaults`) | « Ajout d'une … » | la liste, la nouvelle fiche choisie |
 *
 * La copie garde les valeurs de l'original (une valeur unique y est
 * donc en rouge, à changer) ; ses dates et son nombre de mots sont mis à l'enregistrement.
 *
 * | Format | Saisie |
 * | --- | --- |
 * | `text` | `rc-input` |
 * | `url`, `integer` | `rc-input`, contrôlé par l'expression régulière `url` ou `integer` de `validationPattern` |
 * | `date` | `view-date-input` (`JJ/MM/AAAA`, raccourcis `-` aujourd'hui et `+` date du calendrier) |
 * | `enum` | `rc-combobox` : les valeurs des fiches proposées, une nouvelle valeur acceptée |
 * | `checkbox` | `rc-checkbox` |
 * | `textarea` | `rc-textarea`, en Markdown (de Ricochet) |
 *
 * Un champ peut donner son expression régulière (`pattern` : un nom de `validationPattern`), à la place de celle de
 * son format.
 *
 * - **Champs invalides** (bord rouge) : une valeur qui ne respecte pas l'expression régulière, une date qui n'existe
 *   pas, un champ obligatoire (`compulsory`) vide, une valeur déjà prise par une autre fiche (`uniq`, sans tenir compte
 *   des majuscules ni des accents).
 * - **Validation** (bouton, `Ctrl-Entrée` hors d'un champ) : s'il reste un champ invalide, une erreur les nomme, et
 *   rien n'est fait. Sinon, l'étiquette datée refaite (`datedCard`), les derniers contrôles (`checkCard` : longueur
 *   d'une cellule, date qui précède celle de son champ `after`…) ; puis la fiche est
 *   complétée (`finishCard` : date de modification, nombre de mots du texte), enregistrée
 *   dans la table (copie locale, puis Drive), et la fiche est affichée.
 * - **Étiquette datée** (`datePrefix`) : la date changée, ou l'étiquette quittée, son début (AAAAMMJJ) suit la date,
 *   `_1`, `_2`… ajoutés si elle est déjà prise ; sans date, l'étiquette est laissée telle quelle.
 * - **Une autre fiche** (format `ref`) : une liste des fiches de la table citée. Les Livres : le tome d'un chapitre, le
 *   chapitre d'une scène se choisissent parmi ceux du roman courant, par leur nom affiché (`T01-C02 - Le laboratoire`) ;
 *   en changer déplace la fiche (une scène : son texte va dans le fichier de l'autre chapitre), avec son rang : elle
 *   prend sa place parmi ses nouvelles sœurs, et les étiquettes sont refaites.
 * - **Retour** (bouton, `Échap` hors d'un champ) : une confirmation si des valeurs ont changé.
 *
 * Les fichiers de la fiche (images du texte, pièces jointes) sont dans son dossier Google Drive (`cardFiles`,
 * `cardFolder`). SweetHome ne connaît que ceux qu'il y a placés, notés dans la colonne « Fichiers » de la fiche (un
 * fichier déposé à la main dans Drive est ignoré) :
 *
 * - **Envoi** : l'icône d'envoi du bandeau (action `cardsUpload`) choisit des fichiers, de tout type ; un fichier
 *   glissé sur le texte est envoyé, et cité au curseur (`fileMarkdown` : `![plan](plan.png)` pour une image, un lien
 *   sinon). Un nom déjà pris dans le dossier : une confirmation pour le remplacer. Pour une fiche enregistrée, la
 *   colonne « Fichiers » est écrite dès l'envoi (même si la saisie est ensuite abandonnée) ; pour un ajout ou une
 *   duplication, à la validation.
 * - **Sélecteur de Google** : l'icône de dossier du bandeau (action `cardsPick`) ouvre le sélecteur de fichiers de
 *   Google (`googleAccount.pick` de Ricochet) ; les fichiers choisis dans Drive sont copiés dans le dossier de la
 *   fiche (l'original reste où il est), comme un envoi : même confirmation pour un nom déjà pris, même colonne
 *   « Fichiers ». Un `/` du nom devient `-` (il séparerait la fiche du fichier dans un lien). Un fichier choisi dans le
 *   dossier même de la fiche n'est pas copié.
 * - **Liste** : sous les champs, les fichiers de la colonne « Fichiers » et ceux envoyés pendant la saisie (sans
 *   requête à Drive) ; un clic sur un nom le cite au curseur du texte.
 * - **Contrôle** à la validation : un fichier de la fiche cité par le texte mais absent de son dossier est signalé, et
 *   les liens qui ne mènent à rien (`brokenLinks` : fiche supprimée, fichier absent de la colonne « Fichiers » d'une
 *   autre fiche).
 * - **Abandon** d'un ajout ou d'une duplication qui a reçu des fichiers : une confirmation, puis le dossier de la
 *   fiche à la corbeille de Drive (la fiche et son dossier vont ensemble).
 * - **Duplication** d'une fiche : à la validation, les fichiers de l'original cités par le texte sont copiés
 *   dans le dossier de la copie.
 * - **ISBN** (format `isbn`) : tirets et espaces permis, retirés à l'enregistrement ; le bouton à droite du champ
 *   remplace les champs de `fills` (titre, auteur, éditeur, publication) par ceux d'Open Library (`openLibraryBook`).
 *
 * L'envoi et la copie demandent le compte Google connecté (sinon, une mention en tête de la saisie,
 * `view-cards-google`, qui disparaît dès la connexion). Pendant les envois et les copies, une fenêtre de progression
 * (`showProgress` de Ricochet) dit le fichier en cours et le nombre restant, et empêche d'utiliser la page (pas de
 * double validation) ; elle se ferme à la fin, réussite ou échec.
 *
 * ```html
 * <view-cards-edit></view-cards-edit>
 * ```
 *
 * @listens routeChanged - L'univers, la brique, la saisie et l'identifiant de la fiche.
 * @listens {{scope: string}} cardsChanged - La table a changé (elle arrive) : la saisie est remplie.
 * @listens cardsEditSave - Valider.
 * @listens cardsEditBack - Revenir (à la fiche ou à la liste).
 * @listens {{value: string}} cardsEditBackConfirmed - La réponse de la confirmation.
 * @listens cardsEditUpload - L'icône d'envoi du bandeau : choisir des fichiers.
 * @listens cardsEditPick - L'icône du sélecteur de Google : choisir des fichiers de Drive.
 * @listens cardsEditIsbn - Le bouton de l'ISBN : le livre sur Open Library, ses champs (`fills`) remplis.
 * @listens {{name: string}} cardsEditInsert - Un nom de la liste des fichiers : le citer au curseur du texte.
 * @listens {{value: string}} cardsEditAsk - La réponse à une confirmation (remplacer un fichier).
 */
export class ViewCardsEdit extends WComponent {
  attach () {
    this.phone = displayMode === 'phone'
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title actions="cardsPick cardsUpload"></view-title>
        <view-cards-google>Compte Google non connecté : les fichiers ne peuvent être ni envoyés ni copiés ; une fiche qui cite
          des fichiers de l'ancien dossier img ne peut pas être validée (connexion : icône en haut à droite).</view-cards-google>
        <div class="vce-card"></div>
        <input type="file" multiple hidden name="vce-upload">
      </div>
      <rc-floating-bar${this.phone ? ' size="22"' : ''}>
        <rc-floating-group name="edit" side="right">
          <rc-floating-button name="back" icon="undo" key="Escape" title="Retour à la fiche, sans enregistrer (Échap)" data-event="cardsEditBack" hidden></rc-floating-button>
          <rc-floating-button name="save" icon="check" key="Ctrl-Enter" title="Enregistrer les modifications (Ctrl-Entrée)" data-event="cardsEditSave" hidden></rc-floating-button>
        </rc-floating-group>
      </rc-floating-bar>`)
    this.elTitle = this.element.querySelector('view-title')
    this.elCard = this.element.querySelector('.vce-card')
    this.elUpload = this.element.querySelector('input[name="vce-upload"]')
    this.elUpload.addEventListener('change', () => {
      const files = [...this.elUpload.files]
      this.elUpload.value = ''
      this.#upload(files, false)
    })
    this.buttons = Object.fromEntries([...this.element.querySelectorAll('rc-floating-button')].map(b => [b.getAttribute('name'), b]))
    this.scope = ''
    this.brick = ''
    this.action = 'edit' // 'edit', 'dup' ou 'add'
    this.fromCard = false // ouverte depuis la fiche (sinon : depuis la liste)
    this.id = '' // la fiche modifiée ou dupliquée
    this.fields = []
    this.card = null // la fiche saisie (ses valeurs d'origine ; la copie, la nouvelle fiche)
    this.initial = null // les valeurs saisies au départ : une modification est une différence
    this.request = 0
    this.waiting = false // le texte d'une scène est attendu
    this.busy = 0 // envois et copies de fichiers en cours
    this.copyFrom = '' // la fiche dupliquée : ses fichiers cités sont copiés à la validation
    this.known = new Set() // les fichiers placés par SweetHome dans le dossier de la fiche (colonne « Fichiers »)
    this.saved = false // la saisie enregistrée
    this.answer = null // la réponse attendue d'une confirmation
    this.observeDom(this.elCard, 'change', 'editChanged')
    this.listen(['routeChanged', 'cardsChanged', 'cardsEditSave', 'cardsEditBack', 'cardsEditBackConfirmed', 'cardsEditUpload',
      'cardsEditPick', 'cardsEditInsert', 'cardsEditAsk', 'cardsEditIsbn'])
  }

  // une étiquette datée (datePrefix) : sa date changée, ou l'étiquette quittée, son début refait (`datedLabel`), rendu
  // unique (`_1`, `_2`…) s'il change ; sans date, rien
  editChanged (e) {
    const field = this.fields.find(f => f.datePrefix !== undefined)
    const date = field === undefined ? undefined : this.fields.find(f => f.name === field.datePrefix)
    if (date === undefined || !(e.target instanceof Node)) { return }
    const elLabel = this.#field(field)
    const elDate = this.#field(date)
    if (elLabel?._component === undefined || elDate?._component === undefined) { return }
    if (!elLabel.contains(e.target) && !elDate.contains(e.target)) { return }
    const current = String(elLabel._component.elField?.value ?? '').trim() // le texte saisi, même invalide (déjà pris…)
    const label = datedLabel(current, fromInput(elDate._component.value ?? ''))
    if (label !== current) { elLabel._component.value = uniqueLabel(label, elLabel.uniqValues ?? new Set()) }
  }

  // le bouton de l'ISBN : le livre sur Open Library ; ses champs (`fills` du champ ISBN) remplacés par ce qui est connu
  async cardsEditIsbnDispatched () {
    const field = this.fields.find(f => f.kind === 'isbn')
    const element = field === undefined ? null : this.#field(field)
    if (element?._component === undefined) { return }
    const isbn = cleanIsbn(element._component.value)
    if (!realIsbn(isbn)) {
      showAlert({title: 'Open Library', message: isbn.startsWith('977') ? 'Un pseudo-ISBN (977) n\'est pas connu d\'Open Library.' : 'Entrer d\'abord un ISBN valide (10 ou 13 chiffres).'})
      return
    }
    let book
    try {
      book = await openLibraryBook(isbn)
    } catch (error) {
      showAlert({title: 'Open Library', message: `Open Library ne répond pas (${error.message}).`})
      return
    }
    if (book === null) {
      showAlert({title: 'Open Library', message: `Aucun livre trouvé pour l'ISBN ${isbn}.`})
      return
    }
    const filled = []
    for (const [key, name] of Object.entries(field.fills ?? {})) {
      const target = this.fields.find(f => f.name === name)
      const input = target === undefined ? null : this.#field(target)
      if (input?._component === undefined || book[key] === '') { continue }
      input._component.value = target.kind === 'date' ? toInput(book[key]) : book[key]
      filled.push(target.label)
    }
    showAlert({title: 'Open Library', message: filled.length === 0 ? 'Le livre est connu, sans titre, auteur, éditeur ni date.' : `Rempli : ${filled.join(', ')}.`})
  }

  routeChangedDispatched ({scope, brick, terms}) {
    this.#abandon() // la saisie précédente, avec son action : avant de lire la nouvelle route
    if (!cardScopes.includes(scope)) { return } // une route d'une autre brique, reçue avant que la vue soit retirée
    if (scope !== this.scope) {
      this.scope = scope
      this.brick = brick
      this.fields = brickFields(brick)
      this.elTitle.setAttribute('brick', brick)
      openCards(scope)
    }
    this.action = terms[3] === 'add' ? 'add' : terms[terms.length - 1] === 'dup' ? 'dup' : 'edit'
    this.fromCard = terms[4] === 'card'
    this.id = this.action === 'add' ? '' : terms[3] ?? ''
    const card = paramText.cardLowerSingularLong[brick] ?? 'fiche'
    this.elTitle.setAttribute('label', `${TITLES[this.action]} ${card}`)
    const back = this.fromCard && this.action !== 'add' ? 'à la fiche' : 'à la liste'
    this.buttons.back.setAttribute('title', `Retour ${back}, sans enregistrer (Échap)`)
    this.buttons.save.setAttribute('title', `${this.action === 'edit' ? 'Enregistrer les modifications' : `Enregistrer la nouvelle ${card}`} (Ctrl-Entrée)`)
    this.card = null
    this.waiting = false
    this.request++ // une lecture de l'ancienne base en cours est oubliée
    this.update()
  }

  // la saisie quittée (une autre vue)
  detach () { this.#abandon() }

  // les Livres : une nouvelle fiche rattachée au roman, au tome ou au chapitre courant, en dernier
  #novelDefaults () { return this.scope.startsWith(`${NOVELS}-`) ? novelDefaults(this.brick, currentNovel(), cardTable(this.scope).rows) : {} }

  // un ajout ou une duplication abandonnés : le dossier de la fiche, jamais enregistrée, à la corbeille, s'il a reçu
  // des fichiers ; la fiche et son dossier vont ensemble
  #abandon () {
    if (this.card === null || this.action === 'edit' || this.saved || this.known.size === 0) { return }
    const folder = cardFolder(this.card.id)
    this.known = new Set()
    cardFiles.trash(folder).catch(error => console.error('ViewCardsEdit: le dossier de la fiche abandonnée reste dans Google Drive', folder, error))
  }

  cardsChangedDispatched ({scope}) {
    if (scope === this.scope && this.card === null) { this.update() }
    // une table citée (format ref) lue pendant la saisie : ses options, la valeur gardée
    if (this.card !== null && refScopes(this.fields ?? []).includes(scope)) {
      for (const field of this.fields.filter(f => f.kind === 'ref' && f.ref.scope === scope)) {
        const element = this.#field(field)
        if (element?._component === undefined) { continue }
        const value = element._component.value
        element._component.options = refOptions(field, value)
        element._component.value = value
      }
    }
  }

  /** Remplit la saisie, une fois la table là ; une table qui change ensuite ne touche pas la saisie en cours. */
  update () {
    if (this.scope === '' || this.card !== null) { return }
    const table = cardTable(this.scope)
    const ready = table.state === 'cache' || table.state === 'ready' || (table.state === 'error' && table.rows.length > 0)
    this.buttons.back.hidden = this.buttons.save.hidden = !ready
    if (!ready) {
      this.elCard.innerHTML = `<div class="vce-message">${escapeHtml(MESSAGES[table.state] ?? MESSAGES.loading)}</div>`
      return
    }
    const source = this.action === 'add' ? undefined : table.rows.find(row => row.id === this.id)
    if (source === undefined && this.action !== 'add') {
      this.elCard.innerHTML = '<div class="vce-message">Cette fiche n\'existe pas, ou plus.</div>'
      this.buttons.save.hidden = true
      return
    }
    const card = this.action === 'add'
      ? {...newCard(this.scope, this.fields, today()), ...this.#novelDefaults()}
      : this.action === 'dup' ? copyCard(source, this.scope, undefined, this.fields, today()) : {...source}
    this.card = card
    this.copyFrom = this.action === 'dup' ? source.id : ''
    // les fichiers du dossier : ceux de la fiche ; une nouvelle fiche, une copie n'en ont pas encore
    this.known = new Set(this.action === 'edit' ? fileNames(source.files) : [])
    this.saved = false
    const fields = editableFields(this.fields)
    this.elementInnerHTML(this.elCard, /* html */ `
      <div class="vce-fields">${fields.map(field => {
        const long = field.kind === 'textarea' || field.layout.startsWith('long')
        return `<div class="vce-field${long ? ' vce-long' : ''}" title="${escapeHtml(field.tooltip)}">
          ${field.kind === 'checkbox' ? `<span class="vc-label">${escapeHtml(field.label)}</span>` : `<label class="vc-label">${escapeHtml(field.label)}</label>`}
          ${editor(field)}</div>`
      }).join('')}</div>
      <div class="vce-files"></div>
      <div class="vc-help">Fichiers (images, pièces jointes) : les glisser sur le texte, ou l'icône d'envoi du bandeau ;
        un clic sur un nom de la liste le cite dans le texte.</div>`)
    this.#dropZone()
    this.#listFiles()
    // les valeurs, une fois les champs montés ; les valeurs proposées des énumérés
    queueMicrotask(() => {
      for (const field of fields) {
        const element = this.#field(field)
        if (element?._component === undefined) { continue }
        if (field.kind === 'ref') { element._component.options = refOptions(field, String(card[field.name] ?? '')) } // les fiches citées
        if (field.kind === 'enum') { // un énuméré fixe : ses valeurs, en liste fermée ; sinon, les valeurs proposées
          const values = enumValues(table.rows, field).map(({value}) => value)
          element._component.options = field.fixed ? values.map(value => ({label: value, value})) : values
        }
        if (field.uniq) { // les valeurs des autres fiches, avant la valeur : elle est contrôlée
          element.uniqValues = new Set(table.rows.filter(row => row.id !== card.id).map(row => fold(String(row[field.name] ?? '').trim())).filter(v => v !== ''))
        }
        element._component.value = field.kind === 'checkbox'
          ? (isYes(card[field.name]) ? 'yes' : 'no')
          : field.kind === 'date' ? toInput(card[field.name]) : (card[field.name] ?? '')
      }
      this.initial = this.#values()
      this.#chapterText(fields, source)
    })
  }

  // la validation possible : la saisie remplie, rien d'attendu
  #saveShown () { this.buttons.save.hidden = this.card === null || this.waiting || this.busy > 0 }

  // le texte d'une scène (chapterText), lu dans le fichier de son chapitre ; la saisie attend, désactivée
  #chapterText (fields, source) {
    const field = fields.find(f => f.chapterText)
    if (field === undefined || (source?.parent ?? '') === '' || this.action === 'add') { return }
    const element = this.#field(field)
    element?.setAttribute('disabled', '')
    this.waiting = true
    this.#saveShown()
    const request = ++this.request
    cardTable(this.scope).withText(source).then(full => {
      if (request !== this.request || this.element === null) { return }
      this.card[field.name] = full[field.name]
      element?.removeAttribute('disabled')
      if (element?._component !== undefined) { element._component.value = full[field.name] }
      this.initial = this.#values()
      this.waiting = false
      this.#saveShown()
    }, error => {
      if (request !== this.request || this.element === null) { return }
      showAlert({title: 'Texte de la scène', message: `Le texte ne peut pas être lu (${error.message}) : la scène ne peut pas être modifiée maintenant.`})
    })
  }

  #field (field) { return this.elCard.querySelector(`[name="${field.name}"]`) }

  // les valeurs saisies
  #values () {
    const values = {}
    for (const field of editableFields(this.fields)) {
      const element = this.#field(field)
      if (element?._component === undefined) { continue }
      const value = element._component.value ?? ''
      values[field.name] = field.kind === 'integer' && value !== ''
        ? Number(value)
        : field.kind === 'date'
          ? fromInput(value)
          : field.kind === 'isbn' ? cleanIsbn(value) : value // un ISBN : sans tirets ni espaces
    }
    return values
  }

  #changed () {
    if (this.initial === null) { return false }
    if (this.action !== 'edit' && this.known.size > 0) { return true } // des fichiers envoyés pour la nouvelle fiche
    const values = this.#values()
    return Object.keys(values).some(name => String(values[name]) !== String(this.initial[name]))
  }

  async cardsEditSaveDispatched () {
    if (this.card === null || this.buttons.save.hidden || this.busy > 0) { return }
    // les champs invalides (en rouge) : rien n'est fait
    const invalid = editableFields(this.fields).filter(field => this.#field(field)?._component?.valid === false)
    if (invalid.length > 0) {
      showAlert({
        title: 'Enregistrement impossible',
        message: `${invalid.length === 1 ? 'Ce champ est incorrect' : 'Ces champs sont incorrects'} (en rouge) : ${invalid.map(f => f.label).join(', ')}.`
      })
      return
    }
    const table = cardTable(this.scope)
    // une étiquette datée (datePrefix) : son début refait une dernière fois
    const card = datedCard({...this.card, ...this.#values()}, this.fields, table.rows)
    const errors = checkCard(card, this.fields, table.rows, cardBricks[this.brick]?.textsInSheet !== false)
    if (errors.length > 0) {
      showAlert({title: 'Enregistrement impossible', message: errors.join('\n')})
      return
    }
    try {
      await this.#copyFiles(card)
    } catch (error) {
      showAlert({title: 'Fichiers', message: `Les fichiers ne peuvent pas être copiés dans Google Drive (${error.message}) : la fiche n'est pas enregistrée.`})
      return
    }
    // les fichiers du dossier : ceux de la ligne (une modification les y a déjà écrits), et ceux de la saisie
    const row = this.action === 'edit' ? table.rows.find(r => r.id === card.id) : undefined
    card.files = filesCell([...fileNames(row?.files), ...this.known])
    const absent = this.#absentFiles(card)
    const broken = editableFields(this.fields).filter(f => f.kind === 'textarea').flatMap(f => brokenLinks(card[f.name], card.id))
    const messages = [
      absent.length === 0 ? '' : `Le texte cite ces fichiers, qui ne sont pas dans le dossier de la fiche : ${absent.join(', ')}.`,
      broken.length === 0 ? '' : `Ces liens ne mènent à rien (fiche supprimée, ou fichier absent de sa fiche) : ${broken.join(', ')}.`
    ].filter(message => message !== '')
    if (messages.length > 0) { showAlert({title: 'Fichiers', message: messages.join('\n')}) }
    const done = finishCard(card, this.fields, today())
    this.initial = null // plus rien à perdre
    this.saved = true
    // la fiche modifiée depuis la fiche : la fiche ; sinon la liste, la fiche enregistrée choisie
    table.save(done).then(() => this.#leave(this.action === 'edit' && this.fromCard ? done.id : '', done.id))
  }

  // les fichiers de la fiche cités par ses textes, absents de son dossier (colonne « Fichiers »)
  #absentFiles (card) {
    const text = editableFields(this.fields).filter(f => f.kind === 'textarea').map(f => String(card[f.name] ?? '')).join('\n')
    const folder = cardFolder(card.id)
    const known = new Set(fileNames(card.files))
    return markdownTargets(text).map(src => cardFileRef(src, card.id)).filter(ref => ref !== null && ref.folder === folder && !known.has(ref.name))
      .map(ref => ref.name)
  }

  // les fichiers de la fiche dupliquée cités par les textes, copiés à la validation dans le dossier de la copie ; une
  // erreur arrête la validation
  async #copyFiles (card) {
    if (this.copyFrom === '') { return }
    const text = editableFields(this.fields).filter(f => f.kind === 'textarea').map(f => String(card[f.name] ?? '')).join('\n')
    const copies = markdownTargets(text).filter(src => !src.includes('/')).map(src => cardFileRef(src, this.copyFrom)).filter(ref => ref !== null)
    if (copies.length === 0) { return }
    if (!googleAccount.connected) { throw new Error('le compte Google n\'est pas connecté') }
    let count = 0
    this.#busy(1)
    const progress = showProgress({title: 'Copie des fichiers dans Google Drive', message: WAIT, done: 0, total: copies.length})
    try {
      for (const ref of copies) {
        progress.update({message: `${ref.name} (${++count} sur ${copies.length}). ${WAIT}`, done: count - 1, total: copies.length})
        const file = await cardFiles.find(ref.folder, ref.name)
        if (file !== null) {
          await cardFiles.copy(file, cardFolder(this.card.id))
          this.known.add(ref.name)
        }
      }
    } finally {
      progress.close()
      this.#busy(-1)
    }
  }

  // ---------------------------------------------------------------- les fichiers de la fiche

  #busy (step) {
    this.busy += step
    this.#saveShown()
  }

  // le premier texte de la saisie (rc-textarea)
  #text () {
    const field = editableFields(this.fields).find(f => f.kind === 'textarea')
    return field === undefined ? null : this.#field(field)
  }

  // un fichier glissé sur le texte : envoyé, et cité au curseur
  #dropZone () {
    const element = this.#text()
    if (element === null) { return }
    const zone = element.closest('.vce-field')
    const hasFiles = event => [...(event.dataTransfer?.types ?? [])].includes('Files')
    element.addEventListener('dragover', event => {
      if (!hasFiles(event)) { return }
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
      zone.classList.add('vce-drop')
    })
    element.addEventListener('dragleave', () => zone.classList.remove('vce-drop'))
    element.addEventListener('drop', event => {
      zone.classList.remove('vce-drop')
      if (!hasFiles(event)) { return }
      event.preventDefault()
      this.#upload([...event.dataTransfer.files], true)
    })
  }

  // cite un texte au curseur du texte de la saisie
  #insert (markdown) {
    const element = this.#text()
    const textarea = element?.querySelector('textarea')
    if (textarea === null || textarea === undefined || element._component === undefined) { return }
    const value = String(element._component.value ?? '')
    const start = textarea.selectionStart ?? value.length
    const end = textarea.selectionEnd ?? start
    // plusieurs lignes (plusieurs fichiers) : sur leurs propres lignes
    const lines = markdown.includes('\n')
    const text = `${lines && start > 0 && value[start - 1] !== '\n' ? '\n' : ''}${markdown}${lines && end < value.length && value[end] !== '\n' ? '\n' : ''}`
    element._component.value = value.slice(0, start) + text + value.slice(end)
    textarea.focus()
    textarea.setSelectionRange(start + text.length, start + text.length)
  }

  // les fichiers du dossier de la fiche (colonne « Fichiers », et ceux envoyés pendant la saisie), sous les champs
  #listFiles () {
    const element = this.elCard.querySelector('.vce-files')
    if (element === null || this.card === null) { return }
    const names = fileNames(filesCell(this.known))
    element.innerHTML = names.length === 0
      ? ''
      : '<span class="vc-label">Fichiers de la fiche :</span>' +
      names.map(name => `<button type="button" class="vce-file" title="Citer « ${escapeHtml(name)} » dans le texte" data-event="cardsEditInsert"` +
        ` data-param="${escapeHtml(JSON.stringify({name}))}">${escapeHtml(name)}</button>`).join('')
  }

  // envoie des fichiers dans le dossier de la fiche ; insert : les citer au curseur du texte
  async #upload (files, insert) {
    if (files.length === 0 || this.card === null) { return }
    if (!googleAccount.connected) {
      showAlert({title: 'Fichiers', message: 'Le compte Google n\'est pas connecté : les fichiers ne peuvent pas être envoyés.'})
      return
    }
    const folder = cardFolder(this.card.id)
    const sent = []
    this.#busy(1)
    const progress = showProgress({title: 'Envoi des fichiers dans Google Drive', message: WAIT, done: 0, total: files.length})
    try {
      for (const [index, file] of files.entries()) {
        if (await cardFiles.find(folder, file.name) !== null &&
          !await this.#ask(`Le fichier « ${file.name} » est déjà dans le dossier de la fiche : le remplacer ?`)) { continue }
        progress.update({message: `${file.name} (${index + 1} sur ${files.length}). ${WAIT}`, done: index, total: files.length})
        await cardFiles.upload(folder, file)
        forgetImages('card', `${folder}/${file.name}`)
        sent.push(file.name)
        this.known.add(file.name)
        // une fiche enregistrée : sa ligne aussitôt (ce que SweetHome a placé dans son dossier, même sans validation)
        if (this.action === 'edit') { await recordCardFiles(this.card.id, [file.name]) }
      }
    } catch (error) {
      showAlert({title: 'Fichiers', message: `L'envoi dans Google Drive a échoué : ${error.message}.`})
    } finally {
      progress.close()
      this.#busy(-1)
    }
    if (insert && sent.length > 0) { this.#insert(sent.map(fileMarkdown).join('\n')) }
    this.#listFiles()
  }

  // copie dans le dossier de la fiche des fichiers choisis dans le sélecteur de Google
  async #pick () {
    if (this.card === null) { return }
    if (!googleAccount.connected) {
      showAlert({title: 'Fichiers', message: 'Le compte Google n\'est pas connecté : le sélecteur de Google ne peut pas s\'ouvrir.'})
      return
    }
    let files
    try {
      files = await googleAccount.pick({multiple: true, title: 'Fichiers à copier dans le dossier de la fiche'})
    } catch (error) {
      showAlert({title: 'Fichiers', message: `Le sélecteur de Google ne s'est pas ouvert : ${error.message}.`})
      return
    }
    if (files.length === 0) { return }
    const folder = cardFolder(this.card.id)
    this.#busy(1)
    const progress = showProgress({title: 'Copie des fichiers dans Google Drive', message: WAIT, done: 0, total: files.length})
    try {
      for (const [index, file] of files.entries()) {
        const name = file.name.replaceAll('/', '-')
        const old = await cardFiles.find(folder, name)
        if (old !== null && old.id !== file.id) {
          if (!await this.#ask(`Le fichier « ${name} » est déjà dans le dossier de la fiche : le remplacer ?`)) { continue }
          await cardFiles.remove(old)
        }
        progress.update({message: `${name} (${index + 1} sur ${files.length}). ${WAIT}`, done: index, total: files.length})
        if (old?.id !== file.id) { await cardFiles.copy(file, folder, {name}) }
        forgetImages('card', `${folder}/${name}`)
        this.known.add(name)
        if (this.action === 'edit') { await recordCardFiles(this.card.id, [name]) }
      }
    } catch (error) {
      showAlert({title: 'Fichiers', message: `La copie dans Google Drive a échoué : ${error.message}.`})
    } finally {
      progress.close()
      this.#busy(-1)
    }
    this.#listFiles()
  }

  cardsEditPickDispatched () { this.#pick() }

  // une confirmation, dont la réponse est attendue (true : oui)
  #ask (message) {
    return new Promise(resolve => {
      this.answer = resolve
      showConfirm({title: 'Fichier déjà là', message, ok: 'Remplacer', cancel: 'Garder l\'ancien', event: 'cardsEditAsk'})
    })
  }

  cardsEditAskDispatched ({value}) {
    const answer = this.answer
    this.answer = null
    answer?.(value === 'ok')
  }

  cardsEditUploadDispatched () { if (this.card !== null) { this.elUpload.click() } }

  cardsEditInsertDispatched ({name}) { if (typeof name === 'string') { this.#insert(fileMarkdown(name)) } }

  // quitte la saisie : la fiche `id`, ou la liste avec la fiche `selected` choisie
  #leave (id, selected = '') {
    const [univers, brick] = this.scope.split('-')
    if (id !== '') { return router.navigate(cardPath(this.scope, id)) }
    if (selected !== '') { cardTable(this.scope).selected = selected }
    // un roman, un tome, un chapitre enregistré (ajouté, modifié, dupliqué) : le niveau courant
    if (selected !== '' && univers === NOVELS && levelOf(brick, currentNovel()) !== undefined && cardTable(this.scope).rows.some(row => row.id === selected)) {
      setNovelContext(levelContext(brick, selected, currentNovel()))
    }
    router.navigate(`${univers}/${brick}/table`)
  }

  // le retour : à la fiche d'où l'on vient, sinon à la liste (la fiche modifiée ou dupliquée choisie) ; un ajout, une
  // duplication abandonnés : leur dossier à la corbeille
  #back () {
    this.#abandon()
    this.#leave(this.fromCard && this.action !== 'add' ? this.id : '', this.id)
  }

  cardsEditBackDispatched () {
    if (this.card === null || !this.#changed()) { return this.#back() }
    const card = paramText.cardLowerSingularLong[this.brick] ?? 'fiche'
    showConfirm({
      title: this.action === 'edit' ? 'Modifications non enregistrées' : `Nouvelle ${card} non enregistrée`,
      message: this.action === 'edit'
        ? 'Les modifications ne sont pas enregistrées : les abandonner ?'
        : `La nouvelle ${card} n'est pas enregistrée : l'abandonner ?`,
      ok: 'Abandonner',
      cancel: 'Continuer la saisie',
      event: 'cardsEditBackConfirmed'
    })
  }

  cardsEditBackConfirmedDispatched ({value}) {
    if (value === 'ok') { this.#back() }
  }
}
WComponent.define('view-cards-edit', ViewCardsEdit)
