'use client'
// Suivi de commande : l'écran suit l'état réel donné par la cuisine. Gère plusieurs commandes à la suite.
import { useEffect, useMemo, useState } from 'react'
import { BellRing, Receipt } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { appeler, type Motif } from '@/lib/appels'
import { nomTable, numero } from '@/lib/commandes'
import { euro } from '@/lib/prix'
import { RESTAURANT } from '@/lib/menu'
import type { Statut } from '@/lib/types'
import { Plat3D } from './Plat3D'

export type CommandeSuivie = { id: number; jeton?: string | null; total: number; nom: string; heure: string; table?: string | null; t?: number; plat?: string }

const RANG: Record<Statut, number> = { nouvelle: 0, en_preparation: 1, prete: 2, servie: 3, annulee: -1 }

export function Suivi({ commandes, onNouvelle }: { commandes: CommandeSuivie[]; onNouvelle: () => void }) {
  const [statuts, setStatuts] = useState<Record<number, Statut>>({})
  const [choisie, setChoisie] = useState(commandes[commandes.length - 1].id)
  const cles = useMemo(() => commandes.map(({ id, jeton }) => ({ id, jeton })), [commandes])
  useEffect(() => {
    let vivant = true
    const lire = () => cles.forEach(async ({ id, jeton }) => {
      // Avec la base verrouillée, seul le jeton secret remis au client permet de lire l'état.
      const { data } = jeton
        ? await supabase.rpc('suivre_commande', { p_jeton: jeton })
        : await supabase.from('commandes').select('statut').eq('id', id).maybeSingle().then(r => ({ data: r.data?.statut }))
      if (vivant && data) setStatuts(s => (s[id] === data ? s : { ...s, [id]: data as Statut }))
    })
    lire()
    const t = setInterval(() => { if (!document.hidden) lire() }, 12_000)
    const reveil = () => { if (!document.hidden) lire() }
    document.addEventListener('visibilitychange', reveil)
    return () => { vivant = false; clearInterval(t); document.removeEventListener('visibilitychange', reveil) }
  }, [cles])

  const c = commandes.find(x => x.id === choisie) ?? commandes[commandes.length - 1]
  const statut = statuts[c.id] ?? 'nouvelle', table = c.table, etape = RANG[statut]
  const ETAPES = table ? ['Reçue', 'En cuisine', 'Prête', 'Servie'] : ['Reçue', 'En cuisine', 'Prête']
  const prenom = c.nom.trim().split(' ')[0]
  const titre = statut === 'annulee' ? 'Commande annulée' : ['Merci', 'Ça cuisine', 'C’est prêt', 'Bon appétit'][etape] + (etape === 0 && prenom ? ` ${prenom}` : '')
  const texte = statut === 'annulee' ? (table ? 'La serveuse va venir vous voir.' : `Appelez-nous au ${RESTAURANT.tel}, nous allons vous aider.`)
    : table ? [`Votre commande est arrivée. On vous l’apporte à la ${/^\d+$/.test(table) ? `table ${table}` : `place « ${table} »`}.`, 'La cuisine prépare vos plats.', 'On vous l’apporte tout de suite.', 'Une envie de plus ? Commandez d’ici, sans vous lever.'][etape]
    : [`Votre commande est arrivée au restaurant. On vous attend à ${c.heure}.`, `La cuisine prépare vos plats pour ${c.heure}.`, 'Vos plats vous attendent au restaurant.', 'Merci et à bientôt au Bassamba.'][etape]

  return (
    <section className="suivi" data-ton={['jaune', 'noir', 'jaune', 'blanc'][etape] ?? 'blanc'}>
      <div className="suivi-scene">
        <Plat3D reglage={{ plat: etape === 3 || !c.plat ? 'vide' : c.plat, dessus: 0.36, recul: 1.04, vapeur: etape === 1 ? 1 : etape === 2 ? 0.7 : 0 }} />
      </div>
      <div className="suivi-texte">
        {commandes.length > 1 && (
          <div className="suivi-choix" role="tablist" aria-label="Vos commandes">
            {commandes.map(x => <button key={x.id} role="tab" aria-selected={x.id === c.id} onClick={() => setChoisie(x.id)}>{numero(x.id)}</button>)}
          </div>
        )}
        <h1 aria-live="polite">{titre}</h1>
        <p>{texte}</p>
        {statut !== 'annulee' && (
          <ol className="suivi-etapes" style={{ gridTemplateColumns: `repeat(${ETAPES.length}, 1fr)` }}>
            {ETAPES.map((e, i) => <li key={e} className={i <= etape ? 'fait' : ''} aria-current={i === etape ? 'step' : undefined}>{e}</li>)}
          </ol>
        )}
        <dl>
          <div><dt>Commande</dt><dd>{numero(c.id)}{table && `, ${nomTable(table)}`}</dd></div>
          <div><dt>{commandes.length > 1 && table ? 'Total de vos commandes' : 'À régler sur place'}</dt><dd>{euro(table ? commandes.filter(x => statuts[x.id] !== 'annulee').reduce((s, x) => s + x.total, 0) : c.total)}</dd></div>
          {!table && <div><dt>Adresse</dt><dd>41 bis rue Championnet, Paris 18e</dd></div>}
        </dl>
        <div className="s-actions">
          <button className="s-btn s-btn-principal" onClick={onNouvelle}>{table ? 'Commander autre chose' : 'Nouvelle commande'}</button>
          {!table && <a className="s-btn s-btn-contour" href={`tel:${RESTAURANT.tel.replace(/\s/g, '')}`}>Appeler le restaurant</a>}
        </div>
        {table && <AppelTable table={table} />}
      </div>
    </section>
  )
}

/** Appeler la serveuse ou demander l'addition depuis la table. */
export function AppelTable({ table }: { table: string }) {
  const [etat, setEtat] = useState<Record<string, 'envoi' | 'ok' | 'non'>>({})
  const demander = async (m: Motif) => {
    setEtat(e => ({ ...e, [m]: 'envoi' }))
    const ok = await appeler(table, m).catch(() => false)
    setEtat(e => ({ ...e, [m]: ok ? 'ok' : 'non' }))
    setTimeout(() => setEtat(e => { const n = { ...e }; delete n[m]; return n }), ok ? 60_000 : 12_000)
  }
  const rate = Object.values(etat).includes('non')
  return (
    <div className="appel">
      {([['serveuse', 'Appeler la serveuse', BellRing], ['addition', 'Demander l’addition', Receipt]] as const).map(([m, t, I]) => (
        <button key={m} disabled={!!etat[m]} onClick={() => demander(m)}><I size={20} /> {etat[m] === 'envoi' ? 'Un instant' : etat[m] === 'ok' ? 'Elle est prévenue' : t}</button>
      ))}
      {rate && <p role="status">L’appel n’est pas passé. Faites signe à la serveuse.</p>}
    </div>
  )
}
