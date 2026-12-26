'use client'
// Composants d'interface partagés.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, Delete, Maximize, Minimize, Volume2, X } from 'lucide-react'
import type { EtatConnexion } from '@/lib/hooks'
import { useEquipe } from '@/lib/equipe'
import { debloquerSon, sonBips } from '@/lib/sons'

/* ---------- Logo vectoriel ---------- */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="15" fill="#C8170D" />
      <g fill="#FFF7EA">
        <path d="M32 9a4.500 4.500 0 0 1 2.800 8C43 17.800 49 21 51.500 25.500h-39C15 21 21 17.800 29.200 17A4.500 4.500 0 0 1 32 9z" />
        <path d="M11.500 28.500h41V31H55a4 4 0 0 1 4 4v1.500a7.500 7.500 0 0 1-7.500 7.500h-1c-1.900 4.500-5.400 8-10 9.700l1.200 3.300h-4.200l-1-2.500h-9l-1 2.500h-4.200l1.200-3.300c-4.600-1.700-8.100-5.200-10-9.700h-1A7.500 7.500 0 0 1 5 36.500V35a4 4 0 0 1 4-4h2.500z" />
      </g>
      <path d="M32 33.500l7 7-7 7-7-7z" fill="#C8170D" />
    </svg>
  )
}

/* ---------- Pastille réseau ---------- */
export function NetPill({ etat }: { etat: EtatConnexion }) {
  const txt = etat === 'en_ligne' ? 'En direct' : etat === 'secours' ? 'Synchro auto' : etat === 'connexion' ? 'Connexion…' : 'Hors ligne'
  return <span className={`net ${etat}`} role="status" aria-live="polite">{txt}</span>
}

/* ---------- Barre du haut ---------- */
export function TopBar({ role, roleClass, retour = '/equipe', children, etat }: {
  role: string; roleClass: string; retour?: string | null; children?: ReactNode; etat?: EtatConnexion
}) {
  return (
    <header className="topbar">
      {retour !== null && (
        <Link href={retour} className="icon-btn" aria-label="Retour" style={{ marginLeft: -6 }}>
          <ArrowLeft size={22} />
        </Link>
      )}
      <Link href="/equipe" className="brand" aria-label="Espace équipe">
        <Logo size={34} />
        <span className="brand-name hide-sm">Le Bassamba</span>
      </Link>
      <span className={`role ${roleClass}`}>{role}</span>
      <div className="actions">
        {etat && <NetPill etat={etat} />}
        {children}
      </div>
    </header>
  )
}

/* ---------- Plein écran ---------- */
export function BoutonPleinEcran() {
  const [plein, setPlein] = useState(false)
  useEffect(() => {
    const f = () => setPlein(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', f)
    return () => document.removeEventListener('fullscreenchange', f)
  }, [])
  if (typeof document !== 'undefined' && !document.documentElement.requestFullscreen) return null
  return (
    <button className="icon-btn hide-sm" aria-label={plein ? 'Quitter le plein écran' : 'Plein écran'}
      onClick={() => (plein ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}>
      {plein ? <Minimize size={20} /> : <Maximize size={20} />}
    </button>
  )
}

/* ---------- Feuille (bas d'écran sur mobile, modale centrée sur grand écran) ---------- */
export function Sheet({ titre, onClose, children, pied, large }: {
  titre: ReactNode; onClose: () => void; children: ReactNode; pied?: ReactNode; large?: boolean
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="overlay" onMouseDown={e => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true">
      <div className="sheet" style={large ? { maxWidth: 860 } : undefined}>
        <div className="grabber" />
        <div className="sheet-head">
          <div className="sheet-title grow">{titre}</div>
          <button className="icon-btn" onClick={onClose} aria-label="Fermer"><X size={22} /></button>
        </div>
        <div className="sheet-body">{children}</div>
        {pied && <div className="sheet-foot">{pied}</div>}
      </div>
    </div>
  )
}

/* ---------- Toast ---------- */
export function useToast() {
  const [t, setT] = useState<{ msg: string; type: 'ok' | 'err' | '' } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const show = useCallback((msg: string, type: 'ok' | 'err' | '' = 'ok') => {
    setT({ msg, type })
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setT(null), 2600)
  }, [])
  const node = t ? <div className={`toast ${t.type}`} role="status">{t.msg}</div> : null
  return { show, node }
}

/* ---------- État vide ---------- */
export function Vide({ ico, titre, texte, children }: { ico: ReactNode; titre: string; texte?: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="ico">{ico}</div>
      <div className="t">{titre}</div>
      {texte && <p>{texte}</p>}
      {children}
    </div>
  )
}

/* ---------- Pavé PIN ---------- */
export function PinPad({ longueur = 4, onValide, titre, sousTitre }: {
  longueur?: number; onValide: (pin: string) => boolean; titre: string; sousTitre?: string
}) {
  const [pin, setPin] = useState('')
  const [err, setErr] = useState(false)
  const taper = useCallback((d: string) => {
    setErr(false)
    setPin(p => {
      const n = (p + d).slice(0, longueur)
      if (n.length === longueur) {
        setTimeout(() => {
          if (!onValide(n)) { setErr(true); setPin('') }
        }, 120)
      }
      return n
    })
  }, [longueur, onValide])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) taper(e.key)
      else if (e.key === 'Backspace') setPin(p => p.slice(0, -1))
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [taper])
  return (
    <div className="col" style={{ alignItems: 'center', gap: 16 }}>
      <div className="d" style={{ fontSize: '2rem' }}>{titre}</div>
      {sousTitre && <div className="muted" style={{ marginTop: -8 }}>{sousTitre}</div>}
      <div className={`pin-dots ${err ? 'err' : ''}`}>
        {Array.from({ length: longueur }, (_, i) => <span key={i} className={i < pin.length ? 'on' : ''} />)}
      </div>
      {err && <div className="red" style={{ fontWeight: 700 }}>Code incorrect</div>}
      <div className="pinpad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => <button key={d} onClick={() => taper(d)}>{d}</button>)}
        <span />
        <button onClick={() => taper('0')}>0</button>
        <button onClick={() => setPin(p => p.slice(0, -1))} aria-label="Effacer" style={{ fontSize: '1.4rem' }}><Delete size={26} /></button>
      </div>
    </div>
  )
}

/** Garde d'accès par code (stocké pour la session de l'onglet). */
export function useAcces(cle: string) {
  const { verrouille, role, sortir: deconnecter } = useEquipe()
  const [code, setCode] = useState<boolean | null>(null)
   
  useEffect(() => { setCode(sessionStorage.getItem(`acces-${cle}`) === '1') }, [cle])
  const valider = useCallback(() => { sessionStorage.setItem(`acces-${cle}`, '1'); setCode(true) }, [cle])
  const sortir = useCallback(() => { sessionStorage.removeItem(`acces-${cle}`); setCode(false); if (verrouille) deconnecter() }, [cle, verrouille, deconnecter])
  return { ok: verrouille ? role === 'patron' : code, valider, sortir }
}

/* ---------- Écran « Démarrer le service » (débloque son + anti-veille) ---------- */
export function GateService({ titre, points, onStart }: { titre: string; points: string[]; onStart: () => void }) {
  const [test, setTest] = useState(false)
  return (
    <div className="gate">
      <Logo size={76} />
      <div>
        <div className="d" style={{ fontSize: 'clamp(2.4rem, 7vw, 3.6rem)', color: 'var(--red-hi)' }}>{titre}</div>
        <div className="muted" style={{ marginTop: 6 }}>Touchez le bouton pour activer le son et garder l’écran allumé.</div>
      </div>
      <button className="btn btn-success btn-xl big" onClick={async () => { await debloquerSon(); sonBips(); onStart() }}>
        <Volume2 size={34} /> Démarrer le service
      </button>
      <ul>{points.map(p => <li key={p}><Check size={18} /> {p}</li>)}</ul>
      <button className="btn btn-ghost" onClick={async () => { await debloquerSon(); sonBips(); setTest(true) }}>
        {test ? 'Rejouer le son' : 'Tester le son'}
      </button>
    </div>
  )
}
