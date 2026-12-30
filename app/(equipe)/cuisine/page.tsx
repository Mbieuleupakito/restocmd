'use client'
// Cuisine : un ticket par commande, le plus ancien d'abord. Jaune = à lancer, noir = en cours, vert = c'est prêt.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BellOff, BellRing, Check, ChefHat, Flame, History, PackageX, ShoppingBasket, Undo2 } from 'lucide-react'
import { BoutonPleinEcran, GateService, Sheet, TopBar, Vide } from '@/components/ui'
import { Ruptures } from '@/components/Ruptures'
import { FeuilleCourses } from '@/components/Courses'
import { useAntiVeille, useCommandes, useMaintenant, useMenu } from '@/lib/hooks'
import { changerStatut } from '@/lib/actions'
import { useCourses } from '@/lib/courses'
import { ALARME, SEUILS_ATTENTE } from '@/lib/config'
import { debutJour, duree, estQr, heureCourte, infosEnLigne, libelleTable, minutesDepuis, noteUtile, numero, origine } from '@/lib/commandes'
import { arreterVibration, sonAlarme, sonBips, sonPret } from '@/lib/sons'
import type { Commande, Statut } from '@/lib/types'

const CLE_CONNUES = 'cuisine-connues', CLE_FAITES = 'cuisine-lignes-faites'
const PLUS_TARD_MIN = 15 // une commande en ligne à lancer dans plus de 15 min va dans « Plus tard »
const lire = <T,>(cle: string): T[] => { try { return JSON.parse(localStorage.getItem(cle) || '[]') } catch { return [] } }
const ecrire = (cle: string, v: unknown[]) => { try { localStorage.setItem(cle, JSON.stringify(v.slice(-400))) } catch { /* navigation privée */ } }
const signature = (c: Commande) => c.lignes.map(l => `${l.quantite}${l.nom_plat}${l.complement_nom}${l.remarque}`).sort().join('|') + noteUtile(c.notes)
const pour = (c: Commande) => libelleTable(c, true) || origine(c).label

export default function CuisinePage() {
  const [demarre, setDemarre] = useState(false)
  const [vue, setVue] = useState<'commandes' | 'plats'>('commandes')
  const [alarme, setAlarme] = useState(false)
  const [flash, setFlash] = useState<number[]>([])
  const [modifiees, setModifiees] = useState<number[]>([])
  const [faites, setFaites] = useState<string[]>([])
  const [panneau, setPanneau] = useState<'ruptures' | 'courses' | 'envoyees' | null>(null)
  const [annuler, setAnnuler] = useState<{ id: number; nom: string } | null>(null)
  const [retirees, setRetirees] = useState<string[]>([])
  const [echec, setEchec] = useState(false)
  const now = useMaintenant(15_000)
  const connues = useRef<Set<number>>(new Set())
  const precedentes = useRef<Map<number, { sig: string; nom: string }> | null>(null)
  const alarmeTimers = useRef<{ rep?: ReturnType<typeof setInterval>; fin?: ReturnType<typeof setTimeout> }>({})
  const annulerTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useAntiVeille(demarre)
  const { menu, recharger } = useMenu()
  const courses = useCourses()
  const nbRuptures = menu.filter(m => m.categorie === 'plats' && !m.disponible).length

  // Mémoire de l'écran (survit à un rechargement de page)
  useEffect(() => { connues.current = new Set(lire<number>(CLE_CONNUES)); setFaites(lire<string>(CLE_FAITES)) }, [])
  const memoriser = (ids: number[]) => { ids.forEach(i => connues.current.add(i)); ecrire(CLE_CONNUES, [...connues.current]) }
  const cocher = (cle: string) => setFaites(l => { const n = l.includes(cle) ? l.filter(x => x !== cle) : [...l, cle]; ecrire(CLE_FAITES, n); return n })

  const stopAlarme = useCallback(() => {
    setAlarme(false)
    clearInterval(alarmeTimers.current.rep); clearTimeout(alarmeTimers.current.fin)
    arreterVibration()
  }, [])
  const lancerAlarme = useCallback(() => {
    setAlarme(true); sonAlarme()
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
    // Les commandes en ligne passent au rang de leur heure de lancement
    const cle = (c: Commande) => infosEnLigne(c)?.lancement?.getTime() ?? new Date(c.heure_creation).getTime()
    return visibles.filter(c => !estPlusTard(c)).sort((a, b) => cle(a) - cle(b))
  }, [visibles, estPlusTard])
  const plusTard = useMemo(() => visibles.filter(estPlusTard), [visibles, estPlusTard])

  // Nouvelles commandes, modifications et annulations venues de l'accueil
  const dejaAffichees = useRef(0)
  useEffect(() => {
    if (!demarre || premierChargement || etat === 'hors_ligne') return
    const nouvelles = visibles.filter(c => !connues.current.has(c.id))
    if (nouvelles.length) {
      if (nouvelles.some(c => !estPlusTard(c)) && dejaAffichees.current === 0) lancerAlarme()
      else sonBips()
      setFlash(nouvelles.map(c => c.id))
      setTimeout(() => setFlash([]), 4000)
      memoriser(nouvelles.map(c => c.id))
    }
    dejaAffichees.current = maintenant.length
    const avant = precedentes.current, apres = new Map(visibles.map(c => [c.id, { sig: signature(c), nom: pour(c) }]))
    if (avant) {
      const changees = [...apres].filter(([id, x]) => avant.has(id) && avant.get(id)!.sig !== x.sig).map(([id]) => id)
      const parties = [...avant].filter(([id]) => !apres.has(id)).map(([, x]) => x.nom)
      if (changees.length) setModifiees(l => [...new Set([...l, ...changees])])
      if (parties.length) setRetirees(l => [...l, ...parties])
      if (changees.length || parties.length) sonBips()
    }
    precedentes.current = apres
  }, [visibles, maintenant.length, demarre, premierChargement, etat, estPlusTard, lancerAlarme])

  // Une commande « plus tard » dont l'heure de lancement arrive : 3 bips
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
    const avant = commandes
    setModifiees(l => l.filter(x => x !== c.id))
    if (statut === 'prete') {
      sonPret()
      precedentes.current?.delete(c.id) // partie parce que la cuisine l'a envoyée
      setCommandes(cs => cs.filter(x => x.id !== c.id))
      setAnnuler({ id: c.id, nom: pour(c) })
      if (annulerTimer.current) clearTimeout(annulerTimer.current)
      annulerTimer.current = setTimeout(() => setAnnuler(null), 8000)
    } else setCommandes(cs => cs.map(x => (x.id === c.id ? { ...x, statut } : x)))
    if (alarme) stopAlarme()
    try { await changerStatut(c.id, statut); setEchec(false) } catch { setCommandes(avant); setAnnuler(null); setEchec(true) }
  }
  const remettre = async (id: number) => { setAnnuler(null); await changerStatut(id, 'en_preparation').then(() => setEchec(false), () => setEchec(true)) }

  // Totaux à cuire, tous tickets confondus
  const parPlat = useMemo(() => {
    const m = new Map<string, { n: number; details: { qui: string; q: number; avec: string; rem: string }[] }>()
    maintenant.forEach(c => c.lignes.forEach(l => {
      if (faites.includes(`${c.id}-${l.id}`)) return
      const p = m.get(l.nom_plat) ?? { n: 0, details: [] }
      p.n += l.quantite; p.details.push({ qui: pour(c), q: l.quantite, avec: l.complement_nom ?? '', rem: l.remarque })
      m.set(l.nom_plat, p)
    }))
    return [...m].sort((a, b) => b[1].n - a[1].n)
  }, [maintenant, faites])

  const nb = maintenant.length
  const carte = (c: Commande) => <Ticket key={c.id} c={c} now={now} flash={flash.includes(c.id)} modifiee={modifiees.includes(c.id)} faites={faites} onCocher={cocher} onAgir={agir} />

  return (
    <div className="app kitchen" data-densite={nb <= 2 ? 1 : nb <= 6 ? 2 : 3}>
      {!demarre && (
        <GateService titre="Cuisine"
          points={['Alarme forte quand une commande arrive et que rien n’est en cours', '3 bips quand vous cuisinez déjà', 'Les boissons n’apparaissent jamais ici']}
          onStart={() => { setDemarre(true); memoriser(visibles.filter(c => c.statut !== 'nouvelle').map(c => c.id)) }} />
      )}
      {alarme && (
        <div className="alarm" onClick={stopAlarme} role="alertdialog" aria-label="Nouvelle commande">
          <div className="alarm-box"><div className="t"><BellRing size="1em" /> Nouvelle commande</div><div className="s">Toucher pour couper</div></div>
        </div>
      )}

      <TopBar role="Cuisine" etat={etat === 'en_ligne' ? undefined : etat}>
        <div className="k-onglets" role="tablist">
          <button role="tab" aria-selected={vue === 'commandes'} onClick={() => setVue('commandes')}>Commandes {nb > 0 && nb}</button>
          <button role="tab" aria-selected={vue === 'plats'} onClick={() => setVue('plats')}>Par plat</button>
        </div>
        {alarme && <button className="btn btn-encre btn-sm" onClick={stopAlarme}><BellOff size={18} /> Couper</button>}
        <button className="icon-btn" onClick={() => setPanneau('envoyees')} aria-label="Commandes envoyées"><History size={22} /></button>
        <BoutonPleinEcran />
        <span className="k-heure hide-sm">{heureCourte(new Date(now))}</span>
      </TopBar>

      {echec && <div className="banner banner-warn" role="alert" onClick={() => setEchec(false)}>Pas de réseau : la commande n’a pas changé. Réessayez.</div>}
      {retirees.length > 0 && (
        <div className="banner banner-warn" role="alert">
          <span className="grow">{retirees.join(', ')} : retirée par l’accueil</span>
          <button className="btn btn-dark" onClick={() => setRetirees([])}>J’ai vu</button>
        </div>
      )}
      {annuler && (
        <div className="banner banner-ok" role="status">
          <Check size={24} /> <span className="grow">{annuler.nom}, envoyée à l’accueil</span>
          <button className="btn btn-dark" onClick={() => remettre(annuler.id)}><Undo2 size={18} /> Annuler</button>
        </div>
      )}

      <main className="app-scroll">
        {premierChargement ? <div className="kgrid">{[0, 1].map(i => <div key={i} className="skel" style={{ height: 260 }} />)}</div>
          : vue === 'plats' ? (parPlat.length === 0 ? <Vide ico={<ChefHat />} titre="Rien à cuire" /> : (
            <div className="kplats">
              {parPlat.map(([nom, p]) => (
                <div key={nom} className="kl">
                  <span className="q">{p.n}</span>
                  <div><div className="n">{nom}</div>
                    {p.details.map((d, i) => <span key={i} className="c">{d.qui} : {d.q}{d.avec && ` avec ${d.avec.toLowerCase()}`}{d.rem && <b>, {d.rem}</b>}</span>)}
                  </div>
                </div>
              ))}
            </div>
          )) : nb + plusTard.length === 0 ? <Vide ico={<ChefHat />} titre="Rien à préparer" texte="Les commandes arrivent ici toutes seules." /> : (
            <>
              <div className="kgrid">{maintenant.map(carte)}</div>
              {plusTard.length > 0 && <><h2 className="a-titre" style={{ margin: '14px 16px 0' }}>Plus tard</h2><div className="kgrid">{plusTard.map(carte)}</div></>}
            </>
          )}
      </main>

      <nav className="k-bas" aria-label="Stock">
        <button onClick={() => setPanneau('ruptures')}><PackageX size={24} /> <span>Rupture de stock</span>{nbRuptures > 0 && <b className="rouge">{nbRuptures}</b>}</button>
        <button onClick={() => setPanneau('courses')}><ShoppingBasket size={24} /> <span>Liste des courses</span>{courses.aAcheter.length > 0 && <b>{courses.aAcheter.length}</b>}</button>
      </nav>

      {panneau === 'courses' && <FeuilleCourses liste={courses} onClose={() => setPanneau(null)} />}
      {panneau === 'ruptures' && <Ruptures onClose={() => { setPanneau(null); recharger() }} categories={['plats']} />}
      {panneau === 'envoyees' && <Envoyees onClose={() => setPanneau(null)} onRemettre={remettre} />}
    </div>
  )
}

function Ticket({ c, now, flash, modifiee, faites, onCocher, onAgir }: {
  c: Commande; now: number; flash: boolean; modifiee: boolean; faites: string[]; onCocher: (cle: string) => void; onAgir: (c: Commande, s: Statut) => void
}) {
  const mins = minutesDepuis(c.heure_creation, now), enLigne = infosEnLigne(c), note = noteUtile(c.notes), o = origine(c)
  return (
    <article className={`kcard ${c.statut} ${flash ? 'flash' : ''}`}>
      <div className="kcard-head">
        <div className="kcard-qui"><b>{pour(c)}</b><span>{numero(c.id)}{(estQr(c) || c.source !== 'Présentiel') && !enLigne && pour(c) !== o.label && `, ${o.label}`}</span></div>
        {!enLigne?.arrivee && <span className={`kchrono ${mins >= SEUILS_ATTENTE.urgent ? 'urg' : ''}`}>{duree(mins)}</span>}
      </div>
      {enLigne?.arrivee && <div className="kcible">Client à <span className="h">{enLigne.heure}</span><span className="grow" />Lancer à <span className="h">{heureCourte(enLigne.lancement!)}</span></div>}
      {modifiee && <div className="kcible">Commande modifiée par l’accueil</div>}
      <div className="kcard-body">
        {c.lignes.map((l, i) => {
          const cle = `${c.id}-${l.id}`, fait = faites.includes(cle)
          return (
            <button key={l.id ?? i} className={`kl ${fait ? 'fait' : ''}`} aria-pressed={fait} onClick={() => onCocher(cle)}>
              <span className="q">{fait ? <Check size="1em" strokeWidth={3} /> : l.quantite}</span>
              <span><span className="n" style={{ display: 'block' }}>{l.nom_plat}</span>
                {l.complement_nom && <span className="c" style={{ display: 'block' }}>avec {l.complement_nom.toLowerCase()}</span>}
                {l.remarque && <span className="r">{l.remarque}</span>}
              </span>
            </button>
          )
        })}
        {note && <div className="knote">{note}</div>}
      </div>
      <div className="kcard-foot">
        {c.statut === 'nouvelle'
          ? <button className="btn btn-primary btn-xl" onClick={() => onAgir(c, 'en_preparation')}><Flame size={28} /> Je lance</button>
          : <button className="btn btn-success btn-xl" onClick={() => onAgir(c, 'prete')}><Check size={30} /> C’est prêt</button>}
      </div>
    </article>
  )
}

function Envoyees({ onClose, onRemettre }: { onClose: () => void; onRemettre: (id: number) => Promise<void> }) {
  const filtre = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (q: any) => q.in('statut', ['prete', 'servie']).gte('heure_creation', debutJour().toISOString()).order('heure_modif', { ascending: false }).limit(30),
    [],
  )
  const { commandes, premierChargement } = useCommandes({ canal: 'cuisine-envoyees', filtre, destination: 'cuisine' })
  const l = commandes.filter(c => c.lignes.length)
  return (
    <Sheet titre="Commandes envoyées" onClose={onClose}>
      {premierChargement ? <div className="skel" style={{ height: 160 }} /> : !l.length ? <p className="muted">Rien d’envoyé aujourd’hui.</p> : (
        <div className="col">
          {l.map(c => (
            <div key={c.id} className="cart-line">
              <div className="info"><div className="nm">{pour(c)}, {numero(c.id)}</div><div>{c.lignes.map(x => `${x.quantite} ${x.nom_plat}`).join(', ')}</div></div>
              {c.statut === 'prete' ? <button className="btn btn-dark" onClick={() => onRemettre(c.id).then(onClose)}><Undo2 size={18} /> Remettre</button> : <span className="tag st-servie">Servie</span>}
            </div>
          ))}
        </div>
      )}
    </Sheet>
  )
}
