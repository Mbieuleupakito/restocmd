// Icônes des catégories et des sources de commande (une seule famille : Lucide).
import { Beer, Bike, CupSoda, GlassWater, Globe, Martini, Package, ShoppingBag, Soup, Tag, Truck, Utensils, Wine, type LucideIcon, type LucideProps } from 'lucide-react'

const CATEGORIES: Record<string, LucideIcon> = { plats: Soup, bieres: Beer, vins: Wine, sodas: CupSoda, champagnes: Martini, whiskys: GlassWater, formules: Tag }
const SOURCES: Record<string, LucideIcon> = { 'Présentiel': Utensils, 'À emporter': ShoppingBag, 'Deliveroo': Bike, 'Uber Eats': Truck, 'En ligne': Globe }

export function IconeCategorie({ id, ...p }: { id: string } & LucideProps) { const I = CATEGORIES[id] ?? Package; return <I size={18} aria-hidden="true" {...p} /> }
export function IconeSource({ id, ...p }: { id: string } & LucideProps) { const I = SOURCES[id] ?? Package; return <I size={18} aria-hidden="true" {...p} /> }
