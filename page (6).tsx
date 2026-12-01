'use client'
import { useCallback } from 'react'
import { Lock } from 'lucide-react'
import { Logo, PinPad, TopBar, useAcces } from '@/components/ui'
import { Tableau } from '@/components/Tableau'
import { CODES } from '@/lib/config'

export default function PatronPage() {
  const { ok, valider, sortir } = useAcces('patron')
  const verifier = useCallback((pin: string) => {
    if (pin !== CODES.patron) return false
    valider(); return true
  }, [valider])

  if (ok === null) return <div className="app" />
  if (!ok) {
    return (
      <main className="home" style={{ gap: 20 }}>
        <Logo size={64} />
        <PinPad titre="Espace patron" sousTitre="Entrez votre code à 4 chiffres" onValide={verifier} />
      </main>
    )
  }
  return (
    <div className="app">
      <TopBar role="Patron" roleClass="role-patron">
        <button className="icon-btn" onClick={sortir} aria-label="Verrouiller"><Lock size={20} /><span className="hide-sm">Verrouiller</span></button>
      </TopBar>
      <Tableau avecDirect />
    </div>
  )
}
