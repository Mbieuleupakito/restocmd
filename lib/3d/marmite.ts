// Scène 3D « La marmite » : la même scène sert à l'accueil, au panier et au suivi de commande.
// Three.js seul, chargé à la demande. Rendu suspendu dès que la scène n'est plus visible.
import * as THREE from 'three'
import { creerIngredients, hasard, type NomIngredient } from './ingredients'

export type Reglage = {
  /** 0 = couvercle posé, 1 = couvercle levé, 2 = sans couvercle */
  ouverture: number
  /** 0 = vue de trois quarts, 1 = regard plongé dans la marmite */
  plongee: number
  /** contenu : -1 = bouillon neutre, sinon indice dans PLATS_3D */
  plat: number
  /** 0..1 : ingrédients qui flottent autour */
  envol: number
  /** 0..1 : feu sous la marmite */
  feu: number
  /** décalage du sujet dans le cadre, en fraction de la largeur / hauteur */
  dx: number
  dy: number
  /** recul de la caméra (1 = normal) */
  recul: number
}

export const PLATS_3D: { sauce: string; garniture: [NomIngredient, number, number][] }[] = [
  { sauce: '#2f5a1c', garniture: [['feuille', 170, 0.6], ['crevette', 7, 1.2], ['arachide', 12, 1.05]] }, // ndolé
  { sauce: '#b4561a', garniture: [['viande', 11, 1.2], ['arachide', 16, 1.05], ['feuille', 5, 0.42], ['piment', 1, 0.95]] }, // arachide
  { sauce: '#1d1310', garniture: [['darne', 4, 1.3], ['piment', 1, 0.95], ['feuille', 6, 0.55]] }, // bongo
  { sauce: '#c2540f', garniture: [['plantain', 11, 1.1], ['viande', 6, 1.1], ['feuille', 4, 0.42], ['pimentJaune', 1, 0.95]] }, // kondré
]

const FLOTTANTS: [NomIngredient, number, number, number, number][] = [
  // nom, angle, rayon, hauteur, taille
  ['aloco', 0.25, 1.75, 2.3, 1.05], ['piment', 1.0, 1.35, 3.0, 1.05], ['tomate', 2.75, 1.85, 2.45, 0.95], ['feuille', 3.5, 1.45, 3.05, 1.0],
  ['gombo', 4.3, 1.7, 2.2, 1.15], ['aloco', 5.1, 1.5, 2.85, 1.0], ['crevette', 5.75, 1.95, 1.85, 1.15], ['pimentJaune', 1.75, 2.0, 1.95, 0.9],
  ['arachide', 2.2, 1.2, 3.35, 1.2], ['feuille', 0.65, 2.15, 1.6, 0.9], ['gombo', 3.05, 2.1, 1.55, 1.0], ['aloco', 4.75, 2.2, 1.5, 0.9],
]

const DEFAUT: Reglage = { ouverture: 0, plongee: 0, plat: -1, envol: 0, feu: 0, dx: 0, dy: 0, recul: 1 }
const Y_POT = 0.24
const Y_SAUCE = Y_POT + 1.12

function profil(pts: number[][], n: number) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'catmullrom', 0.35)
  return c.getSpacedPoints(n).map(p => new THREE.Vector2(Math.max(0, p.x), p.y))
}

/** Relief de la fonte : grain de coulée + frise de losanges gravée. */
function textureFonte(frise: boolean) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024
  const g = c.getContext('2d')!
  g.fillStyle = '#808080'; g.fillRect(0, 0, 2048, 1024)
  const r = hasard(4)
  for (let i = 0; i < 9000; i++) {
    const v = 112 + r() * 34
    g.fillStyle = `rgba(${v},${v},${v},.35)`
    g.beginPath(); g.ellipse(r() * 2048, r() * 1024, 1 + r() * 5, 1 + r() * 2.5, 0, 0, 7); g.fill()
  }
  if (frise) {
    // v = longueur du profil : la panse extérieure se trouve vers 0,25–0,38 (y inversé)
    const y = 1024 * (1 - 0.315), h = 44, pas = 2048 / 24
    g.lineWidth = 7; g.strokeStyle = '#f4f4f4'
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, y + s * (h + 13)); g.lineTo(2048, y + s * (h + 13)); g.stroke() }
    for (let i = 0; i < 24; i++) {
      const x = (i + 0.5) * pas
      g.lineWidth = 6; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + pas / 2, y); g.lineTo(x, y + h); g.lineTo(x - pas / 2, y); g.closePath(); g.stroke()
      g.fillStyle = '#f0f0f0'; g.beginPath(); g.moveTo(x, y - h * 0.45); g.lineTo(x + pas * 0.22, y); g.lineTo(x, y + h * 0.45); g.lineTo(x - pas * 0.22, y); g.closePath(); g.fill()
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8
  return t
}

function textureDouce(couleur: string) {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!, d = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  d.addColorStop(0, `rgba(${couleur},.55)`); d.addColorStop(0.45, `rgba(${couleur},.2)`); d.addColorStop(1, `rgba(${couleur},0)`)
  g.fillStyle = d; g.fillRect(0, 0, 128, 128)
  const im = g.getImageData(0, 0, 128, 128), r = hasard(9)
  for (let i = 3; i < im.data.length; i += 4) if (im.data[i]) im.data[i] = Math.max(0, im.data[i] + (r() - 0.5) * 7)
  g.putImageData(im, 0, 0)
  return new THREE.CanvasTexture(c)
}

/** Studio photo : grandes boîtes à lumière reflétées par le métal. */
function studio(renderer: THREE.WebGLRenderer, sol: string) {
  const s = new THREE.Scene()
  const boite = (c: THREE.ColorRepresentation, k: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }))
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m)
  }
  s.background = new THREE.Color(sol).multiplyScalar(0.16)
  boite('#ffffff', 9, 5, 9, -8, 5, 4)
  boite('#fff1dc', 5, 9, 3, 3, 9, 1)
  boite('#ffffff', 6, 1.4, 9, 8, 3, 3)
  boite('#ffe2c0', 2.4, 8, 5, 0, 3, -9)
  boite(sol, 0.5, 30, 30, 0, -6, 0)
  boite('#fff3e2', 1.5, 7, 3, 0, -3.4, 7)
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.02)
  pm.dispose()
  s.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose() } })
  return rt
}

export interface MarmiteApi {
  regler(r: Partial<Reglage>, immediat?: boolean): void
  /** Fait tomber un ingrédient dans la marmite. */
  jeter(nom?: NomIngredient): void
  redimensionner(): void
  actif(oui: boolean): void
  detruire(): void
}

export function creerMarmite(canvas: HTMLCanvasElement, opts: { mouvement: boolean; interactif: boolean; sol?: string; dprMax?: number; initial?: Partial<Reglage> }): MarmiteApi {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.95
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  const env = studio(renderer, opts.sol ?? '#8f5a45')
  scene.environment = env.texture
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60)

  const cle = new THREE.DirectionalLight('#fff4e4', 2.6)
  cle.position.set(-4, 8, 4.5); cle.castShadow = true
  cle.shadow.mapSize.set(1024, 1024); cle.shadow.radius = 4; cle.shadow.bias = -0.0006; cle.shadow.normalBias = 0.03
  Object.assign(cle.shadow.camera, { left: -4, right: 4, top: 5, bottom: -3, near: 1, far: 20 })
  scene.add(cle)
  const lueur = new THREE.PointLight('#ff7a1a', 0, 6, 1.6); lueur.position.set(0, 0.1, 0.9); scene.add(lueur)

  const monde = new THREE.Group(); scene.add(monde)
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.32, color: '#260402' }))
  sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; scene.add(sol)
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ map: textureDouce('30,4,2'), transparent: true, depthWrite: false }))
  contact.rotation.x = -Math.PI / 2; contact.position.y = 0.005; scene.add(contact)

  /* ---- Marmite ---- */
  const fonte = new THREE.MeshPhysicalMaterial({ color: '#cfccc6', metalness: 1, roughness: 0.3, bumpMap: textureFonte(true), bumpScale: 2.2 })
  const fonteLisse = new THREE.MeshPhysicalMaterial({ color: '#cfccc6', metalness: 1, roughness: 0.28, bumpMap: textureFonte(false), bumpScale: 1 })
  const pot = new THREE.Group(); pot.position.y = Y_POT; monde.add(pot)
  const corps = new THREE.Mesh(new THREE.LatheGeometry(profil([
    [0, 0], [0.55, 0.02], [0.98, 0.16], [1.27, 0.5], [1.33, 0.82], [1.24, 1.12], [1.12, 1.29], [1.13, 1.36], [1.25, 1.44], [1.26, 1.49], [1.2, 1.51],
    [1.07, 1.42], [1.05, 1.3], [1.16, 1.1], [1.23, 0.8], [1.17, 0.5], [0.9, 0.22], [0.5, 0.1], [0, 0.08],
  ], 150), 128), fonte)
  corps.castShadow = corps.receiveShadow = true; pot.add(corps)
  const gAnse = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.14, 1.3, 0), new THREE.Vector3(1.42, 1.37, 0), new THREE.Vector3(1.62, 1.18, 0), new THREE.Vector3(1.52, 0.93, 0), new THREE.Vector3(1.26, 0.88, 0),
  ]), 40, 0.062, 14)
  const gPied = new THREE.CylinderGeometry(0.12, 0.075, 0.42, 18)
  for (const a of [0, Math.PI]) { const m = new THREE.Mesh(gAnse, fonteLisse); m.rotation.y = a; m.castShadow = true; pot.add(m) }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5, m = new THREE.Mesh(gPied, fonteLisse)
    m.position.set(Math.cos(a) * 0.82, -0.04, Math.sin(a) * 0.82); m.castShadow = true; pot.add(m)
  }

  /* ---- Couvercle ---- */
  const couvercle = new THREE.Group(); monde.add(couvercle)
  const dome = new THREE.Mesh(new THREE.LatheGeometry(profil([
    [0, 0.4], [0.3, 0.385], [0.72, 0.29], [1.02, 0.13], [1.12, 0.06], [1.27, 0.045], [1.29, 0.015], [1.26, -0.01], [1.05, -0.01], [0.98, 0.08], [0.7, 0.235], [0.3, 0.33], [0, 0.345],
  ], 90), 112), fonteLisse)
  const pomme = new THREE.Mesh(new THREE.LatheGeometry(profil([[0.13, 0.36], [0.075, 0.43], [0.08, 0.49], [0.17, 0.55], [0.185, 0.61], [0.13, 0.67], [0, 0.69]], 40), 48), fonteLisse)
  dome.castShadow = pomme.castShadow = true; couvercle.add(dome, pomme)

  /* ---- Contenu ---- */
  const ing = creerIngredients()
  const gSauce = new THREE.RingGeometry(0.001, 1.13, 72, 26).rotateX(-Math.PI / 2)
  {
    const p = gSauce.attributes.position as THREE.BufferAttribute, coul = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i)
      const h = Math.sin(x * 5.2 + z * 2.2) * 0.014 + Math.sin(z * 8.1 - x * 3.4) * 0.011 + Math.sin((x + z) * 15) * 0.005
      p.setY(i, h); const k = 0.82 + h * 11; coul[i * 3] = k; coul[i * 3 + 1] = k; coul[i * 3 + 2] = k
    }
    gSauce.setAttribute('color', new THREE.BufferAttribute(coul, 3)); gSauce.computeVertexNormals()
  }
  const mSauce = new THREE.MeshPhysicalMaterial({ color: '#8a3b12', vertexColors: true, roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.18 })
  const sauce = new THREE.Mesh(gSauce, mSauce); sauce.position.y = Y_SAUCE; sauce.receiveShadow = true; monde.add(sauce)

  const contenus = PLATS_3D.map((pl, k) => {
    const g = new THREE.Group(); g.position.y = Y_SAUCE; g.visible = false; monde.add(g)
    const r = hasard(31 + k * 17)
    const lots = new Map<THREE.BufferGeometry, { me: THREE.Mesh; mats: THREE.Matrix4[] }>()
    pl.garniture.forEach(([nom, n, taille], j) => {
      for (let i = 0; i < n; i++) {
        const o = ing[nom]()
        const a = i * 2.39996 + j * 1.1 + r() * 0.5
        const d = n === 1 ? 0.12 : Math.sqrt((i + 0.6) / n) * 0.86
        const petit = nom === 'arachide' || nom === 'feuille'
        o.position.set(Math.cos(a) * d, nom === 'feuille' ? 0.02 + r() * (n > 20 ? 0.13 : 0.02) : nom === 'piment' || nom === 'pimentJaune' ? 0.13 : 0.085 + r() * 0.035, Math.sin(a) * d)
        if (nom === 'crevette' || nom === 'darne') o.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.6, (r() - 0.5) * 0.4, r() * 6.28)
        else if (nom === 'piment' || nom === 'pimentJaune') o.rotation.set(0.2, r() * 6, 1.25)
        else if (nom === 'feuille') o.rotation.set((r() - 0.5) * 0.7, r() * 6.28, (r() - 0.5) * 1.1)
        else if (nom === 'arachide') o.rotation.set(1.5, r() * 6, r() * 6)
        else o.rotation.set((r() - 0.5) * 0.4, r() * 6.28, (r() - 0.5) * 0.4)
        o.scale.setScalar(taille * (petit ? 0.8 + r() * 0.5 : 0.92 + r() * 0.18))
        o.traverse(x => { x.receiveShadow = true })
        const me = o as THREE.Mesh
        if (me.isMesh) { // pièces simples : regroupées en un seul appel de dessin
          o.updateMatrix()
          const l = lots.get(me.geometry) ?? { me, mats: [] }; l.mats.push(o.matrix.clone()); lots.set(me.geometry, l)
        } else g.add(o)
      }
    })
    lots.forEach(({ me, mats }) => {
      const im = new THREE.InstancedMesh(me.geometry, me.material, mats.length)
      mats.forEach((x, i) => im.setMatrixAt(i, x))
      im.castShadow = im.receiveShadow = true; g.add(im)
    })
    return { g, t: 0 }
  })

  /* ---- Ingrédients en l'air ---- */
  const vol = FLOTTANTS.map(([nom, a, rayon, y, taille], i) => {
    const o = ing[nom](); monde.add(o)
    return { o, a, rayon, y, taille, ph: i * 1.7, rx: 0.25 + (i % 4) * 0.12, ry: 0.2 + (i % 3) * 0.16 }
  })

  /* ---- Ingrédients jetés ---- */
  const chutes: { o: THREE.Object3D; t: number; x: number; z: number; r: number }[] = []
  let onde = 0, secousse = 0

  /* ---- Vapeur ---- */
  const tV = textureDouce('255,255,255')
  const vapeur = Array.from({ length: 14 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tV, transparent: true, depthWrite: false, opacity: 0 }))
    monde.add(s); return { s, t: i / 14, a: i * 2.4 }
  })

  /* ---- Feu ---- */
  const tF = textureDouce('255,150,40')
  const flammes = Array.from({ length: 18 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tF, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }))
    monde.add(s); return { s, a: (i / 18) * Math.PI * 2, ph: i * 1.31 }
  })

  /* ---- État ---- */
  const cible: Reglage = { ...DEFAUT, ...opts.initial }
  const e: Reglage = { ...cible }
  const cSauce = new THREE.Color('#8a3b12'), cCible = new THREE.Color()
  let rotUser = 0, vRot = 0, glisse = false, px = 0
  let sx = 0, sy = 0, psx = 0, psy = 0
  let actif = true, vivant = true, raf = 0, avant = performance.now(), temps = 0

  const regard = new THREE.Vector3(), posA = new THREE.Vector3(), posB = new THREE.Vector3(), visA = new THREE.Vector3(), visB = new THREE.Vector3()

  function poser(dt: number) {
    const m = opts.mouvement
    const k = m ? 1 - Math.exp(-dt * 4.2) : 1
    for (const c of ['ouverture', 'plongee', 'envol', 'feu', 'dx', 'dy', 'recul'] as const) e[c] += (cible[c] - e[c]) * k
    const t = m ? temps : 1.2

    // Rotation : glisser du doigt + léger balancement
    if (!glisse) { rotUser += vRot; vRot *= 0.94; rotUser *= 1 - Math.min(1, dt * 0.25) }
    psx += (sx - psx) * k * 0.5; psy += (sy - psy) * k * 0.5
    monde.rotation.y = -0.45 + rotUser + Math.sin(t * 0.32) * 0.12 + psx * 0.16
    secousse *= Math.exp(-dt * 5)
    pot.position.y = Y_POT + Math.sin(t * 42) * secousse * 0.02
    pot.rotation.z = Math.sin(t * 34) * secousse * 0.018

    // Couvercle
    couvercle.visible = cible.ouverture < 2
    const o = Math.min(1, e.ouverture), os = o * o * (3 - 2 * o)
    const fremit = (1 - os) * e.feu * Math.abs(Math.sin(t * 13)) * 0.018
    couvercle.position.set(1.05 * os, Y_POT + 1.5 + os * 1.05 + fremit + Math.sin(t * 0.9) * 0.05 * os - e.plongee * os * 0.2, -0.75 * os - e.plongee * 1.1 * os)
    couvercle.position.x += e.plongee * 1.5 * os
    couvercle.rotation.set(-0.35 * os, os * 0.7, -0.62 * os)

    // Contenu
    const pl = cible.plat
    cCible.set(pl >= 0 ? PLATS_3D[pl].sauce : '#9a4314')
    cSauce.lerp(cCible, k * 0.8); mSauce.color.copy(cSauce)
    contenus.forEach((c, i) => {
      c.t += ((i === pl ? 1 : 0) - c.t) * k * 0.9
      c.g.visible = c.t > 0.02
      if (c.g.visible) { c.g.position.y = Y_SAUCE - (1 - c.t) * 0.42 + Math.sin(t * 1.4) * 0.008; c.g.rotation.y = (1 - c.t) * 0.9 + t * 0.03 }
    })
    onde *= Math.exp(-dt * 3)
    sauce.position.y = Y_SAUCE + Math.sin(t * 20) * onde * 0.05

    // Envol
    vol.forEach((v, i) => {
      const d = THREE.MathUtils.clamp(e.envol * 1.7 - (i / vol.length) * 0.7, 0, 1), s = 1 - Math.pow(1 - d, 3)
      const a = v.a + t * 0.09, r = v.rayon * (0.15 + 0.85 * s)
      v.o.visible = d > 0.01
      v.o.position.set(Math.cos(a) * r, THREE.MathUtils.lerp(1.2, v.y, s) + Math.sin(t * 0.8 + v.ph) * 0.07, Math.sin(a) * r)
      v.o.rotation.set(v.ph + t * v.rx, v.ph * 2 + t * v.ry, v.ph * 0.6)
      v.o.scale.setScalar(v.taille * Math.min(1, d * 2.2))
    })

    // Chutes
    for (let i = chutes.length - 1; i >= 0; i--) {
      const c = chutes[i]; c.t += dt
      const y = 4.1 - 4.9 * c.t * c.t
      c.o.position.set(c.x, y, c.z); c.o.rotation.set(c.r + c.t * 5, c.r * 2 + c.t * 3, c.t * 2)
      if (y < Y_SAUCE - 0.25) { monde.remove(c.o); chutes.splice(i, 1); onde = 1; secousse = 1 }
    }

    // Vapeur
    const force = Math.min(1, 0.25 + e.feu) * (0.18 + 0.82 * os)
    vapeur.forEach(v => {
      if (m) v.t = (v.t + dt * 0.16) % 1
      const u = v.t
      v.s.position.set(Math.cos(v.a) * 0.45 + Math.sin(t * 0.6 + v.a + u * 4) * 0.28 * u, Y_POT + 1.45 + u * 2.3, Math.sin(v.a) * 0.45)
      v.s.scale.setScalar(0.7 + u * 1.9)
      v.s.material.opacity = Math.sin(Math.PI * u) * 0.62 * force * (1 - e.plongee * 0.75)
    })

    // Feu
    lueur.intensity = e.feu * (9 + Math.sin(t * 11) * 1.6 + Math.sin(t * 23) * 1.1)
    flammes.forEach(f => {
      const h = 0.5 + 0.5 * Math.sin(t * 9 + f.ph * 3)
      f.s.position.set(Math.cos(f.a) * 0.72, 0.1 + h * 0.09, Math.sin(f.a) * 0.72)
      f.s.scale.set(0.34, 0.45 + h * 0.4, 1); f.s.material.opacity = e.feu * (0.55 + h * 0.4)
      f.s.visible = e.feu > 0.02
    })

    // Caméra : cadrage adapté à la hauteur ET à la largeur
    const asp = camera.aspect, cadre = Math.max(1, 1.02 / Math.min(asp, 1.02)) * e.recul
    const p = e.plongee, ps = p * p * (3 - 2 * p)
    posA.set(0, 2.5 - psy * 0.3, 10.2 * cadre); visA.set(0, 1.62, 0)
    posB.set(0, 8.4 * cadre, 3.7 * cadre); visB.set(0, 1.15, 0)
    camera.position.lerpVectors(posA, posB, ps); regard.lerpVectors(visA, visB, ps)
    camera.lookAt(regard)
    const L = canvas.clientWidth || 1, H = canvas.clientHeight || 1
    camera.setViewOffset(L, H, -e.dx * L, -e.dy * H, L, H)
  }

  /* ---- Qualité adaptative : on allège la scène si l'appareil peine ---- */
  let niveau = 0, cumul = 0, compte = 0, numero = 0
  const NIVEAUX = [{ dpr: 1.75, ombre: 2 }, { dpr: 1.25, ombre: 3 }, { dpr: 1, ombre: 4 }, { dpr: 0.75, ombre: 8 }]
  renderer.shadowMap.autoUpdate = false
  function mesurer(ms: number) {
    if (ms > 200 && !document.hasFocus()) return // onglet ralenti par le navigateur : mesure sans valeur
    cumul += ms; compte++
    if (compte < 45) return
    if (cumul / compte > 27 && niveau < NIVEAUX.length - 1) { niveau++; redimensionner() }
    cumul = 0; compte = 0
  }

  function image(maintenant: number) {
    if (!vivant) return
    raf = 0
    mesurer(maintenant - avant)
    const dt = Math.min(0.1, (maintenant - avant) / 1000); avant = maintenant; temps += dt
    renderer.shadowMap.needsUpdate = !opts.mouvement || numero++ % NIVEAUX[niveau].ombre === 0
    poser(dt)
    renderer.render(scene, camera)
    if (actif && opts.mouvement && !document.hidden) raf = requestAnimationFrame(image)
  }
  const relancer = () => { if (!raf && vivant) { avant = performance.now(); raf = requestAnimationFrame(image) } }

  function redimensionner() {
    const L = canvas.clientWidth, H = canvas.clientHeight
    if (!L || !H) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.dprMax ?? 1.75, NIVEAUX[niveau].dpr))
    renderer.setSize(L, H, false)
    camera.aspect = L / H; camera.updateProjectionMatrix()
    numero = 0
    relancer()
  }

  const bas = (ev: PointerEvent) => { glisse = true; px = ev.clientX; vRot = 0 }
  const bouge = (ev: PointerEvent) => {
    sx = (ev.clientX / window.innerWidth) * 2 - 1; sy = (ev.clientY / window.innerHeight) * 2 - 1
    if (glisse) { const d = (ev.clientX - px) * 0.008; rotUser += d; vRot = d * 0.6; px = ev.clientX; if (!opts.mouvement) relancer() }
  }
  const haut = () => { glisse = false }
  const visibilite = () => { if (!document.hidden && actif) relancer() }
  if (opts.interactif) {
    canvas.addEventListener('pointerdown', bas)
    window.addEventListener('pointermove', bouge, { passive: true })
    window.addEventListener('pointerup', haut); window.addEventListener('pointercancel', haut)
  }
  document.addEventListener('visibilitychange', visibilite)
  redimensionner()

  return {
    regler(r, immediat) { Object.assign(cible, r); if (immediat) Object.assign(e, r); relancer() },
    jeter(nom) {
      if (!opts.mouvement || chutes.length > 6) return
      const noms: NomIngredient[] = ['aloco', 'piment', 'tomate', 'gombo', 'crevette', 'pimentJaune', 'viande']
      const o = ing[nom ?? noms[Math.floor(Math.random() * noms.length)]]()
      o.scale.setScalar(1.1); monde.add(o)
      chutes.push({ o, t: -0.12 * chutes.length, x: (Math.random() - 0.5) * 0.7, z: (Math.random() - 0.5) * 0.7, r: Math.random() * 6 })
      relancer()
    },
    redimensionner,
    actif(oui) { actif = oui; if (oui) relancer() },
    detruire() {
      vivant = false; cancelAnimationFrame(raf)
      canvas.removeEventListener('pointerdown', bas)
      window.removeEventListener('pointermove', bouge); window.removeEventListener('pointerup', haut); window.removeEventListener('pointercancel', haut)
      document.removeEventListener('visibilitychange', visibilite)
      scene.traverse(o => {
        const m = o as THREE.Mesh
        if (m.geometry) m.geometry.dispose()
        const ms = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []
        ms.forEach(x => { const s = x as THREE.MeshPhysicalMaterial; s.map?.dispose(); s.bumpMap?.dispose(); s.dispose() })
      })
      env.dispose(); renderer.dispose()
    },
  }
}
