'use client'
import Link from 'next/link'
import { BarChart3, BookOpen, ChefHat, ConciergeBell, LayoutDashboard, LogOut, QrCode, Store } from 'lucide-react'
import { Logo } from '@/components/ui'
import { aDroit } from '@/components/GardeEquipe'
import { useEquipe } from '@/lib/equipe'

const GRANDS = [
  { id: 'accueil', titre: 'Accueil', desc: 'Prendre les commandes, servir, imprimer', Icon: ConciergeBell },
  { id: 'cuisine', titre: 'Cuisine', desc: 'Les plats à préparer, avec alarme', Icon: ChefHat },
]
const PETITS = [
  { id: 'patron', titre: 'Patron', Icon: LayoutDashboard },
  { id: 'historique', titre: 'Historique', Icon: BarChart3 },
  { id: 'tables', titre: 'QR codes', Icon: QrCode },
  { id: 'admin', titre: 'Carte et prix', Icon: BookOpen },
]

export default function PageEquipe() {
  const { verrouille, role, sortir } = useEquipe()
  const visible = (x: { id: string }) => !verrouille || aDroit(x.id, role)
  return (
    <main className="portail">
      <header><Logo size={52} /><h1 className="d">Le Bassamba</h1>
        {verrouille && <button className="btn btn-dark" onClick={sortir}><LogOut size={18} /> Déconnecter</button>}
      </header>
      <nav aria-label="Écrans de l’équipe">
        {GRANDS.filter(visible).map(({ id, titre, desc, Icon }) => <Link key={id} href={`/${id}`} className={`p-grand p-${id}`}><Icon size={52} strokeWidth={1.8} /><span><b className="d">{titre}</b>{desc}</span></Link>)}
        <div className="p-petits">
          {PETITS.filter(visible).map(({ id, titre, Icon }) => <Link key={id} href={`/${id}`}><Icon size={24} />{titre}</Link>)}
          <Link href="/commander"><Store size={24} />Page des clients</Link>
        </div>
      </nav>
    </main>
  )
}
