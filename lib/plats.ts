// Correspondance entre un plat de la carte et son modèle 3D (image : /plats/<cle>.webp).
// Léger : ce fichier ne charge pas la 3D. L'ordre compte, du plus précis au plus général.
const REGLES: [RegExp, string][] = [
  [/ndole.*(fume|poisson)/, 'ndole-poisson'], [/ndole/, 'ndole-royal'],
  [/okok/, 'okok'], [/\beru\b/, 'eru'],
  [/legume.*(poisson|bar)/, 'legume-poisson'], [/legume/, 'legume-plantain'],
  [/pistache.*poisson/, 'pistache-poisson'], [/pistache|gombo/, 'pistache-gombo'],
  [/arachide.*poisson/, 'arachide-poisson'], [/arachide/, 'arachide-viande'],
  [/bongo|mbongo/, 'bongo'], [/maquereau/, 'maquereau'], [/\bsole\b/, 'sole'], [/tilapia/, 'tilapia'],
  [/atieke|attieke/, 'attieke'], [/tomate.*poisson/, 'riz-poisson'], [/riz.*tomate/, 'riz-viande'],
  [/\bbar\b|capitaine|poisson/, 'bar'],
  [/kondre/, 'kondre'], [/tendon/, 'tendons'], [/porc tape.*aloco/, 'porc-aloco'], [/porc tape/, 'porc-tape'], [/porc/, 'porc'],
  [/aile/, 'ailes'], [/poulet dg|\bdg\b/, 'poulet-dg'], [/poulet/, 'poulet'], [/corn/, 'corntchap'],
  [/brochette.*(avec|compl)/, 'brochettes-frites'], [/brochette/, 'brochettes'],
  [/soya.*(avec|compl)/, 'soya-aloco'], [/soya/, 'soya'],
  [/taro.*royal/, 'taro-royal'], [/taro/, 'taro'], [/pepe|pepper/, 'pepe-soupe'], [/beignet|haricot/, 'beignets'],
]
/** Vraies photos du restaurant (Uber Eats et Deliveroo). « pleine » : gros plan sans bord d'assiette. Les autres plats gardent leur illustration. */
const PHOTOS: Record<string, 'assiette' | 'pleine'> = {
  ailes: 'assiette', bar: 'assiette', beignets: 'assiette', bongo: 'assiette', eru: 'assiette', 'legume-plantain': 'assiette', maquereau: 'pleine',
  'ndole-royal': 'assiette', okok: 'assiette', porc: 'pleine', 'porc-aloco': 'assiette', sole: 'assiette', taro: 'assiette', 'taro-royal': 'assiette', tilapia: 'assiette',
}
export const photoDe = (cle: string) => PHOTOS[cle] ?? null
export const imagePlat = (cle: string) => `/${PHOTOS[cle] ? 'photos' : 'plats'}/${cle}.webp`

export const sansAccent = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** Clé du modèle 3D, ou null si le plat n'en a pas encore. */
export const clePlat = (m: { nom: string; categorie?: string }) =>
  m.categorie && m.categorie !== 'plats' ? null : REGLES.find(([r]) => r.test(sansAccent(m.nom)))?.[1] ?? null
