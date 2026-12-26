import { Vitrine } from '@/components/Vitrine'
import { lireMenu } from '@/lib/menu-serveur'

export default async function Page() {
  return <Vitrine menu={await lireMenu()} />
}
