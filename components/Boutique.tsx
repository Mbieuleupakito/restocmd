'use client'
// Commande en ligne : carte complète à faire défiler, panier toujours sous la main.
import '@/app/site.css'
import '@/app/boutique.css'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, Minus, Plus, Search, Trash2, X } from 'lucide-react'
import { Logo, Sheet } from './ui'
import { Marmite, type MarmiteRef } from './Marmite'
import { Suivi, type CommandeSuivie } from './Suivi'
import { useMenu } from '@/lib/hooks'
import { CATEGORIES, MENTION_ALCOOL } from '@/lib/config'
import { COMPLEMENTS, RESTAURANT } from '@/lib/menu'
import { aVariantes, euro, getVariantes, prixAffiche } from '@/lib/prix'
import type { MenuItem, Variante } from '@/lib/types'

type Article = { cle: string; item: MenuItem; variante: Variante; complement_id: number | null; quantite: number; remarque: string }
type Etape = 'menu' | 'infos' | 'ok'
const CLE_SUIVI = 'bassamba-derniere-commande'
const CLE_PANIER = 'bassamba-panier'
const sansAccent = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const TEL = `tel:${RESTAURANT.tel.replace(/\s/g, '')}`

/** Créneaux d'arrivée : toutes les 15 min, à partir de maintenant + 30 min. */
function creneaux() {
  const res: string[] = []
  const d = new Date(Date.now() + 30 * 60000)
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0)
  const fin = new Date(); fin.setHours(23, 30, 0, 0)
  while (d <= fin && res.length < 60) {
    res.push(d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }))
    d.setMinutes(d.getMinutes() + 15)
  }
  return res
}

const REQ_LARGE = '(min-width: 1020px)'
const useLarge = () => useSyncExternalStore(
  f => { const m = window.matchMedia(REQ_LARGE); m.addEventListener('change', f); return () => m.removeEventListener('change', f) },
  () => window.matchMedia(REQ_LARGE).matches, () => null as boolean | null)

const prixArticle = (a: Article) => a.variante.prix + (COMPLEMENTS.find(c => c.id === a.complement_id)?.prix_supplement || 0)

export function Boutique({ menuInitial, platDemande }: { menuInitial: MenuItem[]; platDemande: number | null }) {
  const { menu: menuDirect, charge } = useMenu()
  const menu = charge && menuDirect.length ? menuDirect : menuInitial
  const large = useLarge()
  const marmite = useRef<MarmiteRef>(null)

  const [etape, setEtape] = useState<Etape>('menu')
  const [cat, setCat] = useState('plats')
  const [cherche, setCherche] = useState('')
  const [panier, setPanier] = useState<Article[]>([])
  const [restaure, setRestaure] = useState(false)
  const [choix, setChoix] = useState<MenuItem | null>(null)
  const [nom, setNom] = useState('')
  const [tel, setTel] = useState('')
  const [heure, setHeure] = useState('')
  const [slots, setSlots] = useState<string[]>([])
  const [type, setType] = useState<'sur place' | 'à emporter'>('à emporter')
  const [note, setNote] = useState('')
  const [site, setSite] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const [suivie, setSuivie] = useState<CommandeSuivie | null>(null)

  const ajouter = (item: MenuItem, variante: Variante, complement_id: number | null, quantite: number, remarque = '') => {
    const cle = `${item.id}|${variante.libelle}|${complement_id}|${remarque}`
    setPanier(p => p.some(a => a.cle === cle) ? p.map(a => (a.cle === cle ? { ...a, quantite: Math.min(20, a.quantite + quantite) } : a)) : [...p, { cle, item, variante, complement_id, quantite, remarque }])
    marmite.current?.jeter()
  }
  const toucher = (m: MenuItem) => (aVariantes(m) || m.complement ? setChoix(m) : ajouter(m, getVariantes(m)[0], null, 1))
  const qte = (cle: string, d: number) => setPanier(p => p.flatMap(a => (a.cle !== cle ? [a] : a.quantite + d <= 0 ? [] : [{ ...a, quantite: Math.min(20, a.quantite + d) }])))

  // Reprise : suivi d'une commande récente, panier en cours, plat choisi sur la page d'accueil
  useEffect(() => {
     
    try {
      const s = JSON.parse(localStorage.getItem(CLE_SUIVI) || 'null')
      if (!platDemande && s && Date.now() - s.t < 6 * 3600_000) { setSuivie(s); setEtape('ok') }
      const p = JSON.parse(localStorage.getItem(CLE_PANIER) || 'null')
      if (p && Date.now() - p.t < 3 * 3600_000 && Array.isArray(p.articles)) {
        setPanier((p.articles as Article[]).flatMap(a => { const m = menuInitial.find(x => x.id === a.item?.id); const v = m && getVariantes(m).find(x => x.libelle === a.variante?.libelle); return m && v ? [{ ...a, item: m, variante: v }] : [] }))
      }
    } catch { /* stockage illisible : on repart de zéro */ }
    const m = menuInitial.find(x => x.id === platDemande)
    if (m) setChoix(m)
    setRestaure(true)
     
  }, [menuInitial, platDemande])
  useEffect(() => {
    if (restaure) try { localStorage.setItem(CLE_PANIER, JSON.stringify({ t: Date.now(), articles: panier })) } catch { /* navigation privée */ }
  }, [panier, restaure])

  const total = Math.round(panier.reduce((s, a) => s + a.quantite * prixArticle(a), 0) * 100) / 100
  const nb = panier.reduce((s, a) => s + a.quantite, 0)

  const q = sansAccent(cherche.trim())
  const sections = useMemo(() => CATEGORIES.map(c => ({
    ...c, articles: menu.filter(m => m.categorie === c.id && (!q || sansAccent(m.nom).includes(q))).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
  })).filter(c => c.articles.length), [menu, q])
  const premierAlcool = sections.find(s => s.alcool)?.id

  // La catégorie active suit le défilement
  const cles = sections.map(s => s.id).join()
  useEffect(() => {
    if (etape !== 'menu') return
    const io = new IntersectionObserver(es => { const v = es.find(e => e.isIntersecting); if (v) setCat(v.target.id.slice(4)) }, { rootMargin: '-150px 0px -65% 0px' })
    cles.split(',').forEach(id => { const el = document.getElementById(`cat-${id}`); if (el) io.observe(el) })
    return () => io.disconnect()
  }, [cles, etape])
  useEffect(() => { document.getElementById(`onglet-${cat}`)?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [cat])

  const versInfos = () => { const s = creneaux(); setSlots(s); setHeure(h => (s.includes(h) ? h : s[0] || '')); setEtape('infos'); window.scrollTo(0, 0) }
  const telOk = /^(\+?\d[\d .-]{7,17}\d)$/.test(tel.trim())
  const manque = !panier.length ? 'Votre commande est vide' : nom.trim().length < 2 ? 'Indiquez votre nom' : !telOk ? 'Indiquez votre téléphone' : !heure ? 'Choisissez une heure' : ''

  const valider = async () => {
    if (manque || envoi) return
    setEnvoi(true); setErreur('')
    try {
      const r = await fetch('/api/commande', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nom, tel, heure, type, note, site,
          items: panier.map(a => ({ plat_id: a.item.id, variante: a.variante.libelle, complement_id: a.complement_id, quantite: a.quantite, remarque: a.remarque })),
        }),
      })
      const j = await r.json()
      if (!j.ok) { setErreur(j.message || 'Votre commande n’est pas partie. Réessayez.'); return }
      const s: CommandeSuivie = { id: j.id, jeton: j.jeton ?? null, total: j.total, nom, heure }
      localStorage.setItem(CLE_SUIVI, JSON.stringify({ ...s, t: Date.now() }))
      setSuivie(s); setPanier([]); setEtape('ok'); window.scrollTo(0, 0)
    } catch {
      setErreur(`Pas de connexion. Réessayez ou appelez-nous au ${RESTAURANT.tel}.`)
    } finally { setEnvoi(false) }
  }

  const lignes = (
    <ul className="b-lignes">
      {panier.map(a => {
        const comp = COMPLEMENTS.find(c => c.id === a.complement_id)
        const detail = [a.variante.libelle, comp && `avec ${comp.nom.replace(/\s*\(\+\d+€\)/, '')}`].filter(Boolean).join(', ')
        return (
          <li key={a.cle}>
            <div className="b-ligne-txt"><b>{a.item.nom}</b>{detail && <span>{detail}</span>}<span className="b-ligne-prix">{euro(prixArticle(a) * a.quantite)}</span></div>
            <div className="b-pas">
              <button onClick={() => qte(a.cle, -1)} aria-label={a.quantite === 1 ? `Retirer ${a.item.nom}` : `Un ${a.item.nom} de moins`}>{a.quantite === 1 ? <Trash2 size={17} /> : <Minus size={18} />}</button>
              <span aria-live="polite">{a.quantite}</span>
              <button onClick={() => qte(a.cle, 1)} aria-label={`Un ${a.item.nom} de plus`}><Plus size={18} /></button>
            </div>
          </li>
        )
      })}
    </ul>
  )

  if (etape === 'ok' && suivie) return (
    <div className="site boutique"><Suivi c={suivie} onNouvelle={() => { localStorage.removeItem(CLE_SUIVI); setSuivie(null); setEtape('menu') }} /></div>
  )

  return (
    <div className="site boutique">
      <header className="b-tete">
        <Link href="/" className="s-marque" aria-label="Le Bassamba, retour à l’accueil"><Logo size={40} /><span>Le Bassamba</span></Link>
        <a href={TEL} className="b-tel">{RESTAURANT.tel}</a>
      </header>

      <div className="b-grille">
        <main>
          {etape === 'menu' ? (
            <>
              <div className="b-intro">
                <h1>Qu’est-ce qu’on vous prépare ?</h1>
                <label className="b-cherche">
                  <Search size={20} aria-hidden="true" /><span className="sr-only">Chercher un plat ou une boisson</span>
                  <input type="search" value={cherche} onChange={e => setCherche(e.target.value)} placeholder="Ndolé, poulet, bière" enterKeyHint="search" />
                  {cherche && <button onClick={() => setCherche('')} aria-label="Effacer la recherche"><X size={18} /></button>}
                </label>
              </div>
              <nav className="b-onglets" aria-label="Catégories">
                {sections.map(c => <a key={c.id} id={`onglet-${c.id}`} href={`#cat-${c.id}`} aria-current={cat === c.id ? 'true' : undefined}>{c.nom}</a>)}
              </nav>
              {sections.length === 0 && (
                <div className="b-vide">{q ? <p>Aucun résultat pour « {cherche} ».</p> : <p>La carte ne s’affiche pas. Vérifiez votre connexion ou appelez-nous au <a href={TEL}>{RESTAURANT.tel}</a>.</p>}</div>
              )}
              {sections.map(c => (
                <section key={c.id} id={`cat-${c.id}`} className="b-section">
                  <h2>{c.nom}</h2>
                  {c.id === premierAlcool && <p className="b-mention">{MENTION_ALCOOL}</p>}
                  <div className="b-articles">
                    {c.articles.map(m => {
                      const dans = panier.filter(a => a.item.id === m.id).reduce((s, a) => s + a.quantite, 0)
                      return (
                        <button key={m.id} className={`b-article ${dans ? 'pris' : ''}`} onClick={() => toucher(m)}>
                          <span className="nom">{m.nom}</span>
                          <span className="prix">{prixAffiche(m)}{aVariantes(m) ? ' €' : ''}</span>
                          <span className="plus" aria-hidden="true">{dans ? dans : <Plus size={22} strokeWidth={2.6} />}</span>
                          <span className="sr-only">{dans ? `, ${dans} dans votre commande, ajouter` : ', ajouter'}</span>
                        </button>
                      )
                    })}
                  </div>
                </section>
              ))}
            </>
          ) : (
            <div className="b-infos">
              <button className="b-retour" onClick={() => setEtape('menu')}><ArrowLeft size={20} /> Retour à la carte</button>
              <h1>On vous attend</h1>
              {!large && <section className="b-recap">{lignes}</section>}
              <div className="b-champs">
                <div className="b-choix" role="radiogroup" aria-label="Où mangez-vous ?">
                  {(['à emporter', 'sur place'] as const).map(t => <button key={t} role="radio" aria-checked={type === t} onClick={() => setType(t)}>{t === 'à emporter' ? 'À emporter' : 'Sur place'}</button>)}
                </div>
                {slots.length === 0 ? <p className="b-erreur">Les commandes en ligne sont terminées pour aujourd’hui. Appelez-nous au <a href={TEL}>{RESTAURANT.tel}</a>.</p> : (
                  <label><span>Heure d’arrivée</span>
                    <select value={heure} onChange={e => setHeure(e.target.value)}>{slots.map((s, i) => <option key={s} value={s}>{i === 0 ? `Au plus tôt, ${s}` : s}</option>)}</select></label>
                )}
                <label><span>Prénom et nom</span><input value={nom} onChange={e => setNom(e.target.value)} autoComplete="name" maxLength={60} /></label>
                <label><span>Téléphone</span><input value={tel} onChange={e => setTel(e.target.value)} type="tel" autoComplete="tel" inputMode="tel" maxLength={20} aria-invalid={!!tel && !telOk && tel.length > 9} /></label>
                <label><span>Une précision ? (facultatif)</span><input value={note} onChange={e => setNote(e.target.value)} placeholder="Allergie, nombre de couverts" maxLength={200} /></label>
                <input className="sr-only" tabIndex={-1} autoComplete="off" value={site} onChange={e => setSite(e.target.value)} aria-hidden="true" name="site" />
              </div>
              <p className="b-note">Votre nom et votre téléphone servent uniquement à préparer et retrouver votre commande.</p>
            </div>
          )}
        </main>

        {large && (
          <aside className="b-panier" aria-label="Votre commande">
            <div className="b-panier-scene">
              <Marmite ref={marmite} reglage={{ ouverture: 2, plongee: 0.72, plat: nb ? 1 : -1, envol: 0, recul: 0.7, dy: -0.03 }} secours={false} />
            </div>
            {panier.length ? lignes : <p className="b-panier-vide">Votre marmite est vide. Touchez un plat pour l’ajouter.</p>}
            <div className="b-panier-pied">
              <div className="b-total"><span>Total</span><b>{euro(total)}</b></div>
              {erreur && <p className="b-erreur" role="alert">{erreur}</p>}
              {etape === 'menu'
                ? <button className="s-btn s-btn-rouge" disabled={!nb} onClick={versInfos}>Choisir mon heure</button>
                : <button className="s-btn s-btn-rouge" disabled={!!manque || envoi} onClick={valider}>{envoi ? 'Envoi en cours' : manque || 'Confirmer ma commande'}</button>}
              <p className="b-note">Vous réglez sur place.</p>
            </div>
          </aside>
        )}
      </div>

      {large === false && (
        <div className={`b-barre ${nb || etape === 'infos' ? 'montre' : ''}`}>
          {erreur && <p className="b-erreur" role="alert">{erreur}</p>}
          <div className="b-barre-scene"><Marmite ref={marmite} dprMax={2} reglage={{ ouverture: 2, plongee: 0.5, plat: 1, envol: 0, recul: 0.72 }} secours={false} /></div>
          {etape === 'menu'
            ? <button className="s-btn s-btn-rouge" disabled={!nb} onClick={versInfos}><span>{nb} article{nb > 1 ? 's' : ''}</span><b>{euro(total)}</b></button>
            : <button className="s-btn s-btn-rouge" disabled={!!manque || envoi} onClick={valider}><span>{envoi ? 'Envoi en cours' : manque || 'Confirmer'}</span>{!manque && <b>{euro(total)}</b>}</button>}
        </div>
      )}

      {choix && <Choix key={choix.id} item={choix} onClose={() => setChoix(null)} onAjout={(v, c, n) => { ajouter(choix, v, c, n); setChoix(null) }} />}
    </div>
  )
}

function Choix({ item, onClose, onAjout }: { item: MenuItem; onClose: () => void; onAjout: (v: Variante, c: number | null, q: number) => void }) {
  const vs = getVariantes(item)
  const [v, setV] = useState(vs[0])
  const [c, setC] = useState<number | null>(null)
  const [q, setQ] = useState(1)
  const supp = COMPLEMENTS.find(x => x.id === c)?.prix_supplement || 0
  return (
    <Sheet titre={item.nom} onClose={onClose}
      pied={<>
        <div className="b-pas grand"><button onClick={() => setQ(x => Math.max(1, x - 1))} disabled={q === 1} aria-label="Un de moins"><Minus size={20} /></button><span aria-live="polite">{q}</span><button onClick={() => setQ(x => Math.min(20, x + 1))} aria-label="Un de plus"><Plus size={20} /></button></div>
        <button className="s-btn s-btn-rouge grow" onClick={() => onAjout(v, c, q)}><span>Ajouter</span><b>{euro((v.prix + supp) * q)}</b></button>
      </>}>
      {vs.length > 1 && (
        <fieldset className="b-options"><legend>Taille</legend>
          {vs.map(x => <button key={x.libelle} role="radio" aria-checked={v.libelle === x.libelle} onClick={() => setV(x)}><span>{x.libelle}</span><b>{euro(x.prix)}</b>{v.libelle === x.libelle && <Check size={20} />}</button>)}
        </fieldset>
      )}
      {item.complement && (
        <fieldset className="b-options deux"><legend>Accompagnement</legend>
          {[{ id: null, nom: 'Sans', prix_supplement: 0 }, ...COMPLEMENTS].map(x => (
            <button key={x.id ?? 0} role="radio" aria-checked={c === x.id} onClick={() => setC(x.id)}><span>{x.nom.replace(/\s*\(\+\d+€\)/, '')}</span>{x.prix_supplement > 0 && <b>+{euro(x.prix_supplement)}</b>}{c === x.id && <Check size={20} />}</button>
          ))}
        </fieldset>
      )}
      {vs.length === 1 && !item.complement && <p>{euro(vs[0].prix)}</p>}
    </Sheet>
  )
}
