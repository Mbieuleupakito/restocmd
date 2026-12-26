import type { Metadata } from 'next'
import { GardeEquipe } from '@/components/GardeEquipe'

export const metadata: Metadata = { title: 'Espace équipe', robots: { index: false, follow: false } }

export default function LayoutEquipe({ children }: { children: React.ReactNode }) {
  return <GardeEquipe>{children}</GardeEquipe>
}
