'use client'
// Tableau de bord : utilisé par /patron (avec « En direct ») et /historique.
// Vocabulaire simple, gros chiffres, mobile d'abord.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Ban, Check, ChevronLeft, ChevronRight, Download, PackageX, TrendingDown, TrendingUp } from 'lucide-react'
import { Vide, useToast } from './ui'
import { Ruptures } from './Ruptures'
import { supabase } from '@/lib/supabase'
import { useCommandes, useMaintenant } from '@/lib/hooks'
import { changerStatut } from '@/lib/actions'
import { STATUTS, sourceClass, sourceLabel } from '@/lib/config'
import { debutJour, duree, heureCourte, libelleTable, minutesDepuis, numero } from '@/lib/commandes'
import { euro } from '@/lib/prix'
import type { Commande } from '@/lib/types'

type Cmd = Omit<Commande, 'lignes'>
type Onglet = 'direct' | 'jour' | 'semaine'
const JOURS = 7
const H_DEBUT = 10, H_FIN = 24

const memeJour = (a: Date, b: Date) => a.toDateString() === b.toDateString()
const ajouterJours = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
const valides = (cs: Cmd[]) => cs.filter(c => c.statut !== 'annulee')
const somme = (cs: Cmd[]) => cs.reduce((s, c) => s + (Number(c.montant_total) || 0), 0)
const pct = (a: number, b: number) => (b > 0 ? Math.round(((a - b) / b) * 100) : null)

export function Tableau({ avecDirect }: { avecDirect: boolean }) {
  const [onglet, setOnglet] = useState<Onglet>(avecDirect ? 'direct' : 'jour')
  const [hist, setHist] = useState<Cmd[]>([])
  const [charge, setCharge] = useState(false)
  const [jour, setJour] = useState(() => debutJour())

  const chargerHist = useCallback(async () => {
    const depuis = ajouterJours(debutJour(), -(JOURS * 2 - 1)).toISOString()
    const { data } = await supabase
      .from('commandes').select('id,source,table_ref,statut,montant_total,heure_creation,notes')
      .gte('heure_creation', depuis).order('heure_creation', { ascending: false }).limit(3000)
    setHist(((data as Cmd[]) || []).map(c => ({ ...c, montant_total: Number(c.montant_total) || 0 })))
    setCharge(true)
  }, [])

  useEffect(() => {
    chargerHist()
    const ch = supabase.channel(`tableau-${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'commandes' }, () => chargerHist())
      .subscribe()
    const t = setInterval(chargerHist, 60_000)
    return () => { supabase.removeChannel(ch); clearInterval(t) }
  }, [chargerHist])

  return (
    <>
      <div className="tabs" role="tablist">
        {avecDirect && <button className={`chip ${onglet === 'direct' ? 'on' : ''}`} onClick={() => setOnglet('direct')}>🔴 En direct</button>}
        <button className={`chip ${onglet === 'jour' ? 'on' : ''}`} onClick={() => setOnglet('jour')}>📅 Journée</button>
        <button className={`chip ${onglet === 'semaine' ? 'on' : ''}`} onClick={() => setOnglet('semaine')}>📊 Cette semaine</button>
      </div>
      <div className="app-scroll">
        <div className="container col" style={{ gap: 16, paddingBottom: 40 }}>
          {onglet === 'direct' && <Direct hist={hist} />}
          {onglet === 'jour' && (charge ? <Journee hist={hist} jour={jour} setJour={setJour} /> : <Squelette />)}
          {onglet === 'semaine' && (charge ? <Semaine hist={hist} /> : <Squelette />)}
        </div>
      </div>
    </>
  )
}

function Squelette() {
  return <><div className="kpis">{[0, 1, 2].map(i => <div key={i} className="skel" style={{ height: 110 }} />)}</div><div className="skel" style={{ height: 240 }} /></>
}

function Kpi({ v, l, d, hero, color }: { v: string; l: string; d?: number | null; hero?: boolean; color?: string }) {
  return (
    <div className={`kpi ${hero ? 'hero' : ''}`}>
      <div className="v" style={{ color }}>{v}</div>
      <div className="l">{l}</div>
      {d != null && (
        <div className="d" style={{ color: d >= 0 ? 'var(--green)' : 'var(--red-hi)' }}>
          {d >= 0 ? <TrendingUp size={14} style={{ display: 'inline', verticalAlign: -2 }} /> : <TrendingDown size={14} style={{ display: 'inline', verticalAlign: -2 }} />} {d >= 0 ? '+' : ''}{d}% vs sem. dernière
        </div>
      )}
    </div>
  )
}

/* ---------------- En direct ---------------- */
function Direct({ hist }: { hist: Cmd[] }) {
  const now = useMaintenant(30_000)
  const toast = useToast()
  const [ruptures, setRuptures] = useState(false)
  const filtre = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (q: any) => q.in('statut', ['nouvelle', 'en_preparation', 'prete']).order('heure_creation', { ascending: true }),
    [],
  )
  const { commandes, setCommandes, etat } = useCommandes({ canal: 'patron-direct', filtre })
  const auj = valides(hist.filter(c => memeJour(new Date(c.heure_creation), new Date())))
  const bloquees = commandes.filter(c => c.statut !== 'prete' && minutesDepuis(c.heure_creation, now) >= 30)

  const agir = async (c: Commande, s: 'servie' | 'annulee') => {
    if (s === 'annulee' && !confirm(`Annuler la commande ${numero(c.id)} ?`)) return
    setCommandes(cs => cs.filter(x => x.id !== c.id))
    try { await changerStatut(c.id, s); toast.show(s === 'servie' ? 'Marquée servie ✓' : 'Commande annulée') } catch { toast.show('Erreur réseau', 'err') }
  }

  return (
    <>
      <div className="kpis">
        <Kpi hero v={euro(somme(auj))} l="Ventes aujourd’hui" color="var(--gold)" />
        <Kpi v={String(auj.length)} l="Commandes aujourd’hui" />
        <Kpi v={String(commandes.length)} l="En cours maintenant" color="var(--yellow)" />
      </div>
      {bloquees.length > 0 && (
        <div className="banner banner-warn" style={{ borderRadius: 'var(--r-lg)', cursor: 'default' }}>
          ⚠️ {bloquees.length} commande{bloquees.length > 1 ? 's' : ''} attend{bloquees.length > 1 ? 'ent' : ''} depuis plus de 30 min
        </div>
      )}
      <div className="row between wrap">
        <span className={`net ${etat}`}>{etat === 'en_ligne' ? 'Mise à jour en direct' : etat === 'secours' ? 'Mise à jour toutes les 5 s' : etat === 'connexion' ? 'Connexion…' : 'Hors ligne'}</span>
        <button className="btn btn-dark" onClick={() => setRuptures(true)}><PackageX size={18} /> Plats épuisés</button>
      </div>
      {commandes.length === 0 ? (
        <Vide ico="😌" titre="Tout est calme" texte="Aucune commande en cours pour le moment." />
      ) : (
        <div className="orders-grid">
          {commandes.map(c => {
            const m = minutesDepuis(c.heure_creation, now)
            return (
              <div key={c.id} className={`ocard ${c.statut}`}>
                <div className="ocard-head">
                  <span className="ocard-num">{numero(c.id)}</span>
                  <div className="col grow" style={{ gap: 4 }}>
                    <div className="row wrap" style={{ gap: 6 }}>
                      <span className={`tag ${sourceClass(c.source)}`}>{sourceLabel(c.source)}</span>
                      <span className={`tag ${STATUTS[c.statut].cls}`}>{STATUTS[c.statut].label}</span>
                    </div>
                    <span className="muted" style={{ fontSize: '.85rem' }}>{libelleTable(c) || '—'} · depuis {duree(m)}</span>
                  </div>
                  <span className="d gold" style={{ fontSize: '1.6rem' }}>{euro(c.montant_total)}</span>
                </div>
                <div className="ocard-body muted" style={{ fontSize: '.9rem' }}>
                  {c.lignes.map(l => `${l.quantite}× ${l.nom_plat}`).join(' · ')}
                </div>
                <div className="ocard-foot">
                  <button className="btn btn-success btn-sm grow" onClick={() => agir(c, 'servie')}><Check size={16} /> Servie</button>
                  <button className="btn btn-danger btn-sm" onClick={() => agir(c, 'annulee')}><Ban size={16} /> Annuler</button>
                </div>
              </div>
            )
          })}
        </div>
      )}
      {ruptures && <Ruptures onClose={() => setRuptures(false)} />}
      {toast.node}
    </>
  )
}

/* ---------------- Journée ---------------- */
function Journee({ hist, jour, setJour }: { hist: Cmd[]; jour: Date; setJour: (d: Date) => void }) {
  const cmds = useMemo(() => valides(hist.filter(c => memeJour(new Date(c.heure_creation), jour))), [hist, jour])
  const semPrec = useMemo(() => valides(hist.filter(c => memeJour(new Date(c.heure_creation), ajouterJours(jour, -7)))), [hist, jour])
  const ca = somme(cmds)
  const estAuj = memeJour(jour, new Date())
  const min = ajouterJours(debutJour(), -(JOURS * 2 - 1))
  const [de, setDe] = useState(12)
  const [a, setA] = useState(15)
  const top = useTopPlats(cmds.map(c => c.id))

  const parHeure = useMemo(() => {
    const h: number[] = Array(H_FIN - H_DEBUT).fill(0)
    cmds.forEach(c => {
      const x = new Date(c.heure_creation).getHours()
      const i = Math.min(Math.max(x, H_DEBUT), H_FIN - 1) - H_DEBUT
      h[i] += c.montant_total
    })
    return h
  }, [cmds])
  const maxH = Math.max(1, ...parHeure)
  const plage = cmds.filter(c => { const h = new Date(c.heure_creation).getHours(); return h >= de && h < a })

  const libJour = estAuj ? 'Aujourd’hui' : memeJour(jour, ajouterJours(new Date(), -1)) ? 'Hier'
    : jour.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <>
      <div className="row between">
        <button className="icon-btn" disabled={jour <= min} onClick={() => setJour(ajouterJours(jour, -1))} aria-label="Jour précédent"><ChevronLeft size={26} /></button>
        <div className="d" style={{ fontSize: '2rem', textTransform: 'capitalize', textAlign: 'center' }}>{libJour}</div>
        <button className="icon-btn" disabled={estAuj} onClick={() => setJour(ajouterJours(jour, 1))} aria-label="Jour suivant"><ChevronRight size={26} /></button>
      </div>

      <div className="kpis">
        <Kpi hero v={euro(ca)} l="Ventes" color="var(--gold)" d={pct(ca, somme(semPrec))} />
        <Kpi v={String(cmds.length)} l="Commandes" />
        <Kpi v={euro(cmds.length ? Math.round((ca / cmds.length) * 100) / 100 : 0)} l="Ticket moyen" />
      </div>

      {cmds.length === 0 ? <Vide ico="📭" titre="Aucune vente" texte="Pas de commande enregistrée ce jour-là." /> : (
        <>
          <section className="card card-pad">
            <div className="card-title">Ventes heure par heure</div>
            <div className="vbars" style={{ overflowX: 'auto' }}>
              {parHeure.map((v, i) => (
                <div key={i} className="vbar" title={`${H_DEBUT + i}h : ${euro(v)}`}>
                  {v > 0 && <span className="y">{Math.round(v)}</span>}
                  <div className={`colb ${v > 0 ? 'on' : ''}`} style={{ height: `${(v / maxH) * 100}%` }} />
                  <span className="x">{H_DEBUT + i}h</span>
                </div>
              ))}
            </div>
          </section>

          <section className="card card-pad col" style={{ gap: 12 }}>
            <div className="card-title">Combien entre deux heures ?</div>
            <div className="row wrap" style={{ gap: 10 }}>
              <span className="muted">De</span>
              <select value={de} onChange={e => setDe(Number(e.target.value))} style={{ width: 110 }}>
                {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{h}h</option>)}
              </select>
              <span className="muted">à</span>
              <select value={a} onChange={e => setA(Number(e.target.value))} style={{ width: 110 }}>
                {Array.from({ length: 24 }, (_, h) => h + 1).map(h => <option key={h} value={h}>{h}h</option>)}
              </select>
            </div>
            <div className="row wrap" style={{ gap: 18 }}>
              <span><span className="d gold" style={{ fontSize: '2.4rem' }}>{euro(somme(plage))}</span></span>
              <span className="muted">{plage.length} commande{plage.length > 1 ? 's' : ''}</span>
            </div>
            <div className="row wrap" style={{ gap: 8 }}>
              {[[10, 15, 'Midi'], [15, 18, 'Après-midi'], [18, 24, 'Soir']].map(([d, f, l]) => (
                <button key={l} className="chip" onClick={() => { setDe(d as number); setA(f as number) }}>{l} ({d}h–{f}h)</button>
              ))}
            </div>
          </section>

          <div className="orders-grid">
            <ParSource cmds={cmds} />
            <TopPlats top={top} />
          </div>

          <section className="card">
            <div className="card-head"><span className="card-title grow">Toutes les commandes</span><ExportCSV cmds={cmds} nom={jour.toLocaleDateString('fr-FR').replace(/\//g, '-')} /></div>
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead><tr><th>N°</th><th>Heure</th><th>Type</th><th>Table</th><th>État</th><th style={{ textAlign: 'right' }}>Montant</th></tr></thead>
                <tbody>
                  {cmds.map(c => (
                    <tr key={c.id}>
                      <td className="d" style={{ fontSize: '1.2rem' }}>{numero(c.id)}</td>
                      <td>{heureCourte(c.heure_creation)}</td>
                      <td><span className={`tag ${sourceClass(c.source)}`}>{sourceLabel(c.source)}</span></td>
                      <td className="ellipsis" style={{ maxWidth: 180 }}>{libelleTable(c, true) || '—'}</td>
                      <td><span className={`tag ${STATUTS[c.statut]?.cls}`}>{STATUTS[c.statut]?.label}</span></td>
                      <td style={{ textAlign: 'right', fontWeight: 800 }} className="gold">{euro(c.montant_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  )
}

/* ---------------- Semaine ---------------- */
function Semaine({ hist }: { hist: Cmd[] }) {
  const auj = debutJour()
  const jours = Array.from({ length: JOURS }, (_, i) => ajouterJours(auj, i - (JOURS - 1)))
  const cette = valides(hist.filter(c => new Date(c.heure_creation) >= jours[0]))
  const avant = valides(hist.filter(c => { const d = new Date(c.heure_creation); return d >= ajouterJours(jours[0], -JOURS) && d < jours[0] }))
  const parJour = jours.map(j => ({ j, cmds: cette.filter(c => memeJour(new Date(c.heure_creation), j)) }))
  const max = Math.max(1, ...parJour.map(p => somme(p.cmds)))
  const meilleur = parJour.reduce((b, p) => (somme(p.cmds) > somme(b.cmds) ? p : b), parJour[0])
  const ca = somme(cette)
  const top = useTopPlats(cette.map(c => c.id))

  return (
    <>
      <div className="d" style={{ fontSize: '2rem', textAlign: 'center' }}>Les 7 derniers jours</div>
      <div className="kpis">
        <Kpi hero v={euro(ca)} l="Ventes de la semaine" color="var(--gold)" d={pct(ca, somme(avant))} />
        <Kpi v={String(cette.length)} l="Commandes" d={pct(cette.length, avant.length)} />
        <Kpi v={somme(meilleur.cmds) > 0 ? meilleur.j.toLocaleDateString('fr-FR', { weekday: 'long' }) : '—'} l="Meilleur jour" color="var(--green)" />
      </div>
      <section className="card card-pad">
        <div className="card-title">Ventes par jour</div>
        <div className="vbars" style={{ height: 210 }}>
          {parJour.map(({ j, cmds }) => {
            const v = somme(cmds)
            return (
              <div key={j.toISOString()} className="vbar">
                {v > 0 && <span className="y">{Math.round(v)} €</span>}
                <div className={`colb ${v > 0 ? 'on' : ''}`} style={{ height: `${(v / max) * 100}%` }} />
                <span className="x" style={{ textTransform: 'capitalize' }}>{j.toLocaleDateString('fr-FR', { weekday: 'short' })} {j.getDate()}</span>
              </div>
            )
          })}
        </div>
      </section>
      <div className="orders-grid">
        <ParSource cmds={cette} />
        <TopPlats top={top} />
      </div>
      <div className="row" style={{ justifyContent: 'flex-end' }}><ExportCSV cmds={cette} nom="semaine" /></div>
    </>
  )
}

/* ---------------- Blocs communs ---------------- */
function ParSource({ cmds }: { cmds: Cmd[] }) {
  const map: Record<string, { n: number; ca: number }> = {}
  cmds.forEach(c => { (map[c.source] ||= { n: 0, ca: 0 }); map[c.source].n++; map[c.source].ca += c.montant_total })
  const rows = Object.entries(map).sort((a, b) => b[1].ca - a[1].ca)
  const max = Math.max(1, ...rows.map(r => r[1].ca))
  return (
    <section className="card card-pad col" style={{ gap: 12 }}>
      <div className="card-title">D’où viennent les ventes</div>
      {rows.length === 0 ? <p className="muted">—</p> : (
        <div className="bars">
          {rows.map(([s, v]) => (
            <div key={s} className="bar">
              <span className={`tag ${sourceClass(s)}`} style={{ justifySelf: 'start' }}>{sourceLabel(s)}</span>
              <div className="track"><div className="fill" style={{ width: `${(v.ca / max) * 100}%` }} /></div>
              <span className="nowrap"><b className="gold">{euro(v.ca)}</b> <span className="faint">· {v.n}</span></span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function useTopPlats(ids: number[]) {
  const [top, setTop] = useState<{ nom: string; n: number; ca: number }[] | null>(null)
  const cle = ids.join(',')
  useEffect(() => {
    let annule = false
    const liste = cle ? cle.split(',').map(Number) : []
    if (!liste.length) { setTop([]); return }
    ;(async () => {
      const res: { nom_plat: string; quantite: number; sous_total: number }[] = []
      for (let i = 0; i < liste.length; i += 300) {
        const { data } = await supabase.from('lignes_commande').select('nom_plat,quantite,sous_total').in('commande_id', liste.slice(i, i + 300))
        if (data) res.push(...data)
      }
      const m: Record<string, { n: number; ca: number }> = {}
      res.forEach(l => {
        const nom = l.nom_plat.replace(/\s*\((demi-plat|plat entier|normal|grand|petit)\)$/i, '')
        ;(m[nom] ||= { n: 0, ca: 0 }); m[nom].n += l.quantite; m[nom].ca += Number(l.sous_total) || 0
      })
      if (!annule) setTop(Object.entries(m).map(([nom, v]) => ({ nom, ...v })).sort((a, b) => b.n - a.n).slice(0, 10))
    })()
    return () => { annule = true }
  }, [cle])
  return top
}

function TopPlats({ top }: { top: { nom: string; n: number; ca: number }[] | null }) {
  const max = Math.max(1, ...(top || []).map(t => t.n))
  return (
    <section className="card card-pad col" style={{ gap: 12 }}>
      <div className="card-title">Les plus vendus</div>
      {!top ? <div className="skel" style={{ height: 120 }} /> : top.length === 0 ? <p className="muted">—</p> : (
        <div className="bars">
          {top.map((t, i) => (
            <div key={t.nom} className="bar" style={{ gridTemplateColumns: 'minmax(110px, 1.3fr) 1fr auto' }}>
              <span className="ellipsis" style={{ fontWeight: 700 }}>{i + 1}. {t.nom}</span>
              <div className="track"><div className="fill" style={{ width: `${(t.n / max) * 100}%` }} /></div>
              <span className="nowrap"><b>{t.n}</b> <span className="faint">· {euro(t.ca)}</span></span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function ExportCSV({ cmds, nom }: { cmds: Cmd[]; nom: string }) {
  const exporter = () => {
    const q = (s: unknown) => `"${String(s ?? '').replace(/"/g, '""')}"`
    const lignes = ['Numéro;Date;Heure;Type;Table;État;Montant']
    cmds.forEach(c => {
      const d = new Date(c.heure_creation)
      lignes.push([c.id, d.toLocaleDateString('fr-FR'), heureCourte(d), q(sourceLabel(c.source)), q(libelleTable(c, true)), q(STATUTS[c.statut]?.label), String(c.montant_total).replace('.', ',')].join(';'))
    })
    const blob = new Blob(['﻿' + lignes.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const lien = document.createElement('a')
    lien.href = url; lien.download = `bassamba_${nom}.csv`; lien.click()
    URL.revokeObjectURL(url)
  }
  return <button className="btn btn-dark btn-sm" onClick={exporter} disabled={!cmds.length}><Download size={16} /> Export Excel</button>
}
