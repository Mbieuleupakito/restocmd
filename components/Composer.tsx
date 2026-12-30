'use client'
// Prise de commande rapide, pensée pour une tablette tenue d'une main.
// Portrait : carte plein écran + panier repliable en bas. Paysage : carte à gauche, panier à droite.
import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, CupSoda, MessageSquare, Pencil, Search, Send, ShoppingBasket, Soup, Star, Tablet, Trash2, X } from 'lucide-react'
import { IconeCategorie, IconeSource } from '@/components/icones'
import { Sheet } from './ui'
import { CATEGORIES, SOURCES_SALLE, TABLES_RAPIDES, destinationDe } from '@/lib/config'
import { COMPLEMENTS } from '@/lib/menu'
import { aVariantes, ajouterOuFusionner, avecQuantite, euro, getVariantes, nomAvecVariante, prixAffiche, totalLignes } from '@/lib/prix'
import { Rupture, creerCommande, modifierCommande } from '@/lib/actions'
import { ecrireNotes, lireNotes, nomTable, numero, tableConnue } from '@/lib/commandes'
import type { Commande, Destination, Ligne, MenuItem, Source, Variante } from '@/lib/types'

const REMARQUES_RAPIDES = ['Sans piment', 'Bien pimenté', 'Piment à part', 'Bien cuit', 'Sans sauce', 'À emporter']

type Onglet = 'top' | 'libre' | string

export function Composer({ menu, populaires, edition, tableInitiale = '', serveuse = '', onDonner, onClose, onEnvoye }: {
  menu: MenuItem[]
  populaires: number[]
  edition: Commande | null
  tableInitiale?: string
  serveuse?: string
  onDonner?: () => void
  onClose: () => void
  onEnvoye: (msg: string) => void
}) {
  const [source, setSource] = useState<Source>(edition?.source && edition.source !== 'En ligne' ? edition.source : edition?.source ?? 'Présentiel')
  const [table, setTable] = useState(edition?.table_ref ?? tableInitiale)
  const init = lireNotes(edition?.notes)
  const [notes, setNotes] = useState(init.texte)
  const [panier, setPanier] = useState<Ligne[]>(edition ? edition.lignes.map(l => ({ ...l, remarque: l.remarque || '' })) : [])
  const [onglet, setOnglet] = useState<Onglet>(populaires.length ? 'top' : 'plats')
  const [q, setQ] = useState('')
  const [choix, setChoix] = useState<MenuItem | null>(null)
  const [panierOuvert, setPanierOuvert] = useState(!!edition)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const [remarqueIdx, setRemarqueIdx] = useState<number | null>(null)

  const enLigne = edition?.source === 'En ligne'
  const total = totalLignes(panier)
  const nbArticles = panier.reduce((s, l) => s + l.quantite, 0)

  useEffect(() => { if (!populaires.length && onglet === 'top') setOnglet('plats') }, [populaires.length, onglet])

  const articles = useMemo(() => {
    const txt = q.trim().toLowerCase()
    if (txt) {
      const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      return menu.filter(m => norm(m.nom).includes(norm(txt)))
    }
    if (onglet === 'top') return populaires.map(id => menu.find(m => m.id === id)).filter(Boolean) as MenuItem[]
    return menu.filter(m => m.categorie === onglet).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  }, [menu, onglet, q, populaires])

  const qteParPlat = useMemo(() => {
    const m: Record<number, number> = {}
    panier.forEach(l => { if (l.plat_id) m[l.plat_id] = (m[l.plat_id] || 0) + l.quantite })
    return m
  }, [panier])

  const epuises = useMemo(() => new Set(menu.filter(m => !m.disponible).map(m => m.id)), [menu])

  const ajouter = (l: Ligne) => { setPanier(p => ajouterOuFusionner(p, l)); setErreur('') }

  const toucherArticle = (m: MenuItem) => {
    if (aVariantes(m) || m.complement) { setChoix(m); return }
    const v = getVariantes(m)[0]
    ajouter(ligneDe(m, v, null, 1, ''))
  }

  const changerQte = (i: number, d: number) =>
    setPanier(p => p.flatMap((l, j) => (j !== i ? [l] : l.quantite + d <= 0 ? [] : [avecQuantite(l, l.quantite + d)])))

  const fermer = () => {
    if (panier.length && !edition && !confirm('Abandonner cette commande ?')) return
    onClose()
  }

  const envoyer = async () => {
    if (!panier.length || envoi) return
    setEnvoi(true); setErreur('')
    const table_ref = tableConnue(table) ?? table
    try {
      if (edition) {
        await modifierCommande(edition.id, { source, table_ref, notes: ecrireNotes(init.serveuse, notes), lignes: panier })
        onEnvoye(`Commande ${numero(edition.id)} modifiée`)
      } else {
        const id = await creerCommande({ source, table_ref, notes: ecrireNotes(source === 'Présentiel' || source === 'À emporter' ? serveuse : '', notes), lignes: panier })
        const plats = panier.some(l => l.destination === 'cuisine')
        onEnvoye(`Commande ${numero(id)} envoyée ${plats ? 'en cuisine' : '(boissons)'}`)
      }
      onClose()
    } catch (e) {
      setErreur(e instanceof Rupture ? e.message : navigator.onLine ? `Échec de l’envoi : ${(e as Error)?.message || 'erreur'}` : 'Pas de connexion Internet. Réessayez.')
    } finally { setEnvoi(false) }
  }

  return (
    <div className="composer" role="dialog" aria-label={edition ? 'Modifier la commande' : 'Nouvelle commande'}>
      <div className="composer-head">
        <button className="icon-btn" onClick={fermer} aria-label="Fermer"><X size={24} /></button>
        <div className="d grow" style={{ fontFamily: 'var(--font-e)', fontWeight: 400, fontSize: '1.35rem' }}>{edition ? `Modifier ${numero(edition.id)}` : tableInitiale ? nomTable(tableInitiale) : 'Nouvelle commande'}</div>
        {onDonner && <button className="btn btn-dark" onClick={onDonner}><Tablet size={19} /> Donner au client</button>}
      </div>

      <div className="composer-grid">
        {/* ------- CARTE ------- */}
        <section className="carte-zone">
          {!tableInitiale && !(edition && enLigne) && <><div className="seg" role="radiogroup" aria-label="Type de commande">
            {SOURCES_SALLE.map(s => (
              <button key={s.id} className={source === s.id ? 'on' : ''} onClick={() => setSource(s.id)} role="radio" aria-checked={source === s.id}>
                <IconeSource id={s.id} /><span className="ellipsis">{s.label}</span>
              </button>
            ))}
          </div>

          <div className="row" style={{ gap: 8 }}>
            <input
              value={table}
              onChange={e => setTable(e.target.value)}
              placeholder={source === 'Présentiel' ? 'N° de table' : source === 'À emporter' ? 'Nom du client' : 'N° de commande plateforme'}
              style={{ maxWidth: 260 }}
              aria-label="Table ou référence"
            />
            {source === 'Présentiel' && (
              <div className="chips grow">
                {TABLES_RAPIDES.map(t => (
                  <button key={t} className={`chip ${table === t ? 'on' : ''}`} onClick={() => setTable(table === t ? '' : t)}>{t}</button>
                ))}
              </div>
            )}
          </div></>}

          <div className="search">
            <Search className="ico" size={20} />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher un plat, une boisson…" aria-label="Rechercher" />
            {q && <button className="icon-btn clear" onClick={() => setQ('')} aria-label="Effacer"><X size={18} /></button>}
          </div>

          {!q && (
            <div className="chips" role="tablist">
              {populaires.length > 0 && (
                <button className={`chip ${onglet === 'top' ? 'on' : ''}`} onClick={() => setOnglet('top')}><Star size={16} /> Les + vendus</button>
              )}
              {CATEGORIES.map(c => {
                const n = menu.filter(m => m.categorie === c.id).length
                if (!n) return null
                return (
                  <button key={c.id} className={`chip ${onglet === c.id ? 'on' : ''}`} onClick={() => setOnglet(c.id)}>
                    <IconeCategorie id={c.id} /> {c.nom}
                  </button>
                )
              })}
              <button className={`chip ${onglet === 'libre' ? 'on' : ''}`} onClick={() => setOnglet('libre')}><Pencil size={17} /> Hors carte</button>
            </div>
          )}

          {onglet === 'libre' && !q ? (
            <SaisieLibre onAjout={l => { ajouter(l); setPanierOuvert(true) }} />
          ) : articles.length === 0 ? (
            <div className="empty" style={{ padding: 30 }}><div className="ico"><Search /></div><p>Aucun article trouvé.</p></div>
          ) : (
            <div className="tiles">
              {articles.map(m => (
                <button key={m.id} className={`tile ${m.destination === 'cuisine' || destinationDe(m.categorie) === 'cuisine' ? 'cuisine' : 'accueil'} ${m.disponible ? '' : 'off'}`} disabled={!m.disponible} onClick={() => toucherArticle(m)}>
                  {qteParPlat[m.id] ? <span className="qte">{qteParPlat[m.id]}</span> : null}
                  <span className="tn">{m.nom}</span>
                  <span className="row between" style={{ alignItems: 'flex-end' }}>
                    {m.disponible ? <span className="tp">{prixAffiche(m)}</span> : <span className="tag st-nouvelle">Rupture de stock</span>}
                    {m.disponible && (aVariantes(m) || m.complement) && <span className="faint" style={{ fontSize: '.72rem', fontWeight: 700 }}>au choix</span>}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* ------- PANIER ------- */}
        <aside className={`panier-zone ${panierOuvert ? '' : 'ferme'}`} aria-label="Panier">
          <button className="panier-toggle row between" onClick={() => setPanierOuvert(o => !o)} style={{ padding: '12px 14px 4px', width: '100%' }}>
            <span className="label">Panier, {nbArticles} article{nbArticles > 1 ? 's' : ''}</span>
            {panierOuvert ? <ChevronDown size={20} /> : <ChevronUp size={20} />}
          </button>
          <div className="panier-detail">
            {panier.length === 0 ? (
              <div className="empty" style={{ padding: 24 }}><div className="ico"><ShoppingBasket /></div><p>Touchez un plat pour l’ajouter.</p></div>
            ) : (
              panier.map((l, i) => (
                <div key={i} className="col" style={{ gap: 6 }}>
                  <div className="cart-line">
                    <div className="info">
                      <div className="nm">{l.nom_plat}</div>
                      <div className="meta">
                        {l.complement_nom && <span className="gold">+ {l.complement_nom}, </span>}
                        {euro(l.prix_unitaire)} {l.destination === 'cuisine' ? 'en cuisine' : 'au bar'}
                      </div>
                      {!edition && l.plat_id && epuises.has(l.plat_id) && <div><span className="tag st-nouvelle">Rupture de stock, à retirer</span></div>}
                      {l.remarque && <div className="red" style={{ fontSize: '.85rem', fontWeight: 700 }}>{l.remarque}</div>}
                    </div>
                    <button className="icon-btn" aria-label="Remarque" onClick={() => setRemarqueIdx(remarqueIdx === i ? null : i)}><MessageSquare size={18} /></button>
                    <div className="stepper">
                      <button onClick={() => changerQte(i, -1)} aria-label="Moins">{l.quantite === 1 ? <Trash2 size={16} /> : '−'}</button>
                      <span>{l.quantite}</span>
                      <button onClick={() => changerQte(i, +1)} aria-label="Plus">+</button>
                    </div>
                  </div>
                  {remarqueIdx === i && (
                    <div className="col" style={{ gap: 6, paddingLeft: 8 }}>
                      <input autoFocus value={l.remarque} placeholder="Remarque pour la cuisine…"
                        onChange={e => setPanier(p => p.map((x, j) => (j === i ? { ...x, remarque: e.target.value } : x)))}
                        onKeyDown={e => e.key === 'Enter' && setRemarqueIdx(null)} />
                      <div className="chips">
                        {REMARQUES_RAPIDES.map(r => (
                          <button key={r} className="chip" onClick={() => setPanier(p => p.map((x, j) => (j === i ? { ...x, remarque: x.remarque ? `${x.remarque}, ${r}` : r } : x)))}>{r}</button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
            <div>
              <label className="label" htmlFor="notes-cuisine">Note pour la cuisine</label>
              <textarea id="notes-cuisine" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Allergie, demande spéciale…" style={{ marginTop: 6, minHeight: 56 }} />
            </div>
          </div>
          {erreur && <div className="banner banner-warn" style={{ fontSize: '.92rem' }}>{erreur}</div>}
          <div className="panier-barre">
            <div className="grow">
              <div className="label">Total</div>
              <div className="total-big">{euro(total)}</div>
            </div>
            <button className="btn btn-primary btn-lg" style={{ minWidth: 190 }} disabled={!panier.length || envoi} onClick={envoyer}>
              <Send size={20} /> {envoi ? 'Envoi…' : edition ? 'Enregistrer' : 'Envoyer'}
            </button>
          </div>
        </aside>
      </div>

      {choix && (
        <ChoixArticle
          item={choix}
          onClose={() => setChoix(null)}
          onAjout={l => { ajouter(l); setChoix(null) }}
        />
      )}
    </div>
  )
}

function ligneDe(m: MenuItem, v: Variante, compId: number | null, quantite: number, remarque: string): Ligne {
  const comp = COMPLEMENTS.find(c => c.id === compId)
  const pu = v.prix + (comp?.prix_supplement || 0)
  return {
    plat_id: m.id,
    nom_plat: nomAvecVariante(m.nom, v),
    complement_id: comp?.id ?? null,
    complement_nom: comp?.nom ?? null,
    quantite,
    prix_unitaire: pu,
    remarque,
    sous_total: Math.round(pu * quantite * 100) / 100,
    destination: (m.destination || destinationDe(m.categorie)) as Destination,
  }
}

function ChoixArticle({ item, onClose, onAjout }: { item: MenuItem; onClose: () => void; onAjout: (l: Ligne) => void }) {
  const vs = getVariantes(item)
  const [v, setV] = useState(vs.length > 1 ? vs[vs.length - 1] : vs[0])
  const [comp, setComp] = useState<number | null>(null)
  const [qte, setQte] = useState(1)
  const [rem, setRem] = useState('')
  const supp = COMPLEMENTS.find(c => c.id === comp)?.prix_supplement || 0
  return (
    <Sheet
      titre={item.nom}
      onClose={onClose}
      pied={
        <>
          <div className="stepper lg">
            <button onClick={() => setQte(q => Math.max(1, q - 1))} aria-label="Moins">−</button>
            <span>{qte}</span>
            <button onClick={() => setQte(q => q + 1)} aria-label="Plus">+</button>
          </div>
          <button className="btn btn-primary btn-lg grow" onClick={() => onAjout(ligneDe(item, v, comp, qte, rem.trim()))}>
            Ajouter {euro((v.prix + supp) * qte)}
          </button>
        </>
      }
    >
      <div className="col" style={{ gap: 18 }}>
        {vs.length > 1 && (
          <div className="col" style={{ gap: 8 }}>
            <span className="label">Taille / format</span>
            <div className="opts">
              {vs.map(x => (
                <button key={x.libelle} className={`opt ${v.libelle === x.libelle ? 'on' : ''}`} onClick={() => setV(x)}>
                  <span className="a">{x.libelle}</span><span className="b">{euro(x.prix)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {item.complement && (
          <div className="col" style={{ gap: 8 }}>
            <span className="label">Accompagnement</span>
            <div className="row wrap" style={{ gap: 8 }}>
              <button className={`chip ${comp === null ? 'on' : ''}`} onClick={() => setComp(null)}>Sans</button>
              {COMPLEMENTS.map(c => (
                <button key={c.id} className={`chip ${comp === c.id ? 'on' : ''}`} onClick={() => setComp(c.id)}>
                  {c.nom.replace(/\s*\(\+\d+€\)/, '')}{c.prix_supplement > 0 && <span className="n">+{c.prix_supplement} €</span>}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="col" style={{ gap: 8 }}>
          <span className="label">Remarque</span>
          <input value={rem} onChange={e => setRem(e.target.value)} placeholder="Sans piment, bien cuit…" />
          <div className="chips">
            {REMARQUES_RAPIDES.map(r => (
              <button key={r} className="chip" onClick={() => setRem(x => (x ? `${x}, ${r}` : r))}>{r}</button>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  )
}

function SaisieLibre({ onAjout }: { onAjout: (l: Ligne) => void }) {
  const [nom, setNom] = useState('')
  const [prix, setPrix] = useState('')
  const [dest, setDest] = useState<Destination>('cuisine')
  const [qte, setQte] = useState(1)
  const p = Number(String(prix).replace(',', '.'))
  const ok = nom.trim().length > 1 && Number.isFinite(p) && p >= 0 && prix !== ''
  return (
    <div className="card card-pad col" style={{ gap: 12 }}>
      <div className="label">Article hors carte</div>
      <input value={nom} onChange={e => setNom(e.target.value)} placeholder="Nom de l’article (ex. Plat du jour)" />
      <div className="row" style={{ gap: 10 }}>
        <input value={prix} onChange={e => setPrix(e.target.value)} inputMode="decimal" placeholder="Prix €" style={{ maxWidth: 140 }} />
        <div className="seg grow">
          <button className={dest === 'cuisine' ? 'on' : ''} onClick={() => setDest('cuisine')}><Soup size={18} /> Cuisine</button>
          <button className={dest === 'accueil' ? 'on' : ''} onClick={() => setDest('accueil')}><CupSoda size={18} /> Bar</button>
        </div>
      </div>
      <div className="row between">
        <div className="stepper">
          <button onClick={() => setQte(q => Math.max(1, q - 1))}>−</button><span>{qte}</span><button onClick={() => setQte(q => q + 1)}>+</button>
        </div>
        <button className="btn btn-primary" disabled={!ok} onClick={() => {
          onAjout({ plat_id: null, nom_plat: nom.trim(), complement_id: null, complement_nom: null, quantite: qte, prix_unitaire: p, remarque: '', sous_total: Math.round(p * qte * 100) / 100, destination: dest })
          setNom(''); setPrix(''); setQte(1)
        }}>Ajouter</button>
      </div>
    </div>
  )
}
