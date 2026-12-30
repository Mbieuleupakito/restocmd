'use client'
// Accueil : ce qu'il faut servir, le plan de la salle, puis les commandes à emporter et en ligne.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Ban, BellRing, Check, ClipboardList, Pencil, Plus, Receipt, Search, Tablet, UserRound, Volume2, PackageX } from 'lucide-react'
import { Sheet, TopBar, useToast } from '@/components/ui'
import { Composer } from '@/components/Composer'
import { ChoixServeuse, MesVentes, useServeuse } from '@/components/Serveuse'
import { TicketSheet } from '@/components/Ticket'
import { Ruptures } from '@/components/Ruptures'
import { useAntiVeille, useCommandes, useMaintenant, useMenu, usePopulaires } from '@/lib/hooks'
import { changerStatut } from '@/lib/actions'
import { ecouterAppels, type Appel } from '@/lib/appels'
import { CODES, STATUTS, TABLES_RAPIDES } from '@/lib/config'
import { debutJour, duree, estAujourdhui, estQr, heureCourte, infosEnLigne, libelleTable, lireNotes, minutesDepuis, nomTable, noteUtile, numero, origine, tableConnue } from '@/lib/commandes'
import { euro } from '@/lib/prix'
import { debloquerSon, sonActif, sonBips, sonPret } from '@/lib/sons'
import type { Commande, Ligne, Statut } from '@/lib/types'

const REPAS_MS = 2 * 3600_000 // une table servie depuis plus de deux heures redevient libre
const CLE_LIBRES = 'accueil-tables-libres', CLE_BAR = 'accueil-bar-servi', CLE_TABLETTE = 'bassamba-tablette'
const memoire = <T,>(cle: string, defaut: T): T => { try { return JSON.parse(localStorage.getItem(cle) || '') as T } catch { return defaut } }
const garder = (cle: string, v: unknown) => { try { localStorage.setItem(cle, JSON.stringify(v)) } catch { /* navigation privée */ } }

type APorter = { c: Commande; type: 'prete' | 'bar'; lignes: Ligne[] }
const actif = (c: Commande) => c.statut === 'nouvelle' || c.statut === 'en_preparation' || c.statut === 'prete'
const auBar = (c: Commande) => c.lignes.filter(l => l.destination === 'accueil')
const enCuisine = (c: Commande) => c.lignes.filter(l => l.destination === 'cuisine')
const enSalle = (c: Commande) => c.source === 'Présentiel' || estQr(c)
const resume = (ls: Ligne[]) => ls.map(l => `${l.quantite} ${l.nom_plat}${l.complement_nom ? ` et ${l.complement_nom.toLowerCase()}` : ''}${l.remarque ? ` (${l.remarque})` : ''}`).join(', ')
const ou = (c: Commande) => (enSalle(c) ? (c.table_ref ? nomTable(tableConnue(c.table_ref) ?? c.table_ref) : 'Sans table') : libelleTable(c, true) || origine(c).label)

export default function AccueilPage() {
  const routeur = useRouter()
  const { menu } = useMenu()
  const populaires = usePopulaires()
  const now = useMaintenant(30_000)
  const toast = useToast()
  const serveuse = useServeuse()
  const [composer, setComposer] = useState<{ edition: Commande | null; table?: string } | null>(null)
  const [ticket, setTicket] = useState<Commande | null>(null)
  const [feuille, setFeuille] = useState<{ table: string } | { id: number } | null>(null)
  const [panneau, setPanneau] = useState<'ruptures' | 'ventes' | 'jour' | null>(null)
  const [donner, setDonner] = useState<string | null>(null)
  const [appels, setAppels] = useState<Appel[]>([])
  const [libres, setLibres] = useState<Record<string, number>>({})
  const [barServi, setBarServi] = useState<number[]>([])
  const [son, setSon] = useState(true)
  const vus = useRef<Record<number, Statut> | null>(null)

  useAntiVeille(true)
  useEffect(() => {
    setLibres(memoire(CLE_LIBRES, {})); setBarServi(memoire(CLE_BAR, []))
    setSon(sonActif())
    // Le son se débloque au premier toucher de l'écran
    const f = () => { debloquerSon().then(setSon) }
    window.addEventListener('pointerdown', f, { once: true })
    return () => window.removeEventListener('pointerdown', f)
  }, [])
  useEffect(() => ecouterAppels(a => {
    sonBips()
    setAppels(l => [...l.filter(x => x.table !== a.table || x.motif !== a.motif), a])
  }), [])

  // La cuisine met un plat en rupture, ou le remet en vente : la salle le sait tout de suite
  const dispos = useRef<Map<number, boolean> | null>(null)
  const { show } = toast
  useEffect(() => {
    if (!menu.length) return
    const avant = dispos.current
    dispos.current = new Map(menu.map(m => [m.id, m.disponible]))
    const change = avant ? menu.filter(m => avant.has(m.id) && avant.get(m.id) !== m.disponible) : []
    if (!change.length) return
    sonBips()
    show(change.map(m => `${m.nom} : ${m.disponible ? 'de nouveau en vente' : 'rupture de stock'}`).join(', '), change.some(m => !m.disponible) ? 'err' : 'ok')
  }, [menu, show])

  const filtre = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (q: any) => q.or(`statut.in.(nouvelle,en_preparation,prete),heure_creation.gte.${debutJour().toISOString()}`)
      .neq('statut', 'annulee').order('heure_creation', { ascending: false }).limit(300),
    [],
  )
  const onCharge = useCallback((cmds: Commande[]) => {
    const avant = vus.current
    if (avant) {
      if (cmds.some(c => c.statut === 'prete' && avant[c.id] && avant[c.id] !== 'prete')) sonPret()
      // Commande passée par un client (QR code ou à distance) : l'accueil l'entend arriver
      else if (cmds.some(c => !avant[c.id] && c.source === 'En ligne')) sonBips()
    }
    vus.current = Object.fromEntries(cmds.map(c => [c.id, c.statut]))
  }, [])
  const { commandes, setCommandes, etat, premierChargement } = useCommandes({ canal: 'accueil', filtre, onCharge })

  /* ----- Ce qu'il faut porter maintenant ----- */
  const aPorter = useMemo(() => commandes.filter(actif).filter(c => c.lignes.length).sort((a, b) => a.id - b.id).flatMap((c): APorter[] => {
    const bar = barServi.includes(c.id) ? [] : auBar(c), plats = enCuisine(c)
    if (c.statut === 'prete') return [{ c, type: 'prete', lignes: [...plats, ...bar] }]
    if (!plats.length) return [{ c, type: 'prete', lignes: auBar(c) }]
    return bar.length && enSalle(c) ? [{ c, type: 'bar', lignes: bar }] : []
  }).sort((a, b) => Number(a.type === 'bar') - Number(b.type === 'bar')), [commandes, barServi])

  /* ----- Plan de la salle ----- */
  const tables = useMemo(() => {
    const m = new Map<string, Commande[]>(TABLES_RAPIDES.map(t => [t, []]))
    commandes.filter(enSalle).forEach(c => {
      const t = tableConnue(c.table_ref) ?? (c.table_ref.trim() || 'Sans table')
      const fini = new Date(c.heure_modif || c.heure_creation).getTime()
      if (!actif(c) && (now - fini > REPAS_MS || fini < (libres[t] ?? 0))) return
      m.set(t, [...(m.get(t) ?? []), c])
    })
    return [...m].map(([nom, cmds]) => ({
      nom, cmds, total: cmds.reduce((s, c) => s + c.montant_total, 0),
      etat: !cmds.length ? 'libre' : cmds.some(c => c.statut === 'prete') ? 'prete' : cmds.some(actif) ? 'cuisine' : 'servie',
      depuis: cmds.length ? minutesDepuis(cmds[cmds.length - 1].heure_creation, now) : 0,
    }))
  }, [commandes, libres, now])
  const dehors = commandes.filter(c => !enSalle(c) && actif(c)).sort((a, b) => a.id - b.id)

  const statut = async (c: Commande, s: Statut) => {
    if (s === 'annulee' && !confirm(`Annuler la commande ${numero(c.id)} ? La cuisine ne la verra plus.`)) return
    const avant = commandes
    if (vus.current) vus.current[c.id] = s
    setCommandes(cs => (s === 'annulee' ? cs.filter(x => x.id !== c.id) : cs.map(x => (x.id === c.id ? { ...x, statut: s, heure_modif: new Date().toISOString() } : x))))
    try {
      await changerStatut(c.id, s)
      toast.show(s === 'servie' ? `${ou(c)} servie` : s === 'annulee' ? `${numero(c.id)} annulée` : `${numero(c.id)} prête`)
    } catch { setCommandes(avant); toast.show('Pas de réseau, réessayez', 'err') }
  }
  const barPorte = (id: number) => { const l = [...barServi, id].slice(-200); setBarServi(l); garder(CLE_BAR, l) }
  const liberer = (t: string) => { const l = { ...libres, [t]: Date.now() }; setLibres(l); garder(CLE_LIBRES, l); setAppels(a => a.filter(x => x.table !== t)); setFeuille(null) }
  const donnerTablette = (t: string) => { garder(CLE_TABLETTE, { table: t, serveuse: serveuse.nom }); routeur.push(`/commander?table=${encodeURIComponent(t)}&tablette=1`) }
  const addition = (cmds: Commande[]) => setTicket({ ...cmds[cmds.length - 1], lignes: cmds.flatMap(c => c.lignes), montant_total: cmds.reduce((s, c) => s + c.montant_total, 0) })

  const table = feuille && 'table' in feuille ? tables.find(t => t.nom === feuille.table) ?? null : null
  const visibles = table ? table.cmds : feuille && 'id' in feuille ? commandes.filter(c => c.id === feuille.id) : []
  const carte = (c: Commande) => <CarteCommande key={c.id} c={c} now={now} onStatut={statut} onEdit={() => setComposer({ edition: c })} onTicket={() => setTicket(c)} />

  return (
    <div className="app">
      <TopBar role="Accueil" etat={etat}>
        {!son && <button className="icon-btn" aria-label="Activer le son" onClick={() => debloquerSon().then(setSon)}><Volume2 size={20} /><span className="hide-sm">Activer le son</span></button>}
        <button className="icon-btn" onClick={() => setPanneau('jour')} aria-label="Commandes du jour"><ClipboardList size={21} /><span className="hide-sm">Du jour</span></button>
        <button className="icon-btn" onClick={() => setPanneau('ruptures')} aria-label="Ruptures de stock"><PackageX size={21} /><span className="hide-sm">Ruptures</span></button>
        <button className="icon-btn" onClick={() => setPanneau('ventes')} aria-label="Mes ventes"><UserRound size={21} /><span className="hide-sm">{serveuse.nom || 'Mes ventes'}</span></button>
      </TopBar>

      <main className="a-corps">
        {(appels.length > 0 || aPorter.length > 0) && (
          <section>
            <h2 className="a-titre">À faire maintenant</h2>
            <div className="a-lignes" aria-live="polite">
              {appels.map(a => (
                <div key={a.id} className="a-ligne appel-table">
                  <span className="ou">{nomTable(a.table)}</span>
                  <span className="quoi">{a.motif === 'addition' ? 'demande l’addition' : 'vous appelle'}<small style={{ color: 'inherit' }}>à {heureCourte(new Date(a.t))}</small></span>
                  <button className="btn btn-primary" onClick={() => { setAppels(l => l.filter(x => x !== a)); if (a.motif === 'addition') setFeuille({ table: a.table }) }}><BellRing size={19} /> J’y vais</button>
                </div>
              ))}
              {aPorter.map(({ c, type, lignes }) => (
                <div key={`${c.id}${type}`} className="a-ligne">
                  <span className="ou">{ou(c)}</span>
                  <span className="quoi">{resume(lignes)}<small>{type === 'bar' ? 'Au bar, pendant que la cuisine prépare' : enCuisine(c).length ? `Prête, ${numero(c.id)}` : `Boissons, ${numero(c.id)}`}</small></span>
                  <button className={`btn ${type === 'bar' ? 'btn-dark' : 'btn-success'}`} onClick={() => (type === 'bar' ? barPorte(c.id) : statut(c, 'servie'))}><Check size={20} /> {type === 'bar' ? 'Porté' : 'Servie'}</button>
                </div>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="a-titre">La salle</h2>
          <div className="tables">
            {premierChargement ? TABLES_RAPIDES.map(t => <div key={t} className="skel" style={{ height: 122 }} />) : tables.map(t => (
              <button key={t.nom} className={`t-case ${t.etat}`} onClick={() => (t.etat === 'libre' ? setComposer({ edition: null, table: t.nom }) : setFeuille({ table: t.nom }))}>
                <b>{t.nom}</b>
                <span>
                  <span className="e">{t.etat === 'libre' ? 'Libre' : t.etat === 'prete' ? 'À servir' : t.etat === 'cuisine' ? 'En cours' : 'Servie'}</span>
                  {t.cmds.length > 0 && <><br /><span className="m">{euro(t.total)}, {duree(t.depuis)}</span></>}
                </span>
              </button>
            ))}
          </div>
        </section>

        {dehors.length > 0 && (
          <section>
            <h2 className="a-titre">À emporter et en ligne</h2>
            <div className="orders-grid">{dehors.map(carte)}</div>
          </section>
        )}
      </main>

      <button className="btn btn-primary fab" onClick={() => setComposer({ edition: null })}><Plus size={26} /> Nouvelle commande</button>

      {feuille && visibles.length > 0 && (
        <Sheet large titre={table ? nomTable(table.nom) : ou(visibles[0])} onClose={() => setFeuille(null)}
          pied={table && (
            <div className="row wrap grow">
              <button className="btn btn-primary btn-lg grow" onClick={() => { setFeuille(null); setComposer({ edition: null, table: table.nom === 'Sans table' ? '' : table.nom }) }}><Plus size={20} /> Ajouter</button>
              <button className="btn btn-encre btn-lg grow" onClick={() => addition(table.cmds)}><Receipt size={20} /> Addition {euro(table.total)}</button>
              {tableConnue(table.nom) && <button className="btn btn-dark btn-lg" onClick={() => setDonner(table.nom)}><Tablet size={20} /> Donner au client</button>}
              {table.cmds.some(c => !actif(c)) && <button className="btn btn-dark btn-lg" onClick={() => liberer(table.nom)}>Table libérée</button>}
            </div>
          )}>
          <div className="col" style={{ gap: 12 }}>{visibles.map(carte)}</div>
        </Sheet>
      )}

      {composer && (
        <Composer menu={menu} populaires={populaires} edition={composer.edition} tableInitiale={composer.table} serveuse={serveuse.nom}
          onDonner={composer.table && tableConnue(composer.table) ? () => { setDonner(composer.table!); setComposer(null) } : undefined}
          onClose={() => setComposer(null)} onEnvoye={msg => toast.show(msg)} />
      )}
      {donner && (
        <Sheet titre="Donner la tablette au client" onClose={() => setDonner(null)}
          pied={<button className="btn btn-primary btn-lg grow" onClick={() => donnerTablette(donner)}><Tablet size={20} /> Ouvrir la carte, {nomTable(donner)}</button>}>
          <div className="col" style={{ gap: 14 }}>
            <p>Le client voit seulement la carte. Il choisit, il envoie, puis il vous rend la tablette.</p>
            <p>Pour revenir ici : touchez le cadenas en haut, puis tapez le code <b>{CODES.tablette}</b>.</p>
            <p className="avis">Pour que le client ne puisse pas quitter la page, épinglez l’écran dans les réglages de la tablette (Android : épingler l’application ; iPad : accès guidé).</p>
          </div>
        </Sheet>
      )}
      {panneau === 'jour' && <DuJour commandes={commandes} carte={carte} onClose={() => setPanneau(null)} />}
      {panneau === 'ruptures' && <Ruptures onClose={() => setPanneau(null)} />}
      {panneau === 'ventes' && <MesVentes nom={serveuse.nom} commandes={commandes} onClose={() => setPanneau(null)} onChanger={() => { setPanneau(null); serveuse.demander() }} />}
      {ticket && <TicketSheet cmd={ticket} onClose={() => setTicket(null)} />}
      {serveuse.demande && !premierChargement && <ChoixServeuse actuelle={serveuse.nom} commandes={commandes} onChoix={serveuse.choisir} />}
      {toast.node}
    </div>
  )
}

function DuJour({ commandes, carte, onClose }: { commandes: Commande[]; carte: (c: Commande) => React.ReactNode; onClose: () => void }) {
  const [q, setQ] = useState('')
  const t = q.trim().toLowerCase().replace('#', '')
  const l = commandes.filter(c => (t ? String(c.id).includes(t) || (c.table_ref || '').toLowerCase().includes(t) : estAujourdhui(c.heure_creation)))
  return (
    <Sheet large titre={`Commandes du jour, ${euro(commandes.filter(c => estAujourdhui(c.heure_creation)).reduce((s, c) => s + c.montant_total, 0))}`} onClose={onClose}>
      <div className="search" style={{ marginBottom: 14 }}>
        <Search className="ico" size={19} />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Table, nom ou numéro" aria-label="Chercher une commande" />
      </div>
      <div className="col" style={{ gap: 12 }}>{l.length ? l.map(carte) : <p className="muted">Aucune commande.</p>}</div>
    </Sheet>
  )
}

function CarteCommande({ c, now, onStatut, onEdit, onTicket }: {
  c: Commande; now: number; onStatut: (c: Commande, s: Statut) => void; onEdit: () => void; onTicket: () => void
}) {
  const enLigne = infosEnLigne(c), sansCuisine = !enCuisine(c).length, o = origine(c), note = noteUtile(c.notes), { serveuse } = lireNotes(c.notes)
  return (
    <article className="ocard" style={{ background: 'var(--surface)' }}>
      <div className="ocard-head">
        <div className="grow">
          <div className="row wrap" style={{ gap: 6 }}>
            <b style={{ fontSize: '1.15rem' }}>{numero(c.id)}</b>
            <span className={`tag ${STATUTS[c.statut].cls}`}>{sansCuisine && c.statut === 'nouvelle' ? 'Au bar' : c.statut === 'nouvelle' ? 'Reçue' : STATUTS[c.statut].label}</span>
            <span className={`tag ${o.cls}`}>{o.label}</span>
          </div>
          {!enSalle(c) && <div style={{ fontWeight: 700, marginTop: 6 }}>{libelleTable(c)}</div>}
          <div className="muted">{enLigne?.heure ? `Attendue à ${enLigne.heure}` : `${heureCourte(c.heure_creation)}${actif(c) ? `, il y a ${duree(minutesDepuis(c.heure_creation, now))}` : ''}`}{serveuse && `, par ${serveuse}`}</div>
        </div>
        <span className="d" style={{ fontSize: '1.7rem' }}>{euro(c.montant_total)}</span>
      </div>
      <div className="ocard-body">
        {[...enCuisine(c), ...auBar(c)].map((l, i) => (
          <div key={l.id ?? i} className="lgn">
            <span className="q">{l.quantite}</span>
            <div className="grow">
              <span className="n">{l.nom_plat}</span>{l.complement_nom && <span className="muted"> et {l.complement_nom.toLowerCase()}</span>}
              {l.remarque && <div className="rem">{l.remarque}</div>}
            </div>
            {l.destination === 'accueil' && <span className="faint">bar</span>}
          </div>
        ))}
        {note && <p className="avis" style={{ marginTop: 8 }}>{note}</p>}
      </div>
      <div className="ocard-foot">
        {(c.statut === 'prete' || (sansCuisine && actif(c))) && <button className="btn btn-success grow" onClick={() => onStatut(c, 'servie')}><Check size={20} /> Servie</button>}
        {c.statut === 'en_preparation' && !sansCuisine && <button className="btn btn-dark" onClick={() => onStatut(c, 'prete')}>Déjà prête</button>}
        {actif(c) && <button className="btn btn-dark" onClick={onEdit}><Pencil size={17} /> Modifier</button>}
        <button className="btn btn-dark" onClick={onTicket}><Receipt size={17} /> Ticket</button>
        {actif(c) && <button className="btn btn-danger" onClick={() => onStatut(c, 'annulee')}><Ban size={17} /> Annuler</button>}
      </div>
    </article>
  )
}
