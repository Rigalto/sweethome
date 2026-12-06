/**
 * La brique STL (univers Bricolage/Électronique) : un objet en 3D (fichier STL) des fiches Impressions 3D (`ele-tdp`),
 * lu dans Google Drive, dessiné par three.js (`/tp/three-187/three-stl.min.js`, chargé par ce seul module).
 *
 * - **Les objets** : les fichiers `.stl` de la colonne « Fichiers » des fiches Impressions 3D, regroupés par fiche
 *   (son étiquette) ; « Sans » en premier (`stlOptions`).
 * - **Le choix** : l'item `view-stl-file` (`<identifiant de la fiche>/<nom du fichier>`, `-` : aucun) ; la rotation :
 *   l'item `view-stl-rotate` (`yes`, par défaut, ou `no`).
 * - **Les commandes** : à gauche de l'en-tête sur PC (`ViewStlHeader` : rotation, caméra, choix) ; dans le bandeau de la
 *   vue (actions `stlRotate`, `stlCamera`, `stlFiles`).
 * - **Lecture** : un fichier est lu dans Drive quand il est choisi, puis gardé pour la page (`readStl`).
 *
 * @module view-stl
 */

import {WComponent, css} from 'ricochet/ricochet.mjs'
import {googleAccount} from 'ricochet/adapters/google.mjs'
import {cardFiles, cardFolder, cardTable, collate, openCards} from '/components/com-components/com-cards.mjs'
import '/components/view-components/view-shared.mjs'
import {
  AmbientLight, Box3, Color, HemisphereLight, Mesh, MeshStandardMaterial, OrbitControls, PerspectiveCamera, SRGBColorSpace,
  STLLoader, Scene, Vector3, WebGLRenderer
} from '/tp/three-187/three-stl.min.js'

// les fiches dont les fichiers STL sont montrés
const STL_SCOPE = 'ele-tdp'
const ROTATION_SPEED = 0.01
const BACKGROUND = 0x0369a0
const FILE_ITEM = 'view-stl-file'
const ROTATE_ITEM = 'view-stl-rotate'

/**
 * Les objets à choisir : « Sans », puis les fichiers `.stl` de la colonne « Fichiers » des fiches, regroupés par fiche
 * (son étiquette, dans l'ordre alphanumérique), chacun par son nom sans `.stl`.
 * @param {object[]} rows - Les fiches (`cardTable('ele-tdp').rows`).
 * @returns {{label: string, value: string, group?: string}[]} Les options d'un `rc-select` ; la valeur :
 *   `<identifiant>/<nom>`.
 */
export const stlOptions = rows => [{label: 'Sans', value: '-'}, ...rows
  .map(row => ({row, names: String(row.files ?? '').split('\n').map(name => name.trim()).filter(name => /\.stl$/i.test(name))}))
  .filter(({names}) => names.length > 0)
  .sort((a, b) => collate(a.row.label, b.row.label))
  .flatMap(({row, names}) => names.sort(collate).map(name => ({label: name.replace(/\.stl$/i, ''), value: `${row.id}/${name}`, group: String(row.label ?? row.id)})))]

/**
 * Le fichier d'un choix (`<identifiant>/<nom>`) : `null` pour « Sans » ou une valeur qui n'en est pas un.
 * @param {string} value - La valeur de l'item `view-stl-file`.
 * @returns {{id: string, name: string}|null}
 */
export const stlFile = value => {
  const match = /^([a-z]{6}[0-9a-z]{10})\/(.+\.stl)$/i.exec(String(value ?? ''))
  return match === null ? null : {id: match[1], name: match[2]}
}

// les fichiers lus, pour la page : choix → Promise<ArrayBuffer>
const files = new Map()

/**
 * Le contenu d'un fichier STL d'une fiche, lu dans Google Drive une fois par page.
 * @param {{id: string, name: string}} file - La fiche et le nom du fichier (`stlFile`).
 * @returns {Promise<ArrayBuffer>}
 */
export const readStl = ({id, name}) => {
  const key = `${id}/${name}`
  if (!files.has(key)) {
    const promise = (async () => {
      const found = await cardFiles.find(cardFolder(id), name)
      if (found === null) { throw new Error(`le fichier « ${name} » n'est pas dans le dossier de la fiche`) }
      return (await cardFiles.read(found)).arrayBuffer()
    })()
    files.set(key, promise)
    promise.catch(() => { if (files.get(key) === promise) { files.delete(key) } }) // une erreur : relu la prochaine fois
  }
  return files.get(key)
}

css(/* css */ `
view-stl .vst-canvas { position: relative; }
view-stl .vst-canvas canvas { display: block; width: 100%; }
view-stl .vst-message { padding: 1rem; text-align: center; }
view-stl .vst-message:empty { display: none; }
view-stl-header { display: flex; align-items: center; gap: .3rem; }
view-stl-header rc-select, view-stl-files rc-select { min-width: 16rem; }
view-stl-files { display: block; padding: .3rem .5rem; }
`)

// le choix d'un objet : un rc-select dont les options suivent les fiches
class StlChoice extends WComponent {
  attach () {
    this.innerHTML(`<rc-select data-item="${FILE_ITEM}" title="L'objet affiché"></rc-select>`)
    this.elSelect = this.element.querySelector('rc-select')
    this.listen('cardsChanged')
    openCards(STL_SCOPE).catch(() => {})
    queueMicrotask(() => this.#options()) // le rc-select prêt
  }

  cardsChangedDispatched ({scope} = {}) { if (scope === undefined || scope === STL_SCOPE) { this.#options() } }

  #options () { if (this.elSelect._component) { this.elSelect._component.options = stlOptions(cardTable(STL_SCOPE).rows) } }
}
WComponent.define('view-stl-files', StlChoice)

/**
 * La zone de gauche de l'en-tête (PC) pour la brique STL : la rotation (arrêter, démarrer), la caméra replacée, le
 * choix de l'objet.
 *
 * ```html
 * <view-stl-header></view-stl-header>
 * ```
 *
 * @item {in/out} view-stl-rotate - La rotation de l'objet : `yes` ou `no`.
 * @item {in/out} view-stl-file - L'objet affiché.
 */
class ViewStlHeader extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <rc-icon-button flat icon="rotate" size="33" data-item="${ROTATE_ITEM}"></rc-icon-button>
      <rc-icon-button flat icon="camcorder" size="33" data-event="stlCamera" title="Replacer la caméra comme au chargement de l'objet"></rc-icon-button>
      <view-stl-files></view-stl-files>`)
    this.elRotate = this.element.querySelector('[icon="rotate"]')
    this.observeItems([ROTATE_ITEM])
  }

  itemsChanged (values) {
    const rotate = values[ROTATE_ITEM] === 'no' ? 'no' : 'yes'
    this.elRotate.dataset.value = rotate === 'yes' ? 'no' : 'yes'
    this.elRotate.setAttribute('title', rotate === 'yes' ? 'Arrêter la rotation de l\'objet' : 'Démarrer la rotation de l\'objet')
  }
}
WComponent.define('view-stl-header', ViewStlHeader)

/**
 * Un objet en 3D (fichier STL d'une fiche Impressions 3D), à la largeur de la vue : centré, mis à l'échelle, en
 * rotation autour de l'axe vertical (item `view-stl-rotate`) ; la souris tourne, rapproche, déplace la caméra
 * (`OrbitControls`). La boucle d'animation s'arrête quand la vue est retirée.
 *
 * ```html
 * <view-stl></view-stl>
 * ```
 *
 * @listens stlCamera - La caméra replacée comme au chargement.
 * @listens stlRotate - (bandeau) La rotation arrêtée ou démarrée.
 * @listens googleConnected - Connecté : l'objet choisi est lu.
 * @item {in} view-stl-file - L'objet affiché.
 * @item {in/out} view-stl-rotate - La rotation.
 */
class ViewStl extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title actions="stlRotate stlCamera stlFiles"></view-title>
        <div class="vst-message"></div>
        <div class="vst-canvas"></div>
      </div>`)
    this.elMessage = this.element.querySelector('.vst-message')
    this.elCanvas = this.element.querySelector('.vst-canvas')
    this.value = undefined
    this.rotate = 'yes'
    this.angle = 0
    this.mesh = null
    this.#setUp()
    this.observeItems([FILE_ITEM, ROTATE_ITEM])
    this.listen(['stlCamera', 'stlRotate', 'googleConnected'])
    this.resize = new ResizeObserver(() => this.#size())
    this.resize.observe(this.elCanvas)
    this.frame = requestAnimationFrame(() => this.#animate())
  }

  detach () {
    cancelAnimationFrame(this.frame)
    this.frame = null
    this.resize.disconnect()
    this.#removeMesh()
    this.controls.dispose()
    this.material.dispose()
    this.renderer.dispose()
  }

  itemsChanged (values) {
    this.rotate = values[ROTATE_ITEM] === 'no' ? 'no' : 'yes'
    const value = values[FILE_ITEM] || '-'
    if (value !== this.value) {
      this.value = value
      this.#load()
    }
  }

  stlCameraDispatched () { this.#camera() }

  stlRotateDispatched () { this.setItem(ROTATE_ITEM, this.rotate === 'yes' ? 'no' : 'yes') }

  googleConnectedDispatched () { if (this.mesh === null) { this.#load() } }

  #setUp () {
    this.scene = new Scene()
    this.scene.background = new Color(BACKGROUND)
    this.scene.add(new AmbientLight(0x202020))
    this.scene.add(new HemisphereLight(0xffffff, 0x080820, 2))
    this.camera = new PerspectiveCamera(75, 5 / 3, 0.1, 1000)
    this.renderer = new WebGLRenderer({antialias: true})
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.setPixelRatio(window.devicePixelRatio || 1)
    this.elCanvas.append(this.renderer.domElement)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.material = new MeshStandardMaterial({color: 0xcccccc, emissive: 0x222222})
    this.#camera()
    this.#size()
  }

  // la caméra comme au chargement : devant l'objet, regardant vers le haut de l'axe vertical
  #camera () {
    this.camera.position.set(0, -3, 0)
    this.camera.lookAt(new Vector3(0, 0, 1))
    this.controls.target.set(0, 0, 0)
    this.controls.update()
  }

  // le canevas à la largeur de la vue, haut des 3/5 de sa largeur, sans dépasser la fenêtre
  #size () {
    const width = Math.max(200, this.elCanvas.clientWidth)
    const height = Math.max(150, Math.min(Math.round(width * 3 / 5), window.innerHeight - 160))
    this.renderer.setSize(width, height, false)
    this.renderer.domElement.style.height = `${height}px`
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  #animate () {
    if (this.frame === null) { return }
    this.frame = requestAnimationFrame(() => this.#animate())
    if (this.rotate === 'yes') {
      this.angle += ROTATION_SPEED
      this.scene.rotation.z = this.angle
    }
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
  }

  #removeMesh () {
    if (this.mesh === null) { return }
    this.scene.remove(this.mesh)
    this.mesh.geometry.dispose()
    this.mesh = null
  }

  #message (text) { this.elMessage.textContent = text }

  // lit l'objet choisi dans Drive, puis le dessine
  async #load () {
    const value = this.value
    const file = stlFile(value)
    this.#removeMesh()
    if (file === null) {
      this.#message(value === '-' ? 'Choisissez un objet.' : '')
      return
    }
    if (!googleAccount.connected) {
      this.#message('Connectez-vous à votre compte Google (en haut à droite) pour lire l\'objet.')
      return
    }
    this.#message(`Chargement de « ${file.name} »…`)
    let geometry
    try {
      geometry = new STLLoader().parse(await readStl(file))
    } catch (error) {
      console.error('ViewStl : objet non lu', error)
      if (value === this.value) { this.#message(`« ${file.name} » ne peut pas être lu : ${error.message}.`) }
      return
    }
    if (value !== this.value) {
      geometry.dispose()
      return
    }
    this.#message('')
    this.#show(geometry)
  }

  // l'objet centré et mis à l'échelle (2 unités pour sa plus grande dimension)
  #show (geometry) {
    geometry.computeVertexNormals() // les normales du fichier peuvent être nulles (objet noir) : refaites par face
    geometry.computeBoundingBox()
    const box = geometry.boundingBox ?? new Box3()
    const center = new Vector3()
    box.getCenter(center)
    geometry.translate(-center.x, -center.y, -center.z)
    const size = new Vector3()
    box.getSize(size)
    const scale = 2 / Math.max(size.x, size.y, size.z, 1e-6)
    geometry.scale(scale, scale, scale)
    this.mesh = new Mesh(geometry, this.material)
    this.angle = 0
    this.scene.add(this.mesh)
  }
}

WComponent.define('view-stl', ViewStl)
