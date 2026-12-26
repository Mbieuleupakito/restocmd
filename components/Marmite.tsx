'use client'
// Enveloppe React de la scène 3D : chargement différé, image de secours, mise en pause hors écran.
import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from 'react'
import type { MarmiteApi, Reglage } from '@/lib/3d/marmite'

export type MarmiteRef = Pick<MarmiteApi, 'regler' | 'jeter'>

export function Marmite({ ref, reglage, interactif = false, sol, dprMax, className = '', style, secours = true, onPret }: {
  ref?: Ref<MarmiteRef>
  reglage?: Partial<Reglage>
  interactif?: boolean
  sol?: string
  dprMax?: number
  className?: string
  style?: CSSProperties
  /** image fixe affichée avant (ou à la place de) la 3D */
  secours?: boolean
  onPret?: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const api = useRef<MarmiteApi | null>(null)
  const voulu = useRef<Partial<Reglage>>(reglage ?? {})
  const pretRef = useRef(onPret)
  const [pret, setPret] = useState(false)
  useEffect(() => { pretRef.current = onPret })

  useImperativeHandle(ref, () => ({
    regler: (r, immediat) => { Object.assign(voulu.current, r); api.current?.regler(r, immediat) },
    jeter: nom => api.current?.jeter(nom),
  }), [])

  const cle = JSON.stringify(reglage ?? {})
  useEffect(() => {
    const r = JSON.parse(cle) as Partial<Reglage>
    Object.assign(voulu.current, r); api.current?.regler(r)
  }, [cle])

  useEffect(() => {
    const c = canvas.current
    if (!c) return
    let fini = false, nettoyer = () => {}
    ;(async () => {
      try {
        const { creerMarmite } = await import('@/lib/3d/marmite')
        if (fini) return
        const m = creerMarmite(c, {
          mouvement: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          interactif, sol, dprMax, initial: voulu.current,
        })
        api.current = m
        const ro = new ResizeObserver(() => m.redimensionner()); ro.observe(c)
        const io = new IntersectionObserver(([x]) => m.actif(x.isIntersecting)); io.observe(c)
        nettoyer = () => { ro.disconnect(); io.disconnect(); m.detruire(); api.current = null }
        setPret(true); pretRef.current?.()
      } catch { /* pas de WebGL : l'image de secours reste affichée */ }
    })()
    return () => { fini = true; nettoyer() }
  }, [interactif, sol, dprMax])

  return (
    <div className={`marmite ${pret ? 'pret' : ''} ${className}`} style={style} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {secours && <img src="/marmite.webp" alt="" />}
      <canvas ref={canvas} />
    </div>
  )
}
