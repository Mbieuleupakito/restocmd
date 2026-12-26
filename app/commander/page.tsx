import type { Metadata } from 'next'
import { Boutique } from '@/components/Boutique'
import { lireMenu } from '@/lib/menu-serveur'

export const metadata: Metadata = {
  title: 'Commander',
  description: 'Choisissez vos plats, votre heure d’arrivée, et réglez sur place au Bassamba, Paris 18e.',
}

export default async function Page({ searchParams }: PageProps<'/commander'>) {
  const { plat } = await searchParams
  return <Boutique menuInitial={await lireMenu()} platDemande={Number(plat) || null} />
}
