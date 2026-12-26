// Les aliments, modélisés en code d'après les photos des plats du restaurant. Aucun fichier 3D à télécharger.
import * as THREE from 'three'
import { cabosser, hasard, mat, melange, nuage, peindre, teinter } from './outils'

/** Un modèle = une ou plusieurs pièces (forme + matière), posées ensemble. */
export type Modele = [THREE.BufferGeometry, THREE.Material][]
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const tube = (pts: THREE.Vector3[], n: number, r: number, c = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, c)
const tour = (pts: number[][], n = 28, c = 32) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(n), c)
const verni = (o: THREE.MeshPhysicalMaterialParameters = {}) => mat({ vertexColors: true, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3, ...o })

/** Fibres de viande et peau grillée : un relief commun à toutes les bouchées. */
const fibres = peindre(256, 256, g => {
  const r = hasard(77); g.fillStyle = '#777'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 900; i++) { const k = 60 + r() * 150, x = r() * 256, y = r() * 256; g.strokeStyle = `rgba(${k},${k},${k},.5)`; g.lineWidth = 0.8 + r() * 2.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y + r() * 8 - 4, x + 26 + r() * 20, y + r() * 12 - 6); g.stroke() }
}, false)
const viande = (o: THREE.MeshPhysicalMaterialParameters = {}) => verni({ bumpMap: fibres, bumpScale: 2.2, ...o })
function bouchee(l: number, h: number, p: number, d: number, clair: string, fonce: string, force = 0.42) {
  const g = new THREE.BoxGeometry(l, h, p, 20, 12, 16), q = g.attributes.position as THREE.BufferAttribute, r = hasard(d + 3), biais = [r() - 0.5, r() - 0.5, r() - 0.5]
  for (let i = 0; i < q.count; i++) {
    const v = V(q.getX(i), q.getY(i), q.getZ(i)), s = v.clone().normalize().multiply(V(l * 0.62, h * 0.66, p * 0.62))
    v.lerp(s, 0.72); v.x += v.z * biais[0] * 0.9; v.z *= 1 + (v.x / l) * biais[1] * 1.2; v.y *= 1 + (v.x / l) * biais[2]; q.setXYZ(i, v.x, v.y, v.z)
  }
  cabosser(g, force, 1.9 / l, d); cabosser(g, 0.1, 7 / l, d + 2)
  return teinter(g, v => melange(clair, fonce, nuage(v.x * 9 + d + 9, v.z * 16 + v.y * 12 + 9) * 1.9 - 0.45))
}

const chair = peindre(512, 512, g => {
  const r = hasard(12); g.fillStyle = '#d9bd92'; g.fillRect(0, 0, 512, 512); g.translate(256, 256)
  for (let i = 1; i < 15; i++) for (const c of [-1, 1]) { g.strokeStyle = i % 2 ? 'rgba(122,84,46,.55)' : 'rgba(255,242,214,.6)'; g.lineWidth = 2 + r() * 4; g.beginPath(); g.ellipse(c * (24 + i * 7), 20 - i * 3, i * 13, i * 15, c * 0.3, 0, 7); g.stroke() }
  for (let i = 0; i < 260; i++) { const a = r() * 6.28, q = 110 + r() * 130; g.fillStyle = `rgba(70,36,14,${r() * 0.3})`; g.beginPath(); g.ellipse(Math.cos(a) * q, Math.sin(a) * q, 6 + r() * 20, 3 + r() * 9, a, 0, 7); g.fill() }
  g.strokeStyle = 'rgba(66,34,16,.8)'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, -230); g.lineTo(0, 60); g.stroke()
})
chair.offset.set(0.5, 0.5); chair.repeat.set(1, 1)

const MODELES = {
  /* ---- Viandes ---- */
  boeuf: [0, 5, 11].map(d => [[bouchee(0.42, 0.26, 0.34, d, '#8f5630', '#361708'), viande({ roughness: 0.46, clearcoat: 0.5 })]] as Modele),
  soya: [0, 5, 11].map(d => [[bouchee(0.52, 0.11, 0.34, d, '#8a4420', '#2b120a', 0.4), viande({ roughness: 0.5 })]] as Modele),
  porc: [0, 5, 11].map(d => [[bouchee(0.44, 0.3, 0.38, d, '#c56a34', '#7a2a0e'), viande({ roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.14 })]] as Modele),
  tendon: [0, 5, 11].map(d => [[bouchee(0.46, 0.24, 0.3, d, '#d8a060', '#8a4a1c', 0.38), viande({ roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 })]] as Modele),
  volaille: [0, 5, 11].map(d => [[bouchee(0.5, 0.32, 0.38, d, '#d98f3e', '#8c4312'), viande({ roughness: 0.34, clearcoat: 0.8 })]] as Modele),
  effiloche: [0, 5, 11].map(d => [[bouchee(0.7, 0.16, 0.3, d, '#d9b78c', '#7c5536', 0.55), viande({ roughness: 0.6, clearcoat: 0.25 })]] as Modele),
  fume: [0, 5, 11].map(d => [[bouchee(0.5, 0.2, 0.36, d, '#a87234', '#2c190d', 0.4), viande({ roughness: 0.48, clearcoat: 0.4 })]] as Modele),
  peau: [[(() => {
    const g = new THREE.PlaneGeometry(0.72, 0.5, 24, 14).rotateX(-Math.PI / 2), p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setXYZ(i, x * (1 - z * z), 0.16 - x * x * 1.05 + Math.sin(z * 9) * 0.03, z + Math.sin(x * 5) * 0.05) }
    g.computeVertexNormals()
    return teinter(g, v => melange('#a9602f', '#642a12', nuage(v.x * 6, v.z * 6)))
  })(), verni({ roughness: 0.22, clearcoat: 1, side: THREE.DoubleSide })]] as Modele,
  tripe: (() => {
    const g = new THREE.TorusGeometry(0.24, 0.075, 22, 70, Math.PI * 1.75).rotateX(Math.PI / 2).scale(1, 1.9, 0.82), p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), k = 1 + 0.05 * Math.abs(Math.sin(a * 26) * Math.sin(y * 60)); p.setXYZ(i, p.getX(i) * k, y + 0.03 * Math.sin(a * 3), p.getZ(i) * k)
    }
    g.computeVertexNormals()
    return [[teinter(g, v => melange('#cdbb9a', '#3f3a30', (Math.hypot(v.x, v.z / 0.82) - 0.21) * 16)), verni({ roughness: 0.55, clearcoat: 0.3 })]] as Modele
  })(),
  aile: (() => {
    const g = cabosser(tour([[0, -0.36], [0.1, -0.34], [0.155, -0.2], [0.15, 0], [0.1, 0.2], [0.085, 0.3], [0.1, 0.37], [0, 0.4]]), 0.2, 5).rotateZ(Math.PI / 2)
    const h = cabosser(tour([[0, -0.32], [0.08, -0.3], [0.115, -0.1], [0.1, 0.1], [0.05, 0.3], [0, 0.34]]), 0.2, 5, 3).rotateZ(Math.PI / 2).rotateY(1.05).translate(-0.4, 0, 0.24)
    const c = (v: THREE.Vector3) => melange('#d5812b', '#5b210a', nuage(v.x * 7 + 3, v.z * 9 + 3) * 1.7 - 0.4), m = verni({ roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.15 })
    return [[teinter(g, c), m], [teinter(h, c), m]] as Modele
  })(),
  pilon: (() => {
    const g = cabosser(tour([[0, -0.42], [0.18, -0.38], [0.29, -0.2], [0.26, 0.04], [0.13, 0.3], [0.08, 0.42], [0, 0.44]]), 0.13, 4).rotateZ(-Math.PI / 2)
    return [[teinter(g, v => melange('#d88a35', '#6d2a0c', nuage(v.x * 6 + 7, v.z * 8 + 3) * 1.6 - 0.35)), verni({ roughness: 0.26, clearcoat: 1 })],
      [tour([[0.05, 0], [0.045, 0.2], [0.08, 0.27], [0.06, 0.33], [0, 0.34]], 14, 14).rotateZ(-Math.PI / 2).translate(0.38, 0, 0), mat({ color: '#f1e2c6', roughness: 0.5 })]] as Modele
  })(),
  carcasse: [[teinter(cabosser(new THREE.SphereGeometry(0.8, 60, 44).scale(1.15, 0.72, 0.86), 0.12, 2.2), v => melange('#dd9238', '#7a310d', nuage(v.x * 3 + 7, v.z * 3 + v.y * 2 + 3) * 1.7 - 0.45)), verni({ roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.16 })]] as Modele,

  /* ---- Mer ---- */
  crevette: (() => {
    const F = Math.PI * 1.42, g = new THREE.TorusGeometry(0.17, 0.066, 16, 56, F), p = g.attributes.position as THREE.BufferAttribute
    const ang = (x: number, y: number) => { const a = Math.atan2(y, x); return a < 0 ? a + Math.PI * 2 : a }
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), a = ang(x, y), t = a / F, cx = Math.cos(a) * 0.17, cy = Math.sin(a) * 0.17, k = (1.15 - 0.72 * t) * (1 + 0.08 * Math.abs(Math.sin(t * 20)))
      p.setXYZ(i, cx + (x - cx) * k, cy + (y - cy) * k, p.getZ(i) * k)
    }
    g.computeVertexNormals(); teinter(g, v => melange('#ffe0c4', '#f2824a', 0.35 + 0.45 * Math.sin(ang(v.x, v.y) * 6)))
    const q = new THREE.ConeGeometry(0.055, 0.12, 10).scale(1, 1, 0.35).rotateZ(1.9 + 1.2).translate(Math.cos(F) * 0.17 + 0.035, Math.sin(F) * 0.17 + 0.035, 0)
    const m = verni({ roughness: 0.34 }), l = [g, teinter(new THREE.SphereGeometry(0.075, 16, 12).translate(0.17, 0, 0), () => new THREE.Color('#f9b48a')), teinter(q, () => new THREE.Color('#ea6a33'))]
    return l.map(x => [x.rotateX(-Math.PI / 2), m]) as Modele
  })(),
  darne: (() => {
    const s = new THREE.Shape()
    s.moveTo(0, 0.4); s.bezierCurveTo(0.3, 0.42, 0.46, 0.18, 0.4, -0.09); s.bezierCurveTo(0.35, -0.3, 0.18, -0.46, 0.08, -0.43)
    s.quadraticCurveTo(0.05, -0.2, 0, -0.15); s.quadraticCurveTo(-0.05, -0.2, -0.08, -0.43)
    s.bezierCurveTo(-0.18, -0.46, -0.35, -0.3, -0.4, -0.09); s.bezierCurveTo(-0.46, 0.18, -0.3, 0.42, 0, 0.4)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.035, bevelSegments: 4, curveSegments: 24 }).center().rotateX(-Math.PI / 2)
    return [[g, [mat({ map: chair, bumpMap: chair, bumpScale: 2, roughness: 0.42, clearcoat: 0.6 }), mat({ color: '#2b2620', roughness: 0.3, clearcoat: 0.8 })] as unknown as THREE.Material],
      [new THREE.CylinderGeometry(0.045, 0.045, 0.27, 14), mat({ color: '#fff1d6', roughness: 0.45 })]] as Modele
  })(),

  /* ---- Accompagnements ---- */
  /** plantain frit en longues tranches (plat de poisson braisé) */
  alocoLong: [0, 4].map(d => {
    const g = cabosser(new THREE.BoxGeometry(0.92, 0.13, 0.36, 30, 5, 14), 0.1, 2, d), p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), b = Math.sqrt(Math.max(0.05, 1 - Math.pow(Math.abs(x) / 0.49, 3.2))); p.setXYZ(i, x, p.getY(i) * (0.6 + 0.4 * b) - x * x * 0.12, p.getZ(i) * b + x * x * 0.24) }
    g.computeVertexNormals()
    return [[teinter(g, v => {
      const z = v.z - v.x * v.x * 0.24, graine = Math.exp(-Math.pow(z / 0.045, 2)) * (0.45 + 0.55 * nuage(v.x * 14 + d, 3)), bordure = Math.pow(Math.min(1, Math.abs(z) / 0.18), 4)
      return melange('#ee9426', '#5f2106', graine * 0.95 + bordure * 0.5 + nuage(v.x * 5 + d + 3, v.z * 9) * 0.5 - 0.1)
    }), verni({ roughness: 0.4, clearcoat: 0.45 })]] as Modele
  }),
  /** plantain frit en rondelles ovales */
  aloco: [0, 4].map(d => {
    const g = cabosser(tour([[0, -0.07], [0.2, -0.07], [0.27, -0.05], [0.295, 0], [0.27, 0.05], [0.2, 0.075], [0, 0.07]], 26, 40).scale(1.5, 1, 0.9), 0.1, 3, d)
    return [[teinter(g, v => {
      const r = Math.hypot(v.x / 1.5, v.z / 0.9) / 0.295, g2 = Math.exp(-Math.pow(v.z / 0.05, 2)) * (Math.abs(v.x) < 0.28 ? 1 : 0) * nuage(v.x * 16 + d, v.z * 8)
      return melange('#f0a02c', '#6e2707', Math.pow(r, 4) * 0.7 + g2 * 1.1 + nuage(v.x * 6 + d, v.z * 6) * 0.35 - 0.12)
    }), verni({ roughness: 0.36, clearcoat: 0.6 })]] as Modele
  }),
  /** plantain vert mijoté (kondré) */
  plantain: (() => {
    const g = cabosser(tube([V(-0.52, 0, 0.05), V(-0.2, 0.02, -0.05), V(0.2, 0.02, -0.05), V(0.52, 0, 0.05)], 34, 0.17, 20), 0.09, 3)
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) { const k = Math.sqrt(Math.max(0.12, 1 - Math.pow(Math.abs(p.getX(i)) / 0.56, 6))); p.setXYZ(i, p.getX(i), p.getY(i) * k, p.getZ(i) * k) }
    g.computeVertexNormals()
    const bout = new THREE.SphereGeometry(0.1, 14, 10).scale(0.5, 1, 1)
    const c = (v: THREE.Vector3) => melange('#e0b05a', '#a8691f', nuage(v.x * 6, v.z * 12 + v.y * 8)), m = verni({ roughness: 0.42 })
    return [[teinter(g, c), m], [teinter(bout.clone().translate(-0.5, 0, 0.045), c), m], [teinter(bout.translate(0.5, 0, 0.045), c), m]] as Modele
  })(),
  /** bâton de manioc */
  bobolo: (() => {
    const g = tube([V(-0.95, 0, 0.12), V(-0.4, 0, -0.04), V(0.4, 0, -0.04), V(0.95, 0, 0.12)], 130, 0.155, 26), p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(y, z), f = Math.sqrt(Math.max(0.03, 1 - Math.pow(Math.abs(x) / 0.96, 8))), k = f * (1 + 0.1 * Math.pow(Math.abs(Math.sin(a + x * 6)), 0.6) - 0.05)
      p.setXYZ(i, x, y * k, z * k)
    }
    g.computeVertexNormals()
    return [[teinter(g, v => melange('#efe6d3', '#cdb996', nuage(v.x * 4, v.z * 9))), verni({ roughness: 0.36, clearcoat: 0.5, sheen: 0.3 })]] as Modele
  })(),
  /** boule de fufu / tapioca */
  boule: [[teinter(cabosser(new THREE.SphereGeometry(0.56, 60, 44).scale(1.05, 0.82, 0.95), 0.16, 2.4, 3), v => melange('#f7f0e0', '#dccba8', nuage(v.x * 7, v.z * 7 + v.y * 4) * 1.2 - 0.2)), verni({ roughness: 0.62, clearcoat: 0.15 })]] as Modele,
  frite: [[teinter(new THREE.BoxGeometry(0.78, 0.095, 0.095, 6, 2, 2), v => melange('#f6c455', '#cf8420', Math.pow(Math.abs(v.x) / 0.39, 5) + nuage(v.x * 6, 1) * 0.3)), verni({ roughness: 0.5, clearcoat: 0.25 })]] as Modele,
  beignet: [0, 3].map(d => [[teinter(cabosser(cabosser(new THREE.SphereGeometry(0.31, 56, 42), 0.3, 3.2, d), 0.13, 11, d), v => melange('#d08a3a', '#7d3c10', nuage(v.x * 9 + d + 5, v.z * 9 + v.y * 6) * 1.5 - 0.35)), verni({ roughness: 0.62, clearcoat: 0.2 })]] as Modele),
  grainRiz: [[new THREE.CapsuleGeometry(0.0135, 0.062, 3, 6).rotateZ(Math.PI / 2), mat({ color: '#fbf8ee', roughness: 0.48, clearcoat: 0.25 })]] as Modele,
  grainManioc: [[new THREE.IcosahedronGeometry(0.021, 0), mat({ color: '#f3dfa0', roughness: 0.7 })]] as Modele,
  haricot: [[(() => { const g = new THREE.CapsuleGeometry(0.052, 0.075, 6, 14).rotateZ(Math.PI / 2), p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + p.getX(i) ** 2 * 4); g.computeVertexNormals(); return teinter(g, v => melange('#9c3f22', '#5a1d10', nuage(v.x * 20, v.z * 20))) })(), verni({ roughness: 0.28, clearcoat: 0.9 })]] as Modele,
  mais: [[teinter(cabosser(new THREE.SphereGeometry(0.066, 14, 10).scale(1, 0.8, 1.15), 0.1, 9), v => melange('#f8c93a', '#eadfa8', v.z * 9)), verni({ roughness: 0.3, clearcoat: 0.8 })]] as Modele,

  /* ---- Légumes et garnitures ---- */
  oignon: [0, 1].map(d => {
    const g = new THREE.TorusGeometry(0.27 + d * 0.06, 0.042, 10, 46, Math.PI * (0.85 + d * 0.3)).rotateX(Math.PI / 2).scale(1.25, 0.75, 0.75)
    return [[teinter(cabosser(g, 0.06, 4, d), v => melange('#ffffff', '#e4e5bd', nuage(v.x * 5, v.z * 5))), mat({ vertexColors: true, roughness: 0.22, clearcoat: 0.8, transparent: true, opacity: 0.94 })]] as Modele
  }),
  rondelleOignon: [[teinter(new THREE.TorusGeometry(0.21, 0.04, 10, 44).rotateX(Math.PI / 2).scale(1, 1.4, 1), v => melange('#f3dfae', '#c9923f', nuage(v.x * 6, v.z * 6))), verni({ roughness: 0.25, clearcoat: 1 })]] as Modele,
  poivron: ['#d11a12', '#f0a800', '#3f8f2a'].map(c => [[tube([V(-0.34, 0, 0.08), V(-0.12, 0.03, -0.05), V(0.14, 0.02, -0.05), V(0.36, 0, 0.09)], 24, 0.052, 10).scale(1, 0.8, 1), mat({ color: c, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 })]] as Modele),
  carotte: [[tour([[0, -0.05], [0.12, -0.05], [0.14, -0.03], [0.14, 0.03], [0.12, 0.05], [0, 0.05]], 14, 24), mat({ color: '#f07a14', roughness: 0.35, clearcoat: 0.6 })]] as Modele,
  haricotVert: [[tube([V(-0.3, 0, 0), V(0, 0.02, 0.05), V(0.3, 0, 0)], 18, 0.036, 8), mat({ color: '#4d8a25', roughness: 0.35, clearcoat: 0.6 })]] as Modele,
  gombo: (() => {
    const s = new THREE.Shape(), r = (a: number) => 0.13 * (1 + 0.1 * Math.cos(a * 5))
    for (let i = 0; i <= 50; i++) { const a = (i / 50) * Math.PI * 2; if (i) s.lineTo(Math.cos(a) * r(a), Math.sin(a) * r(a)); else s.moveTo(r(0), 0) }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, t = new THREE.Path(); t.absarc(Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0.027, 0, 6.283, true); s.holes.push(t) }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 10 }).center().rotateX(-Math.PI / 2)
    return [[g, [mat({ color: '#a9bd55', roughness: 0.4, clearcoat: 0.6 }), mat({ color: '#4c7a1c', roughness: 0.4, clearcoat: 0.6 })] as unknown as THREE.Material],
      ...[0, 1, 2, 3, 4].map(i => [new THREE.SphereGeometry(0.023, 10, 8).translate(Math.cos((i / 5) * 6.283) * 0.07, 0.015, Math.sin((i / 5) * 6.283) * 0.07), mat({ color: '#f2e8bd', roughness: 0.4 })] as [THREE.BufferGeometry, THREE.Material])] as Modele
  })(),
  piment: (() => {
    const g = tour([[0, -0.36], [0.06, -0.33], [0.14, -0.2], [0.21, -0.04], [0.23, 0.09], [0.18, 0.19], [0.08, 0.215], [0, 0.18]], 34, 44), p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), k = 1 + 0.15 * Math.cos(a * 4 + y * 3) + 0.05 * Math.sin(y * 22 + a); p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k) }
    g.computeVertexNormals()
    return [[g.rotateZ(1.35), mat({ color: '#d3120a', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06 })], [tube([V(0, 0.16, 0), V(0.01, 0.27, 0), V(0.07, 0.4, 0.05)], 14, 0.022, 8).rotateZ(1.35), mat({ color: '#4b7d24', roughness: 0.55 })]] as Modele
  })(),
  salade: [0, 3].map(d => {
    const g = new THREE.CircleGeometry(0.62, 72, 0, Math.PI * 2), A = 73, R = 16, pos: number[] = [], idx: number[] = []
    g.dispose()
    for (let j = 0; j <= R; j++) for (let i = 0; i < A; i++) {
      const a = (i / (A - 1)) * Math.PI * 2, s = j / R, q = 0.62 * s * (1 + 0.16 * (nuage(Math.cos(a) * 2 + d + 5, Math.sin(a) * 2 + 5) - 0.5)), f = Math.pow(s, 2.2)
      pos.push(Math.cos(a) * q, f * (0.075 * Math.sin(a * 9 + d) + 0.045 * Math.sin(a * 21 + d * 2) * s) + 0.17 * s * s + 0.04 * s * Math.sin(a * 3), Math.sin(a) * q * 0.78)
      if (j && i) { const k = j * A + i, b = k - A; idx.push(b - 1, b, k - 1, b, k, k - 1) }
    }
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setIndex(idx); h.computeVertexNormals()
    return [[teinter(h, v => melange('#e2f0a8', '#69ad2b', Math.hypot(v.x, v.z / 0.78) * 1.9 - 0.15 + nuage(v.x * 9, v.z * 9) * 0.25)), verni({ roughness: 0.5, side: THREE.DoubleSide, clearcoat: 0.2, emissive: new THREE.Color('#3d6a12'), emissiveIntensity: 0.22 })]] as Modele
  }),
  persil: [[(() => {
    const pos: number[] = [], r = hasard(8)
    for (let i = 0; i < 46; i++) { const a = r() * 6.28, q = r() * 0.12, x = Math.cos(a) * q, z = Math.sin(a) * q, y = 0.03 + r() * 0.07, t = 0.035, b = r() * 6.28; for (let k = 0; k < 3; k++) pos.push(x + Math.cos(b + k * 2.1) * t, y + (k === 1 ? 0.03 : 0), z + Math.sin(b + k * 2.1) * t) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g
  })(), mat({ color: '#3f8420', roughness: 0.5, side: THREE.DoubleSide })]] as Modele,
  miette: [[cabosser(new THREE.IcosahedronGeometry(0.036, 1).scale(1.5, 0.7, 1), 0.6, 14), mat({ color: '#fff', roughness: 0.45, clearcoat: 0.4 })]] as Modele,
  /** filaments de feuilles hachées qui dépassent de la sauce */
  brin: [0, 1, 2].map(d => [[(() => {
    const g = new THREE.PlaneGeometry(0.17 + d * 0.05, 0.032, 6, 1).rotateX(-Math.PI / 2), p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i), Math.sin(p.getX(i) * 16 + d) * 0.022, p.getZ(i) + p.getX(i) ** 2 * (d - 1) * 3)
    g.computeVertexNormals(); return g
  })(), mat({ color: '#fff', roughness: 0.42, clearcoat: 0.5, side: THREE.DoubleSide })]] as Modele),
}

const tranche = (peau: string, f: (g: CanvasRenderingContext2D) => void, r: number, h: number): Modele => {
  const m = mat({ map: peindre(256, 256, f), roughness: 0.22, clearcoat: 0.35, clearcoatRoughness: 0.2 })
  return [[new THREE.CylinderGeometry(r, r, h, 48), [mat({ color: peau, roughness: 0.35, clearcoat: 0.6 }), m, m] as unknown as THREE.Material]]
}
const rayons = (g: CanvasRenderingContext2D, n: number, r1: number, r2: number, c: string, large: number) => {
  g.fillStyle = c
  for (let i = 0; i < n; i++) { g.save(); g.translate(128, 128); g.rotate((i / n) * 6.283); g.beginPath(); g.ellipse((r1 + r2) / 2, 0, (r2 - r1) / 2, large, 0, 0, 7); g.fill(); g.restore() }
}

/** Poisson entier braisé, couché sur le flanc. L = longueur, H = hauteur du corps. */
export function poisson(L: number, H: number, o: { clair?: string; fonce?: string; grille?: number; plat?: number; graine?: number } = {}): Modele {
  const clair = o.clair ?? '#b98a4a', fonce = o.fonce ?? '#33291a', r = hasard(o.graine ?? 5)
  const haut = (t: number) => (t < 0.8 ? Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(t / 0.93, 0.62))), 0.72) : 0) || 0
  const profil = (t: number) => Math.max(haut(Math.min(t, 0.795)), t > 0.72 ? 0.2 : 0) * (t > 0.72 ? THREE.MathUtils.lerp(1, 0.62, (t - 0.72) / 0.28) : 1)
  const N = 90, A = 48, pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (let i = 0; i <= N; i++) for (let j = 0; j <= A; j++) {
    const t = i / N, a = (j / A) * Math.PI * 2, h = profil(t) * H * 0.5, e = Math.min(h, (o.plat ?? 0.3) * H * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08))))
    const z = Math.cos(a) * h, y = Math.sin(a) * e * (1 + 0.05 * nuage(t * 14, j * 0.3))
    pos.push((t - 0.5) * L, y + e * 0.75, z); uv.push(t, 0.5 - Math.cos(a) * 0.5)
    if (i && j) { const k = i * (A + 1) + j, b = k - A - 1; idx.push(b - 1, k - 1, b, b, k - 1, k) }
  }
  const corps = new THREE.BufferGeometry()
  corps.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); corps.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); corps.setIndex(idx); corps.computeVertexNormals()
  const W = 1024, B = 512
  const map = peindre(W, B, g => {
    const d = g.createLinearGradient(0, 0, 0, B); d.addColorStop(0, fonce); d.addColorStop(0.2, fonce); d.addColorStop(0.55, clair); d.addColorStop(1, clair)
    g.fillStyle = d; g.fillRect(0, 0, W, B)
    g.lineWidth = 1.6
    for (let x = 250; x < W; x += 15) for (let y = 0; y < B; y += 13) { g.strokeStyle = `rgba(20,12,4,${0.12 + r() * 0.3})`; g.beginPath(); g.arc(x + ((y / 13) % 2) * 7, y, 8, -1.4, 1.4); g.stroke() }
    for (let i = 0; i < 620; i++) { const c = r() < 0.6 ? '30,14,5' : '196,128,48'; g.fillStyle = `rgba(${c},${r() * 0.26})`; g.beginPath(); g.ellipse(r() * W, r() * B, 5 + r() * 34, 3 + r() * 13, r(), 0, 7); g.fill() }
    for (let i = 0; i < (o.grille ?? 5); i++) { // entailles grillées
      const x = 330 + i * 118; g.lineCap = 'round'
      g.strokeStyle = 'rgba(16,7,3,.9)'; g.lineWidth = 30; g.beginPath(); g.moveTo(x, 110); g.lineTo(x + 62, 395); g.stroke()
      g.strokeStyle = '#e3c391'; g.lineWidth = 9; g.beginPath(); g.moveTo(x + 6, 150); g.lineTo(x + 54, 362); g.stroke()
    }
    g.strokeStyle = 'rgba(14,7,3,.85)'; g.lineWidth = 9; g.beginPath(); g.arc(120, 260, 122, -1.05, 1.05); g.stroke()
    g.lineWidth = 6; g.beginPath(); g.moveTo(0, 290); g.lineTo(46, 318); g.stroke()
    g.fillStyle = '#efe6cf'; g.beginPath(); g.arc(96, 196, 25, 0, 7); g.fill(); g.fillStyle = '#14100c'; g.beginPath(); g.arc(96, 196, 14, 0, 7); g.fill()
  })
  map.flipY = true
  const m = mat({ map, bumpMap: map, bumpScale: 1.4, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.3 })
  const mn = mat({ color: '#4a3820', roughness: 0.55, side: THREE.DoubleSide })
  const eventail = (n: number, f: (i: number) => [number, number, number][]) => {
    const p: number[] = []; for (let i = 0; i < n; i++) { const [a, b] = f(i), [c, d] = f(i + 1); p.push(...a, ...b, ...c, ...b, ...d, ...c) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g
  }
  const y0 = H * 0.1, queue = eventail(22, i => { const s = i / 11 - 1; return [[L * 0.49, y0 + 0.02, s * H * 0.055], [L * (0.6 + 0.07 * Math.abs(s)), y0 + 0.05 + 0.03 * (i % 2), s * H * 0.44]] })
  const dos = eventail(26, i => { const t = 0.3 + (i / 26) * 0.42; return [[(t - 0.5) * L, y0, -profil(t) * H * 0.46], [(t - 0.485) * L, y0 + 0.02, -profil(t) * H * 0.5 - H * 0.14 * Math.sin((i / 26) * 2.9 + 0.2) * (0.8 + 0.2 * (i % 2))]] })
  const nag = eventail(9, i => { const a = -0.35 + i * 0.085; return [[-L * 0.2, H * 0.44 * (o.plat ?? 0.3) * 2.4, H * 0.06], [-L * 0.2 + Math.cos(a) * L * 0.13, H * 0.4 * (o.plat ?? 0.3) * 2.4 + 0.015 * (i % 2), H * 0.06 + Math.sin(a + 0.4) * H * 0.3]] })
  return [[corps, m], [queue, mn], [dos, mn], [nag, mn]]
}

/** Tranches de citron et de tomate, peintes puis découpées. */
export const citron = () => tranche('#f3cf1d', g => {
  g.fillStyle = '#f5d322'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#fdf8dc'; g.beginPath(); g.arc(128, 128, 116, 0, 7); g.fill(); rayons(g, 9, 12, 108, '#f5e069', 29)
}, 0.3, 0.05)
export const tomate = () => tranche('#c62412', g => {
  g.fillStyle = '#cf2b16'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#e8573a'; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); rayons(g, 6, 34, 104, '#b92a14', 26)
  for (let i = 0; i < 54; i++) { const a = i * 2.4, q = 48 + (i % 7) * 7.5; g.fillStyle = '#f5d69a'; g.beginPath(); g.ellipse(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, 5, 3, a, 0, 7); g.fill() }
}, 0.34, 0.07)

export const aliments = () => MODELES
export type NomAliment = keyof typeof MODELES
