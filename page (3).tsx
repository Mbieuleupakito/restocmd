'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BellOff, Check, Flame, PackageX, Undo2 } from 'lucide-react'
import { BoutonPleinEcran, GateService, TopBar, Vide } from '@/components/ui'
import { Ruptures } from '@/components/Ruptures'
import { useAntiVeille, useCommandes, useMaintenant } from '@/lib/hooks'
import { changerStatut } from '@/lib/actions'
import { ALARME, SEUILS_ATTENTE, sourceClass, sourceLabel } from '@/lib/config'
import { duree, heureCourte, infosEnLigne, libelleTable, minutesDepuis, numero } from '@/lib/commandes'
import { arreterVibration, sonAlarme, sonBips, sonPret } from '@/lib/sons'
import type { Commande, Statut } from '@/lib/types'

const CLE_CONNUES = 'cuisine-connues'
const PLUS_TARD_MIN = 15 // une commande en ligne à lancer dans plus de 15 min va dans « À venir »

export default function CuisinePage() {
  const [demarre, setDemarre] = useState(false)
  const [alarme, setAlarme] = useState(false)
  const [flash, setFlash] = useState<number[]>([])
  const [ruptures, setRuptures] = useState(false)
  const [annuler, setAnnuler] = useState<{ id: number; num: string } | null>(null)
  const now = useMaintenant(20_000)
  const connues = useRef<Set<number>>(new Set())
  const alarmeTimers = useRef<{ rep?: ReturnType<typeof setInterval>; fin?: ReturnType<typeof setTimeout> }>({})
  const annulerTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useAntiVeille(demarre)

  // Mémoire des commandes déjà signalées (survit à un rechargement de page)
  useEffect(() => {
    try { connues.current = new Set(JSON.parse(localStorage.getItem(CLE_CONNUES) || '[]')) } catch { /* ignoré */ }
  }, [])
  const memoriser = (ids: number[]) => {
    ids.forEach(i => connues.current.add(i))
    try { localStorage.setItem(CLE_CONNUES, JSON.stringify([...connues.current].slice(-400))) } catch { /* ignoré */ }
  }

  const stopAlarme = useCallback(() => {
    setAlarme(false)
    clearInterval(alarmeTimers.current.rep); clearTimeout(alarmeTimers.current.fin)
    arreterVibration()
  }, [])

  const lancerAlarme = useCallback(() => {
    setAlarme(true)
    sonAlarme()
    clearInterval(alarmeTimers.current.rep); clearTimeout(alarmeTimers.current.fin)
    alarmeTimers.current.rep = setInterval(sonAlarme, ALARME.repetitionMs)
    alarmeTimers.current.fin = setTimeout(stopAlarme, ALARME.dureeMaxMs) // jamais éternelle
  }, [stopAlarme])

  useEffect(() => () => { clearInterval(alarmeTimers.current.rep); clearTimeout(alarmeTimers.current.fin) }, [])

  const filtre = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (q: any) => q.in('statut', ['nouvelle', 'en_preparation']).order('heure_creation', { ascending: true }),
    [],
  )
  const { commandes, setCommandes, etat, premierChargement } = useCommandes({ canal: 'cuisine', filtre, destination: 'cuisine' })

  // La cuisine ne voit JAMAIS une commande sans plat (boissons seules, ou lignes pas encore arrivées)
  const visibles = useMemo(() => commandes.filter(c => c.lignes.length > 0), [commandes])

  const estPlusTard = useCallback((c: Commande) => {
    const i = infosEnLigne(c)
    return !!(i?.lancement && c.statut === 'nouvelle' && i.lancement.getTime() - now > PLUS_TARD_MIN * 60000)
  }, [now])

  const maintenant = useMemo(() => {
    const arr = visibles.filter(c => !estPlusTard(c))
    // Les commandes en ligne passent au rang de leur heure de lancement
    const cle = (c: Commande) => infosEnLigne(c)?.lancement?.getTime() ?? new Date(c.heure_creation).getTime()
    return arr.sort((a, b) => cle(a) - cle(b))
  }, [visibles, estPlusTard])
  const plusTard = useMemo(() => visibles.filter(estPlusTard), [visibles, estPlusTard])

  // Détection des nouvelles commandes → alerte adaptée
  const dejaAffichees = useRef(0)
  useEffect(() => {
    if (!demarre || premierChargement) return
    const nouvelles = visibles.filter(c => !connues.current.has(c.id))
    if (nouvelles.length) {
      const urgentes = nouvelles.filter(c => !estPlusTard(c))
      const occupee = dejaAffichees.current > 0
      if (urgentes.length && !occupee) lancerAlarme()
      else sonBips()
      setFlash(nouvelles.map(c => c.id))
      setTimeout(() => setFlash([]), 4000)
      memoriser(nouvelles.map(c => c.id))
    }
    dejaAffichees.current = maintenant.length
  }, [visibles, maintenant.length, demarre, premierChargement, estPlusTard, lancerAlarme])

  // Une commande « à venir » dont l'heure de lancement arrive → 3 bips
  const lancees = useRef<Set<number>>(new Set())
  useEffect(() => {
    if (!demarre) return
    visibles.forEach(c => {
      const i = infosEnLigne(c)
      if (i?.lancement && !estPlusTard(c) && i.lancement.getTime() <= now && !lancees.current.has(c.id) && c.statut === 'nouvelle') {
        lancees.current.add(c.id)
        if (now - i.lancement.getTime() < 120_000) sonBips()
      }
    })
  }, [now, visibles, demarre, estPlusTard])

  const agir = async (c: Commande, statut: Statut) => {
    if (statut === 'prete') {
      sonPret()
      setCommandes(cs => cs.filter(x => x.id !== c.id))
      setAnnuler({ id: c.id, num: numero(c.id) })
      if (annulerTimer.current) clearTimeout(annulerTimer.current)
      annulerTimer.current = setTimeout(() => setAnnuler(null), 8000)
    } else {
      setCommandes(cs => cs.map(x => (x.id === c.id ? { ...x, statut } : x)))
    }
    if (alarme) stopAlarme()
    try { await changerStatut(c.id, statut) } catch { /* le rechargement automatique corrigera */ }
  }

  const annulerPret = async () => {
    if (!annuler) return
    const id = annuler.id
    setAnnuler(null)
    await changerStatut(id, 'en_preparation').catch(() => {})
  }

  const nb = maintenant.length
  const densite = nb <= 2 ? 1 : nb <= 4 ? 2 : 3
  const nbNouvelles = maintenant.filter(c => c.statut === 'nouvelle').length
  const nbPrep = maintenant.filter(c => c.statut === 'en_preparation').length

  return (
    <div className="app kitchen" data-densite={densite}>
      {!demarre && (
        <GateService
          titre="CUISINE"
          points={['Alarme forte si la cuisine est vide', '3 bips discrets si vous êtes déjà occupée', 'Les boissons n’apparaissent jamais ici']}
          onStart={() => { setDemarre(true); memoriser(visibles.filter(c => c.statut !== 'nouvelle').map(c => c.id)) }}
        />
      )}

      {alarme && (
        <div className="alarm" onClick={stopAlarme} role="alertdialog" aria-label="Nouvelle commande">
          <div className="alarm-box">
            <div className="t">🔔 NOUVELLE COMMANDE</div>
            <div className="s">TOUCHER POUR COUPER</div>
          </div>
        </div>
      )}

      <TopBar role="Cuisine" roleClass="role-cuisine" etat={etat}>
        {alarme && <button className="btn btn-primary btn-sm" onClick={stopAlarme}><BellOff size={18} /> Couper</button>}
        <button className="icon-btn" onClick={() => setRuptures(true)} aria-label="Ruptures de stock"><PackageX size={22} /><span className="hide-sm">Ruptures</span></button>
        <BoutonPleinEcran />
      </TopBar>

      <div className="statbar">
        <div className="stat"><span className="v red">{nbNouvelles}</span><span className="l">À lancer</span></div>
        <div className="stat"><span className="v yellow">{nbPrep}</span><span className="l">En<br />préparation</span></div>
        {plusTard.length > 0 && <div className="stat"><span className="v" style={{ color: 'var(--violet)' }}>{plusTard.length}</span><span className="l">En ligne<br />à venir</span></div>}
        <div className="stat" style={{ marginLeft: 'auto' }}><span className="v">{new Date(now).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span></div>
      </div>

      {annuler && (
        <div className="banner banner-ok" role="status">
          <Check size={24} /> <span className="grow">{annuler.num} envoyée à l’accueil</span>
          <button className="btn btn-dark btn-sm" onClick={annulerPret}><Undo2 size={18} /> Annuler</button>
        </div>
      )}

      <div className="app-scroll">
        {premierChargement ? (
          <div className="kgrid">{[0, 1].map(i => <div key={i} className="skel" style={{ height: 260 }} />)}</div>
        ) : nb === 0 && plusTard.length === 0 ? (
          <Vide ico="🍳" titre="Rien à préparer" texte="Les nouvelles commandes apparaîtront ici automatiquement." />
        ) : (
          <>
            <div className="kgrid">
              {maintenant.map(c => <CarteCuisine key={c.id} c={c} now={now} flash={flash.includes(c.id)} onAgir={agir} />)}
            </div>
            {plusTard.length > 0 && (
              <div style={{ padding: '0 12px 16px' }}>
                <div className="section-titre" style={{ color: 'var(--violet)' }}>🌐 Commandes en ligne à venir <span className="cpt">{plusTard.length}</span></div>
                <div className="kgrid kplustard" style={{ padding: 0 }}>
                  {plusTard.map(c => <CarteCuisine key={c.id} c={c} now={now} flash={false} onAgir={agir} />)}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {ruptures && <Ruptures onClose={() => setRuptures(false)} categories={['plats']} />}
    </div>
  )
}

function CarteCuisine({ c, now, flash, onAgir }: { c: Commande; now: number; flash: boolean; onAgir: (c: Commande, s: Statut) => void }) {
  const mins = minutesDepuis(c.heure_creation, now)
  const chrono = mins >= SEUILS_ATTENTE.urgent ? 'urg' : mins >= SEUILS_ATTENTE.attention ? 'warn' : 'ok'
  const enLigne = infosEnLigne(c)
  const table = libelleTable(c, true)
  return (
    <article className={`kcard ${c.statut} ${flash ? 'flash' : ''}`}>
      <div className="kcard-head">
        <span className="kcard-num" style={{ color: c.statut === 'nouvelle' ? 'var(--red-hi)' : 'var(--yellow)' }}>{numero(c.id)}</span>
        {!enLigne && <span className={`kchrono ${chrono}`}>{duree(mins)}</span>}
        <span className="grow" />
        {table && <span style={{ fontWeight: 800, fontSize: 'calc(1.15rem * var(--k))' }}>{table}</span>}
        <span className={`tag ${sourceClass(c.source)}`}>{sourceLabel(c.source)}</span>
      </div>
      {enLigne?.arrivee && (
        <div className="kcible">
          <span>Client à</span><span className="h">{enLigne.heure}</span>
          <span className="grow" />
          <span>Lancer à</span><span className="h">{heureCourte(enLigne.lancement!)}</span>
        </div>
      )}
      <div className="kcard-body">
        {c.lignes.map((l, i) => (
          <div key={l.id ?? i} className="kl">
            <span className="q">{l.quantite}×</span>
            <div>
              <div className="n">{l.nom_plat}</div>
              {l.complement_nom && <div className="c">↳ {l.complement_nom}</div>}
              {l.remarque && <div className="r">⚠ {l.remarque}</div>}
            </div>
          </div>
        ))}
        {c.notes && !c.notes.startsWith('Commande en ligne') && <div className="knote">📝 {c.notes}</div>}
      </div>
      <div className="kcard-foot">
        {c.statut === 'nouvelle' ? (
          <button className="btn btn-yellow btn-xl" onClick={() => onAgir(c, 'en_preparation')}><Flame size={30} /> JE LANCE</button>
        ) : (
          <button className="btn btn-success btn-xl" onClick={() => onAgir(c, 'prete')}><Check size={32} /> C’EST PRÊT</button>
        )}
      </div>
    </article>
  )
}
