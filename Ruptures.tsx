'use client'
// Gestion des ruptures de stock en un geste (cuisine, accueil, patron).
import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Sheet } from './ui'
import { useMenu } from '@/lib/hooks'
import { basculerDispo } from '@/lib/actions'
import { CATEGORIES } from '@/lib/config'

export function Ruptures({ onClose, categories }: { onClose: () => void; categories?: string[] }) {
  const { menu, setMenu } = useMenu(true)
  const [q, setQ] = useState('')
  const liste = useMemo(
    () => menu
      .filter(m => !categories || categories.includes(m.categorie))
      .filter(m => !q || m.nom.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => Number(a.disponible) - Number(b.disponible) || a.nom.localeCompare(b.nom, 'fr')),
    [menu, q, categories],
  )
  const nbOff = menu.filter(m => !m.disponible && (!categories || categories.includes(m.categorie))).length

  const toggle = async (id: number, dispo: boolean) => {
    setMenu(m => m.map(x => (x.id === id ? { ...x, disponible: dispo } : x)))
    try { await basculerDispo(id, dispo) } catch { setMenu(m => m.map(x => (x.id === id ? { ...x, disponible: !dispo } : x))) }
  }

  return (
    <Sheet titre={<>Ruptures de stock {nbOff > 0 && <span className="tag st-nouvelle" style={{ marginLeft: 8, verticalAlign: 'middle' }}>{nbOff} épuisé{nbOff > 1 ? 's' : ''}</span>}</>} onClose={onClose}>
      <p className="muted" style={{ marginBottom: 12 }}>Touchez un plat pour le marquer <b className="red">épuisé</b> : il disparaît aussitôt de l’accueil et de la commande en ligne.</p>
      <div className="search" style={{ marginBottom: 12 }}>
        <Search className="ico" size={20} />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Chercher un plat…" />
      </div>
      <div className="col" style={{ gap: 8 }}>
        {liste.map(m => (
          <button key={m.id} onClick={() => toggle(m.id, !m.disponible)} className="cart-line" style={{ textAlign: 'left', borderColor: m.disponible ? undefined : 'var(--red)' }}>
            <span style={{ fontSize: '1.3rem' }}>{CATEGORIES.find(c => c.id === m.categorie)?.emoji}</span>
            <span className="info"><span className="nm" style={{ textDecoration: m.disponible ? 'none' : 'line-through' }}>{m.nom}</span></span>
            <span className={`tag ${m.disponible ? 'st-prete' : 'st-nouvelle'}`}>{m.disponible ? 'Disponible' : 'Épuisé'}</span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}
