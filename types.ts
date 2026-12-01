// Types partagés par toutes les pages

export type Source = 'Présentiel' | 'À emporter' | 'Deliveroo' | 'Uber Eats' | 'En ligne'
export type Statut = 'nouvelle' | 'en_preparation' | 'prete' | 'servie' | 'annulee'
export type Destination = 'cuisine' | 'accueil'

export interface Ligne {
  id?: number
  commande_id?: number
  plat_id: number | null
  nom_plat: string
  complement_id: number | null
  complement_nom: string | null
  quantite: number
  prix_unitaire: number
  remarque: string
  sous_total: number
  destination: Destination
}

export interface Commande {
  id: number
  source: Source
  table_ref: string
  statut: Statut
  montant_total: number
  heure_creation: string
  heure_modif?: string
  notes: string
  lignes: Ligne[]
}

export interface Variante {
  libelle: string
  prix: number
}

export interface MenuItem {
  id: number
  categorie: string
  nom: string
  prix_demi: number | null
  prix_entier: number
  a_demi_plat: boolean
  complement: boolean
  disponible: boolean
  destination: Destination
  /** Colonne optionnelle (migration 2026-12-01). Absente tant que la migration n'est pas appliquée. */
  variantes?: Variante[] | null
}
