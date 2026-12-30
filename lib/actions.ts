// Écritures en base, centralisées.
import { supabase } from './supabase'
import { totalLignes } from './prix'
import type { Ligne, Source, Statut } from './types'

export async function changerStatut(id: number, statut: Statut) {
  const { error } = await supabase.from('commandes').update({ statut, heure_modif: new Date().toISOString() }).eq('id', id)
  if (error) throw error
}

/** Nettoie les lignes : jamais de ligne vide, quantités entières positives, sous-totaux recalculés. */
export function lignesPropres(lignes: Ligne[]) {
  return lignes
    .filter(l => l.nom_plat && l.nom_plat.trim() && l.quantite > 0)
    .map(l => {
      const q = Math.max(1, Math.round(Number(l.quantite)))
      const pu = Math.round(Number(l.prix_unitaire) * 100) / 100
      return {
        plat_id: l.plat_id,
        nom_plat: l.nom_plat.trim().slice(0, 120),
        complement_id: l.complement_id,
        complement_nom: l.complement_nom,
        quantite: q,
        prix_unitaire: pu,
        remarque: (l.remarque || '').trim().slice(0, 200),
        sous_total: Math.round(q * pu * 100) / 100,
        destination: l.destination,
      }
    })
}

export class Rupture extends Error {}

export async function creerCommande(p: { source: Source; table_ref: string; notes: string; lignes: Ligne[] }) {
  const lignes = lignesPropres(p.lignes)
  if (!lignes.length) throw new Error('Panier vide')
  // Dernière vérification : la cuisine a pu mettre un plat en rupture pendant la prise de commande
  const ids = lignes.flatMap(l => (l.plat_id ? [l.plat_id] : []))
  if (ids.length) {
    const { data: off } = await supabase.from('menu').select('nom').in('id', ids).eq('disponible', false)
    if (off?.length) throw new Rupture(`Rupture de stock : ${off.map((m: { nom: string }) => m.nom).join(', ')}. Retirez de la commande pour l’envoyer.`)
  }
  const { data: cmd, error } = await supabase
    .from('commandes')
    .insert({ source: p.source, table_ref: p.table_ref.trim(), statut: 'nouvelle', montant_total: totalLignes(lignes), notes: p.notes.trim() })
    .select('id')
    .single()
  if (error || !cmd) throw error || new Error('Création impossible')
  const { error: e2 } = await supabase.from('lignes_commande').insert(lignes.map(l => ({ ...l, commande_id: cmd.id })))
  if (e2) {
    // Pas de commande fantôme sans lignes
    await supabase.from('commandes').delete().eq('id', cmd.id)
    throw e2
  }
  return cmd.id as number
}

export async function modifierCommande(id: number, p: { source: Source; table_ref: string; notes: string; lignes: Ligne[] }) {
  const lignes = lignesPropres(p.lignes)
  if (!lignes.length) throw new Error('Panier vide')
  // On insère d'abord les nouvelles lignes, puis on supprime les anciennes : jamais de commande vide en cuisine.
  const { data: anciennes } = await supabase.from('lignes_commande').select('id').eq('commande_id', id)
  const { error: e1 } = await supabase.from('lignes_commande').insert(lignes.map(l => ({ ...l, commande_id: id })))
  if (e1) throw e1
  const ids = (anciennes || []).map((l: { id: number }) => l.id)
  if (ids.length) await supabase.from('lignes_commande').delete().in('id', ids)
  const { error } = await supabase
    .from('commandes')
    .update({ source: p.source, table_ref: p.table_ref.trim(), notes: p.notes.trim(), montant_total: totalLignes(lignes), heure_modif: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

export async function supprimerCommande(id: number) {
  await supabase.from('lignes_commande').delete().eq('commande_id', id)
  const { error } = await supabase.from('commandes').delete().eq('id', id)
  if (error) throw error
}

export async function basculerDispo(id: number, disponible: boolean) {
  const { data, error } = await supabase.from('menu').update({ disponible }).eq('id', id).select('id')
  if (error || !data?.length) throw error ?? new Error('Rien n’a changé')
}
