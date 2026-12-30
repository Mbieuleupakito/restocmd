'use client'
// Commande par le client : depuis chez lui, depuis le QR code de sa table, ou sur la tablette que la serveuse lui tend.
import '@/app/site.css'
import '@/app/boutique.css'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Check, ClipboardList, Lock, Minus, Plus, Search, Trash2, X } from 'lucide-react'
import { Logo, PinPad, Sheet } from './ui'
import { Assiette } from './Assiette'
import { AppelTable, Suivi, type CommandeSuivie } from './Suivi'
import { useMenu } from '@/lib/hooks'
import { Rupture, creerCommande } from '@/lib/actions'
import { ecrireNotes, nomTable } from '@/lib/commandes'
import { CATEGORIES, CODES, LIVRAISON, MENTION_ALCOOL, destinationDe } from '@/lib/config'
import { COMPLEMENTS, RESTAURANT } from '@/lib/menu'
import { clePlat, imagePlat, photoDe, sansAccent } from '@/lib/plats'
import { aVariantes, euro, getVariantes, nomAvecVariante, prixAffiche } from '@/lib/prix'
import type { MenuItem, Variante } from '@/lib/types'

type Article = { cle: string; item: MenuItem; variante: Variante; complement_id: number | null; quantite: number; remarque: string }
type Etape = 'menu' | 'infos' | 'ok'
const CLE_SUIVI = 'bassamba-commandes'
const DUREE_SUIVI = 6 * 3600_000
export const CLE_TABLETTE = 'bassamba-tablette'
const CLE_PANIER = 'bassamba-panier'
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

const lireSuivies = (): CommandeSuivie[] => {
  try { return (JSON.parse(localStorage.getItem(CLE_SUIVI) || '[]') as CommandeSuivie[]).filter(c => c?.id && Date.now() - (c.t ?? 0) < DUREE_SUIVI) } catch { return [] }
}

export function Boutique({ menuInitial, platDemande, table = null, tablette = false }: { menuInitial: MenuItem[]; platDemande: number | null; table?: string | null; tablette?: boolean }) {
  const routeur = useRouter()
  const { menu: menuDirect, charge, recharger } = useMenu()
  const menu = charge && menuDirect.length ? menuDirect : menuInitial
  const large = useLarge()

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
  const [suivies, setSuivies] = useState<CommandeSuivie[]>([])
  const [merci, setMerci] = useState(false)
  const [sortie, setSortie] = useState(false)
  const [serveuse, setServeuse] = useState('')
  const envoiEnCours = useRef(false)
  const clePanier = `${CLE_PANIER}${table ? `-table-${table}` : ''}${tablette ? '-tablette' : ''}`

  const ajouter = (item: MenuItem, variante: Variante, complement_id: number | null, quantite: number, remarque = '') => {
    const cle = `${item.id}|${variante.libelle}|${complement_id}|${remarque}`
    setPanier(p => p.some(a => a.cle === cle) ? p.map(a => (a.cle === cle ? { ...a, quantite: Math.min(20, a.quantite + quantite) } : a)) : [...p, { cle, item, variante, complement_id, quantite, remarque }])
  }
  const toucher = (m: MenuItem) => (aVariantes(m) || m.complement ? setChoix(m) : ajouter(m, getVariantes(m)[0], null, 1))
  const qte = (cle: string, d: number) => setPanier(p => p.flatMap(a => (a.cle !== cle ? [a] : a.quantite + d <= 0 ? [] : [{ ...a, quantite: Math.min(20, a.quantite + d) }])))

  // Reprise : suivi d'une commande récente, panier en cours, plat choisi sur la page d'accueil
  useEffect(() => {
     
    try {
      if (tablette) {
        // Mode tablette : seulement si l'accueil l'a ouvert sur cet appareil
        const t = JSON.parse(localStorage.getItem(CLE_TABLETTE) || 'null')
        if (t?.table !== table) { routeur.replace(`/commander?table=${encodeURIComponent(table ?? '')}`); return }
        setServeuse(t.serveuse || '')
      }
      else {
        // Seules les commandes de cette table (ou à emporter) concernent cet écran
        const s = lireSuivies().filter(c => (c.table ?? null) === table)
        setSuivies(s)
        if (!platDemande && s.length) setEtape('ok')
      }
      const p = JSON.parse(localStorage.getItem(clePanier) || 'null')
      if (p && Date.now() - p.t < 3 * 3600_000 && Array.isArray(p.articles)) {
        setPanier((p.articles as Article[]).flatMap(a => { const m = menuInitial.find(x => x.id === a.item?.id); const v = m && getVariantes(m).find(x => x.libelle === a.variante?.libelle); return m && v ? [{ ...a, item: m, variante: v }] : [] }))
      }
    } catch { /* stockage illisible : on repart de zéro */ }
    const m = menuInitial.find(x => x.id === platDemande)
    if (m?.disponible) setChoix(m)
    setRestaure(true)
     
  }, [menuInitial, platDemande, table, tablette, clePanier, routeur])
  useEffect(() => {
    if (restaure) try { localStorage.setItem(clePanier, JSON.stringify({ t: Date.now(), articles: panier })) } catch { /* navigation privée */ }
  }, [panier, restaure, clePanier])

  // Un plat peut passer en rupture pendant que le client choisit
  const enRupture = (id: number) => menu.find(m => m.id === id)?.disponible === false
  const aRetirer = panier.find(a => enRupture(a.item.id))
  const total = Math.round(panier.reduce((s, a) => s + a.quantite * prixArticle(a), 0) * 100) / 100
  const nb = panier.reduce((s, a) => s + a.quantite, 0)

  const q = sansAccent(cherche.trim())
  const sections = useMemo(() => CATEGORIES.map(c => ({
    ...c, articles: menu.filter(m => m.categorie === c.id && (!q || sansAccent(m.nom).includes(q))).sort((a, b) => Number(b.disponible) - Number(a.disponible) || a.nom.localeCompare(b.nom, 'fr')),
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

  const dernierPlat = [...panier].reverse().map(a => clePlat(a.item)).find(Boolean) ?? 'vide'
  const versInfos = () => { const s = creneaux(); setSlots(s); setHeure(h => (s.includes(h) ? h : s[0] || '')); setEtape('infos'); window.scrollTo(0, 0) }
  const telOk = /^(\+?\d[\d .-]{7,17}\d)$/.test(tel.trim())
  const manque = !panier.length ? 'Votre commande est vide' : aRetirer ? `Retirez : ${aRetirer.item.nom}` : table ? '' : nom.trim().length < 2 ? 'Indiquez votre nom' : !telOk ? 'Indiquez votre téléphone' : !heure ? 'Choisissez une heure' : ''

  const valider = async () => {
    if (manque || envoiEnCours.current) return
    envoiEnCours.current = true
    setEnvoi(true); setErreur('')
    try {
      if (tablette && table) {
        // Tablette de la maison : la commande est créée par l'appareil de l'équipe, au nom de la serveuse
        await creerCommande({
          source: 'Présentiel', table_ref: table, notes: ecrireNotes(serveuse, note),
          lignes: panier.map(a => {
            const comp = COMPLEMENTS.find(c => c.id === a.complement_id)
            return {
              plat_id: a.item.id, nom_plat: nomAvecVariante(a.item.nom, a.variante), complement_id: comp?.id ?? null, complement_nom: comp?.nom ?? null,
              quantite: a.quantite, prix_unitaire: prixArticle(a), remarque: a.remarque, sous_total: prixArticle(a) * a.quantite, destination: a.item.destination || destinationDe(a.item.categorie),
            }
          }),
        })
        setPanier([]); setNote(''); setMerci(true); window.scrollTo(0, 0)
        return
      }
      const r = await fetch('/api/commande', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(table ? { table, nom, note, site } : { nom, tel, heure, type, note, site }),
          items: panier.map(a => ({ plat_id: a.item.id, variante: a.variante.libelle, complement_id: a.complement_id, quantite: a.quantite, remarque: a.remarque })),
        }),
      })
      const j = await r.json()
      if (!j.ok) { if (r.status === 409) recharger(); setErreur(j.message || 'Votre commande n’est pas partie. Réessayez.'); return }
      const s: CommandeSuivie = { id: j.id, jeton: j.jeton ?? null, total: j.total, nom, heure, table, t: Date.now(), plat: dernierPlat }
      try { localStorage.setItem(CLE_SUIVI, JSON.stringify([...lireSuivies(), s].slice(-8))) } catch { /* navigation privée */ }
      setSuivies(l => [...l, s]); setPanier([]); setNote(''); setEtape('ok'); window.scrollTo(0, 0)
    } catch (e) {
      if (e instanceof Rupture) { recharger(); setErreur(e.message) }
      else setErreur(`Pas de connexion. Réessayez ou appelez-nous au ${RESTAURANT.tel}.`)
    } finally { envoiEnCours.current = false; setEnvoi(false) }
  }

  const lignes = (
    <ul className="b-lignes">
      {panier.map(a => {
        const comp = COMPLEMENTS.find(c => c.id === a.complement_id)
        const detail = [a.variante.libelle, comp && `avec ${comp.nom.replace(/\s*\(\+\d+€\)/, '')}`].filter(Boolean).join(', ')
        return (
          <li key={a.cle}>
            <div className="b-ligne-txt"><b>{a.item.nom}</b>{enRupture(a.item.id) && <span className="b-rupture">Rupture de stock, à retirer</span>}{detail && <span>{detail}</span>}{a.remarque && <span>{a.remarque}</span>}<span className="b-ligne-prix">{euro(prixArticle(a) * a.quantite)}</span></div>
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

  if (etape === 'ok' && suivies.length) return (
    <div className="site boutique"><Suivi commandes={suivies} onNouvelle={() => { setEtape('menu'); window.scrollTo(0, 0) }} /></div>
  )

  const porteEquipe = sortie && (
    <Sheet titre="Tablette du restaurant" onClose={() => setSortie(false)}>
      <PinPad titre="Code de la tablette" onValide={p => { if (p !== CODES.tablette) return false; try { localStorage.removeItem(clePanier); localStorage.removeItem(CLE_TABLETTE) } catch { /* rien */ } routeur.replace('/accueil'); return true }} />
    </Sheet>
  )
  if (merci) return (
    <div className="site boutique">
      <section className="merci" data-ton="jaune">
        <Logo size={88} />
        <h1>Merci, c’est noté</h1>
        <p>Votre commande est partie. Vous pouvez rendre la tablette{serveuse ? ` à ${serveuse}` : ''}.</p>
        <div className="s-actions">
          <button className="s-btn s-btn-principal" onClick={() => setSortie(true)}><Lock size={19} /> Reprendre la tablette</button>
          <button className="s-btn s-btn-contour" onClick={() => { setMerci(false); setEtape('menu') }}>Commander autre chose</button>
        </div>
      </section>
      {porteEquipe}
    </div>
  )

  return (
    <div className="site boutique">
      <header className="b-tete">
        {tablette ? <span className="s-marque"><Logo size={42} /><span>Le Bassamba</span></span>
          : <Link href="/" className="s-marque" aria-label="Le Bassamba, retour à l’accueil"><Logo size={42} /><span>Le Bassamba</span></Link>}
        <div className="b-tete-droite">
          {table && <b className="b-table">{nomTable(table)}</b>}
          {suivies.length > 0 && <button className="b-tete-btn" onClick={() => setEtape('ok')}><ClipboardList size={20} /> Ma commande</button>}
          {tablette ? <button className="b-tete-btn" onClick={() => setSortie(true)} aria-label="Reprendre la tablette (équipe)"><Lock size={20} /></button>
            : !table && <a href={TEL} className="b-tel">{RESTAURANT.tel}</a>}
        </div>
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
                  <div className={c.id === 'plats' ? 'b-plats' : 'b-articles'}>
                    {c.articles.map(m => {
                      const dans = panier.filter(a => a.item.id === m.id).reduce((s, a) => s + a.quantite, 0), cle = clePlat(m)
                      if (!m.disponible) return (
                        <article key={m.id} className={`${cle ? 'b-plat' : 'b-article'} epuise`}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {cle && <img src={imagePlat(cle)} alt="" width={720} height={585} loading="lazy" decoding="async" />}
                          <span className="nom">{m.nom}</span>
                          <span className="b-rupture">Rupture de stock</span>
                        </article>
                      )
                      if (cle) return (
                        <article key={m.id} className={`b-plat ${dans ? 'pris' : ''}`}>
                          <button className="b-plat-voir" onClick={() => setChoix(m)}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={imagePlat(cle)} alt="" width={720} height={585} loading="lazy" decoding="async" />
                            <span className="nom">{m.nom}</span>
                            <span className="prix">{prixAffiche(m)}{aVariantes(m) ? ' €' : ''}</span>
                          </button>
                          <button className="plus" onClick={() => toucher(m)} aria-label={dans ? `${dans} ${m.nom} dans votre commande, ajouter` : `Ajouter ${m.nom}`}>{dans ? dans : <Plus size={22} strokeWidth={2.6} />}</button>
                        </article>
                      )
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
              <h1>{table ? 'On récapitule' : 'On vous attend'}</h1>
              {!large && <section className="b-recap">{lignes}</section>}
              <div className="b-champs">
                {!table && <><div className="b-choix" role="radiogroup" aria-label="Où mangez-vous ?">
                  {(['à emporter', 'sur place'] as const).map(t => <button key={t} role="radio" aria-checked={type === t} onClick={() => setType(t)}>{t === 'à emporter' ? 'À emporter' : 'Sur place'}</button>)}
                </div>
                <p className="b-note">Pour être livré chez vous, passez par <a href={LIVRAISON.url} target="_blank" rel="noopener noreferrer">{LIVRAISON.nom}</a>.</p>
                {slots.length === 0 ? <p className="b-erreur">Les commandes en ligne sont terminées pour aujourd’hui. Appelez-nous au <a href={TEL}>{RESTAURANT.tel}</a>.</p> : (
                  <label><span>Heure d’arrivée</span>
                    <select value={heure} onChange={e => setHeure(e.target.value)}>{slots.map((s, i) => <option key={s} value={s}>{i === 0 ? `Au plus tôt, ${s}` : s}</option>)}</select></label>
                )}
                </>}
                {!tablette && <label><span>{table ? 'Votre prénom (facultatif)' : 'Prénom et nom'}</span><input value={nom} onChange={e => setNom(e.target.value)} autoComplete={table ? 'given-name' : 'name'} maxLength={60} /></label>}
                {!table && <label><span>Téléphone</span><input value={tel} onChange={e => setTel(e.target.value)} type="tel" autoComplete="tel" inputMode="tel" maxLength={20} aria-invalid={!!tel && !telOk && tel.length > 9} /></label>}
                <label><span>Une précision ? (facultatif)</span><input value={note} onChange={e => setNote(e.target.value)} placeholder={table ? 'Allergie, bien pimenté, sans oignon' : 'Allergie, nombre de couverts'} maxLength={200} /></label>
                <input className="sr-only" tabIndex={-1} autoComplete="off" value={site} onChange={e => setSite(e.target.value)} aria-hidden="true" name="site" />
              </div>
              <p className="b-note">{table ? `On vous apporte tout à la ${/^\d+$/.test(table) ? `table ${table}` : `place « ${table} »`}. Vous réglez à la fin du repas.` : 'Votre nom et votre téléphone servent uniquement à préparer et retrouver votre commande.'}</p>
            </div>
          )}
        </main>

        {large && (
          <aside className="b-panier" aria-label="Votre commande">
            <div className="b-panier-scene">
              <Assiette plat={dernierPlat} dessus={0.42} recul={0.94} vapeur={nb ? 0.5 : 0} />
            </div>
            {panier.length ? lignes : <p className="b-panier-vide">Votre assiette est vide. Touchez un plat pour le voir de près.</p>}
            <div className="b-panier-pied">
              <div className="b-total"><span>Total</span><b>{euro(total)}</b></div>
              {erreur && <p className="b-erreur" role="alert">{erreur}</p>}
              {etape === 'menu'
                ? <button className="s-btn s-btn-jaune" disabled={!nb} onClick={versInfos}>{table ? 'Vérifier et envoyer' : 'Choisir mon heure'}</button>
                : <button className="s-btn s-btn-jaune" disabled={!!manque || envoi} onClick={valider}>{envoi ? 'Envoi en cours' : manque || (table ? 'Envoyer en cuisine' : 'Confirmer ma commande')}</button>}
              <p className="b-note">Vous réglez sur place.</p>
              {table && !tablette && <AppelTable table={table} />}
            </div>
          </aside>
        )}
      </div>

      {large === false && (
        <div className={`b-barre ${nb || etape === 'infos' ? 'montre' : ''}`}>
          {erreur && <p className="b-erreur" role="alert">{erreur}</p>}
          {dernierPlat !== 'vide' && etape === 'menu' && (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={dernierPlat} className="b-barre-plat" src={imagePlat(dernierPlat)} alt="" />
          )}
          {etape === 'menu'
            ? <button className="s-btn s-btn-jaune" disabled={!nb} onClick={versInfos}><span>{nb} article{nb > 1 ? 's' : ''}</span><b>{euro(total)}</b></button>
            : <button className="s-btn s-btn-jaune" disabled={!!manque || envoi} onClick={valider}><span>{envoi ? 'Envoi en cours' : manque || (table ? 'Envoyer en cuisine' : 'Confirmer')}</span>{!manque && <b>{euro(total)}</b>}</button>}
        </div>
      )}

      {choix && <Choix key={choix.id} item={choix} rupture={enRupture(choix.id)} onClose={() => setChoix(null)} onAjout={(v, c, n, r) => { ajouter(choix, v, c, n, r); setChoix(null) }} />}
      {porteEquipe}
    </div>
  )
}

function Choix({ item, rupture, onClose, onAjout }: { item: MenuItem; rupture: boolean; onClose: () => void; onAjout: (v: Variante, c: number | null, q: number, remarque: string) => void }) {
  const vs = getVariantes(item)
  const [v, setV] = useState(vs[0])
  const [c, setC] = useState<number | null>(null)
  const [q, setQ] = useState(1)
  const [r, setR] = useState('')
  const cle = clePlat(item)
  const supp = COMPLEMENTS.find(x => x.id === c)?.prix_supplement || 0
  return (
    <Sheet titre={item.nom} onClose={onClose}
      pied={<>
        <div className="b-pas grand"><button onClick={() => setQ(x => Math.max(1, x - 1))} disabled={q === 1} aria-label="Un de moins"><Minus size={20} /></button><span aria-live="polite">{q}</span><button onClick={() => setQ(x => Math.min(20, x + 1))} aria-label="Un de plus"><Plus size={20} /></button></div>
        <button className="s-btn s-btn-jaune grow" disabled={rupture} onClick={() => onAjout(v, c, q, r.trim())}><span>{rupture ? 'Rupture de stock' : 'Ajouter'}</span><b>{euro((v.prix + supp) * q)}</b></button>
      </>}>
      {cle && <div className="b-choix-scene"><Assiette plat={cle} dessus={0.34} recul={0.86} vapeur={0.6} />{!photoDe(cle) && <span>Faites tourner l’assiette</span>}</div>}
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
      {vs.length === 1 && !item.complement && <p className="b-prix-seul">{euro(vs[0].prix)}</p>}
      {item.categorie === 'plats' && <label className="b-remarque"><span>Une demande ?</span><input value={r} onChange={e => setR(e.target.value)} maxLength={100} placeholder="Sans piment, bien cuit" /></label>}
    </Sheet>
  )
}
