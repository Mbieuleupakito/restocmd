'use client'
// Ruptures de stock en un geste (cuisine, accueil, patron). Le plat reste sur la carte, grisé, et ne peut plus être commandé.
import { useMemo, useState } from 'react'
import { Check, PackageX, Search } from 'lucide-react'
import { Sheet, useToast } from './ui'
import { useMenu } from '@/lib/hooks'
import { basculerDispo } from '@/lib/actions'
import { sansAccent } from '@/lib/plats'
import type { MenuItem } from '@/lib/types'

export function Ruptures({ onClose, categories }: { onClose: () => void; categories?: string[] }) {
  const { menu, setMenu, charge } = useMenu()
  const toast = useToast()
  const [q, setQ] = useState('')
  const { en, hors } = useMemo(() => {
    const l = menu.filter(m => (!categories || categories.includes(m.categorie)) && sansAccent(m.nom).includes(sansAccent(q.trim()))).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
    return { en: l.filter(m => m.disponible), hors: l.filter(m => !m.disponible) }
  }, [menu, q, categories])

  const changer = async (m: MenuItem, dispo: boolean) => {
    const poser = (d: boolean) => setMenu(l => l.map(x => (x.id === m.id ? { ...x, disponible: d } : x)))
    poser(dispo)
    try { await basculerDispo(m.id, dispo); toast.show(dispo ? `${m.nom} : de nouveau en vente` : `${m.nom} : en rupture de stock`) }
    catch { poser(!dispo); toast.show('Pas de réseau, rien n’a changé. Réessayez.', 'err') }
  }
  const ligne = (m: MenuItem) => (
    <li key={m.id} className={m.disponible ? '' : 'off'}>
      <span>{m.nom}</span>
      {m.disponible
        ? <button className="btn btn-dark" onClick={() => changer(m, false)} aria-label={`Mettre ${m.nom} en rupture`}><PackageX size={18} /> Rupture</button>
        : <button className="btn btn-success" onClick={() => changer(m, true)} aria-label={`Remettre ${m.nom} en vente`}><Check size={18} /> Remettre en vente</button>}
    </li>
  )
  return (
    <Sheet titre="Ruptures de stock" onClose={onClose}>
      <p className="muted" style={{ marginBottom: 14 }}>Un plat en rupture devient gris chez le client et chez la serveuse : ils le voient, mais ne peuvent plus le commander.</p>
      <div className="search" style={{ marginBottom: 14 }}>
        <Search className="ico" size={20} />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Chercher un plat" aria-label="Chercher un plat" />
      </div>
      {hors.length > 0 && <><h3 className="r-titre">En rupture ({hors.length})</h3><ul className="r-liste">{hors.map(ligne)}</ul></>}
      {en.length > 0 && <><h3 className="r-titre">En vente ({en.length})</h3><ul className="r-liste">{en.map(ligne)}</ul></>}
      {charge && !en.length && !hors.length && <p className="muted">Aucun plat trouvé.</p>}
      {toast.node}
    </Sheet>
  )
}
