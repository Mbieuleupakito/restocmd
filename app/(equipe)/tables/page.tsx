'use client'
// Cartons à poser sur les tables : logo + QR code qui ouvre la commande de cette table.
import { useMemo, useState } from 'react'
import { Printer } from 'lucide-react'
import { encode } from 'uqr'
import { TopBar } from '@/components/ui'
import { Monogramme } from '@/components/Logo'
import { SITE_URL, TABLES_RAPIDES } from '@/lib/config'
import { nomTable } from '@/lib/commandes'

function Qr({ texte }: { texte: string }) {
  const { d, n } = useMemo(() => {
    const { data, size } = encode(texte, { ecc: 'M', border: 0 })
    return { n: size, d: data.flatMap((l, y) => l.flatMap((p, x) => (p ? [`M${x} ${y}h1v1h-1z`] : []))).join('') }
  }, [texte])
  return <svg viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" role="img" aria-label={`QR code vers ${texte}`}><path d={d} fill="#000" /></svg>
}

export default function PageTables() {
  const [choisies, setChoisies] = useState<string[]>(TABLES_RAPIDES)
  const basculer = (t: string) => setChoisies(l => (l.includes(t) ? l.filter(x => x !== t) : TABLES_RAPIDES.filter(x => x === t || l.includes(x))))
  return (
    <div className="app">
      <TopBar role="QR codes"><button className="btn btn-encre" disabled={!choisies.length} onClick={() => window.print()}><Printer size={19} /> Imprimer</button></TopBar>
      <main className="app-scroll">
        <div className="container qr-page">
          <div className="qr-choix">
            <p>Imprimez, découpez, puis posez un carton par table. Le client scanne avec son téléphone et commande sans se lever.</p>
            <div className="row wrap" role="group" aria-label="Tables à imprimer">
              {TABLES_RAPIDES.map(t => <button key={t} className={`chip ${choisies.includes(t) ? 'on' : ''}`} aria-pressed={choisies.includes(t)} onClick={() => basculer(t)}>{nomTable(t)}</button>)}
            </div>
          </div>
          <div className="qr-planche">
            {choisies.map(t => (
              <article key={t} className="qr-carton">
                <Monogramme className="qr-logo" />
                <Qr texte={`${SITE_URL}/commander?table=${encodeURIComponent(t)}`} />
                <h2>{nomTable(t)}</h2>
                <p>Scannez, commandez, on vous l’apporte.</p>
              </article>
            ))}
          </div>
        </div>
      </main>
    </div>
  )
}
