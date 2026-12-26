'use client'
// Connexion de l'équipe. Tant que la migration de sécurité n'est pas appliquée en base,
// l'application garde l'ancien fonctionnement (codes à 4 chiffres).
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from './supabase'

export type RoleEquipe = 'patron' | 'accueil' | 'cuisine'
type Etat = { charge: boolean; verrouille: boolean; role: RoleEquipe | null; connecte: boolean }
type Ctx = Etat & { sortir: () => Promise<void> }

const Contexte = createContext<Ctx>({ charge: true, verrouille: false, role: null, connecte: false, sortir: async () => {} })
export const useEquipe = () => useContext(Contexte)
const CLE = 'bassamba-base-verrouillee'
const CLE_ROLE = 'bassamba-role'

async function baseVerrouillee() {
  const { data, error } = await supabase.rpc('securite_active').abortSignal(AbortSignal.timeout(6000))
  if (data === true) { localStorage.setItem(CLE, '1'); return true }
  if (error?.code === 'PGRST202') { localStorage.removeItem(CLE); return false }
  return localStorage.getItem(CLE) === '1' // réseau coupé : dernier état connu
}

export function FournisseurEquipe({ children }: { children: ReactNode }) {
  const [e, setE] = useState<Etat>({ charge: false, verrouille: false, role: null, connecte: false })
  useEffect(() => {
    let vivant = true
    const lire = async () => {
      const verrouille = await baseVerrouillee().catch(() => localStorage.getItem(CLE) === '1')
      const { data: { session } } = await supabase.auth.getSession()
      let role: RoleEquipe | null = null
      if (session) {
        const { data, error } = await supabase.from('equipe').select('role').maybeSingle()
        role = (data?.role as RoleEquipe) ?? null
        if (role) localStorage.setItem(CLE_ROLE, role)
        else if (error) role = localStorage.getItem(CLE_ROLE) as RoleEquipe | null // coupure : la base reste juge
      }
      if (vivant) setE({ charge: true, verrouille, role, connecte: !!session })
    }
    lire()
    const { data: { subscription } } = supabase.auth.onAuthStateChange(evt => { if (evt === 'SIGNED_IN' || evt === 'SIGNED_OUT') setTimeout(lire, 0) })
    return () => { vivant = false; subscription.unsubscribe() }
  }, [])
  const sortir = useCallback(async () => { localStorage.removeItem(CLE_ROLE); await supabase.auth.signOut({ scope: 'local' }) }, [])
  return <Contexte.Provider value={{ ...e, sortir }}>{children}</Contexte.Provider>
}
