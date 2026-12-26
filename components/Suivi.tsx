'use client'
// Suivi de commande : la marmite suit l'état réel de la cuisine.
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { numero } from '@/lib/commandes'
import { euro } from '@/lib/prix'
import { RESTAURANT } from '@/lib/menu'
import type { Statut } from '@/lib/types'
import { Marmite } from './Marmite'

export type CommandeSuivie = { id: number; jeton?: string | null; total: number; nom: string; heure: string }

const ETAPES: { s: Statut[]; t: string }[] = [
  { s: ['nouvelle'], t: 'Reçue' },
  { s: ['en_preparation'], t: 'En cuisine' },
  { s: ['prete', 'servie'], t: 'Prête' },
]

export function Suivi({ c, onNouvelle }: { c: CommandeSuivie; onNouvelle: () => void }) {
  const [statut, setStatut] = useState<Statut>('nouvelle')
  const { id, jeton } = c
  useEffect(() => {
    let vivant = true
    const lire = async () => {
      // Avec la base verrouillée, seul le jeton secret remis au client permet de lire l'état.
      const { data } = jeton
        ? await supabase.rpc('suivre_commande', { p_jeton: jeton })
        : await supabase.from('commandes').select('statut').eq('id', id).maybeSingle().then(r => ({ data: r.data?.statut }))
      if (vivant && data) setStatut(data as Statut)
    }
    lire()
    const t = setInterval(() => { if (!document.hidden) lire() }, 15_000)
    return () => { vivant = false; clearInterval(t) }
  }, [id, jeton])

  const etape = Math.max(0, ETAPES.findIndex(e => e.s.includes(statut)))
  const prenom = c.nom.trim().split(' ')[0]
  const titre = statut === 'annulee' ? 'Commande annulée' : etape === 0 ? `Merci ${prenom}` : etape === 1 ? 'C’est sur le feu' : 'C’est prêt'
  const texte = statut === 'annulee' ? `Appelez-nous au ${RESTAURANT.tel}, nous allons vous aider.`
    : etape === 0 ? `Votre commande est arrivée au restaurant. On vous attend à ${c.heure}.`
    : etape === 1 ? `La cuisine prépare vos plats pour ${c.heure}.`
    : 'Vos plats vous attendent au restaurant.'

  return (
    <section className="suivi" data-etape={statut === 'annulee' ? 'x' : etape}>
      <div className="suivi-scene">
        <Marmite interactif reglage={{ ouverture: etape === 2 ? 1 : 0, feu: etape === 1 ? 1 : 0, envol: etape === 2 ? 1 : 0, plat: 1, recul: etape === 2 ? 1 : 0.86, dy: etape === 2 ? 0.05 : -0.04 }} />
      </div>
      <div className="suivi-texte">
        <h1 aria-live="polite">{titre}</h1>
        <p>{texte}</p>
        {statut !== 'annulee' && (
          <ol className="suivi-etapes">
            {ETAPES.map((e, i) => <li key={e.t} className={i <= etape ? 'fait' : ''} aria-current={i === etape ? 'step' : undefined}>{e.t}</li>)}
          </ol>
        )}
        <dl>
          <div><dt>Commande</dt><dd>{numero(id)}</dd></div>
          <div><dt>À régler sur place</dt><dd>{euro(c.total)}</dd></div>
          <div><dt>Adresse</dt><dd>41 bis rue Championnet, Paris 18e</dd></div>
        </dl>
        <div className="s-actions">
          <a className="s-btn s-btn-encre" href={`tel:${RESTAURANT.tel.replace(/\s/g, '')}`}>Appeler le restaurant</a>
          <button className="s-btn s-btn-contour" onClick={onNouvelle}>Nouvelle commande</button>
        </div>
      </div>
    </section>
  )
}
