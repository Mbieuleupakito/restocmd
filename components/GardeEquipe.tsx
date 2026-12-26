'use client'
// Porte d'entrée de l'espace équipe : connexion + droits par écran. La base applique les mêmes règles.
import { useState, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { FournisseurEquipe, useEquipe, type RoleEquipe } from '@/lib/equipe'
import { supabase } from '@/lib/supabase'
import { Logo } from './ui'

const DROITS: Record<string, RoleEquipe[]> = {
  equipe: ['patron', 'accueil', 'cuisine'], cuisine: ['patron', 'accueil', 'cuisine'], accueil: ['patron', 'accueil'],
  historique: ['patron', 'accueil'], tables: ['patron', 'accueil'], patron: ['patron'], admin: ['patron'],
}
export const aDroit = (page: string, role: RoleEquipe | null) => !!role && (DROITS[page] ?? ['patron']).includes(role)

export function GardeEquipe({ children }: { children: ReactNode }) {
  return <FournisseurEquipe><Porte>{children}</Porte></FournisseurEquipe>
}

function Porte({ children }: { children: ReactNode }) {
  const { charge, verrouille, role, connecte, sortir } = useEquipe()
  const page = usePathname().split('/')[1]
  if (!charge) return <main className="porte" aria-busy="true"><Logo size={72} /><p className="muted">Ouverture</p></main>
  if (!verrouille || aDroit(page, role)) return children
  if (!connecte) return <Connexion />
  return (
    <main className="porte">
      <Logo size={64} />
      <h1 className="d">Écran réservé</h1>
      <p className="muted">{role ? 'Ce compte n’a pas accès à cet écran.' : 'Ce compte ne fait pas partie de l’équipe.'}</p>
      {role && <Link className="btn btn-primary btn-lg" href="/equipe">Espace équipe</Link>}
      <button className="btn btn-dark btn-lg" onClick={sortir}>Changer de compte</button>
    </main>
  )
}

function Connexion() {
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const entrer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErreur(''); setEnvoi(true)
    const f = new FormData(e.currentTarget)
    const { error } = await supabase.auth.signInWithPassword({ email: String(f.get('email')).trim(), password: String(f.get('mdp')) })
    if (error) setErreur(error.status === 429 ? 'Trop d’essais. Attendez quelques minutes.' : error.status ? 'Adresse ou mot de passe incorrect.' : 'Pas de connexion Internet.')
    setEnvoi(false)
  }
  return (
    <main className="porte">
      <Logo size={64} />
      <h1 className="d">Espace équipe</h1>
      <form className="col" onSubmit={entrer}>
        <label className="col"><span>Adresse e-mail</span><input name="email" type="email" autoComplete="username" required /></label>
        <label className="col"><span>Mot de passe</span><input name="mdp" type="password" autoComplete="current-password" required /></label>
        {erreur && <p className="red" role="alert">{erreur}</p>}
        <button className="btn btn-primary btn-lg" disabled={envoi}>{envoi ? 'Connexion en cours' : 'Entrer'}</button>
      </form>
      <p className="muted">À faire une seule fois par tablette.</p>
    </main>
  )
}
