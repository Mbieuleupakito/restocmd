// Lecture du menu côté serveur (page publique). Le menu est la seule table lisible sans compte.
import 'server-only'
import { SUPABASE_CLE, SUPABASE_URL } from './supabase'
import type { MenuItem } from './types'

export async function lireMenu(): Promise<MenuItem[]> {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/menu?select=*&disponible=eq.true&order=nom`, {
      headers: { apikey: SUPABASE_CLE }, next: { revalidate: 60 }, signal: AbortSignal.timeout(4000),
    })
    if (!r.ok) return []
    const lignes = (await r.json()) as MenuItem[]
    return lignes.map(m => ({ ...m, prix_entier: Number(m.prix_entier), prix_demi: m.prix_demi == null ? null : Number(m.prix_demi) }))
  } catch { return [] }
}
