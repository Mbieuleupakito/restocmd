'use client'
// Un plat en 3D qu'on fait tourner du doigt. La photo du même plat s'affiche avant, ou à la place si la 3D n'est pas possible.
import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from 'react'
import type { Reglage, SceneApi } from '@/lib/3d/scene'

export type PlatRef = Pick<SceneApi, 'regler'>
const photoDe = (cle: string) => (cle === 'vide' ? null : `/plats/${cle}.webp`)

export function Plat3D({ ref, reglage, interactif = true, dprMax, className = '', style, secours = true, suivants }: {
  ref?: Ref<PlatRef>
  reglage: Partial<Reglage> & { plat: string }
  interactif?: boolean
  dprMax?: number
  className?: string
  style?: CSSProperties
  secours?: boolean
  /** plats à préparer d'avance */
  suivants?: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const api = useRef<SceneApi | null>(null)
  const voulu = useRef<Partial<Reglage>>(reglage)
  const [pret, setPret] = useState(false)

  useImperativeHandle(ref, () => ({ regler: (r, immediat) => { voulu.current = { ...voulu.current, ...r }; api.current?.regler(r, immediat) } }), [])
  const cle = JSON.stringify(reglage)
  useEffect(() => { const r = JSON.parse(cle) as Partial<Reglage>; voulu.current = { ...voulu.current, ...r }; api.current?.regler(r) }, [cle])

  useEffect(() => {
    const c = canvas.current
    if (!c) return
    let fini = false, nettoyer = () => {}
    ;(async () => {
      try {
        const { creerScene } = await import('@/lib/3d/scene')
        if (fini) return
        const m = creerScene(c, { mouvement: !window.matchMedia('(prefers-reduced-motion: reduce)').matches, interactif, dprMax, initial: voulu.current })
        api.current = m
        const ro = new ResizeObserver(() => m.redimensionner()); ro.observe(c)
        const io = new IntersectionObserver(([x]) => m.actif(x.isIntersecting)); io.observe(c)
        nettoyer = () => { ro.disconnect(); io.disconnect(); m.detruire(); api.current = null }
        setPret(true)
        if (suivants) m.preparer(suivants.split(','))
      } catch { /* pas de WebGL : la photo reste affichée */ }
    })()
    return () => { fini = true; nettoyer() }
  }, [interactif, dprMax, suivants])

  return (
    <div className={`plat3d ${pret ? 'pret' : ''} ${className}`} style={style} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {secours && photoDe(reglage.plat) && <img src={photoDe(reglage.plat)!} alt="" />}
      <canvas ref={canvas} />
    </div>
  )
}
