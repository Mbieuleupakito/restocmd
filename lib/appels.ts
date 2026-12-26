// Appels depuis une table (serveuse, addition) : messages instantanés, rien n'est enregistré en base.
import { supabase } from './supabase'
import { tableConnue } from './commandes'

export type Motif = 'serveuse' | 'addition'
export type Appel = { id: string; table: string; motif: Motif; t: number }
const CANAL = 'appels-salle'

/** Côté client. Renvoie true si un écran d'accueil ouvert a bien reçu l'appel. */
export function appeler(table: string, motif: Motif): Promise<boolean> {
  return new Promise(fin => {
    const id = crypto.randomUUID()
    const ch = supabase.channel(CANAL)
    let clos = false
    const finir = (ok: boolean) => { if (clos) return; clos = true; clearTimeout(t); supabase.removeChannel(ch); fin(ok) }
    const t = setTimeout(() => finir(false), 6000)
    ch.on('broadcast', { event: 'recu' }, ({ payload }) => { if (payload?.id === id) finir(true) })
      .subscribe(s => { if (s === 'SUBSCRIBED') ch.send({ type: 'broadcast', event: 'appel', payload: { id, table, motif } }) })
  })
}

/** Côté accueil. */
export function ecouterAppels(surAppel: (a: Appel) => void) {
  const ch = supabase.channel(CANAL)
  ch.on('broadcast', { event: 'appel' }, ({ payload }) => {
    const table = tableConnue(payload?.table)
    if (!table || typeof payload?.id !== 'string') return
    surAppel({ id: payload.id.slice(0, 40), table, motif: payload.motif === 'addition' ? 'addition' : 'serveuse', t: Date.now() })
    ch.send({ type: 'broadcast', event: 'recu', payload: { id: payload.id.slice(0, 40) } })
  }).subscribe()
  return () => { supabase.removeChannel(ch) }
}
