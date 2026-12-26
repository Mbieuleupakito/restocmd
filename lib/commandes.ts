// Utilitaires métier sur les commandes.
import { AVANCE_PREPARATION_MIN, TABLES_RAPIDES, sourceClass, sourceLabel } from './config'
import type { Commande } from './types'

export const numero = (id: number) => `#${String(id).padStart(3, '0')}`

export const minutesDepuis = (iso: string, now = Date.now()) =>
  Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000))

/** Durée lisible : « 12 min », « 1 h 05 », « 3 j ». */
export function duree(mins: number) {
  if (mins < 60) return `${mins} min`
  if (mins < 1440) return `${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, '0')}`
  return `${Math.floor(mins / 1440)} j`
}

export const heureCourte = (iso: string | Date) =>
  new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

export const debutJour = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }

export const estAujourdhui = (iso: string) => new Date(iso).toDateString() === new Date().toDateString()

/**
 * Infos d'une commande en ligne. Les commandes en ligne stockent aujourd'hui
 * « type — HH:MM — Nom (tel) » dans table_ref (en attendant des colonnes dédiées).
 */
export function infosEnLigne(c: Pick<Commande, 'source' | 'table_ref' | 'heure_creation'>) {
  if (c.source !== 'En ligne' || !c.table_ref || estQr(c)) return null
  const parts = c.table_ref.split('—').map(s => s.trim())
  const m = c.table_ref.match(/(\d{1,2})[:h](\d{2})/)
  let arrivee: Date | null = null
  if (m) {
    arrivee = new Date(c.heure_creation)
    arrivee.setHours(Number(m[1]), Number(m[2]), 0, 0)
    // Commande passée après minuit pour le lendemain, peu probable : on ignore.
  }
  const lancement = arrivee ? new Date(arrivee.getTime() - AVANCE_PREPARATION_MIN * 60000) : null
  return {
    type: parts[0] || '',
    heure: m ? `${m[1].padStart(2, '0')}:${m[2]}` : '',
    client: parts[2] || '',
    arrivee,
    lancement,
  }
}

/** Commande passée par le client depuis le QR code de sa table (table_ref = la table, sans tiret long). */
export const estQr = (c: Pick<Commande, 'source' | 'table_ref'>) => c.source === 'En ligne' && !!c.table_ref && !c.table_ref.includes('—')

/** Nom exact d'une table connue (« 4 », « Bar »), ou null. */
export const tableConnue = (t: unknown) => {
  const x = String(Array.isArray(t) ? t[0] : t ?? '').trim().replace(/^table\s+/i, '').toLowerCase()
  return TABLES_RAPIDES.find(n => n.toLowerCase() === x) ?? null
}
export const nomTable = (t: string) => (/^\d+$/.test(t.trim()) ? `Table ${t.trim()}` : t)

/** La serveuse est gardée au début des notes : « Servie par Awa | sans piment ». */
export function lireNotes(notes: string | null | undefined) {
  const m = (notes || '').match(/^Servie par ([^|]{1,24}?)\s*(?:\|\s*([\s\S]*))?$/)
  return m ? { serveuse: m[1].trim(), texte: (m[2] || '').trim() } : { serveuse: '', texte: (notes || '').trim() }
}
export const prenomPropre = (s: string) => { const x = s.replace(/[|<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24); return x && x[0].toUpperCase() + x.slice(1) }
export const ecrireNotes = (serveuse: string, texte: string) => {
  const s = prenomPropre(serveuse)
  return s ? `Servie par ${s}${texte.trim() ? ` | ${texte.trim()}` : ''}` : texte.trim()
}

/** Ce que le client ou la serveuse a vraiment écrit, sans les mentions ajoutées par l'application. */
export function noteUtile(notes: string | null | undefined) {
  const t = lireNotes(notes).texte
  return t.startsWith('Commande en ligne ·') ? t.split(' · ').slice(3).join(' · ') : t.startsWith('QR code,') ? t.split(' · ').slice(1).join(' · ') : t
}
/** D'où vient la commande, pour les étiquettes. */
export const origine = (c: Pick<Commande, 'source' | 'table_ref'>) =>
  estQr(c) ? { label: 'QR code', cls: 'src-qr' } : { label: sourceLabel(c.source), cls: sourceClass(c.source) }

/** Libellé court pour la table / référence (masque le téléphone en cuisine). */
export function libelleTable(c: Pick<Commande, 'source' | 'table_ref' | 'heure_creation'>, masquerTel = false) {
  const enLigne = infosEnLigne(c)
  if (enLigne) {
    const client = masquerTel ? enLigne.client.replace(/\s*\(.*\)\s*$/, '') : enLigne.client
    return `${client}${enLigne.type ? ' · ' + enLigne.type : ''}`
  }
  if (!c.table_ref) return ''
  return nomTable(c.table_ref)
}

export const trierParHeure = <T extends { heure_creation: string }>(arr: T[], asc = true) =>
  [...arr].sort((a, b) => (asc ? 1 : -1) * (new Date(a.heure_creation).getTime() - new Date(b.heure_creation).getTime()))
