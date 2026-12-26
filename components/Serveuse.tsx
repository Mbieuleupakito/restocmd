'use client'
// Qui tient cette tablette ? Le prénom est gardé sur l'appareil et accompagne chaque commande.
import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Sheet } from './ui'
import { estAujourdhui, estQr, lireNotes, prenomPropre } from '@/lib/commandes'
import { euro } from '@/lib/prix'
import type { Commande } from '@/lib/types'

const CLE = 'bassamba-serveuse'

export function useServeuse() {
  const [nom, setNom] = useState<string | null>(null) // null : pas encore lu
  const [demande, setDemande] = useState(false)
  useEffect(() => {
    let n: string | null = null
    try { n = localStorage.getItem(CLE) } catch { /* navigation privée */ }
    setNom(n ?? ''); setDemande(n === null)
  }, [])
  const choisir = useCallback((s: string) => {
    const n = prenomPropre(s)
    try { localStorage.setItem(CLE, n) } catch { /* navigation privée */ }
    setNom(n); setDemande(false)
  }, [])
  return { nom: nom ?? '', demande, demander: () => setDemande(true), choisir }
}

export function ChoixServeuse({ actuelle, commandes, onChoix }: { actuelle: string; commandes: Commande[]; onChoix: (s: string) => void }) {
  const [nom, setNom] = useState('')
  const connues = useMemo(() => [...new Set(commandes.map(c => lireNotes(c.notes).serveuse).filter(Boolean))].slice(0, 10), [commandes])
  return (
    <Sheet titre="Qui prend les commandes ?" onClose={() => onChoix(actuelle)}>
      <div className="qui">
        {connues.length > 0 && <div className="row wrap">{connues.map(c => <button key={c} className={`chip ${c === actuelle ? 'on' : ''}`} onClick={() => onChoix(c)}>{c}</button>)}</div>}
        <form onSubmit={e => { e.preventDefault(); if (nom.trim()) onChoix(nom) }}>
          <input value={nom} onChange={e => setNom(e.target.value)} maxLength={24} placeholder="Votre prénom" aria-label="Votre prénom" autoComplete="off" />
          <button className="btn btn-primary" disabled={!nom.trim()}>C’est moi</button>
        </form>
        <p className="muted">Vos ventes seront comptées à votre prénom.</p>
        <button className="btn btn-ghost" onClick={() => onChoix('')}>Continuer sans prénom</button>
      </div>
    </Sheet>
  )
}

export function MesVentes({ nom, commandes, onClose, onChanger }: { nom: string; commandes: Commande[]; onClose: () => void; onChanger: () => void }) {
  const jour = commandes.filter(c => c.statut !== 'annulee' && estAujourdhui(c.heure_creation))
  const par: Record<string, { ca: number; n: number; articles: Record<string, number> }> = {}
  jour.forEach(c => {
    const s = estQr(c) ? 'QR code des tables' : lireNotes(c.notes).serveuse || (c.source === 'Présentiel' ? 'Sans prénom' : '')
    if (!s) return
    const p = (par[s] ||= { ca: 0, n: 0, articles: {} })
    p.ca += c.montant_total; p.n++
    c.lignes.forEach(l => { p.articles[l.nom_plat] = (p.articles[l.nom_plat] || 0) + l.quantite })
  })
  const moi = par[nom], autres = Object.entries(par).filter(([s]) => s !== nom).sort((a, b) => b[1].ca - a[1].ca)
  return (
    <Sheet titre={nom ? `${nom}, vos ventes du jour` : 'Ventes du jour'} onClose={onClose}
      pied={<><button className="btn btn-dark grow" onClick={onChanger}>Changer de prénom</button><Link className="btn btn-primary grow" href="/historique">Tout voir</Link></>}>
      <div className="col" style={{ gap: 18 }}>
        {nom && (
          <div>
            <div className="v-total">{euro(moi?.ca ?? 0)}</div>
            <p className="muted">{moi ? `${moi.n} commande${moi.n > 1 ? 's' : ''}, ${euro(Math.round(moi.ca / moi.n * 100) / 100)} en moyenne` : 'Votre première commande apparaîtra ici.'}</p>
          </div>
        )}
        {moi && (
          <table className="table"><tbody>
            {Object.entries(moi.articles).sort((a, b) => b[1] - a[1]).map(([a, n]) => <tr key={a}><td>{a}</td><td style={{ textAlign: 'right', fontWeight: 800 }}>{n}</td></tr>)}
          </tbody></table>
        )}
        {autres.length > 0 && (
          <table className="table">
            <thead><tr><th>{nom ? 'Le reste de l’équipe' : 'Équipe'}</th><th style={{ textAlign: 'right' }}>Commandes</th><th style={{ textAlign: 'right' }}>Ventes</th></tr></thead>
            <tbody>{autres.map(([s, v]) => <tr key={s}><td>{s}</td><td style={{ textAlign: 'right' }}>{v.n}</td><td style={{ textAlign: 'right', fontWeight: 800 }}>{euro(v.ca)}</td></tr>)}</tbody>
          </table>
        )}
      </div>
    </Sheet>
  )
}
