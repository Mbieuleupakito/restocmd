// Ingrédients modélisés en code (aucun fichier 3D à télécharger).
import * as THREE from 'three'

/** Petit générateur pseudo-aléatoire : la scène est identique à chaque visite. */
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

const bruit = (x: number, y: number, z: number) =>
  Math.sin(x * 2.1 + y * 1.3) * 0.5 + Math.sin(y * 3.7 - z * 2.4) * 0.3 + Math.sin(z * 5.3 + x * 4.1) * 0.2

/** Déforme une forme trop parfaite. */
function cabosser(geo: THREE.BufferGeometry, force: number, freq = 1, decalage = 0) {
  const p = geo.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const k = 1 + bruit(v.x * freq + decalage, v.y * freq, v.z * freq) * force
    p.setXYZ(i, v.x * k, v.y * k, v.z * k)
  }
  geo.computeVertexNormals()
  return geo
}

function teinter(geo: THREE.BufferGeometry, f: (v: THREE.Vector3) => THREE.Color) {
  const p = geo.attributes.position as THREE.BufferAttribute
  const c = new Float32Array(p.count * 3)
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    const k = f(v.fromBufferAttribute(p, i))
    c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3))
  return geo
}

const mat = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o)
const melange = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(t, 0, 1))

export type Fabrique = () => THREE.Object3D

/** Crée les géométries et matières une seule fois, puis renvoie des fabriques légères. */
export function creerIngredients() {
  const seul = (geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[]) => {
    const me = new THREE.Mesh(geo, m)
    me.castShadow = true
    return me
  }

  /* Aloco : tranche de plantain frite, ovale, bord caramélisé */
  const gAloco = (() => {
    const pts = [[0, 0.055], [0.2, 0.06], [0.27, 0.045], [0.295, 0], [0.27, -0.045], [0.2, -0.06], [0, -0.055]].map(([x, y]) => new THREE.Vector2(x, y))
    const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(28), 40)
    g.scale(1.3, 1, 0.95)
    cabosser(g, 0.05, 4)
    return teinter(g, v => {
      const r = Math.hypot(v.x / 1.3, v.z / 0.95) / 0.295
      const graine = Math.exp(-Math.pow((r - 0.22) / 0.09, 2)) * (0.5 + 0.5 * Math.cos(Math.atan2(v.z, v.x) * 3))
      return melange('#ffb21c', '#8a3205', Math.pow(r, 5) * 0.95 + graine * 0.55 + Math.max(0, bruit(v.x * 16, v.z * 16, 1)) * 0.22)
    })
  })()
  const mAloco = mat({ vertexColors: true, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.3 })

  /* Piment antillais */
  const gPiment = (() => {
    const pts = [[0, -0.34], [0.05, -0.31], [0.13, -0.2], [0.2, -0.05], [0.225, 0.08], [0.18, 0.19], [0.08, 0.215], [0, 0.18]].map(([x, y]) => new THREE.Vector2(x, y))
    const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(36), 44)
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i)
      const k = 1 + 0.13 * Math.cos(a * 4 + y * 3) + 0.05 * Math.sin(y * 24 + a)
      p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k)
    }
    g.computeVertexNormals()
    return g
  })()
  const mPiment = mat({ color: '#d3120a', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 })
  const mPimentJaune = mat({ color: '#f59a00', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 })
  const gTige = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.16, 0), new THREE.Vector3(0.01, 0.27, 0), new THREE.Vector3(0.08, 0.38, 0.02)]), 14, 0.024, 8)
  const mTige = mat({ color: '#3f7a22', roughness: 0.55 })
  const gCol = new THREE.SphereGeometry(0.1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2.4).translate(0, 0.125, 0)
  const piment = (m: THREE.Material) => () => {
    const o = new THREE.Group(); o.add(seul(gPiment, m), seul(gTige, mTige), seul(gCol, mTige)); return o
  }

  /* Gombo : rondelle à cinq côtés avec ses graines */
  const gombo = (() => {
    const etoile = (r: number, creux: number) => {
      const s = new THREE.Shape()
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * Math.PI * 2, k = r * (1 + creux * Math.cos(a * 5))
        if (i) s.lineTo(Math.cos(a) * k, Math.sin(a) * k); else s.moveTo(Math.cos(a) * k, Math.sin(a) * k)
      }
      return s
    }
    const s = etoile(0.2, 0.1)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2
      const t = new THREE.Path(); t.absarc(Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0.042, 0, Math.PI * 2, true)
      s.holes.push(t)
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 3, curveSegments: 14 }).center()
    const mFace = mat({ color: '#b9d671', roughness: 0.42, clearcoat: 0.3 })
    const mPeau = mat({ color: '#3c7d1d', roughness: 0.5 })
    const gGr = new THREE.SphereGeometry(0.034, 14, 10)
    const mGr = mat({ color: '#f3ecd0', roughness: 0.35 })
    return () => {
      const o = new THREE.Group(); o.add(seul(g, [mFace, mPeau]))
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2, b = seul(gGr, mGr)
        b.position.set(Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0.012); o.add(b)
      }
      return o
    }
  })()

  /* Tomate */
  const tomate = (() => {
    const g = new THREE.SphereGeometry(0.3, 48, 36)
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), h = y / 0.3
      const k = 1 + 0.045 * Math.cos(a * 6) * Math.max(0, h) + 0.02 * Math.cos(a * 3)
      p.setXYZ(i, x * k, y * 0.84 - 0.09 * Math.exp(-(x * x + z * z) / 0.006) * Math.max(0, h), z * k)
    }
    g.computeVertexNormals()
    const m = mat({ color: '#dd2410', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06 })
    const f = new THREE.Shape(); f.moveTo(0, -0.02); f.quadraticCurveTo(0.08, 0.004, 0.2, 0); f.quadraticCurveTo(0.08, 0.05, 0, 0.02)
    const gf = new THREE.ShapeGeometry(f, 10).rotateX(-Math.PI / 2)
    const gp = gf.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < gp.count; i++) gp.setY(i, 0.2 + 0.05 * Math.sin(gp.getX(i) * 15) - gp.getX(i) * 0.12)
    gf.computeVertexNormals()
    const mf = mat({ color: '#3c7a20', roughness: 0.6, side: THREE.DoubleSide })
    return () => {
      const o = new THREE.Group(); o.add(seul(g, m))
      for (let i = 0; i < 6; i++) { const s = seul(gf, mf); s.rotation.y = (i / 6) * Math.PI * 2; o.add(s) }
      return o
    }
  })()

  /* Feuille (ndolé) */
  const gFeuille = (() => {
    const g = new THREE.PlaneGeometry(0.36, 0.8, 12, 22).rotateX(-Math.PI / 2)
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / 0.18, t = p.getZ(i) / 0.8 + 0.5
      const l = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(Math.max(0, t), 0.75))), 0.8) * 0.2
      p.setXYZ(i, x * l, 0.1 * Math.abs(x) * l * 4 + Math.sin(t * 2.6) * 0.13 + Math.sin(t * 34) * 0.007 * Math.abs(x), (t - 0.5) * 0.8)
    }
    g.computeVertexNormals()
    return teinter(g, v => melange('#7fb441', '#1f5d1e', Math.min(1, Math.abs(v.x) * 26 + 0.12) - 0.18 * Math.max(0, Math.sin(v.z * 58 + Math.abs(v.x) * 45))))
  })()
  const mFeuille = mat({ vertexColors: true, roughness: 0.48, side: THREE.DoubleSide, clearcoat: 0.25, sheen: 0.4, sheenColor: new THREE.Color('#a8d468') })

  /* Arachide */
  const gArachide = (() => {
    const pts = [[0, -0.13], [0.055, -0.115], [0.07, -0.06], [0.05, 0], [0.066, 0.06], [0.05, 0.11], [0, 0.128]].map(([x, y]) => new THREE.Vector2(x, y))
    return cabosser(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(26), 24), 0.06, 26)
  })()
  const mArachide = mat({ color: '#c98a4b', roughness: 0.72 })

  /* Crevette */
  const crevette = (() => {
    const g = new THREE.TorusGeometry(0.17, 0.066, 18, 64, Math.PI * 1.42)
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i)
      let a = Math.atan2(y, x); if (a < 0) a += Math.PI * 2
      const t = a / (Math.PI * 1.42), cx = Math.cos(a) * 0.17, cy = Math.sin(a) * 0.17
      const k = (1.1 - 0.72 * t) * (1 + 0.07 * Math.abs(Math.sin(t * 22)))
      p.setXYZ(i, cx + (x - cx) * k, cy + (y - cy) * k, p.getZ(i) * k)
    }
    g.computeVertexNormals()
    teinter(g, v => { let a = Math.atan2(v.y, v.x); if (a < 0) a += Math.PI * 2; return melange('#ffd3b0', '#f0531c', 0.4 + 0.5 * Math.sin(a * 5)) })
    const m = mat({ vertexColors: true, roughness: 0.3, clearcoat: 0.6 })
    const gq = new THREE.ConeGeometry(0.06, 0.15, 10).scale(1, 1, 0.3), mq = mat({ color: '#e8450f', roughness: 0.35, clearcoat: 0.5 })
    const gt = teinter(new THREE.SphereGeometry(0.072, 18, 14), () => new THREE.Color('#f7703a'))
    return () => {
      const o = new THREE.Group(), q = seul(gq, mq), t = seul(gt, m), fin = Math.PI * 1.42
      q.position.set(Math.cos(fin) * 0.17 + 0.06, Math.sin(fin) * 0.17 + 0.01, 0); q.rotation.z = 1.9
      t.position.set(0.17, 0, 0)
      o.add(seul(g, m), q, t); return o
    }
  })()

  /* Morceau de viande mijotée */
  const gViandes = [0, 7, 13].map(d => teinter(
    cabosser(new THREE.BoxGeometry(0.34, 0.25, 0.28, 12, 10, 12), 0.13, 5, d),
    v => melange('#7c3413', '#35120a', 0.5 + bruit(v.x * 12 + d, v.y * 24, v.z * 12) * 0.6)))
  gViandes.forEach(g => { // arrondir les angles
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i), n = v.clone().normalize().multiply(new THREE.Vector3(0.21, 0.16, 0.18))
      v.lerp(n, 0.55); p.setXYZ(i, v.x, v.y, v.z)
    }
    g.computeVertexNormals()
  })
  const mViande = mat({ vertexColors: true, roughness: 0.42, clearcoat: 0.75, clearcoatRoughness: 0.28 })
  let iv = 0

  /* Banane plantain mijotée (kondré) */
  const plantain = (() => {
    const courbe = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.3, 0, 0), new THREE.Vector3(-0.1, 0.055, 0), new THREE.Vector3(0.1, 0.055, 0), new THREE.Vector3(0.3, 0, 0)])
    const g = cabosser(new THREE.TubeGeometry(courbe, 24, 0.125, 18), 0.035, 7)
    teinter(g, v => melange('#f3a51d', '#c2560d', 0.42 + bruit(v.x * 9, v.y * 14, v.z * 14) * 0.5))
    const m = mat({ vertexColors: true, roughness: 0.4, clearcoat: 0.6 })
    const gb = new THREE.SphereGeometry(0.124, 18, 12).scale(0.35, 1, 1), mb = mat({ color: '#f7c04c', roughness: 0.45, clearcoat: 0.4 })
    return () => {
      const o = new THREE.Group(), a = seul(gb, mb), b = seul(gb, mb)
      a.position.x = -0.3; b.position.x = 0.3
      o.add(seul(g, m), a, b); return o
    }
  })()

  /* Darne de poisson (bongo) */
  const darne = (() => {
    const s = new THREE.Shape()
    s.moveTo(0, 0.26); s.bezierCurveTo(0.2, 0.28, 0.3, 0.12, 0.26, -0.06); s.bezierCurveTo(0.23, -0.2, 0.12, -0.3, 0.05, -0.28)
    s.quadraticCurveTo(0.035, -0.14, 0, -0.1); s.quadraticCurveTo(-0.035, -0.14, -0.05, -0.28)
    s.bezierCurveTo(-0.12, -0.3, -0.23, -0.2, -0.26, -0.06); s.bezierCurveTo(-0.3, 0.12, -0.2, 0.28, 0, 0.26)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.025, bevelSegments: 4, curveSegments: 24 }).center()
    const mChair = mat({ color: '#e9cfa6', roughness: 0.55, clearcoat: 0.35 }), mPeau = mat({ color: '#4a4138', roughness: 0.3, metalness: 0.45, clearcoat: 0.6 })
    const gA = new THREE.CylinderGeometry(0.03, 0.03, 0.17, 14).rotateX(Math.PI / 2), mA = mat({ color: '#fff6e2', roughness: 0.4 })
    return () => { const o = new THREE.Group(); o.add(seul(g, [mChair, mPeau]), seul(gA, mA)); return o }
  })()

  return {
    aloco: () => seul(gAloco, mAloco) as THREE.Object3D,
    piment: piment(mPiment) as Fabrique,
    pimentJaune: piment(mPimentJaune) as Fabrique,
    gombo: gombo as Fabrique,
    tomate: tomate as Fabrique,
    feuille: () => seul(gFeuille, mFeuille) as THREE.Object3D,
    arachide: () => seul(gArachide, mArachide) as THREE.Object3D,
    crevette: crevette as Fabrique,
    viande: () => seul(gViandes[iv++ % 3], mViande) as THREE.Object3D,
    plantain: plantain as Fabrique,
    darne: darne as Fabrique,
  }
}
export type Ingredients = ReturnType<typeof creerIngredients>
export type NomIngredient = keyof Ingredients
