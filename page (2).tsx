'use client'
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Check, ChefHat, Clock, MapPin, Phone, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { Logo, Sheet } from '@/components/ui'
import { useMenu } from '@/lib/hooks'
import { supabase } from '@/lib/supabase'
import { CATEGORIES } from '@/lib/config'
import { COMPLEMENTS, RESTAURANT } from '@/lib/menu'
import { aVariantes, euro, getVariantes, prixAffiche } from '@/lib/prix'
import { numero } from '@/lib/commandes'
import type { MenuItem, Statut, Variante } from '@/lib/types'

type Article = { cle: string; item: MenuItem; variante: Variante; complement_id: number | null; quantite: number; remarque: string }
type Etape = 'menu' | 'infos' | 'ok'
const CLE_SUIVI = 'bassamba-derniere-commande'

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

export default function CommanderPage() {
  const { menu, charge } = useMenu()
  const [etape, setEtape] = useState<Etape>('menu')
  const [cat, setCat] = useState('plats')
  const [panier, setPanier] = useState<Article[]>([])
  const [choix, setChoix] = useState<MenuItem | null>(null)
  const [nom, setNom] = useState('')
  const [tel, setTel] = useState('')
  const [heure, setHeure] = useState('')
  const [type, setType] = useState<'sur place' | 'à emporter'>('à emporter')
  const [note, setNote] = useState('')
  const [site, setSite] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const [resultat, setResultat] = useState<{ id: number; total: number } | null>(null)
  const slots = useMemo(() => (etape ? creneaux() : []), [etape])

  // Reprendre le suivi d'une commande récente
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(CLE_SUIVI) || 'null')
      if (s && Date.now() - s.t < 6 * 3600_000) { setResultat({ id: s.id, total: s.total }); setNom(s.nom || ''); setHeure(s.heure || ''); setEtape('ok') }
    } catch { /* ignoré */ }
  }, [])

  const total = panier.reduce((s, a) => s + a.quantite * (a.variante.prix + (COMPLEMENTS.find(c => c.id === a.complement_id)?.prix_supplement || 0)), 0)
  const nb = panier.reduce((s, a) => s + a.quantite, 0)
  const articles = menu.filter(m => m.categorie === cat).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))

  const ajouter = (item: MenuItem, variante: Variante, complement_id: number | null, quantite: number, remarque: string) => {
    const cle = `${item.id}|${variante.libelle}|${complement_id}|${remarque}`
    setPanier(p => p.some(a => a.cle === cle) ? p.map(a => (a.cle === cle ? { ...a, quantite: a.quantite + quantite } : a)) : [...p, { cle, item, variante, complement_id, quantite, remarque }])
  }
  const toucher = (m: MenuItem) => (aVariantes(m) || m.complement ? setChoix(m) : ajouter(m, getVariantes(m)[0], null, 1, ''))
  const qte = (cle: string, d: number) => setPanier(p => p.flatMap(a => (a.cle !== cle ? [a] : a.quantite + d <= 0 ? [] : [{ ...a, quantite: a.quantite + d }])))

  const telOk = /^(\+?\d[\d .-]{7,17}\d)$/.test(tel.trim())
  const peutValider = nom.trim().length >= 2 && telOk && heure && panier.length > 0

  const valider = async () => {
    if (!peutValider || envoi) return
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
      if (!j.ok) { setErreur(j.message || 'Erreur'); return }
      setResultat({ id: j.id, total: j.total })
      localStorage.setItem(CLE_SUIVI, JSON.stringify({ id: j.id, total: j.total, nom, heure, t: Date.now() }))
      setPanier([]); setEtape('ok'); window.scrollTo(0, 0)
    } catch {
      setErreur('Pas de connexion. Vérifiez Internet ou appelez-nous.')
    } finally { setEnvoi(false) }
  }

  return (
    <div className="page" style={{ paddingBottom: 110 }}>
      <header className="shop-hero">
        <div className="row center" style={{ gap: 12 }}>
          <Logo size={52} />
          <div style={{ textAlign: 'left' }}>
            <div className="d" style={{ fontSize: '2.6rem', color: 'var(--red-hi)', letterSpacing: '.1em' }}>LE BASSAMBA</div>
            <div className="muted" style={{ fontSize: '.9rem' }}>Cuisine camerounaise · Paris 18e</div>
          </div>
        </div>
        <div className="row wrap center muted" style={{ gap: 14, marginTop: 14, fontSize: '.85rem' }}>
          <span className="row" style={{ gap: 5 }}><MapPin size={15} /> {RESTAURANT.adresse}, {RESTAURANT.codePostal}</span>
          <a className="row" style={{ gap: 5 }} href={`tel:${RESTAURANT.tel.replace(/\s/g, '')}`}><Phone size={15} /> {RESTAURANT.tel}</a>
        </div>
        {etape !== 'ok' && (
          <div className="steps" aria-label="Étapes"><span className="on" /><span className={etape === 'infos' ? 'on' : ''} /><span /></div>
        )}
      </header>

      <main className="container" style={{ maxWidth: 760 }}>
        {etape === 'menu' && (
          <div className="col" style={{ gap: 14 }}>
            <div className="d" style={{ fontSize: '1.8rem' }}>1. Choisissez vos plats</div>
            <div className="chips" style={{ position: 'sticky', top: 0, zIndex: 5, background: 'var(--bg)', padding: '8px 0' }}>
              {CATEGORIES.filter(c => menu.some(m => m.categorie === c.id)).map(c => (
                <button key={c.id} className={`chip ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(c.id)}>{c.emoji} {c.nom}</button>
              ))}
            </div>
            {!charge ? <div className="skel" style={{ height: 400 }} /> : articles.length === 0 ? (
              <div className="empty"><div className="ico">🍽️</div><p>Rien dans cette catégorie pour le moment.</p></div>
            ) : (
              <div className="col" style={{ gap: 10 }}>
                {articles.map(m => {
                  const dans = panier.filter(a => a.item.id === m.id).reduce((s, a) => s + a.quantite, 0)
                  return (
                    <button key={m.id} className="cart-line" style={{ textAlign: 'left', padding: 14, borderColor: dans ? 'var(--red)' : undefined }} onClick={() => toucher(m)}>
                      <div className="info">
                        <div className="nm" style={{ fontSize: '1.05rem' }}>{m.nom}</div>
                        {m.complement && <div className="meta">Accompagnement au choix</div>}
                        <div className="d gold" style={{ fontSize: '1.4rem', marginTop: 4 }}>{prixAffiche(m)}</div>
                      </div>
                      {dans > 0 && <span className="tag st-nouvelle">{dans} ×</span>}
                      <span className="btn btn-primary" style={{ minWidth: 48, padding: 0 }} aria-hidden><Plus size={22} /></span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {etape === 'infos' && (
          <div className="col" style={{ gap: 16 }}>
            <button className="btn btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setEtape('menu')}><ArrowLeft size={18} /> Continuer mes achats</button>
            <div className="d" style={{ fontSize: '1.8rem' }}>2. Votre commande</div>
            <section className="card card-pad col" style={{ gap: 10 }}>
              {panier.map(a => {
                const comp = COMPLEMENTS.find(c => c.id === a.complement_id)
                return (
                  <div key={a.cle} className="cart-line">
                    <div className="info">
                      <div className="nm">{a.item.nom}{a.variante.libelle && ` (${a.variante.libelle.toLowerCase()})`}</div>
                      <div className="meta">{comp && <span className="gold">+ {comp.nom} · </span>}{euro(a.variante.prix + (comp?.prix_supplement || 0))}{a.remarque && ` · ${a.remarque}`}</div>
                    </div>
                    <div className="stepper">
                      <button onClick={() => qte(a.cle, -1)} aria-label="Moins">{a.quantite === 1 ? <Trash2 size={16} /> : '−'}</button>
                      <span>{a.quantite}</span>
                      <button onClick={() => qte(a.cle, 1)} aria-label="Plus">+</button>
                    </div>
                  </div>
                )
              })}
              <div className="row between" style={{ marginTop: 6 }}>
                <span className="d" style={{ fontSize: '1.5rem' }}>Total</span>
                <span className="total-big">{euro(total)}</span>
              </div>
              <div className="muted" style={{ fontSize: '.85rem' }}>💳 Paiement sur place, à votre arrivée.</div>
            </section>

            <div className="d" style={{ fontSize: '1.8rem' }}>3. Vos coordonnées</div>
            <section className="card card-pad col" style={{ gap: 14 }}>
              <div className="seg">
                <button className={type === 'à emporter' ? 'on' : ''} onClick={() => setType('à emporter')}>🛍️ À emporter</button>
                <button className={type === 'sur place' ? 'on' : ''} onClick={() => setType('sur place')}>🍽️ Sur place</button>
              </div>
              <label className="col" style={{ gap: 6 }}><span className="label">Votre prénom et nom</span>
                <input value={nom} onChange={e => setNom(e.target.value)} autoComplete="name" placeholder="Ex. Marie Dupont" /></label>
              <label className="col" style={{ gap: 6 }}><span className="label">Téléphone</span>
                <input value={tel} onChange={e => setTel(e.target.value)} type="tel" autoComplete="tel" inputMode="tel" placeholder="06 12 34 56 78" style={{ borderColor: tel && !telOk ? 'var(--red)' : undefined }} /></label>
              <div className="col" style={{ gap: 6 }}>
                <span className="label"><Clock size={14} style={{ display: 'inline', verticalAlign: -2 }} /> Heure d’arrivée</span>
                {slots.length === 0 ? <p className="red" style={{ fontWeight: 700 }}>Les commandes en ligne sont terminées pour aujourd’hui. Appelez-nous au {RESTAURANT.tel}.</p> : (
                  <div className="chips" style={{ flexWrap: 'wrap' }}>
                    {slots.slice(0, 16).map(s => <button key={s} className={`chip ${heure === s ? 'on' : ''}`} onClick={() => setHeure(s)}>{s}</button>)}
                  </div>
                )}
                <span className="faint" style={{ fontSize: '.82rem' }}>Votre plat sera prêt et chaud à cette heure-là.</span>
              </div>
              <label className="col" style={{ gap: 6 }}><span className="label">Une précision ? (facultatif)</span>
                <input value={note} onChange={e => setNote(e.target.value)} placeholder="Allergie, nombre de couverts…" /></label>
              <input className="sr-only" tabIndex={-1} autoComplete="off" value={site} onChange={e => setSite(e.target.value)} aria-hidden="true" name="site" />
            </section>
            {erreur && <div className="banner banner-warn" style={{ borderRadius: 'var(--r)' }}>{erreur}</div>}
            <p className="faint" style={{ fontSize: '.78rem' }}>Vos nom et téléphone servent uniquement à préparer et retrouver votre commande.</p>
          </div>
        )}

        {etape === 'ok' && resultat && <Suivi id={resultat.id} total={resultat.total} nom={nom} heure={heure} onNouvelle={() => { localStorage.removeItem(CLE_SUIVI); setResultat(null); setEtape('menu') }} />}
      </main>

      {etape === 'menu' && nb > 0 && (
        <div className="shop-bar">
          <button className="btn btn-primary btn-lg" onClick={() => { setEtape('infos'); window.scrollTo(0, 0) }}>
            <ShoppingBag size={20} /> Voir ma commande · {nb} article{nb > 1 ? 's' : ''} · {euro(total)}
          </button>
        </div>
      )}
      {etape === 'infos' && (
        <div className="shop-bar">
          <button className="btn btn-success btn-lg" disabled={!peutValider || envoi} onClick={valider}>
            <Check size={20} /> {envoi ? 'Envoi…' : peutValider ? `Confirmer ma commande · ${euro(total)}` : 'Remplissez vos coordonnées'}
          </button>
        </div>
      )}

      {choix && <ChoixClient item={choix} onClose={() => setChoix(null)} onAjout={(v, c, q, r) => { ajouter(choix, v, c, q, r); setChoix(null) }} />}
    </div>
  )
}

function ChoixClient({ item, onClose, onAjout }: { item: MenuItem; onClose: () => void; onAjout: (v: Variante, c: number | null, q: number, r: string) => void }) {
  const vs = getVariantes(item)
  const [v, setV] = useState(vs[vs.length - 1])
  const [c, setC] = useState<number | null>(null)
  const [q, setQ] = useState(1)
  const supp = COMPLEMENTS.find(x => x.id === c)?.prix_supplement || 0
  return (
    <Sheet titre={item.nom} onClose={onClose}
      pied={<>
        <div className="stepper lg"><button onClick={() => setQ(x => Math.max(1, x - 1))}>−</button><span>{q}</span><button onClick={() => setQ(x => x + 1)}>+</button></div>
        <button className="btn btn-primary btn-lg grow" onClick={() => onAjout(v, c, q, '')}>Ajouter · {euro((v.prix + supp) * q)}</button>
      </>}>
      <div className="col" style={{ gap: 18 }}>
        {vs.length > 1 && (
          <div className="col" style={{ gap: 8 }}>
            <span className="label">Taille</span>
            <div className="opts">{vs.map(x => <button key={x.libelle} className={`opt ${v.libelle === x.libelle ? 'on' : ''}`} onClick={() => setV(x)}><span className="a">{x.libelle}</span><span className="b">{euro(x.prix)}</span></button>)}</div>
          </div>
        )}
        {item.complement && (
          <div className="col" style={{ gap: 8 }}>
            <span className="label">Accompagnement</span>
            <div className="row wrap" style={{ gap: 8 }}>
              <button className={`chip ${c === null ? 'on' : ''}`} onClick={() => setC(null)}>Sans</button>
              {COMPLEMENTS.map(x => <button key={x.id} className={`chip ${c === x.id ? 'on' : ''}`} onClick={() => setC(x.id)}>{x.nom.replace(/\s*\(\+\d+€\)/, '')}{x.prix_supplement > 0 && <span className="n">+{x.prix_supplement} €</span>}</button>)}
            </div>
          </div>
        )}
      </div>
    </Sheet>
  )
}

const ETAPES_SUIVI: { s: Statut[]; t: string; ico: string }[] = [
  { s: ['nouvelle'], t: 'Commande reçue', ico: '📨' },
  { s: ['en_preparation'], t: 'En cuisine', ico: '🔥' },
  { s: ['prete', 'servie'], t: 'Prête !', ico: '✅' },
]

function Suivi({ id, total, nom, heure, onNouvelle }: { id: number; total: number; nom: string; heure: string; onNouvelle: () => void }) {
  const [statut, setStatut] = useState<Statut>('nouvelle')
  useEffect(() => {
    const lire = () => supabase.from('commandes').select('statut').eq('id', id).single().then(({ data }) => { if (data) setStatut(data.statut as Statut) })
    lire()
    const t = setInterval(lire, 20_000)
    return () => clearInterval(t)
  }, [id])
  const idx = ETAPES_SUIVI.findIndex(e => e.s.includes(statut))
  return (
    <div className="col" style={{ gap: 18, alignItems: 'center', textAlign: 'center', paddingTop: 10 }}>
      <div style={{ fontSize: '4rem' }}>🎉</div>
      <div className="d green" style={{ fontSize: '2.6rem' }}>Merci{nom ? ` ${nom.split(' ')[0]}` : ''} !</div>
      <div className="muted">Commande <b className="gold" style={{ fontSize: '1.3rem' }}>{numero(id)}</b> · {euro(total)} · à régler sur place</div>
      {statut === 'annulee' ? (
        <div className="banner banner-warn" style={{ borderRadius: 'var(--r)' }}>Votre commande a été annulée. Appelez-nous au {RESTAURANT.tel}.</div>
      ) : (
        <section className="card card-pad" style={{ width: '100%' }}>
          <div className="row" style={{ justifyContent: 'space-around' }}>
            {ETAPES_SUIVI.map((e, i) => (
              <div key={e.t} className="col" style={{ alignItems: 'center', gap: 6, opacity: i <= idx ? 1 : 0.35 }}>
                <div style={{ fontSize: '2rem' }}>{e.ico}</div>
                <div style={{ fontWeight: 800, fontSize: '.9rem' }}>{e.t}</div>
              </div>
            ))}
          </div>
          {heure && <p className="muted" style={{ marginTop: 14 }}><ChefHat size={16} style={{ display: 'inline', verticalAlign: -3 }} /> Nous vous attendons à <b className="red">{heure}</b>.</p>}
        </section>
      )}
      <div className="card card-pad muted" style={{ width: '100%', fontSize: '.9rem', textAlign: 'left' }}>
        📍 {RESTAURANT.adresse}, {RESTAURANT.codePostal} {RESTAURANT.ville}<br />🚇 {RESTAURANT.metro}<br />📞 {RESTAURANT.tel}
      </div>
      <button className="btn btn-dark btn-lg" onClick={onNouvelle}>Passer une autre commande</button>
    </div>
  )
}
