// Commande en ligne : les PRIX SONT RECALCULÉS CÔTÉ SERVEUR à partir du menu en base.
// Le navigateur du client n'envoie que des identifiants et des quantités.
import { supabase } from '@/lib/supabase'
import { COMPLEMENTS } from '@/lib/menu'
import { nomTable, tableConnue } from '@/lib/commandes'
import { getVariantes, nomAvecVariante } from '@/lib/prix'
import type { MenuItem } from '@/lib/types'

export const dynamic = 'force-dynamic'

type Article = { plat_id: number; variante?: string; complement_id?: number | null; quantite: number; remarque?: string }
type Corps = { nom: string; tel: string; heure: string; type: 'sur place' | 'à emporter'; note?: string; items: Article[]; site?: string; table?: string }

// Limite simple, par instance serveur, sur 10 minutes. Au restaurant, tous les clients partagent
// l'adresse du Wi-Fi : la limite se compte alors par table, avec un plafond plus haut pour l'adresse.
const essais = new Map<string, number[]>()
function limite(ip: string, max = 5) {
  const now = Date.now()
  const l = (essais.get(ip) || []).filter(t => now - t < 10 * 60_000)
  l.push(now); essais.set(ip, l)
  if (essais.size > 2000) essais.delete(essais.keys().next().value!)
  return l.length > max
}

const propre = (s: unknown, max: number) => String(s ?? '').replace(/[<>]/g, '').replace(/—/g, '-').replace(/\s+/g, ' ').trim().slice(0, max)
const err = (message: string, status = 400) => Response.json({ ok: false, message }, { status })

export async function POST(req: Request) {
  // Seul notre site peut envoyer une commande, et rien de démesuré
  const origine = req.headers.get('origin')
  if (origine && origine.replace(/^https?:\/\//, '') !== req.headers.get('host')) return err('Requête refusée', 403)
  if (!req.headers.get('content-type')?.startsWith('application/json')) return err('Requête invalide', 415)
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local'

  let b: Corps
  try {
    const texte = await req.text()
    if (texte.length > 20_000) return err('Requête trop longue', 413)
    b = JSON.parse(texte)
    if (!b || typeof b !== 'object') throw 0
  } catch { return err('Requête invalide') }
  const table = b.table == null ? null : tableConnue(b.table)
  if (b.table != null && !table) return err('Table inconnue. Scannez de nouveau le QR code de votre table.')
  if (table ? limite(`${ip}|${table}`) || limite(`${ip}|salle`, 40) : limite(ip)) {
    return err(table ? 'Trop de commandes en peu de temps. Faites signe à la serveuse.' : 'Trop de commandes en peu de temps. Merci d’appeler le restaurant.', 429)
  }
  if (b.site) return Response.json({ ok: true, id: 0 }) // piège à robots (champ caché)

  const nom = propre(b.nom, 60)
  const tel = propre(b.tel, 20)
  const heure = propre(b.heure, 5)
  const type = b.type === 'à emporter' ? 'à emporter' : 'sur place'
  const note = propre(b.note, 200)
  if (!table) {
    if (nom.length < 2) return err('Merci d’indiquer votre nom.')
    if (!/^(\+?\d[\d .-]{7,17}\d)$/.test(tel)) return err('Numéro de téléphone invalide.')
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(heure)) return err('Heure d’arrivée invalide.')
  }
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 40) return err('Panier vide.')

  // Base verrouillée : la fonction SQL recalcule tout elle-même (c'est le seul chemin ouvert au public)
  const rpc = await supabase.rpc('commander_en_ligne', { p: { ...(table ? { table } : {}), nom, tel, heure, type, note, items: b.items } })
  if (!rpc.error) {
    const { code, ...corps } = rpc.data as { ok: boolean; code?: number }
    return Response.json(corps, { status: corps.ok ? 200 : code ?? 400 })
  }
  if (rpc.error.code !== 'PGRST202') return err('Le restaurant est momentanément injoignable. Réessayez.', 503)

  // Ancien fonctionnement, tant que la migration de sécurité n'est pas appliquée
  const ids = [...new Set(b.items.map(i => Number(i.plat_id)).filter(Number.isFinite))]
  const { data: menu, error } = await supabase.from('menu').select('*').in('id', ids).eq('disponible', true)
  if (error) return err('Le restaurant est momentanément injoignable. Réessayez.', 503)

  const lignes = []
  for (const it of b.items) {
    const m = (menu as MenuItem[] | null)?.find(x => x.id === Number(it.plat_id))
    if (!m) return err('Un article vient de passer en rupture de stock. Retirez-le de votre commande.', 409)
    const q = Math.round(Number(it.quantite))
    if (!(q >= 1 && q <= 20)) return err('Quantité invalide.')
    const vs = getVariantes({ ...m, prix_entier: Number(m.prix_entier), prix_demi: m.prix_demi == null ? null : Number(m.prix_demi) })
    const v = vs.find(x => x.libelle === (it.variante ?? '')) ?? vs[vs.length - 1]
    const comp = m.complement ? COMPLEMENTS.find(c => c.id === Number(it.complement_id)) : undefined
    const pu = Math.round((v.prix + (comp?.prix_supplement || 0)) * 100) / 100
    lignes.push({
      plat_id: m.id,
      nom_plat: nomAvecVariante(m.nom, v),
      complement_id: comp?.id ?? null,
      complement_nom: comp?.nom ?? null,
      quantite: q,
      prix_unitaire: pu,
      remarque: propre(it.remarque, 120),
      sous_total: Math.round(pu * q * 100) / 100,
      destination: m.destination || (m.categorie === 'plats' ? 'cuisine' : 'accueil'),
    })
  }
  const total = Math.round(lignes.reduce((s, l) => s + l.sous_total, 0) * 100) / 100

  const { data: cmd, error: e1 } = await supabase.from('commandes').insert({
    source: 'En ligne',
    table_ref: table ?? `${type} — ${heure} — ${nom} (${tel})`,
    statut: 'nouvelle',
    montant_total: total,
    notes: table ? [`QR code, ${nomTable(table)}`, nom, note].filter(Boolean).join(' · ') : `Commande en ligne · Arrivée prévue : ${heure} · ${type}${note ? ' · ' + note : ''}`,
  }).select('id').single()
  if (e1 || !cmd) return err('Impossible d’enregistrer la commande. Réessayez ou appelez-nous.', 500)

  const { error: e2 } = await supabase.from('lignes_commande').insert(lignes.map(l => ({ ...l, commande_id: cmd.id })))
  if (e2) {
    await supabase.from('commandes').delete().eq('id', cmd.id)
    return err('Impossible d’enregistrer la commande. Réessayez ou appelez-nous.', 500)
  }
  return Response.json({ ok: true, id: cmd.id, total })
}
