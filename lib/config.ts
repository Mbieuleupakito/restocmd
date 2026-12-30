// Configuration centrale : catégories, sources, statuts, réglages d'alerte.
// Une seule source de vérité (avant : copiée dans 3 fichiers).
import type { Destination, Source, Statut } from './types'

export const CATEGORIES: { id: string; nom: string; destination: Destination; alcool?: boolean }[] = [
  { id: 'plats',      nom: 'Plats',      destination: 'cuisine' },
  { id: 'bieres',     nom: 'Bières',     destination: 'accueil', alcool: true },
  { id: 'vins',       nom: 'Vins',       destination: 'accueil', alcool: true },
  { id: 'sodas',      nom: 'Sodas',      destination: 'accueil' },
  { id: 'champagnes', nom: 'Champagnes', destination: 'accueil', alcool: true },
  { id: 'whiskys',    nom: 'Whiskys',    destination: 'accueil', alcool: true },
  { id: 'formules',   nom: 'Formules',   destination: 'accueil' },
]

/** Mention légale affichée avant les boissons alcoolisées. */
export const MENTION_ALCOOL = 'Vente interdite aux moins de 18 ans. L’abus d’alcool est dangereux pour la santé, à consommer avec modération.'

export const destinationDe = (categorie: string): Destination =>
  CATEGORIES.find(c => c.id === categorie)?.destination ?? 'cuisine'

export const SOURCES_SALLE: { id: Source; label: string }[] = [
  { id: 'Présentiel', label: 'Sur place' },
  { id: 'À emporter', label: 'À emporter' },
  { id: 'Deliveroo',  label: 'Deliveroo' },
  { id: 'Uber Eats',  label: 'Uber Eats' },
]

export const sourceClass = (s: string) =>
  s === 'Deliveroo' ? 'src-deliveroo'
  : s === 'Uber Eats' ? 'src-ubereats'
  : s === 'À emporter' ? 'src-emporter'
  : s === 'En ligne' ? 'src-enligne'
  : 'src-salle'

export const sourceLabel = (s: string) => (s === 'Présentiel' ? 'Sur place' : s)

export const STATUTS: Record<Statut, { label: string; cls: string }> = {
  nouvelle:       { label: 'Nouvelle',      cls: 'st-recue' },
  en_preparation: { label: 'En cuisine',    cls: 'st-prep' },
  prete:          { label: 'Prête',         cls: 'st-prete' },
  servie:         { label: 'Servie',        cls: 'st-servie' },
  annulee:        { label: 'Annulée',       cls: 'st-annulee' },
}

/** Codes d'accès (simple barrière, pas une vraie sécurité — voir README). */
export const CODES = { admin: '1234', patron: '0000', tablette: '2580' }

/** Adresse du site, imprimée dans les QR codes des tables. */
export const SITE_URL = 'https://restocmd.vercel.app'
/** Livraison à domicile : assurée par les plateformes. */
export const LIVRAISON = { nom: 'Uber Eats', url: 'https://www.ubereats.com/fr/store/le-bassamba/U2xfkLwESiK49Xnf1oPmlg' }

/** Alarme cuisine : répétition et arrêt automatique. */
export const ALARME = {
  repetitionMs: 2500,
  dureeMaxMs: 60_000,
}

/** Commandes en ligne : combien de minutes avant l'arrivée lancer la préparation. */
export const AVANCE_PREPARATION_MIN = 25

/** Chronomètre cuisine (minutes). */
export const SEUILS_ATTENTE = { attention: 10, urgent: 20 }

/** Liste des courses : produits à noter d'un seul geste. */
export const PRODUITS_COURANTS = ['Tomates', 'Oignons', 'Piment', 'Plantain', 'Riz', 'Huile', 'Poisson', 'Viande', 'Poulet', 'Porc', 'Crevettes', 'Arachides', 'Ndolé', 'Bobolo', 'Attiéké', 'Gaz']

/** Tables de la salle : plan de l'accueil, QR codes, commande à table. */
export const TABLES_RAPIDES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Bar', 'Terrasse']
