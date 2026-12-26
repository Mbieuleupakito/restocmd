// Petite boîte à outils 3D : hasard répétable, bruit, textures peintes, vaisselle.
import * as THREE from 'three'

/** Générateur pseudo-aléatoire : un plat est identique à chaque visite. */
export function hasard(graine: number) {
  let s = graine >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const h2 = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
function valeur(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b
}
/** Bruit doux entre 0 et 1. */
export const nuage = (x: number, y: number) => valeur(x, y) * 0.53 + valeur(x * 2.1 + 5, y * 2.1) * 0.3 + valeur(x * 4.3, y * 4.3 + 9) * 0.17

export const mat = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o)
export const melange = (a: THREE.ColorRepresentation, b: THREE.ColorRepresentation, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(t, 0, 1))

/** Déforme une forme trop parfaite. */
export function cabosser(geo: THREE.BufferGeometry, force: number, freq = 1, d = 0) {
  const p = geo.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const k = 1 + (nuage(v.x * freq + d + 20, v.y * freq + v.z * freq * 0.7 + 20) + nuage(v.z * freq + 40, v.y * freq + d + 40) - 1) * force
    p.setXYZ(i, v.x * k, v.y * k, v.z * k)
  }
  geo.computeVertexNormals()
  return geo
}

export function teinter(geo: THREE.BufferGeometry, f: (v: THREE.Vector3) => THREE.Color) {
  const p = geo.attributes.position as THREE.BufferAttribute, c = new Float32Array(p.count * 3), v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) { const k = f(v.fromBufferAttribute(p, i)); c.set([k.r, k.g, k.b], i * 3) }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3))
  return geo
}

export function peindre(l: number, h: number, f: (g: CanvasRenderingContext2D) => void, couleur = true) {
  const c = document.createElement('canvas'); c.width = l; c.height = h
  f(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8
  if (couleur) t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Texture de sauce : un fond et des couches de grains ou de filaments. Renvoie couleur + relief. */
export function grain(graine: number, fond: string, couches: [couleur: string, n: number, min: number, max: number, filament?: number][], force = 1) {
  const T = 768
  const dessiner = (relief: boolean) => (g: CanvasRenderingContext2D) => {
    const r = hasard(graine)
    g.fillStyle = relief ? '#555' : fond; g.fillRect(0, 0, T, T); g.lineCap = 'round'
    couches.forEach(([c, n, min, max, fil]) => {
      for (let i = 0; i < n; i++) {
        const x = r() * T, y = r() * T, t = min + r() * (max - min), a = r() * 6.28, k = 90 + r() * 150
        g.globalAlpha = (0.45 + r() * 0.55) * force
        g.fillStyle = g.strokeStyle = relief ? `rgb(${k},${k},${k})` : c
        if (fil) {
          g.lineWidth = t; g.beginPath(); g.moveTo(x, y)
          g.quadraticCurveTo(x + Math.cos(a) * fil * 0.6, y + Math.sin(a) * fil * 0.6, x + Math.cos(a + 0.7) * fil, y + Math.sin(a + 0.7) * fil); g.stroke()
        } else { g.beginPath(); g.ellipse(x, y, t, t * (0.6 + r() * 0.4), a, 0, 7); g.fill() }
      }
    })
    g.globalAlpha = 1
  }
  const map = peindre(T, T, dessiner(false)), bumpMap = peindre(T, T, dessiner(true), false)
  for (const t of [map, bumpMap]) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return { map, bumpMap }
}

export type Contour = { rx: number; rz: number; n: number; feston?: number }
/** Point d'une « superellipse » : n = 2 donne un cercle, n = 5 un carré aux coins ronds. */
export function bord(c: Contour, a: number) {
  const x = Math.cos(a), z = Math.sin(a), k = Math.pow(Math.pow(Math.abs(x), c.n) + Math.pow(Math.abs(z), c.n), -1 / c.n) * (1 + (c.feston ? 0.014 * Math.cos(a * c.feston) : 0))
  return [x * k * c.rx, z * k * c.rz]
}

/** Vaisselle : profil [échelle, hauteur] tourné autour d'un contour quelconque. */
export function vaisselle(c: Contour, profil: number[][], m: THREE.Material) {
  const courbe = new THREE.CatmullRomCurve3(profil.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'catmullrom', 0.4).getSpacedPoints(70)
  const A = 160, pos: number[] = [], idx: number[] = []
  courbe.forEach((q, j) => {
    for (let i = 0; i <= A; i++) {
      const [x, z] = bord({ ...c, n: 2 + (c.n - 2) * Math.min(1, q.x * 1.3), feston: q.x > 0.86 ? c.feston : 0 }, (i / A) * Math.PI * 2)
      pos.push(x * q.x, q.y, z * q.x)
      if (j && i) { const a = j * (A + 1) + i, b = a - A - 1; idx.push(b - 1, b, a - 1, b, a, a - 1) }
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  const me = new THREE.Mesh(g, m); me.castShadow = me.receiveShadow = true
  return me
}

/** Nappe de sauce, ou tas : surface bosselée dans un contour. */
export function nappe(c: Contour, o: { y: number; relief: number; freq?: number; dome?: number; graine?: number; uv?: number }, m: THREE.Material) {
  const R = 46, A = 120, pos: number[] = [], uv: number[] = [], idx: number[] = [], d = o.graine ?? 1, f = o.freq ?? 5
  for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) {
    const s = j / R, [bx, bz] = bord(c, (i / A) * Math.PI * 2), ond = 1 + (nuage(Math.cos((i / A) * 6.283) * 2 + d, Math.sin((i / A) * 6.283) * 2 + d) - 0.5) * 0.12 * s
    const x = bx * s * ond, z = bz * s * ond, fin = Math.sqrt(Math.max(0, 1 - Math.pow(s, 6)))
    pos.push(x, o.y + ((nuage(x * f + d * 7 + 50, z * f + 50) - 0.35) * o.relief + (o.dome ?? 0) * Math.pow(Math.max(0, 1 - s * s), 0.62)) * fin - (1 - fin) * 0.05, z)
    uv.push(x * (o.uv ?? 0.42), z * (o.uv ?? 0.42))
    if (j && i) { const a = j * (A + 1) + i, b = a - A - 1; idx.push(b - 1, b, a - 1, b, a, a - 1) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals()
  const me = new THREE.Mesh(g, m); me.castShadow = me.receiveShadow = true
  return me
}
