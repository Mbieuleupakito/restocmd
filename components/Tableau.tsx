'use client'
// Tableau de bord : /patron (avec le direct et les commandes à débloquer) et /historique (toute l'équipe).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Ban, Check, Download, PackageX } from 'lucide-react'
import { useToast } from './ui'
import { Ruptures } from './Ruptures'
import { CoursesPatron } from './Courses'
import { supabase } from '@/lib/supabase'
import { useCommandes, useMaintenant, useMenu } from '@/lib/hooks'
import { changerStatut } from '@/lib/actions'
import { STATUTS } from '@/lib/config'
import { debutJour, duree, estQr, heureCourte, libelleTable, lireNotes, minutesDepuis, nomTable, numero, origine, tableConnue } from '@/lib/commandes'
import { euro } from '@/lib/prix'
import { PERIODES, bornes, classement, lireCommandes, lireLignes, parServeuse, regrouper, somme, valides, type Cmd, type LigneStat, type Periode, type Rang } from '@/lib/stats'
import type { Commande } from '@/lib/types'

type Donnees = { cmds: Cmd[]; avant: Cmd[]; lignes: LigneStat[] }
const RETARD_MIN = 30
const arrondi = (n: number) => Math.round(n * 100) / 100

function useDonnees(periode: Periode) {
  const [d, setD] = useState<{ cle: Periode; v: Donnees } | null>(null)
  const [erreur, setErreur] = useState(false)
  // Les jours passés ne changent plus : on les lit une fois, puis on ne relit que la journée en cours
  const passe = useRef<{ cle: string; cmds: Cmd[]; lignes: LigneStat[] } | null>(null)
  const tour = useRef(0)
  const charger = useCallback(async () => {
    const moi = ++tour.current, b = bornes(periode), auj = debutJour(), cle = `${periode}${+auj}`
    try {
      const vieux = passe.current?.cle === cle ? passe.current : null
      const [ancien, jour, avant] = await Promise.all([
        vieux ? vieux.cmds : b.debut < auj ? lireCommandes(b.debut, b.fin < auj ? b.fin : auj) : [],
        b.fin > auj ? lireCommandes(auj, b.fin) : [],
        lireCommandes(b.avantDebut, b.avantFin),
      ])
      const [la, lj] = await Promise.all([vieux ? vieux.lignes : lireLignes(ancien), lireLignes(jour)])
      if (moi !== tour.current) return
      passe.current = { cle, cmds: ancien, lignes: la }
      setD({ cle: periode, v: { cmds: [...ancien, ...jour], avant, lignes: [...la, ...lj] } }); setErreur(false)
    } catch { if (moi === tour.current) setErreur(true) }
  }, [periode])
  useEffect(() => {
    charger()
    let t: ReturnType<typeof setTimeout> | undefined
    const ch = supabase.channel(`tableau-${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'commandes' }, () => { clearTimeout(t); t = setTimeout(charger, 1500) }).subscribe()
    const p = setInterval(charger, 60_000)
    return () => { supabase.removeChannel(ch); clearInterval(p); clearTimeout(t) }
  }, [charger])
  return { donnees: d?.cle === periode ? d.v : null, erreur, charger }
}

export function Tableau({ avecDirect }: { avecDirect: boolean }) {
  const [periode, setPeriode] = useState<Periode>('jour')
  const { donnees, erreur, charger } = useDonnees(periode)
  const [ruptures, setRuptures] = useState(false)
  const unJourChoisi = /^\d{4}-/.test(periode)
  return (
    <>
      <div className="tb-periodes" role="group" aria-label="Période">
        {PERIODES.map(p => <button key={p.id} className={`chip ${periode === p.id ? 'on' : ''}`} aria-pressed={periode === p.id} onClick={() => setPeriode(p.id)}>{p.nom}</button>)}
        <input type="date" aria-label="Choisir un jour" className={unJourChoisi ? 'on' : ''} value={unJourChoisi ? periode : ''} max={new Date().toLocaleDateString('en-CA')} onChange={e => setPeriode(e.target.value || 'jour')} />
        {avecDirect && <button className="btn btn-dark" style={{ marginLeft: 'auto' }} onClick={() => setRuptures(true)}><PackageX size={18} /> Ruptures</button>}
      </div>
      <main className="app-scroll">
        <div className="tb">
          {erreur && <div className="banner banner-warn" role="alert" onClick={charger}>Pas de réseau. Touchez pour réessayer.</div>}
          {avecDirect && <CoursesPatron />}
          {avecDirect && periode === 'jour' && <EnCours />}
          {donnees ? <Chiffres d={donnees} periode={periode} /> : !erreur && <><div className="skel" style={{ height: 190 }} /><div className="skel" style={{ height: 300 }} /></>}
        </div>
      </main>
      {ruptures && <Ruptures onClose={() => setRuptures(false)} />}
    </>
  )
}

/* ---------------- En ce moment (patron) ---------------- */
function EnCours() {
  const now = useMaintenant(30_000)
  const toast = useToast()
  const filtre = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (q: any) => q.in('statut', ['nouvelle', 'en_preparation', 'prete']).order('heure_creation', { ascending: true }),
    [],
  )
  const { commandes, setCommandes, premierChargement } = useCommandes({ canal: 'patron-direct', filtre })
  const agir = async (c: Commande, s: 'servie' | 'annulee') => {
    if (s === 'annulee' && !confirm(`Annuler la commande ${numero(c.id)} ?`)) return
    setCommandes(cs => cs.filter(x => x.id !== c.id))
    try { await changerStatut(c.id, s); toast.show(s === 'servie' ? 'Marquée servie' : 'Commande annulée') } catch { setCommandes(cs => [...cs, c]); toast.show('Pas de réseau, réessayez', 'err') }
  }
  if (premierChargement) return null
  const n = (s: string) => commandes.filter(c => c.statut === s).length
  const retards = commandes.filter(c => minutesDepuis(c.heure_creation, now) >= RETARD_MIN)
  return (
    <section className="tb-bloc">
      <h2>En ce moment</h2>
      <p>{commandes.length === 0 ? 'Aucune commande en cours.' : `${n('nouvelle')} reçue${n('nouvelle') > 1 ? 's' : ''}, ${n('en_preparation')} en cuisine, ${n('prete')} à servir.`}</p>
      {retards.length > 0 && (
        <div className="a-lignes">
          {retards.map(c => (
            <div key={c.id} className="a-ligne" style={{ background: 'var(--red-soft)' }}>
              <span className="ou">{libelleTable(c, true) || origine(c).label}</span>
              <span className="quoi">{STATUTS[c.statut].label} depuis {duree(minutesDepuis(c.heure_creation, now))}<small>{numero(c.id)}, {c.lignes.map(l => `${l.quantite} ${l.nom_plat}`).join(', ')}, {euro(c.montant_total)}</small></span>
              <button className="btn btn-dark" onClick={() => agir(c, 'servie')}><Check size={17} /> Servie</button>
              <button className="btn btn-danger" onClick={() => agir(c, 'annulee')}><Ban size={17} /> Annuler</button>
            </div>
          ))}
        </div>
      )}
      {toast.node}
    </section>
  )
}

/* ---------------- Tous les chiffres d'une période ---------------- */
function Chiffres({ d, periode }: { d: Donnees; periode: Periode }) {
  const { menu } = useMenu()
  const { debut, fin, unJour } = useMemo(() => bornes(periode), [periode])
  const ok = useMemo(() => valides(d.cmds), [d]), avant = useMemo(() => valides(d.avant), [d])
  const lignes = useMemo(() => { const ids = new Set(ok.map(c => c.id)); return d.lignes.filter(l => ids.has(l.commande_id!)) }, [d, ok])
  const ca = somme(ok), caAvant = somme(avant), annulees = d.cmds.length - ok.length, panier = ok.length ? ca / ok.length : 0
  const plats = classement(lignes.filter(l => l.destination === 'cuisine')), boissons = classement(lignes.filter(l => l.destination !== 'cuisine'))
  const equipe = parServeuse(ok, lignes)
  const vendus = new Set(lignes.map(l => l.plat_id)), jamais = menu.filter(m => m.categorie === 'plats' && !vendus.has(m.id))

  const heures = useMemo(() => {
    const h = Array<number>(24).fill(0)
    ok.forEach(c => { h[new Date(c.heure_creation).getHours()] += c.montant_total })
    const a = h.findIndex(v => v > 0), z = 23 - [...h].reverse().findIndex(v => v > 0)
    const de = Math.min(a < 0 ? 11 : a, 11), au = Math.max(a < 0 ? 23 : z, 23)
    return h.slice(de, au + 1).map((v, i) => ({ nom: `${de + i} h`, court: String(de + i), v }))
  }, [ok])
  const jours = useMemo(() => {
    const m: Record<string, number> = {}
    ok.forEach(c => { const k = new Date(c.heure_creation).toDateString(); m[k] = (m[k] || 0) + c.montant_total })
    const l = []
    for (let x = new Date(debut); x < fin; x = new Date(x.getFullYear(), x.getMonth(), x.getDate() + 1)) l.push({ nom: x.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }), court: x.toLocaleDateString('fr-FR', fin.getTime() - debut.getTime() > 9 * 86400_000 ? { day: 'numeric' } : { weekday: 'short', day: 'numeric' }), v: m[x.toDateString()] || 0 })
    return l
  }, [ok, debut, fin])
  const temps = periode === 'jour' ? 'la semaine dernière à la même heure' : unJour ? 'le même jour la semaine d’avant' : periode === 'mois' ? 'le mois dernier à la même date' : 'la période précédente'
  const ecart = caAvant > 0 ? Math.round((ca - caAvant) / caAvant * 100) : null
  const pointe = heures.reduce((a, b) => (b.v > a.v ? b : a), heures[0])

  return (
    <>
      <section className="tb-hero">
        <div>
          <h2 style={{ fontWeight: 700, fontSize: '1.1rem' }}>Ventes</h2>
          <div className="gros">{euro(arrondi(ca))}</div>
          <p>{ecart === null ? `Aucune vente ${temps}` : ecart === 0 ? `Comme ${temps}` : `${Math.abs(ecart)} % ${ecart > 0 ? 'de plus' : 'de moins'} que ${temps} (${euro(arrondi(caAvant))})`}</p>
        </div>
        <dl>
          <div><dt>Commandes</dt><dd>{ok.length}</dd></div>
          <div><dt>En moyenne</dt><dd>{euro(arrondi(panier))}</dd></div>
          <div><dt>Plats</dt><dd>{plats.reduce((s, r) => s + r.n, 0)}</dd></div>
          <div><dt>Boissons</dt><dd>{boissons.reduce((s, r) => s + r.n, 0)}</dd></div>
          <div><dt>Annulées</dt><dd>{annulees}</dd></div>
        </dl>
      </section>

      {ok.length === 0 ? <section className="tb-bloc"><h2>Aucune vente</h2><p>Les chiffres apparaîtront dès la première commande.</p></section> : (
        <>
          {!unJour && <section className="tb-bloc"><h2>Jour par jour</h2><Colonnes donnees={jours} /></section>}
          <section className={`tb-bloc ${unJour ? 's8' : 's6'}`}><h2>Heure par heure</h2><p>Le plus fort : {pointe.nom}, {euro(arrondi(pointe.v))}</p><Colonnes donnees={heures} /></section>
          <section className={`tb-bloc ${unJour ? 's4' : 's6'}`}><h2>D’où viennent les commandes</h2><Rangs l={regrouper(ok, c => origine(c).label)} mesure="ca" unite="commande" /></section>

          <section className="tb-bloc">
            <h2>Qui a vendu quoi</h2>
            <div className="tb-table">
              <table className="table">
                <thead><tr><th>Prénom</th><th className="num">Ventes</th><th className="num">Commandes</th><th className="num">En moyenne</th><th className="num">Articles</th><th>Le plus vendu</th></tr></thead>
                <tbody>{equipe.map(e => <tr key={e.nom}><td><b>{e.nom}</b></td><td className="num"><b>{euro(arrondi(e.ca))}</b></td><td className="num">{e.n}</td><td className="num">{euro(arrondi(e.ca / e.n))}</td><td className="num">{e.articles}</td><td>{e.top}</td></tr>)}</tbody>
              </table>
            </div>
          </section>

          <section className="tb-bloc s6"><h2>Plats les plus vendus</h2><Rangs l={plats} mesure="n" unite="" /></section>
          <section className="tb-bloc s6"><h2>Boissons les plus vendues</h2><Rangs l={boissons} mesure="n" unite="" /></section>
          <section className="tb-bloc s6"><h2>Tables</h2><Rangs l={regrouper(ok, c => (c.source === 'Présentiel' || estQr(c)) && c.table_ref ? nomTable(tableConnue(c.table_ref) ?? c.table_ref) : null)} mesure="ca" unite="commande" /></section>
          <section className="tb-bloc s6"><h2>Plats jamais commandés</h2>{jamais.length ? <p style={{ marginTop: 0 }}>{jamais.map(m => m.nom).join(', ')}</p> : <p>Tous les plats ont été commandés.</p>}</section>
        </>
      )}

      {d.cmds.length > 0 && <Liste cmds={d.cmds} nom={periode} unJour={unJour} />}
    </>
  )
}

/* ---------------- Morceaux ---------------- */
function Colonnes({ donnees }: { donnees: { nom: string; court: string; v: number }[] }) {
  const [vu, setVu] = useState<number | null>(null)
  const max = Math.max(1, ...donnees.map(x => x.v)), meilleur = donnees.findIndex(x => x.v === max), i = vu ?? meilleur, pas = donnees.length > 16 ? 3 : 1
  return (
    <>
      <div className="colonnes" onPointerLeave={() => setVu(null)}>
        {donnees.map((x, k) => (
          <button key={k} aria-label={`${x.nom} : ${euro(arrondi(x.v))}`} onPointerEnter={() => setVu(k)} onFocus={() => setVu(k)} onBlur={() => setVu(null)} onClick={() => setVu(k)}>
            <i style={{ height: x.v ? `max(3px, ${x.v / max * 100}%)` : 0 }} />
          </button>
        ))}
        {i >= 0 && <span className="col-bulle" style={{ left: `clamp(70px, ${(i + 0.5) / donnees.length * 100}%, calc(100% - 70px))` }}>{vu === null ? donnees[i].court : donnees[i].nom} : {euro(arrondi(donnees[i].v))}</span>}
      </div>
      <div className="col-axe" aria-hidden="true">{donnees.map((x, k) => <span key={k}>{k % pas === 0 ? x.court : ''}</span>)}</div>
    </>
  )
}

function Rangs({ l, mesure, unite }: { l: Rang[]; mesure: 'n' | 'ca'; unite: string }) {
  const [tout, setTout] = useState(false)
  const max = Math.max(1, ...l.map(r => r[mesure]))
  if (!l.length) return <p className="muted">Rien pour l’instant.</p>
  return (
    <>
      <ol className="rangs">
        {(tout ? l : l.slice(0, 8)).map(r => (
          <li key={r.nom}><b>{r.nom}</b>
            <span>{mesure === 'n' ? r.n : euro(arrondi(r.ca))} <small>{mesure === 'n' ? euro(arrondi(r.ca)) : `${r.n} ${unite}${r.n > 1 ? 's' : ''}`}</small></span>
            <i style={{ width: `${r[mesure] / max * 100}%` }} />
          </li>
        ))}
      </ol>
      {l.length > 8 && <button className="btn btn-dark btn-sm" style={{ justifySelf: 'start' }} onClick={() => setTout(t => !t)}>{tout ? 'Réduire' : `Voir les ${l.length}`}</button>}
    </>
  )
}

function Liste({ cmds, nom, unJour }: { cmds: Cmd[]; nom: string; unJour: boolean }) {
  const [n, setN] = useState(20)
  const l = useMemo(() => [...cmds].reverse(), [cmds])
  const quand = (c: Cmd) => (unJour ? '' : `${new Date(c.heure_creation).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} `) + heureCourte(c.heure_creation)
  const exporter = () => {
    // Un nom de client commençant par = + - @ serait exécuté comme une formule par Excel : on le neutralise
    const q = (s: unknown) => `"${String(s ?? '').replace(/^(?=[\s]*[=+\-@\t\r])/, "'").replace(/"/g, '""')}"`
    const lignes = ['Numéro;Date;Heure;Type;Table;Serveuse;État;Montant']
    cmds.forEach(c => {
      const x = new Date(c.heure_creation)
      lignes.push([c.id, x.toLocaleDateString('fr-FR'), heureCourte(x), q(origine(c).label), q(libelleTable(c, true)), q(lireNotes(c.notes).serveuse), q(STATUTS[c.statut]?.label), String(c.montant_total).replace('.', ',')].join(';'))
    })
    const url = URL.createObjectURL(new Blob(['\ufeff' + lignes.join('\n')], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url; a.download = `bassamba_${nom}.csv`; a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <section className="tb-bloc">
      <div className="row between wrap"><h2>Toutes les commandes</h2><button className="btn btn-dark btn-sm" onClick={exporter}><Download size={16} /> Export Excel</button></div>
      <div className="tb-table">
        <table className="table">
          <thead><tr><th>Numéro</th><th>Heure</th><th>Type</th><th>Table</th><th>Serveuse</th><th>État</th><th className="num">Montant</th></tr></thead>
          <tbody>
            {l.slice(0, n).map(c => (
              <tr key={c.id}><td>{numero(c.id)}</td><td>{quand(c)}</td><td><span className={`tag ${origine(c).cls}`}>{origine(c).label}</span></td><td>{libelleTable(c, true)}</td><td>{lireNotes(c.notes).serveuse}</td>
                <td><span className={`tag ${STATUTS[c.statut]?.cls}`}>{STATUTS[c.statut]?.label}</span></td><td className="num"><b>{euro(c.montant_total)}</b></td></tr>
            ))}
          </tbody>
        </table>
      </div>
      {l.length > n && <button className="btn btn-dark" style={{ justifySelf: 'start' }} onClick={() => setN(x => x + 50)}>Voir la suite</button>}
    </section>
  )
}
