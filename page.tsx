'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { BarChart3, Check, ChevronDown, ChevronUp, Flame, PackageX, Pencil, Plus, Receipt, Search, Trash2, Volume2, X } from 'lucide-react'
import { TopBar, Vide, useToast } from '@/components/ui'
import { Composer } from '@/components/Composer'
import { TicketSheet } from '@/components/Ticket'
import { Ruptures } from '@/components/Ruptures'
import { useAntiVeille, useCommandes, useMaintenant, useMenu, usePopulaires } from '@/lib/hooks'
import { changerStatut, supprimerCommande } from '@/lib/actions'
import { STATUTS, sourceClass, sourceLabel } from '@/lib/config'
import { debutJour, duree, estAujourdhui, heureCourte, infosEnLigne, libelleTable, minutesDepuis, numero } from '@/lib/commandes'
import { euro } from '@/lib/prix'
import { debloquerSon, sonActif, sonPret } from '@/lib/sons'
import type { Commande, Statut } from '@/lib/types'

export default function AccueilPage() {
  const { menu } = useMenu()
  const populaires = usePopulaires()
  const now = useMaintenant(30_000)
  const toast = useToast()
  const [composer, setComposer] = useState<{ edition: Commande | null } | null>(null)
  const [ticket, setTicket] = useState<Commande | null>(null)
  const [ruptures, setRuptures] = useState(false)
  const [voirServies, setVoirServies] = useState(false)
  const [recherche, setRecherche] = useState('')
  const [pretes, setPretes] = useState<number[]>([])
  const [son, setSon] = useState(true)
  const statutsPrec = useRef<Record<number, Statut>>({})

  useAntiVeille(true)

  // Le son se débloque au premier toucher de l'écran
  useEffect(() => {
    setSon(sonActif())
    const f = () => { debloquerSon().then(setSon) }
    window.addEventListener('pointerdown', f, { once: true })
    return () => window.removeEventListener('pointerdown', f)
  }, [])

  const filtre = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (q: any) => q.or(`statut.in.(nouvelle,en_preparation,prete),heure_creation.gte.${debutJour().toISOString()}`)
      .neq('statut', 'annulee').order('heure_creation', { ascending: false }).limit(250),
    [],
  )
  const onCharge = useCallback((cmds: Commande[]) => {
    const devenuesPretes = cmds.filter(c => c.statut === 'prete' && statutsPrec.current[c.id] && statutsPrec.current[c.id] !== 'prete')
    if (devenuesPretes.length) {
      sonPret()
      setPretes(p => [...new Set([...p, ...devenuesPretes.map(c => c.id)])])
    }
    cmds.forEach(c => { statutsPrec.current[c.id] = c.statut })
  }, [])
  const { commandes, setCommandes, etat, premierChargement } = useCommandes({ canal: 'accueil', filtre, onCharge })

  const filtrees = useMemo(() => {
    const t = recherche.trim().toLowerCase().replace('#', '')
    if (!t) return commandes
    return commandes.filter(c => String(c.id).includes(t) || (c.table_ref || '').toLowerCase().includes(t))
  }, [commandes, recherche])

  const aServir = filtrees.filter(c => c.statut === 'prete').sort((a, b) => a.id - b.id)
  const enCours = filtrees.filter(c => c.statut === 'nouvelle' || c.statut === 'en_preparation').sort((a, b) => a.id - b.id)
  const servies = filtrees.filter(c => c.statut === 'servie' && estAujourdhui(c.heure_creation))

  const duJour = commandes.filter(c => estAujourdhui(c.heure_creation))
  const caJour = duJour.reduce((s, c) => s + c.montant_total, 0)

  const statut = async (c: Commande, s: Statut) => {
    statutsPrec.current[c.id] = s
    setCommandes(cs => cs.map(x => (x.id === c.id ? { ...x, statut: s } : x)))
    setPretes(p => p.filter(id => id !== c.id))
    try {
      await changerStatut(c.id, s)
      if (s === 'servie') toast.show(`${numero(c.id)} servie ✓`)
    } catch { toast.show('Erreur réseau, réessayez', 'err') }
  }

  const supprimer = async (c: Commande) => {
    if (!confirm(`Supprimer définitivement la commande ${numero(c.id)} ?`)) return
    setCommandes(cs => cs.filter(x => x.id !== c.id))
    try { await supprimerCommande(c.id); toast.show('Commande supprimée') } catch { toast.show('Suppression impossible', 'err') }
  }

  return (
    <div className="app">
      <TopBar role="Accueil" roleClass="role-accueil" etat={etat}>
        {!son && <button className="icon-btn" onClick={() => debloquerSon().then(setSon)} aria-label="Activer le son"><Volume2 size={20} className="red" /></button>}
        <button className="icon-btn" onClick={() => setRuptures(true)} aria-label="Ruptures"><PackageX size={21} /><span className="hide-sm">Ruptures</span></button>
        <Link href="/historique" className="icon-btn" aria-label="Historique"><BarChart3 size={21} /></Link>
      </TopBar>

      {pretes.length > 0 && (
        <button className="banner banner-ok" onClick={() => setPretes([])}>
          <Check size={26} />
          <span className="grow" style={{ textAlign: 'left' }}>
            Plat prêt ! {pretes.map(id => {
              const c = commandes.find(x => x.id === id)
              return `${numero(id)}${c ? ' ' + libelleTable(c, true) : ''}`
            }).join(' · ')} — allez le chercher
          </span>
          <X size={20} />
        </button>
      )}

      <div className="statbar">
        <div className="stat"><span className="v green">{aServir.length}</span><span className="l">À<br />servir</span></div>
        <div className="stat"><span className="v yellow">{enCours.length}</span><span className="l">En<br />cuisine</span></div>
        <div className="stat"><span className="v">{duJour.length}</span><span className="l">Commandes<br />du jour</span></div>
        <div className="stat"><span className="v gold">{euro(caJour)}</span><span className="l">Ventes<br />du jour</span></div>
        <div className="search" style={{ marginLeft: 'auto', minWidth: 180, maxWidth: 260, flex: '1 0 180px' }}>
          <Search className="ico" size={18} />
          <input value={recherche} onChange={e => setRecherche(e.target.value)} placeholder="Table ou n°" style={{ minHeight: 48 }} aria-label="Chercher une commande" />
        </div>
      </div>

      <main className="accueil-list">
        {premierChargement ? (
          <div className="orders-grid">{[0, 1, 2].map(i => <div key={i} className="skel" style={{ height: 180 }} />)}</div>
        ) : aServir.length + enCours.length === 0 && !recherche ? (
          <Vide ico="🛎️" titre="Aucune commande en cours" texte="Touchez « Nouvelle commande » pour commencer.">
            <button className="btn btn-primary btn-lg" onClick={() => setComposer({ edition: null })}><Plus size={22} /> Nouvelle commande</button>
          </Vide>
        ) : (
          <>
            {aServir.length > 0 && (
              <>
                <h2 className="section-titre green">✅ À servir <span className="cpt">{aServir.length}</span></h2>
                <div className="orders-grid">
                  {aServir.map(c => <CarteCommande key={c.id} c={c} now={now} onStatut={statut} onEdit={() => setComposer({ edition: c })} onTicket={() => setTicket(c)} onDelete={() => supprimer(c)} />)}
                </div>
              </>
            )}
            {enCours.length > 0 && (
              <>
                <h2 className="section-titre">🔥 En cours <span className="cpt">{enCours.length}</span></h2>
                <div className="orders-grid">
                  {enCours.map(c => <CarteCommande key={c.id} c={c} now={now} onStatut={statut} onEdit={() => setComposer({ edition: c })} onTicket={() => setTicket(c)} onDelete={() => supprimer(c)} />)}
                </div>
              </>
            )}
          </>
        )}

        {servies.length > 0 && (
          <>
            <button className="btn btn-dark btn-block" style={{ marginTop: 20 }} onClick={() => setVoirServies(v => !v)}>
              {voirServies ? <ChevronUp size={18} /> : <ChevronDown size={18} />} Servies aujourd’hui ({servies.length})
            </button>
            {voirServies && (
              <div className="orders-grid" style={{ marginTop: 12 }}>
                {servies.map(c => <CarteCommande key={c.id} c={c} now={now} onStatut={statut} onEdit={() => setComposer({ edition: c })} onTicket={() => setTicket(c)} onDelete={() => supprimer(c)} />)}
              </div>
            )}
          </>
        )}
      </main>

      <button className="btn btn-primary fab" onClick={() => setComposer({ edition: null })}><Plus size={26} /> Nouvelle commande</button>

      {composer && (
        <Composer
          menu={menu}
          populaires={populaires}
          edition={composer.edition}
          onClose={() => setComposer(null)}
          onEnvoye={msg => toast.show(msg)}
        />
      )}
      {ticket && <TicketSheet cmd={ticket} onClose={() => setTicket(null)} />}
      {ruptures && <Ruptures onClose={() => setRuptures(false)} />}
      {toast.node}
    </div>
  )
}

function CarteCommande({ c, now, onStatut, onEdit, onTicket, onDelete }: {
  c: Commande; now: number
  onStatut: (c: Commande, s: Statut) => void
  onEdit: () => void; onTicket: () => void; onDelete: () => void
}) {
  const plats = c.lignes.filter(l => l.destination === 'cuisine')
  const boissons = c.lignes.filter(l => l.destination === 'accueil')
  const mins = minutesDepuis(c.heure_creation, now)
  const enLigne = infosEnLigne(c)
  const table = libelleTable(c)
  const sansCuisine = plats.length === 0
  const actif = c.statut !== 'servie'
  const [ouvert, setOuvert] = useState(actif)

  return (
    <article className={`ocard ${c.statut}`}>
      <div className="ocard-head" onClick={() => setOuvert(o => !o)} style={{ cursor: 'pointer' }}>
        <div className="col" style={{ gap: 4 }}>
          <span className="ocard-num">{numero(c.id)}</span>
          <span className="faint" style={{ fontSize: '.78rem', fontWeight: 700 }}>{heureCourte(c.heure_creation)}{actif && ` · ${duree(mins)}`}</span>
        </div>
        <div className="col grow" style={{ gap: 6, alignItems: 'flex-start' }}>
          <div className="row wrap" style={{ gap: 6 }}>
            <span className={`tag ${sourceClass(c.source)}`}>{sourceLabel(c.source)}</span>
            <span className={`tag ${STATUTS[c.statut].cls}`}>{sansCuisine && c.statut === 'nouvelle' ? 'Bar' : STATUTS[c.statut].label}</span>
          </div>
          {table && <span style={{ fontWeight: 800 }} className="ellipsis">{table}</span>}
          {enLigne?.heure && <span style={{ color: 'var(--violet)', fontWeight: 800, fontSize: '.88rem' }}>Arrivée prévue {enLigne.heure}</span>}
        </div>
        <span className="d gold" style={{ fontSize: '1.7rem' }}>{euro(c.montant_total)}</span>
      </div>

      {ouvert && (
        <div className="ocard-body">
          {plats.length > 0 && (
            <>
              <div className="groupe-titre red">🍛 Cuisine</div>
              {plats.map((l, i) => (
                <div key={l.id ?? i} className="lgn">
                  <span className="q red">{l.quantite}×</span>
                  <div className="grow">
                    <div className="n">{l.nom_plat}</div>
                    {l.complement_nom && <div className="sub">↳ {l.complement_nom}</div>}
                    {l.remarque && <div className="rem">⚠ {l.remarque}</div>}
                  </div>
                </div>
              ))}
            </>
          )}
          {boissons.length > 0 && (
            <>
              <div className="groupe-titre blue">🥤 Bar — à préparer ici</div>
              {boissons.map((l, i) => (
                <div key={l.id ?? i} className="lgn">
                  <span className="q blue">{l.quantite}×</span>
                  <div className="grow"><div className="n">{l.nom_plat}</div>{l.remarque && <div className="rem">⚠ {l.remarque}</div>}</div>
                </div>
              ))}
            </>
          )}
          {c.notes && <div className="muted" style={{ marginTop: 6, fontSize: '.88rem' }}>📝 {c.notes}</div>}
        </div>
      )}

      <div className="ocard-foot">
        {(c.statut === 'prete' || (sansCuisine && actif)) && (
          <button className="btn btn-success grow" onClick={() => onStatut(c, 'servie')}><Check size={20} /> Servie</button>
        )}
        {c.statut === 'en_preparation' && (
          <button className="btn btn-dark btn-sm" onClick={() => onStatut(c, 'prete')} title="Si la cuisine a oublié de valider"><Flame size={16} /> Marquer prête</button>
        )}
        {actif && <button className="btn btn-dark btn-sm" onClick={onEdit}><Pencil size={16} /> Modifier</button>}
        <button className="btn btn-dark btn-sm" onClick={onTicket}><Receipt size={16} /> Ticket</button>
        <button className="btn btn-danger btn-sm" onClick={onDelete} aria-label="Supprimer" style={{ marginLeft: 'auto' }}><Trash2 size={16} /></button>
      </div>
    </article>
  )
}
