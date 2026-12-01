'use client'
import { useRouter } from 'next/navigation'
import { useState, type CSSProperties } from 'react'
import { BarChart3, ChefHat, ChevronRight, ConciergeBell, Globe, LayoutDashboard, Settings } from 'lucide-react'
import { Logo, PinPad, Sheet } from '@/components/ui'
import { CODES } from '@/lib/config'
import { RESTAURANT } from '@/lib/menu'

const ROLES = [
  { id: 'accueil', titre: 'Accueil', desc: 'Prendre les commandes, boissons, tickets', c: 'var(--red-hi)', Icon: ConciergeBell, path: '/accueil' },
  { id: 'cuisine', titre: 'Cuisine', desc: 'Plats à préparer, alertes sonores', c: 'var(--green)', Icon: ChefHat, path: '/cuisine' },
  { id: 'patron', titre: 'Patron', desc: 'Chiffres du jour, de la semaine, contrôle', c: 'var(--blue)', Icon: LayoutDashboard, path: '/patron' },
  { id: 'historique', titre: 'Historique', desc: '7 derniers jours, ventes par heure', c: 'var(--gold)', Icon: BarChart3, path: '/historique' },
]

export default function Home() {
  const router = useRouter()
  const [admin, setAdmin] = useState(false)

  return (
    <main className="home">
      <div className="col" style={{ alignItems: 'center', gap: 12, textAlign: 'center' }}>
        <Logo size={72} />
        <h1 className="d" style={{ fontSize: 'clamp(3rem, 11vw, 6rem)', color: 'var(--red-hi)', letterSpacing: '.1em', textShadow: '0 0 60px rgba(212,26,26,.35)' }}>
          LE BASSAMBA
        </h1>
        <div style={{ width: 56, height: 3, background: 'var(--gold)', borderRadius: 3 }} />
        <p className="label" style={{ letterSpacing: '.3em' }}>Qui êtes-vous ?</p>
      </div>

      <nav className="home-roles" aria-label="Choisir un espace">
        {ROLES.map(({ id, titre, desc, c, Icon, path }) => (
          <button key={id} className="role-card" style={{ '--c': c } as CSSProperties} onClick={() => router.push(path)}>
            <span className="ic"><Icon size={28} /></span>
            <span className="t">{titre}</span>
            <span className="s">{desc}</span>
            <ChevronRight className="go" size={22} />
          </button>
        ))}
      </nav>

      <div className="row wrap center" style={{ gap: 10 }}>
        <button className="btn btn-gold btn-lg" onClick={() => router.push('/commander')}>
          <Globe size={20} /> Page de commande clients
        </button>
        <button className="btn btn-outline btn-lg" onClick={() => setAdmin(true)}>
          <Settings size={20} /> Gérer le menu
        </button>
      </div>

      <p className="faint" style={{ fontSize: '.8rem', textAlign: 'center' }}>
        {RESTAURANT.adresse} — {RESTAURANT.codePostal} {RESTAURANT.ville} · Métro ligne 4
      </p>

      {admin && (
        <Sheet titre="Administration" onClose={() => setAdmin(false)}>
          <PinPad
            titre="Code administrateur"
            onValide={pin => {
              if (pin !== CODES.admin) return false
              sessionStorage.setItem('acces-admin', '1')
              router.push('/admin')
              return true
            }}
          />
        </Sheet>
      )}
    </main>
  )
}
