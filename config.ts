// Configuration centrale : catégories, sources, statuts, réglages d'alerte.
// Une seule source de vérité (avant : copiée dans 3 fichiers).
import type { Destination, Source, Statut } from './types'

export const CATEGORIES: { id: string; nom: string; destination: Destination; emoji: string }[] = [
  { id: 'plats',      nom: 'Plats',      destination: 'cuisine', emoji: '🍛' },
  { id: 'bieres',     nom: 'Bières',     destination: 'accueil', emoji: '🍺' },
  { id: 'vins',       nom: 'Vins',       destination: 'accueil', emoji: '🍷' },
  { id: 'sodas',      nom: 'Sodas',      destination: 'accueil', emoji: '🥤' },
  { id: 'champagnes', nom: 'Champagnes', destination: 'accueil', emoji: '🍾' },
  { id: 'whiskys',    nom: 'Whiskys',    destination: 'accueil', emoji: '🥃' },
  { id: 'formules',   nom: 'Formules',   destination: 'accueil', emoji: '🎯' },
]

export const destinationDe = (categorie: string): Destination =>
  CATEGORIES.find(c => c.id === categorie)?.destination ?? 'cuisine'

export const SOURCES_SALLE: { id: Source; label: string; emoji: string }[] = [
  { id: 'Présentiel', label: 'Sur place',  emoji: '🍽️' },
  { id: 'À emporter', label: 'À emporter', emoji: '🛍️' },
  { id: 'Deliveroo',  label: 'Deliveroo',  emoji: '🛵' },
  { id: 'Uber Eats',  label: 'Uber Eats',  emoji: '🚲' },
]

export const sourceClass = (s: string) =>
  s === 'Deliveroo' ? 'src-deliveroo'
  : s === 'Uber Eats' ? 'src-ubereats'
  : s === 'À emporter' ? 'src-emporter'
  : s === 'En ligne' ? 'src-enligne'
  : 'src-salle'

export const sourceLabel = (s: string) => (s === 'Présentiel' ? 'Sur place' : s)

export const STATUTS: Record<Statut, { label: string; cls: string }> = {
  nouvelle:       { label: 'Nouvelle',      cls: 'st-nouvelle' },
  en_preparation: { label: 'En cuisine',    cls: 'st-prep' },
  prete:          { label: 'Prête',         cls: 'st-prete' },
  servie:         { label: 'Servie',        cls: 'st-servie' },
  annulee:        { label: 'Annulée',       cls: 'st-annulee' },
}

/** Codes d'accès (simple barrière, pas une vraie sécurité — voir README). */
export const CODES = { admin: '1234', patron: '0000' }

/** Alarme cuisine : répétition et arrêt automatique. */
export const ALARME = {
  repetitionMs: 2500,
  dureeMaxMs: 60_000,
}

/** Commandes en ligne : combien de minutes avant l'arrivée lancer la préparation. */
export const AVANCE_PREPARATION_MIN = 25

/** Chronomètre cuisine (minutes). */
export const SEUILS_ATTENTE = { attention: 10, urgent: 20 }

/** Tables proposées en accès rapide à l'accueil. */
export const TABLES_RAPIDES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Bar', 'Terrasse']
