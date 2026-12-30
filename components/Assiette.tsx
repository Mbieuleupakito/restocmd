'use client'
// Un plat montré en grand : sa vraie photo quand le restaurant en a une, sinon l'assiette en 3D.
import { Plat3D } from './Plat3D'
import { imagePlat, photoDe } from '@/lib/plats'

export function Assiette({ plat, dessus, recul, vapeur }: { plat: string; dessus: number; recul: number; vapeur: number }) {
  const photo = photoDe(plat)
  if (!photo) return <Plat3D reglage={{ plat, dessus, recul, vapeur }} />
  // eslint-disable-next-line @next/next/no-img-element
  return <div className={`assiette ${photo}`}><img key={plat} src={imagePlat(plat)} alt="" /></div>
}
