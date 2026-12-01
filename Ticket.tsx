'use client'
// Aperçu + impression du ticket client (58 mm).
import { useMemo, useState } from 'react'
import { Printer } from 'lucide-react'
import { Sheet } from './ui'
import { imprimerHTML, ticketHTML } from '@/lib/ticket'
import { numero } from '@/lib/commandes'
import type { Commande } from '@/lib/types'

const PAIEMENTS = ['Espèces', 'Carte bancaire', 'Titre-restaurant', 'Déjà payé (plateforme)']

export function TicketSheet({ cmd, onClose }: { cmd: Commande; onClose: () => void }) {
  const [paiement, setPaiement] = useState(cmd.source === 'Deliveroo' || cmd.source === 'Uber Eats' ? PAIEMENTS[3] : '')
  const html = useMemo(() => ticketHTML(cmd, { paiement }), [cmd, paiement])
  return (
    <Sheet
      titre={`Ticket ${numero(cmd.id)}`}
      onClose={onClose}
      pied={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Fermer</button>
          <button className="btn btn-primary btn-lg grow" onClick={() => imprimerHTML(html)}><Printer size={20} /> Imprimer</button>
        </>
      }
    >
      <div className="col" style={{ gap: 14 }}>
        <div className="col" style={{ gap: 8 }}>
          <span className="label">Règlement (facultatif)</span>
          <div className="row wrap" style={{ gap: 8 }}>
            {PAIEMENTS.map(p => (
              <button key={p} className={`chip ${paiement === p ? 'on' : ''}`} onClick={() => setPaiement(paiement === p ? '' : p)}>{p}</button>
            ))}
          </div>
        </div>
        <iframe title="Aperçu du ticket" srcDoc={html}
          style={{ width: '100%', maxWidth: 300, height: 460, margin: '0 auto', display: 'block', border: 0, borderRadius: 10, background: '#fff', boxShadow: '0 10px 30px rgba(0,0,0,.5)' }} />
        <p className="faint" style={{ fontSize: '.78rem', textAlign: 'center' }}>Format imprimante thermique 58 mm · Document non fiscal</p>
      </div>
    </Sheet>
  )
}
