// Les plats du Bassamba, dressés en 3D d'après les photos des vrais plats (et non inventés).
import * as THREE from 'three'
import { aliments, citron, poisson, tomate, type Modele } from './aliments'
import { bord, grain, hasard, mat, nappe, nuage, vaisselle, type Contour } from './outils'

type Pose = [x: number, y: number, z: number, ry?: number, taille?: number, rx?: number, rz?: number]
type Zone = { x?: number; z?: number; rx: number; rz?: number }
const A = aliments()
const porcelaine = mat({ color: '#f8f7f4', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 })
const RONDE: Contour = { rx: 2.2, rz: 2.2, n: 2 }, CARREE: Contour = { rx: 1.95, rz: 1.95, n: 4.6 }, LONGUE: Contour = { rx: 2.75, rz: 1.5, n: 5.5 }, OVALE: Contour = { rx: 2.85, rz: 1.8, n: 2 }
const PLAT = [[0, 0.07], [0.5, 0.07], [0.68, 0.09], [0.96, 0.25], [1, 0.27], [0.995, 0.23], [0.7, 0], [0.4, 0], [0, 0]]
const CREUX = [[0, 0.1], [0.55, 0.11], [0.74, 0.28], [0.9, 0.55], [0.985, 0.62], [1, 0.59], [0.93, 0.5], [0.72, 0.08], [0.55, 0], [0, 0]]

const TX = {
  ndole: () => grain(3, '#3d4d1c', [['#1d2c0e', 900, 3, 9, 26], ['#5d6f2a', 700, 2, 6, 20], ['#d9d2a0', 2100, 2, 5], ['#f0e9c4', 700, 2, 4], ['#16210b', 500, 3, 7]]),
  legume: () => grain(4, '#274510', [['#12260a', 1300, 3, 10, 30], ['#4b7d1c', 900, 2, 7, 24], ['#7fa032', 300, 1, 4, 16], ['#c0a83a', 160, 2, 4]]),
  eru: () => grain(5, '#2c3209', [['#141a05', 1500, 3, 8, 34], ['#55600f', 700, 2, 5, 26], ['#8a5510', 260, 2, 6], ['#6e7a1c', 300, 1, 3, 18]]),
  okok: () => grain(6, '#5a4a16', [['#33290a', 1500, 2, 6, 14], ['#8a7430', 1300, 2, 4, 10], ['#a8863a', 500, 1, 3], ['#2a2408', 500, 2, 4]]),
  gombo: () => grain(7, '#76701c', [['#4c5a12', 900, 3, 10, 16], ['#b39a3c', 700, 2, 7], ['#e8dca0', 420, 3, 5], ['#8d3a12', 160, 3, 8]]),
  pistache: () => grain(8, '#c9a55c', [['#e3cb8e', 900, 3, 11], ['#9a6d28', 500, 2, 8], ['#c4581c', 260, 4, 14], ['#f1e2b4', 500, 2, 5]], 0.4),
  arachide: () => grain(9, '#a5561c', [['#c27a34', 700, 4, 16], ['#7a350f', 420, 3, 12], ['#d9641a', 260, 4, 18], ['#e2a765', 320, 1, 4]], 0.4),
  bongo: () => grain(10, '#1c130d', [['#0c0806', 700, 4, 16], ['#3a271a', 520, 2, 9], ['#5c4028', 420, 1, 3]], 0.4),
  taro: () => grain(11, '#f2a212', [['#f8b22a', 220, 14, 44], ['#e28c08', 160, 10, 34], ['#7a3f08', 220, 1, 3], ['#fbca50', 200, 2, 6]], 0.45),
  pate: () => grain(12, '#e4dcd0', [['#dbd1c3', 160, 20, 60], ['#ece6dc', 160, 20, 50], ['#a99a88', 90, 1, 2]], 0.35),
  kondre: () => grain(13, '#94591c', [['#b67a2c', 600, 5, 20], ['#6d3c10', 420, 3, 12], ['#c99040', 300, 1, 4]], 0.4),
  tomate: () => grain(14, '#b22c0c', [['#d4481a', 700, 4, 16], ['#7d1a06', 420, 3, 12], ['#ef8a3a', 260, 3, 10], ['#f1b15a', 220, 1, 3]], 0.4),
  soupe: () => grain(15, '#b1501c', [['#d9742c', 340, 8, 34], ['#8a300c', 420, 2, 8], ['#f2a04c', 380, 3, 13], ['#3c2408', 420, 1, 3]], 0.4),
  verte: () => grain(16, '#7fa02c', [['#5d8018', 700, 2, 6], ['#a8c454', 700, 2, 6], ['#d8e08c', 200, 1, 3]]),
  piment: () => grain(17, '#dc8a1c', [['#c05a0e', 700, 2, 6], ['#f0b04a', 700, 2, 6], ['#fbe0a0', 200, 1, 3]]),
  riz: () => grain(18, '#eeeade', [['#ffffff', 1500, 2, 4, 14], ['#d4ccb8', 800, 1, 3, 12]]),
  manioc: () => grain(19, '#e2c983', [['#f7e8b4', 2400, 3, 6], ['#b8964a', 900, 2, 4]]),
}
type Sauce = keyof typeof TX

class Dressage {
  g = new THREE.Group()
  r: () => number
  constructor(graine: number) { this.r = hasard(graine) }

  assiette(c: Contour, profil = PLAT, m: THREE.Material = porcelaine) { this.g.add(vaisselle(c, profil, m)); return this }

  /** Pose des modèles à des endroits précis. */
  poser(m: Modele | Modele[], poses: Pose[]) {
    const liste = (Array.isArray(m[0]?.[0]) ? m : [m]) as Modele[]
    const lots: THREE.Matrix4[][] = liste.map(() => [])
    poses.forEach(([x, y, z, ry = 0, s = 1, rx = 0, rz = 0], i) => lots[i % liste.length].push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s))))
    liste.forEach((mod, k) => mod.forEach(([geo, ma]) => {
      if (!lots[k].length) return
      const im = new THREE.InstancedMesh(geo, ma, lots[k].length)
      lots[k].forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = im.receiveShadow = true; this.g.add(im)
    }))
    return this
  }

  /** Répartit n morceaux dans une zone, avec un désordre naturel. */
  semer(m: Modele | Modele[], n: number, z: Zone, o: { y?: number; bosse?: number; s?: number; penche?: number; dy?: number } = {}) {
    const poses: Pose[] = []
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + this.r() * 0.6, q = n === 1 ? 0 : Math.sqrt((i + 0.5) / n), k = o.penche ?? 0.35
      poses.push([(z.x ?? 0) + Math.cos(a) * q * z.rx, (o.y ?? 0.4) + (o.bosse ?? 0) * (1 - q * q) + this.r() * (o.dy ?? 0.05), (z.z ?? 0) + Math.sin(a) * q * (z.rz ?? z.rx), this.r() * 6.28, (o.s ?? 1) * (0.88 + this.r() * 0.26), (this.r() - 0.5) * k * 2, (this.r() - 0.5) * k * 2])
    }
    return this.poser(m, poses)
  }

  sauce(nom: Sauce, c: Contour, o: { x?: number; z?: number; y: number; relief?: number; dome?: number; mat?: boolean; bosse?: number }) {
    const t = TX[nom]()
    const me = nappe(c, { y: o.y, relief: o.relief ?? 0.06, dome: o.dome, graine: this.r() * 9 }, mat({ ...t, bumpScale: o.bosse ?? 5, roughness: o.mat ? 0.6 : 0.3, clearcoat: o.mat ? 0.2 : 0.85, clearcoatRoughness: 0.22 }))
    me.position.set(o.x ?? 0, 0, o.z ?? 0); this.g.add(me); return this
  }

  /** Feuilles hachées : la nappe, plus des filaments qui dépassent. */
  feuilles(nom: Sauce, c: Contour, o: { x?: number; z?: number; y: number; dome?: number; teintes: string[]; n?: number; miettes?: boolean }) {
    this.sauce(nom, c, { ...o, relief: 0.17, bosse: 7 })
    const teintes = o.teintes.map(t => new THREE.Color(t)), n = o.n ?? 900
    ;(o.miettes ? [A.miette, A.brin[0], A.brin[1]] as Modele[] : A.brin).forEach(([[geo, ma]], k) => {
      const im = new THREE.InstancedMesh(geo, ma, n / 3), mm = new THREE.Matrix4()
      for (let i = 0; i < n / 3; i++) {
        const a = this.r() * 6.283, q = Math.sqrt(this.r()) * 0.95, [bx, bz] = bord(c, a), x = bx * q, z = bz * q
        const y = o.y + (o.dome ?? 0) * Math.pow(1 - q * q, 0.62) + 0.045 + this.r() * 0.05 - (q > 0.9 ? 0.05 : 0)
        mm.compose(new THREE.Vector3(x + (o.x ?? 0), y, z + (o.z ?? 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler((this.r() - 0.5) * 1.1, this.r() * 6.28, (this.r() - 0.5) * 0.7)), new THREE.Vector3(1, 1, 1).multiplyScalar((o.miettes ? 0.5 : 0.7) + this.r() * 0.8))
        im.setMatrixAt(i, mm); im.setColorAt(i, teintes[Math.floor(this.r() * teintes.length + k) % teintes.length])
      }
      im.castShadow = im.receiveShadow = true; this.g.add(im)
    })
    return this
  }

  /** Dôme de riz ou de semoule de manioc, avec ses grains. */
  tas(quoi: 'riz' | 'manioc', x: number, z: number, rx: number, rz = rx, h = 0.55, y = 0.1) {
    const c = { rx, rz, n: 2.2 }, n = Math.round(1500 * rx * rz)
    this.sauce(quoi, c, { x, z, y, dome: h, relief: 0.05, mat: true })
    const [[geo, ma]] = quoi === 'riz' ? A.grainRiz : A.grainManioc, im = new THREE.InstancedMesh(geo, ma, n), mm = new THREE.Matrix4()
    for (let i = 0; i < n; i++) {
      const a = this.r() * 6.283, q = Math.sqrt(this.r()) * 1.02, px = Math.cos(a) * rx * q, pz = Math.sin(a) * rz * q
      const py = y + h * Math.pow(Math.max(0, 1 - q * q), 0.62) + 0.015 + (nuage(px * 5 + 9, pz * 5 + 9) - 0.4) * 0.06
      mm.compose(new THREE.Vector3(x + px, py, z + pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(this.r() * 0.8 - 0.4, this.r() * 6.28, this.r() * 0.9 - 0.45)), new THREE.Vector3(1, 1, 1))
      im.setMatrixAt(i, mm)
    }
    im.castShadow = im.receiveShadow = true; this.g.add(im); return this
  }

  boule(x: number, z: number, s = 1, y = 0.42) { return this.poser(A.boule, [[x, y * s + 0.08, z, 0.7, s]]) }
  /** Éventail de plantains le long d'un arc. */
  eventail(m: Modele[], n: number, r: number, a0: number, a1: number, o: { s?: number; y?: number; sens?: number; x?: number; z?: number } = {}) {
    return this.poser(m, Array.from({ length: n }, (_, i) => { const a = a0 + ((a1 - a0) * i) / (n - 1); return [(o.x ?? 0) + Math.cos(a) * r, (o.y ?? 0.24) + (i % 2) * 0.03, (o.z ?? 0) + Math.sin(a) * r, -a + (o.sens ?? 0) + (this.r() - 0.5) * 0.16, (o.s ?? 1) * (0.94 + this.r() * 0.12), 0.16, 0.05] as Pose }))
  }
  crudites(x: number, z: number, rx: number, rz: number, y: number, n = 1) {
    return this.semer(A.oignon, 11 * n, { x, z, rx, rz }, { y, s: 0.8, penche: 0.4, dy: 0.1 }).semer(A.poivron, 7 * n, { x, z, rx, rz }, { y: y + 0.05, s: 0.8, penche: 0.35, dy: 0.08 })
  }
  salade(poses: Pose[]) { return this.poser(A.salade, poses) }
}

const VERTS_NDOLE = ['#26380f', '#3c5218', '#54682a', '#c9c594', '#1b290b'], VERTS = ['#1e3a0c', '#36611a', '#4d7f22', '#15290a'], VERTS_ERU = ['#1d2407', '#353e0c', '#4a5614', '#11160a'], BRUNS = ['#4a3d12', '#6d5a22', '#8a7434', '#30280c']
const verre = () => mat({ color: '#a4430f', roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.86 })
const inox = () => mat({ color: '#d4d6d8', metalness: 0.85, roughness: 0.3, envMapIntensity: 2.1 })
const d = (g: number) => new Dressage(g)

/** Une recette par plat de la carte. */
const RECETTES: Record<string, () => THREE.Group> = {
  /** assiette vide : panier sans plat */
  vide: () => d(0).assiette(RONDE).g,
  'ndole-royal': () => d(1).assiette(CARREE, CREUX, verre()).feuilles('ndole', { rx: 1.62, rz: 1.62, n: 4 }, { y: 0.36, dome: 0.16, teintes: VERTS_NDOLE, n: 2700, miettes: true })
    .poser(A.crevette, [[-0.1, 0.62, -0.95, 0.4, 1.35], [-0.68, 0.62, -0.62, 2.2, 1.3], [0.16, 0.66, -0.52, 4, 1.3], [-0.98, 0.58, -0.1, 1.2, 1.35], [-0.38, 0.68, 0.04, 3.4, 1.4], [0.62, 0.64, -0.06, 5.2, 1.35], [0.26, 0.67, 0.42, 0.9, 1.35], [-0.58, 0.63, 0.72, 2.6, 1.45], [0.86, 0.58, 0.58, 4.4, 1.35], [0.12, 0.62, 1.02, 1.7, 1.3], [1.06, 0.56, -0.62, 3, 1.25]]).g,
  'ndole-poisson': () => d(2).assiette(CARREE, CREUX).feuilles('ndole', { rx: 1.62, rz: 1.62, n: 4 }, { y: 0.36, dome: 0.16, teintes: VERTS_NDOLE, n: 2700, miettes: true })
    .semer(A.fume, 8, { rx: 1.05 }, { y: 0.58, bosse: 0.08, s: 1.05 }).semer(A.oignon, 5, { rx: 0.9 }, { y: 0.72, s: 0.75 }).g,
  okok: () => d(3).assiette(LONGUE).feuilles('okok', { rx: 1.25, rz: 0.98, n: 2.6 }, { x: -1.05, y: 0.12, dome: 0.34, teintes: BRUNS, n: 1900, miettes: true })
    .poser(A.bobolo, [[1.35, 0.25, -0.48, 0.1, 1.05], [1.4, 0.25, 0.02, -0.06, 1.05], [1.32, 0.25, 0.52, 0.05, 1.05]]).g,
  eru: () => d(4).assiette(RONDE, CREUX).feuilles('eru', { rx: 1.72, rz: 1.72, n: 2 }, { y: 0.34, dome: 0.2, teintes: VERTS_ERU, n: 1500 })
    .semer(A.boeuf, 9, { x: -0.35, z: 0.1, rx: 0.95 }, { y: 0.56, bosse: 0.1 }).poser(A.peau, [[-0.9, 0.55, 0.75, 1, 0.8], [0.1, 0.62, 0.95, 2.4, 0.8]]).boule(0.98, -0.62, 0.92, 0.72).g,
  'legume-plantain': () => d(5).assiette(RONDE).feuilles('legume', { rx: 1.2, rz: 1.28, n: 2.2 }, { x: -0.55, z: -0.1, y: 0.1, dome: 0.32, teintes: VERTS, n: 1200 })
    .semer(A.oignon, 9, { x: -0.55, z: -0.1, rx: 0.75 }, { y: 0.46, s: 0.95, penche: 0.25 }).eventail(A.alocoLong, 7, 1.42, -1.15, 1.35, { s: 0.92 }).g,
  'legume-poisson': () => d(6).assiette(OVALE).feuilles('legume', { rx: 1.35, rz: 0.72, n: 2.2 }, { x: 0.3, z: 0.72, y: 0.1, dome: 0.26, teintes: VERTS, n: 900 })
    .poser(poisson(3.6, 1.05), [[-0.1, 0.12, -0.32, 0.06]]).crudites(-0.1, -0.35, 1.0, 0.32, 0.6).poser(citron(), [[-1.62, 0.32, 0.72, 0, 1, 0.15]]).g,
  'pistache-gombo': () => d(7).assiette(CARREE, CREUX).sauce('gombo', { rx: 1.66, rz: 1.66, n: 4 }, { y: 0.36, relief: 0.1, bosse: 7 })
    .semer(A.gombo, 22, { rx: 1.45 }, { y: 0.45, penche: 0.3, s: 0.95 }).semer(A.boeuf, 7, { x: 0.35, z: 0.3, rx: 0.95 }, { y: 0.5, s: 1.15 }).boule(-0.8, -0.8, 1.0, 0.62).g,
  'pistache-poisson': () => d(8).assiette(RONDE, CREUX).sauce('pistache', { rx: 1.72, rz: 1.72, n: 2 }, { y: 0.36, relief: 0.17, bosse: 6 })
    .semer(A.fume, 8, { rx: 1.05 }, { y: 0.52, s: 1.15 }).poser(A.persil, [[0.2, 0.66, 0.1, 0, 1.3], [-0.6, 0.6, -0.5, 1, 1.1]]).g,
  'arachide-viande': () => d(9).assiette(RONDE).sauce('arachide', { rx: 1.0, rz: 1.35, n: 2.1 }, { x: 0.62, y: 0.13, dome: 0.08 })
    .semer(A.boeuf, 9, { x: 0.62, z: 0.05, rx: 0.66, rz: 0.98 }, { y: 0.32, s: 1.1 }).tas('riz', -0.82, -0.05, 0.98, 1.22, 0.62).poser(A.persil, [[-0.85, 0.74, -0.1, 0, 1.5], [-0.6, 0.68, 0.3, 2, 1.2]]).g,
  'arachide-poisson': () => d(10).assiette(RONDE).sauce('arachide', { rx: 1.0, rz: 1.35, n: 2.1 }, { x: 0.62, y: 0.13, dome: 0.08 })
    .semer(A.fume, 7, { x: 0.62, z: 0.05, rx: 0.62, rz: 0.95 }, { y: 0.3, s: 1.2 }).tas('riz', -0.82, -0.05, 0.98, 1.22, 0.62).poser(A.persil, [[-0.85, 0.74, -0.1, 0, 1.5]]).g,
  bongo: () => d(11).assiette(RONDE, CREUX).sauce('bongo', { rx: 1.72, rz: 1.72, n: 2 }, { y: 0.34, relief: 0.05, bosse: 3 })
    .poser(A.darne, [[-0.55, 0.46, -0.42, 0.5, 1.45, 0.1], [0.42, 0.48, 0.1, 2.5, 1.45, -0.08], [-0.5, 0.45, 0.72, 4, 1.3, 0.1]])
    .poser(A.plantain, [[0.95, 0.44, -0.85, 0.7, 1.0], [1.12, 0.44, -0.45, 0.85, 0.95]]).poser(A.piment, [[0.2, 0.62, 0.98, 0.6, 0.72]]).g,
  maquereau: () => d(12).assiette(LONGUE).poser(poisson(3.0, 0.72, { clair: '#c2a870', fonce: '#1f2a26', graine: 9 }), [[-0.45, 0.1, -0.62, 0.05], [-0.35, 0.1, 0.02, 0.05]])
    .poser(A.bobolo, [[-0.9, 0.25, 0.86, 0.04, 1.0], [0.95, 0.25, 0.82, -0.08, 0.95]]).semer(A.oignon, 9, { x: -0.3, z: -0.3, rx: 1.0, rz: 0.4 }, { y: 0.52, s: 0.8 })
    .sauce('verte', { rx: 0.5, rz: 0.42, n: 2 }, { x: 1.9, z: -0.62, y: 0.12, dome: 0.12 }).sauce('piment', { rx: 0.46, rz: 0.4, n: 2 }, { x: 2.02, z: 0.16, y: 0.12, dome: 0.1 }).g,
  sole: () => d(13).assiette(OVALE).salade([[-1.5, 0.12, 0.95, 0.4, 0.85], [-0.6, 0.12, 1.12, 2, 0.75]]).poser(poisson(4.2, 1.95, { clair: '#c9954e', fonce: '#6a451f', plat: 0.13, graine: 14 }), [[0.05, 0.1, -0.1, 0.05]])
    .crudites(0.2, -0.05, 1.05, 0.5, 0.44).poser(citron(), [[-0.95, 0.5, 0.18, 0, 1, 0.08], [1.3, 0.46, 0.35, 1, 0.95, 0.1]]).g,
  bar: () => d(14).assiette(OVALE, PLAT, inox()).salade([[-1.35, 0.14, 0.92, 0.2, 0.95], [-0.62, 0.14, 1.12, 1.6, 0.9], [-1.0, 0.24, 0.98, 3, 0.7]]).poser(poisson(4.5, 1.12, { clair: '#a98a4c', fonce: '#2b2a1a' }), [[-0.1, 0.12, 0.05, 0.12]])
    .poser(A.alocoLong, [[-2.0, 0.24, -0.62, 1.9, 0.9], [-1.55, 0.25, -0.98, 1.8, 1], [-1.02, 0.25, -1.18, 1.7, 1], [-0.46, 0.25, -1.26, 1.62, 1], [0.1, 0.25, -1.24, 1.55, 1], [0.62, 0.25, -1.12, 1.45, 0.92],
      [2.05, 0.25, 0.5, 0.35, 0.95], [1.82, 0.28, 0.86, 0.2, 1], [1.4, 0.25, 1.12, 0.05, 1.05], [0.78, 0.25, 1.26, -0.08, 1], [0.3, 0.27, 0.98, -0.05, 0.9]])
    .crudites(-0.35, 0.02, 1.2, 0.34, 0.6).poser(citron(), [[-0.75, 0.68, 0.12, 0, 1.15, 0.14], [-0.2, 0.68, -0.38, 1, 0.92, -0.2, 0.1]]).poser(tomate(), [[-0.55, 0.56, 0.9, 0, 1.25, 0.22]]).g,
  tilapia: () => d(15).assiette(RONDE).salade([[-1.35, 0.16, -0.95, 0.4, 1.05], [-0.62, 0.18, -1.38, 1.8, 0.95], [-1.62, 0.16, -0.2, 3, 0.9], [0.0, 0.16, -1.45, 4, 0.8]])
    .poser(poisson(2.75, 1.28, { clair: '#a47a44', fonce: '#2d2418', graine: 21 }), [[-0.35, 0.16, -0.38, 0.22]]).crudites(0.0, -0.45, 0.72, 0.5, 0.78, 2).boule(1.28, -1.02, 0.9, 0.44)
    .eventail(A.aloco, 8, 1.42, 0.05, 2.35, { s: 1.12, sens: 0.35, y: 0.2 }).eventail(A.aloco, 5, 1.2, 0.3, 1.7, { s: 1.05, sens: 0.35, y: 0.3 }).g,
  attieke: () => d(16).assiette(RONDE).tas('manioc', 0.55, -0.55, 1.3, 1.05, 0.55).poser(poisson(2.9, 1.0, { clair: '#b67a32', fonce: '#4a2c12', graine: 33 }), [[-0.3, 0.12, 0.62, -0.12]])
    .poser(tomate(), [[1.32, 0.42, 0.45, 0, 0.92, 0.35], [1.0, 0.36, 0.85, 1, 0.85, 0.2]]).semer(A.oignon, 8, { x: 0.35, z: -0.1, rx: 0.8, rz: 0.4 }, { y: 0.68, s: 0.72 }).poser(A.piment, [[-1.35, 0.3, -0.72, 0.4, 0.75]]).g,
  kondre: () => d(17).assiette(RONDE).sauce('kondre', { rx: 1.42, rz: 1.36, n: 2 }, { y: 0.12, relief: 0.04, dome: 0.05, bosse: 3 })
    .poser(A.plantain, [[0.72, 0.36, -0.72, 0.95, 1.05], [1.02, 0.36, -0.25, 1.15, 1.05], [0.35, 0.4, -0.98, 0.7, 1], [0.78, 0.34, 0.62, 2.4, 1.02], [0.15, 0.36, 0.98, 2.9, 0.95]])
    .semer(A.boeuf, 9, { x: -0.42, z: 0.02, rx: 0.78, rz: 0.88 }, { y: 0.34, bosse: 0.16, s: 1.35 }).poser(A.persil, [[-0.2, 0.68, 0, 0, 1.3]]).g,
  tendons: () => d(18).assiette(RONDE).sauce('kondre', { rx: 1.3, rz: 1.25, n: 2 }, { y: 0.11, relief: 0.03, bosse: 3 }).semer(A.tendon, 17, { rx: 1.0 }, { y: 0.28, bosse: 0.42, s: 1.35 }).semer(A.oignon, 5, { rx: 0.7 }, { y: 0.86, s: 0.72 }).g,
  'porc-tape': () => d(19).assiette(CARREE).semer(A.porc, 24, { rx: 1.2 }, { y: 0.26, bosse: 0.62, s: 1.2 }).semer(A.rondelleOignon, 13, { rx: 1.1 }, { y: 0.5, bosse: 0.55, penche: 0.6, s: 1.1 }).g,
  'porc-aloco': () => d(20).assiette(RONDE).semer(A.porc, 17, { x: -0.6, rx: 0.88, rz: 1.1 }, { y: 0.26, bosse: 0.5, s: 1.15 }).semer(A.rondelleOignon, 9, { x: -0.6, rx: 0.8, rz: 1.0 }, { y: 0.46, bosse: 0.45, penche: 0.6 })
    .eventail(A.aloco, 7, 1.45, -1.25, 1.25, { s: 1.15, y: 0.2 }).eventail(A.aloco, 5, 1.05, -0.8, 0.8, { s: 1.1, y: 0.28 }).g,
  porc: () => d(21).assiette(LONGUE).semer(A.porc, 18, { x: -0.95, rx: 1.05, rz: 0.82 }, { y: 0.26, bosse: 0.46, s: 1.15 }).semer(A.oignon, 9, { x: -0.95, rx: 0.8, rz: 0.6 }, { y: 0.66, s: 0.85 })
    .poser(A.bobolo, [[1.4, 0.25, -0.62, 0.08, 1.02], [1.46, 0.25, -0.12, -0.05, 1.02]]).salade([[1.2, 0.14, 0.78, 0.6, 0.72], [1.95, 0.14, 0.72, 2.4, 0.66]]).poser(tomate(), [[1.5, 0.36, 0.72, 0, 0.9, 0.2]]).g,
  ailes: () => d(22).assiette(RONDE).salade([[1.32, 0.14, -0.7, 0.4, 0.95], [1.5, 0.14, 0.1, 2, 0.85]]).semer(A.aile, 11, { x: -0.3, z: 0.1, rx: 1.05 }, { y: 0.28, bosse: 0.4, s: 1.35, penche: 0.25 }).poser(tomate(), [[1.42, 0.36, -0.35, 0, 1, 0.2]]).semer(A.oignon, 7, { x: -0.3, rx: 0.8 }, { y: 0.78, s: 0.8 }).g,
  'poulet-dg': () => d(23).assiette(OVALE).semer(A.aloco, 22, { rx: 1.75, rz: 1.02 }, { y: 0.24, bosse: 0.18, s: 1.05, penche: 0.45 }).semer(A.volaille, 11, { rx: 1.35, rz: 0.75 }, { y: 0.42, bosse: 0.24, s: 1.3 }).poser(A.pilon, [[-0.5, 0.75, 0.15, 0.4, 1.2, 0, 0.1], [0.62, 0.72, -0.12, 2.7, 1.2, 0, 0.1]])
    .semer(A.carotte, 13, { rx: 1.6, rz: 0.95 }, { y: 0.5, bosse: 0.2, penche: 0.6 }).semer(A.haricotVert, 14, { rx: 1.55, rz: 0.9 }, { y: 0.52, bosse: 0.2, penche: 0.5 }).semer(A.poivron, 13, { rx: 1.5, rz: 0.85 }, { y: 0.56, bosse: 0.24, s: 0.85, penche: 0.5 }).g,
  poulet: () => d(24).assiette(OVALE, PLAT, inox()).salade([[-1.85, 0.14, 0.5, 0.4, 0.85], [-1.5, 0.14, 1.0, 2, 0.8], [1.9, 0.14, -0.55, 1, 0.8]]).poser(A.carcasse, [[-0.1, 0.58, -0.1, 0.1, 1.15]])
    .poser(A.pilon, [[1.0, 0.5, 0.48, -0.35, 1.7, 0, 0.12], [1.0, 0.5, -0.62, 0.35, 1.7, 0, 0.12]]).poser(A.aile, [[-0.35, 0.55, 0.92, 2.6, 1.35], [-0.35, 0.55, -1.02, 0.6, 1.35]]).poser(citron(), [[-1.7, 0.42, -0.35, 0, 1, 0.3], [1.75, 0.36, 0.85, 1, 0.95, 0.15]]).g,
  corntchap: () => d(25).assiette(RONDE, CREUX).sauce('tomate', { rx: 1.7, rz: 1.7, n: 2 }, { y: 0.32, relief: 0.08 }).semer(A.mais, 330, { rx: 1.55 }, { y: 0.4, bosse: 0.12, penche: 1.5, s: 1.25, dy: 0.06 }).semer(A.haricot, 130, { rx: 1.5 }, { y: 0.42, bosse: 0.13, penche: 1, s: 1.15, dy: 0.08 }).semer(A.boeuf, 8, { rx: 1.0 }, { y: 0.54, bosse: 0.12, s: 1.15 }).g,
  brochettes: () => brochettes(d(26).assiette(LONGUE).salade([[-2.05, 0.14, 0.7, 0.5, 0.7], [2.1, 0.14, -0.72, 2, 0.66]]), [-0.66, -0.02, 0.62], 0).semer(A.oignon, 8, { rx: 1.4, rz: 0.55 }, { y: 0.52, s: 0.75 }).g,
  'brochettes-frites': () => brochettes(d(27).assiette(OVALE), [-0.95, -0.45, 0.05], -0.2).semer(A.frite, 42, { x: 0.35, z: 0.92, rx: 1.35, rz: 0.5 }, { y: 0.2, bosse: 0.34, penche: 0.3 }).salade([[-1.75, 0.14, 0.72, 1, 0.75]]).poser(tomate(), [[-1.72, 0.36, 0.7, 0, 0.92, 0.2]]).g,
  soya: () => d(28).assiette(LONGUE).semer(A.soya, 24, { x: -0.25, rx: 1.75, rz: 0.82 }, { y: 0.2, bosse: 0.36, s: 1.15 }).semer(A.oignon, 11, { x: -0.25, rx: 1.3, rz: 0.55 }, { y: 0.6, s: 0.85 }).poser(tomate(), [[2.02, 0.3, 0.55, 0, 0.95, 0.12], [2.08, 0.27, -0.12, 1, 0.9, 0.1]]).sauce('piment', { rx: 0.36, rz: 0.32, n: 2 }, { x: 2.05, z: -0.82, y: 0.12, dome: 0.1 }).g,
  'soya-aloco': () => d(29).assiette(RONDE).semer(A.soya, 18, { x: -0.62, rx: 0.92, rz: 1.12 }, { y: 0.2, bosse: 0.36, s: 1.1 }).semer(A.oignon, 9, { x: -0.62, rx: 0.7, rz: 0.85 }, { y: 0.56, s: 0.85 }).eventail(A.alocoLong, 7, 1.32, -1.15, 1.15, { s: 0.98 }).poser(tomate(), [[0.4, 0.24, 1.25, 0, 0.9, 0.1]]).g,
  'taro-royal': () => taro(d(30)).poser(A.effiloche, [[-0.55, 0.72, -1.3, 0.3, 1.3], [-0.05, 0.78, -1.42, -0.2, 1.2], [-1.45, 0.68, 0.1, 1.9, 1.2], [-0.35, 0.68, 1.45, 0.1, 1.15], [0.35, 0.66, 1.5, -0.25, 1.1]])
    .poser(A.boeuf, [[0.35, 0.74, -1.3, 0.6, 1.4], [-1.32, 0.66, 0.72, 1, 1.45], [-0.95, 0.66, 1.15, 2, 1.35], [-1.25, 0.7, -0.65, 0.4, 1.3]]).poser(A.peau, [[0.85, 0.7, -1.18, 0.8, 1.05], [1.45, 0.66, 0.25, 1.7, 1.05], [-1.0, 0.72, -1.05, 2.3, 1]])
    .poser(A.tripe, [[1.32, 0.68, -0.62, 0.6, 1.35], [1.12, 0.66, 1.02, 2.4, 1.35]]).poser(A.piment, [[0.02, 0.86, -0.02, 0.5, 1.05]]).g,
  taro: () => taro(d(31)).poser(A.boeuf, [[-0.9, 0.7, -1.05, 0.6, 1.45], [-0.4, 0.74, -1.32, 1.6, 1.4], [0.25, 0.74, -1.35, 2.2, 1.45], [0.85, 0.7, -1.1, 0.2, 1.4]]).poser(A.piment, [[0.02, 0.86, 0.1, 0.5, 1.05]]).g,
  'pepe-soupe': () => d(32).assiette(RONDE, CREUX).sauce('soupe', { rx: 1.74, rz: 1.74, n: 2 }, { y: 0.36, relief: 0.015, bosse: 1.5 }).poser(A.darne, [[-0.5, 0.42, -0.35, 0.4, 1.4, 0.12], [0.58, 0.42, 0.12, 2.6, 1.4, -0.1], [-0.35, 0.41, 0.82, 4.2, 1.2, 0.1]])
    .poser(A.piment, [[0.75, 0.52, -0.92, 0.9, 0.85]]).poser(A.persil, [[0.05, 0.62, 0.05, 0, 1.4], [-0.9, 0.44, 0.35, 2, 1.1], [0.95, 0.44, 0.75, 4, 1.1]]).g,
  beignets: () => d(33).assiette(RONDE).sauce('tomate', { rx: 0.95, rz: 1.3, n: 2 }, { x: 0.78, y: 0.12, relief: 0.05 }).semer(A.haricot, 240, { x: 0.78, rx: 0.86, rz: 1.2 }, { y: 0.17, bosse: 0.24, penche: 1, s: 1.3, dy: 0.08 })
    .poser(A.beignet, [[-0.55, 0.38, -0.95, 0, 1.12], [-1.2, 0.38, -0.55, 1, 1.15], [-0.6, 0.38, -0.25, 2, 1.1], [-1.35, 0.38, 0.15, 3, 1.12], [-0.72, 0.38, 0.46, 4, 1.15], [-1.12, 0.38, 0.85, 5, 1.05], [-0.42, 0.38, 1.08, 6, 1.08], [-0.9, 0.86, -0.35, 1, 1.05], [-0.95, 0.86, 0.32, 2, 1.08]]).g,
  'riz-viande': () => d(34).assiette(RONDE).sauce('tomate', { rx: 1.0, rz: 1.35, n: 2.1 }, { x: 0.62, y: 0.13, dome: 0.08 }).semer(A.boeuf, 9, { x: 0.62, rx: 0.66, rz: 0.98 }, { y: 0.32, s: 1.1 }).tas('riz', -0.82, -0.05, 0.98, 1.22, 0.62).poser(A.persil, [[-0.85, 0.74, -0.1, 0, 1.5], [0.65, 0.5, 0.1, 2, 1.2]]).g,
  'riz-poisson': () => d(35).assiette(RONDE).sauce('tomate', { rx: 1.45, rz: 0.86, n: 2.1 }, { z: 0.72, y: 0.13, dome: 0.05 }).tas('riz', 0.05, -0.85, 1.45, 0.82, 0.55).poser(poisson(2.8, 0.92, { clair: '#b87a38', fonce: '#4a2a12', graine: 41 }), [[-0.12, 0.16, 0.68, -0.05]]).semer(A.oignon, 7, { z: 0.65, rx: 0.8, rz: 0.3 }, { y: 0.6, s: 0.72 }).g,
}

function taro(p: Dressage) {
  return p.assiette({ rx: 2.2, rz: 2.2, n: 2, feston: 34 }, CREUX).sauce('pate', { rx: 1.74, rz: 1.74, n: 2 }, { y: 0.36, relief: 0.05, dome: 0.22, mat: true, bosse: 2 }).sauce('taro', { rx: 1.12, rz: 1.02, n: 2.2 }, { y: 0.54, relief: 0.035, dome: 0.1, bosse: 1.5 })
}
function brochettes(p: Dressage, zs: number[], ry: number) {
  const bois: Modele = [[new THREE.CylinderGeometry(0.024, 0.024, 4.3, 8).rotateZ(Math.PI / 2), mat({ color: '#c9a063', roughness: 0.7 })]]
  zs.forEach(z => {
    const poses: Pose[] = [], pv: Pose[] = [], on: Pose[] = []
    for (let i = 0; i < 9; i++) { const x = -1.45 + i * 0.38, zz = z - x * Math.tan(ry) * 1; if (i % 3 === 2) (i % 2 ? pv : on).push([x, 0.36, zz, ry + 1.57, i % 2 ? 0.6 : 0.85, 0.7]); else poses.push([x, 0.34, zz, ry + p.r() * 0.4, 1.02, p.r()]) }
    p.poser(bois, [[0.25, 0.35, z - 0.25 * Math.tan(ry), ry]]).poser(A.boeuf, poses).poser(A.poivron, pv).poser(A.rondelleOignon, on)
  })
  return p
}

const faits = new Map<string, THREE.Group>()
/** Dresse un plat (une seule fois, puis gardé en mémoire). */
export function dresser(cle: string) {
  let g = faits.get(cle)
  if (!g) { g = (RECETTES[cle] ?? RECETTES['ndole-royal'])(); faits.set(cle, g) }
  return g
}
