// Chiffres du restaurant : périodes, lecture complète de la base (par pages de 1000) et calculs.
import { supabase } from './supabase'
import { debutJour, estQr, lireNotes } from './commandes'
import type { Commande, Ligne } from './types'

export type Cmd = Omit<Commande, 'lignes'>
export type LigneStat = Pick<Ligne, 'commande_id' | 'plat_id' | 'nom_plat' | 'quantite' | 'sous_total' | 'destination'>
export type Periode = 'jour' | 'hier' | '7j' | '30j' | 'mois' | string // ou une date AAAA-MM-JJ
export const PERIODES: { id: Periode; nom: string }[] = [
  { id: 'jour', nom: 'Aujourd’hui' }, { id: 'hier', nom: 'Hier' }, { id: '7j', nom: '7 jours' }, { id: '30j', nom: '30 jours' }, { id: 'mois', nom: 'Ce mois-ci' },
]

const plus = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }

/** Bornes de la période, et de celle qui sert de comparaison (même durée, mêmes jours de la semaine quand c'est possible). */
export function bornes(p: Periode, maintenant = new Date()) {
  const auj = debutJour(maintenant), demain = plus(auj, 1)
  const [debut, fin, recul] = p === 'jour' ? [auj, demain, 7] : p === 'hier' ? [plus(auj, -1), auj, 7] : p === '7j' ? [plus(auj, -6), demain, 7] : p === '30j' ? [plus(auj, -29), demain, 30]
    : p === 'mois' ? [new Date(auj.getFullYear(), auj.getMonth(), 1), demain, 0] : [debutJour(new Date(`${p}T12:00`)), plus(debutJour(new Date(`${p}T12:00`)), 1), 7]
  const arret = fin > maintenant ? maintenant : fin // à la même heure, pour comparer ce qui est comparable
  const avant = (d: Date) => { if (recul) return plus(d, -recul); const x = new Date(d); const j = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() - 1); x.setDate(Math.min(j, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return x }
  return { debut, fin, avantDebut: avant(debut), avantFin: avant(arret), unJour: +fin - +debut < 26 * 3600_000 }
}

async function toutLire<T>(page: (de: number, a: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const res: T[] = []
  for (let i = 0; i < 40; i++) {
    const { data, error } = await page(i * 1000, i * 1000 + 999)
    if (error) throw error
    res.push(...((data as T[]) ?? []))
    if (((data as T[]) ?? []).length < 1000) break
  }
  return res
}

export async function lireCommandes(de: Date, a: Date): Promise<Cmd[]> {
  const l = await toutLire<Cmd>((x, y) => supabase.from('commandes').select('id,source,table_ref,statut,montant_total,heure_creation,heure_modif,notes')
    .gte('heure_creation', de.toISOString()).lt('heure_creation', a.toISOString()).order('id').range(x, y))
  return l.map(c => ({ ...c, montant_total: Number(c.montant_total) || 0 }))
}
export async function lireLignes(cmds: Cmd[]): Promise<LigneStat[]> {
  if (!cmds.length) return []
  const ids = new Set(cmds.map(c => c.id)), min = Math.min(...ids), max = Math.max(...ids)
  const l = await toutLire<LigneStat>((x, y) => supabase.from('lignes_commande').select('commande_id,plat_id,nom_plat,quantite,sous_total,destination')
    .gte('commande_id', min).lte('commande_id', max).order('id').range(x, y))
  return l.filter(x => ids.has(x.commande_id!)).map(x => ({ ...x, sous_total: Number(x.sous_total) || 0 }))
}

export const valides = (l: Cmd[]) => l.filter(c => c.statut !== 'annulee')
export const somme = (l: Cmd[]) => l.reduce((s, c) => s + c.montant_total, 0)
const sansTaille = (n: string) => n.replace(/\s*\((demi-plat|plat entier|normal|grand|petit)\)$/i, '')

export type Rang = { nom: string; n: number; ca: number }
export function classement(lignes: LigneStat[]): Rang[] {
  const m: Record<string, Rang> = {}
  lignes.forEach(l => { const nom = sansTaille(l.nom_plat); const r = (m[nom] ||= { nom, n: 0, ca: 0 }); r.n += l.quantite; r.ca += l.sous_total })
  return Object.values(m).sort((a, b) => b.n - a.n || b.ca - a.ca)
}
export function regrouper(cmds: Cmd[], cle: (c: Cmd) => string | null): Rang[] {
  const m: Record<string, Rang> = {}
  cmds.forEach(c => { const nom = cle(c); if (!nom) return; const r = (m[nom] ||= { nom, n: 0, ca: 0 }); r.n++; r.ca += c.montant_total })
  return Object.values(m).sort((a, b) => b.ca - a.ca)
}

/** Ventes par personne : la serveuse notée sur la commande, sinon les commandes passées par les clients eux-mêmes. */
export const vendeur = (c: Cmd) => lireNotes(c.notes).serveuse || (estQr(c) ? 'Clients (QR code)' : c.source === 'En ligne' ? 'Clients (en ligne)' : c.source === 'Deliveroo' || c.source === 'Uber Eats' ? c.source : 'Sans prénom')
export function parServeuse(cmds: Cmd[], lignes: LigneStat[]) {
  const qui = new Map(cmds.map(c => [c.id, vendeur(c)])), par: Record<string, LigneStat[]> = {}
  lignes.forEach(l => { const v = qui.get(l.commande_id!); if (v) (par[v] ||= []).push(l) })
  return regrouper(cmds, vendeur).map(r => ({ ...r, articles: (par[r.nom] ?? []).reduce((s, l) => s + l.quantite, 0), top: classement(par[r.nom] ?? [])[0]?.nom ?? '' }))
}
