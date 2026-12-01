'use client'
import { TopBar } from '@/components/ui'
import { Tableau } from '@/components/Tableau'

export default function HistoriquePage() {
  return (
    <div className="app">
      <TopBar role="Historique" roleClass="role-admin" />
      <Tableau avecDirect={false} />
    </div>
  )
}
