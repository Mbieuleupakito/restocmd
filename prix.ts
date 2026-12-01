// Prix, variantes (tailles / formats) et utilitaires d'affichage.
import type { Ligne, MenuItem, Variante } from './types'

const BOISSONS = ['bieres', 'vins', 'sodas', 'champagnes', 'whiskys', 'formules']

/**
 * Renvoie les variantes de prix d'un article.
 * 1. Si la colonne `variantes` existe (migration appliquée) et est remplie : on l'utilise telle quelle.
 * 2. Sinon, repli sur prix_demi / prix_entier avec un libellé adapté :
 *    - boissons → Petit / Grand (jamais « demi-plat »)
 *    - Porc tapé, Ailes de poulet → Demi-plat / Plat entier
 *    - autres plats (poissons, soupe…) → Normal / Grand
 */
export function getVariantes(item: MenuItem): Variante[] {
  if (Array.isArray(item.variantes) && item.variantes.length > 0) {
    return item.variantes
      .filter(v => v && v.libelle && Number.isFinite(Number(v.prix)))
      .map(v => ({ libelle: String(v.libelle), prix: Number(v.prix) }))
  }
  const entier = Number(item.prix_entier)
  if (item.a_demi_plat && item.prix_demi != null && Number(item.prix_demi) > 0 && Number(item.prix_demi) !== entier) {
    const demi = Number(item.prix_demi)
    if (BOISSONS.includes(item.categorie)) return [{ libelle: 'Petit', prix: demi }, { libelle: 'Grand', prix: entier }]
    if (/porc|aile/i.test(item.nom)) return [{ libelle: 'Demi-plat', prix: demi }, { libelle: 'Plat entier', prix: entier }]
    return [{ libelle: 'Normal', prix: demi }, { libelle: 'Grand', prix: entier }]
  }
  return [{ libelle: '', prix: entier }]
}

export const aVariantes = (item: MenuItem) => getVariantes(item).length > 1

export const prixMin = (item: MenuItem) => Math.min(...getVariantes(item).map(v => v.prix))

export const prixAffiche = (item: MenuItem) => {
  const vs = getVariantes(item)
  return vs.length > 1 ? vs.map(v => euro(v.prix, false)).join(' / ') : euro(vs[0].prix)
}

export function euro(n: number | string | null | undefined, symbole = true) {
  const v = Number(n) || 0
  const s = Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ',')
  return symbole ? `${s} €` : s
}

export const totalLignes = (lignes: Pick<Ligne, 'sous_total'>[]) =>
  Math.round(lignes.reduce((s, l) => s + (Number(l.sous_total) || 0), 0) * 100) / 100

export const nomAvecVariante = (nom: string, v: Variante) => (v.libelle ? `${nom} (${v.libelle.toLowerCase()})` : nom)

/** Deux lignes identiques (même plat, variante, complément, remarque) peuvent fusionner. */
export const memeLigne = (a: Ligne, b: Ligne) =>
  a.nom_plat === b.nom_plat && a.complement_id === b.complement_id && a.prix_unitaire === b.prix_unitaire &&
  (a.remarque || '') === (b.remarque || '') && a.destination === b.destination

export function ajouterOuFusionner(panier: Ligne[], l: Ligne): Ligne[] {
  const i = panier.findIndex(p => memeLigne(p, l))
  if (i === -1) return [...panier, l]
  return panier.map((p, j) => (j === i ? avecQuantite(p, p.quantite + l.quantite) : p))
}

export const avecQuantite = (l: Ligne, q: number): Ligne => ({
  ...l,
  quantite: q,
  sous_total: Math.round(q * Number(l.prix_unitaire) * 100) / 100,
})
