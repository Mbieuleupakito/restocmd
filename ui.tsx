'use client'
// Composants d'interface partagés.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, Maximize, Minimize, Volume2, X } from 'lucide-react'
import type { EtatConnexion } from '@/lib/hooks'
import { debloquerSon, sonBips } from '@/lib/sons'

/* ---------- Logo vectoriel ---------- */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="lg-r" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#EF2B2B" />
          <stop offset="1" stopColor="#A50F0F" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#lg-r)" />
      {/* Marmite stylisée + vapeur */}
      <path d="M14 33h36v4c0 8.8-7.2 16-16 16h-4c-8.8 0-16-7.2-16-16v-4z" fill="#0A0A0B" />
      <rect x="10" y="30" width="44" height="5" rx="2.5" fill="#D9AE4C" />
      <path d="M24 25c-2-3 2-5 0-8M32 25c-2-3 2-5 0-8M40 25c-2-3 2-5 0-8" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" fill="none" opacity=".9" />
      <text x="32" y="48" textAnchor="middle" fontFamily="Bebas Neue, Impact, sans-serif" fontSize="13" fill="#D9AE4C" letterSpacing="1">B</text>
    </svg>
  )
}

/* ---------- Pastille réseau ---------- */
export function NetPill({ etat }: { etat: EtatConnexion }) {
  const txt = etat === 'en_ligne' ? 'En direct' : etat === 'secours' ? 'Synchro auto' : etat === 'connexion' ? 'Connexion…' : 'Hors ligne'
  return <span className={`net ${etat}`} role="status" aria-live="polite">{txt}</span>
}

/* ---------- Barre du haut ---------- */
export function TopBar({ role, roleClass, retour = '/', children, etat }: {
  role: string; roleClass: string; retour?: string | null; children?: ReactNode; etat?: EtatConnexion
}) {
  return (
    <header className="topbar">
      {retour !== null && (
        <Link href={retour} className="icon-btn" aria-label="Retour" style={{ marginLeft: -6 }}>
          <ArrowLeft size={22} />
        </Link>
      )}
      <Link href="/" className="brand" aria-label="Accueil Le Bassamba">
        <Logo size={34} />
        <span className="brand-name hide-sm">LE BASSAMBA</span>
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
export function Vide({ ico, titre, texte, children }: { ico: string; titre: string; texte?: string; children?: ReactNode }) {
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
        <button onClick={() => setPin(p => p.slice(0, -1))} aria-label="Effacer" style={{ fontSize: '1.4rem' }}>⌫</button>
      </div>
    </div>
  )
}

/** Garde d'accès par code (stocké pour la session de l'onglet). */
export function useAcces(cle: string) {
  const [ok, setOk] = useState<boolean | null>(null)
  useEffect(() => { setOk(sessionStorage.getItem(`acces-${cle}`) === '1') }, [cle])
  const valider = useCallback(() => { sessionStorage.setItem(`acces-${cle}`, '1'); setOk(true) }, [cle])
  const sortir = useCallback(() => { sessionStorage.removeItem(`acces-${cle}`); setOk(false) }, [cle])
  return { ok, valider, sortir }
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
        <Volume2 size={34} /> DÉMARRER LE SERVICE
      </button>
      <ul>{points.map(p => <li key={p}>✓ {p}</li>)}</ul>
      <button className="btn btn-ghost" onClick={async () => { await debloquerSon(); sonBips(); setTest(true) }}>
        🔊 Tester le son {test && '— vous avez entendu ? ✓'}
      </button>
    </div>
  )
}
