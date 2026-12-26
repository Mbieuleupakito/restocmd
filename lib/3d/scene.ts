// Scène 3D « le passe-plat » : une assiette à la fois, qu'on peut faire tourner du doigt.
import * as THREE from 'three'
import { dresser } from './plats'

export type Reglage = {
  /** clé du plat (voir lib/plats.ts) */
  plat: string
  /** 0 = vue de trois quarts, 1 = vue de dessus */
  dessus: number
  /** décalage du sujet dans le cadre, en fraction de la largeur / hauteur */
  dx: number; dy: number
  /** recul de la caméra (1 = l'assiette remplit le cadre) */
  recul: number
  /** 0..1 : vapeur */
  vapeur: number
}
const DEFAUT: Reglage = { plat: 'ndole-royal', dessus: 0.35, dx: 0, dy: 0, recul: 1, vapeur: 0 }

/** Studio photo : grandes boîtes à lumière blanches. */
function studio(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene()
  const boite = (c: string, k: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }))
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m)
  }
  s.background = new THREE.Color('#b9b6b0').multiplyScalar(0.42)
  boite('#ffffff', 7, 5, 6, -7, 6, -3); boite('#fff4e2', 3.2, 7, 3, 4, 9, -2); boite('#ffffff', 2.2, 2, 6, 8, 3, 3); boite('#f4f0e8', 0.7, 30, 30, 0, -6, 0)
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.03)
  pm.dispose()
  s.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose() } })
  return rt
}

function halo(couleur: string, fort: number) {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!, d = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  d.addColorStop(0, `rgba(${couleur},${fort})`); d.addColorStop(0.62, `rgba(${couleur},${fort * 0.62})`); d.addColorStop(1, `rgba(${couleur},0)`)
  g.fillStyle = d; g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

export interface SceneApi {
  regler(r: Partial<Reglage>, immediat?: boolean): void
  /** dresse des plats à l'avance, pendant les temps morts */
  preparer(cles: string[]): void
  redimensionner(): void
  actif(oui: boolean): void
  detruire(): void
}

export function creerScene(canvas: HTMLCanvasElement, opts: { mouvement: boolean; interactif: boolean; dprMax?: number; initial?: Partial<Reglage>; photo?: boolean }): SceneApi {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: opts.photo })
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.02
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false

  const scene = new THREE.Scene(), env = studio(renderer)
  scene.environment = env.texture; scene.environmentIntensity = 0.72
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 80)
  const cle = new THREE.DirectionalLight('#fff8ee', 2.7)
  cle.position.set(-4.2, 7, -3.4); cle.castShadow = true
  cle.shadow.mapSize.setScalar(opts.photo ? 4096 : 2048); cle.shadow.radius = opts.photo ? 7 : 4; cle.shadow.bias = -0.0004; cle.shadow.normalBias = 0.018
  Object.assign(cle.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: 1, far: 18 }); scene.add(cle)

  const monde = new THREE.Group(); scene.add(monde)
  const tOmbre = halo('20,14,6', 0.5)
  type Service = { g: THREE.Group; cle: string; t: number; sort: boolean }
  const services: Service[] = []
  const gSol = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)

  const servir = (cle: string) => {
    const actuel = services.find(s => !s.sort)
    if (actuel?.cle === cle) return
    if (actuel) actuel.sort = true
    const deja = services.find(s => s.cle === cle)
    if (deja) { deja.sort = false; return }
    const g = new THREE.Group(), plat = dresser(cle).clone(), b = new THREE.Box3().setFromObject(plat.children[0])
    const o = new THREE.Mesh(gSol, new THREE.MeshBasicMaterial({ map: tOmbre, transparent: true, depthWrite: false }))
    o.position.set(0.22, -0.02, 0.26); o.scale.set((b.max.x - b.min.x) * 1.16, 1, (b.max.z - b.min.z) * 1.18)
    g.add(o, plat); monde.add(g); services.push({ g, cle, t: actuel && opts.mouvement ? 0 : 1, sort: false })
  }

  const tV = halo('255,255,255', 0.34)
  const vapeur = Array.from({ length: 12 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tV, transparent: true, depthWrite: false, opacity: 0 })); scene.add(s); return { s, t: i / 12, a: i * 2.4 } })

  const cible: Reglage = { ...DEFAUT, ...opts.initial }, e: Reglage = { ...cible }
  let rot = 0, vRot = 0, glisse = false, px = 0, sx = 0, psx = 0
  let actif = true, vivant = true, raf = 0, avant = performance.now(), temps = 0

  function poser(dt: number) {
    const m = opts.mouvement, k = m ? 1 - Math.exp(-dt * 5) : 1, t = m ? temps : 0
    for (const c of ['dessus', 'dx', 'dy', 'recul', 'vapeur'] as const) e[c] += (cible[c] - e[c]) * k
    if (!glisse) { rot += vRot; vRot *= 0.94 }
    psx += (sx - psx) * k * 0.5
    monde.rotation.y = opts.photo ? 0 : rot + Math.sin(t * 0.35) * 0.16 + psx * 0.14
    for (let i = services.length - 1; i >= 0; i--) { // l'assiette suivante glisse sur la table et prend la place
      const s = services[i]
      s.t = m ? THREE.MathUtils.clamp(s.t + (s.sort ? -dt : dt) * 1.9, 0, 1) : s.sort ? 0 : 1
      const d = 1 - s.t, q = d * d * (s.sort ? -1 : 1)
      s.g.position.set(q * 7, Math.sin(d * Math.PI) * 0.25, q * -1.5); s.g.rotation.y = q * 1.6; s.g.scale.setScalar(1 - d * 0.25)
      if (s.sort && s.t === 0) { s.g.remove(s.g.children[1]); monde.remove(s.g); services.splice(i, 1) }
    }
    vapeur.forEach(v => {
      if (m) v.t = (v.t + dt * 0.17) % 1
      v.s.position.set(Math.cos(v.a) * 0.8 + Math.sin(t * 0.6 + v.a + v.t * 4) * 0.25 * v.t, 0.6 + v.t * 2.6, Math.sin(v.a) * 0.6)
      v.s.scale.setScalar(0.8 + v.t * 1.9); v.s.material.opacity = Math.sin(Math.PI * v.t) * 0.55 * e.vapeur; v.s.visible = e.vapeur > 0.02
    })
    const asp = camera.aspect, dist = 12.6 * Math.max(1, 1.22 / asp) * e.recul, a = THREE.MathUtils.lerp(0.5, 1.5, e.dessus)
    camera.position.set(0, Math.sin(a) * dist + 0.2, Math.cos(a) * dist); camera.lookAt(0, 0.2, 0)
    const L = canvas.clientWidth || 1, H = canvas.clientHeight || 1
    camera.setViewOffset(L, H, -e.dx * L, -e.dy * H, L, H)
  }

  // Qualité adaptative : on allège la scène si l'appareil peine
  const DPR = [1.75, 1.25, 1, 0.75]
  let niveau = 0, cumul = 0, compte = 0, numero = 0
  function mesurer(ms: number) {
    if (ms > 200) return
    cumul += ms; if (++compte < 45) return
    if (cumul / compte > 27 && niveau < DPR.length - 1) { niveau++; redimensionner() }
    cumul = 0; compte = 0
  }
  function image(maintenant: number) {
    if (!vivant) return
    raf = 0; mesurer(maintenant - avant)
    const dt = Math.min(0.06, (maintenant - avant) / 1000); avant = maintenant; temps += dt
    poser(dt)
    renderer.shadowMap.needsUpdate = !opts.mouvement || numero++ % (niveau + 1) === 0
    renderer.render(scene, camera)
    if (actif && opts.mouvement && !document.hidden) raf = requestAnimationFrame(image)
  }
  const relancer = () => { if (!raf && vivant) { avant = performance.now(); raf = requestAnimationFrame(image) } }
  function redimensionner() {
    const L = canvas.clientWidth, H = canvas.clientHeight
    if (!L || !H) return
    renderer.setPixelRatio(opts.photo ? 2 : Math.min(window.devicePixelRatio || 1, opts.dprMax ?? 1.75, DPR[niveau])); renderer.setSize(L, H, false)
    camera.aspect = L / H; camera.updateProjectionMatrix(); numero = 0; relancer()
  }

  const bas = (ev: PointerEvent) => { glisse = true; px = ev.clientX; vRot = 0 }
  const bouge = (ev: PointerEvent) => {
    sx = (ev.clientX / window.innerWidth) * 2 - 1
    if (glisse) { const d = (ev.clientX - px) * 0.009; rot += d; vRot = d * 0.6; px = ev.clientX; if (!opts.mouvement) relancer() }
  }
  const haut = () => { glisse = false }
  const visibilite = () => { if (!document.hidden && actif) relancer() }
  if (opts.interactif) {
    canvas.addEventListener('pointerdown', bas); window.addEventListener('pointermove', bouge, { passive: true })
    window.addEventListener('pointerup', haut); window.addEventListener('pointercancel', haut)
  }
  document.addEventListener('visibilitychange', visibilite)
  servir(cible.plat); redimensionner()

  return {
    regler(r, immediat) { Object.assign(cible, r); if (immediat) Object.assign(e, r); if (r.plat) servir(r.plat); relancer() },
    preparer(cles) {
      const suite = [...cles], oisif = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 120))
      const un = () => {
        const c = suite.shift()
        if (!c || !vivant) return
        const g = dresser(c).clone()
        renderer.compileAsync(g, camera, scene).catch(() => {}).then(() => oisif(un))
      }
      oisif(un)
    },
    redimensionner,
    actif(oui) { actif = oui; if (oui) relancer() },
    detruire() {
      vivant = false; cancelAnimationFrame(raf)
      canvas.removeEventListener('pointerdown', bas); window.removeEventListener('pointermove', bouge); window.removeEventListener('pointerup', haut); window.removeEventListener('pointercancel', haut)
      document.removeEventListener('visibilitychange', visibilite)
      services.forEach(s => s.g.clear()) // les plats dressés restent en mémoire pour la prochaine scène
      env.dispose(); tOmbre.dispose(); tV.dispose(); renderer.dispose()
    },
  }
}
