'use client'
import { useCallback, useMemo, useState } from 'react'
import Link from 'next/link'
import { BarChart3, Lock, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { Logo, PinPad, Sheet, TopBar, useAcces, useToast } from '@/components/ui'
import { useMenu } from '@/lib/hooks'
import { supabase } from '@/lib/supabase'
import { basculerDispo } from '@/lib/actions'
import { CATEGORIES, CODES, destinationDe } from '@/lib/config'
import { prixAffiche } from '@/lib/prix'
import type { MenuItem, Variante } from '@/lib/types'

type Brouillon = {
  id?: number; nom: string; categorie: string; prix_entier: string; prix_demi: string
  a_demi_plat: boolean; complement: boolean; variantes: { libelle: string; prix: string }[]
}
const VIDE: Brouillon = { nom: '', categorie: 'plats', prix_entier: '', prix_demi: '', a_demi_plat: false, complement: false, variantes: [] }

export default function AdminPage() {
  const { ok, valider, sortir } = useAcces('admin')
  const verifier = useCallback((p: string) => { if (p !== CODES.admin) return false; valider(); return true }, [valider])
  if (ok === null) return <div className="app" />
  if (!ok) return (
    <main className="home" style={{ gap: 20 }}>
      <Logo size={64} />
      <PinPad titre="Gestion du menu" sousTitre="Code administrateur" onValide={verifier} />
    </main>
  )
  return <Admin onSortir={sortir} />
}

function Admin({ onSortir }: { onSortir: () => void }) {
  const { menu, setMenu, recharger, charge } = useMenu(true)
  const toast = useToast()
  const [cat, setCat] = useState<string>('tous')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Brouillon | null>(null)
  const [voirDoublons, setVoirDoublons] = useState(false)

  // La colonne « variantes » existe-t-elle ? (migration appliquée)
  const aColonneVariantes = menu.length > 0 && 'variantes' in menu[0]

  const doublons = useMemo(() => {
    const vus: Record<string, number> = {}
    menu.forEach(m => { const k = `${m.categorie}|${m.nom.trim().toLowerCase()}`; vus[k] = (vus[k] || 0) + 1 })
    return new Set(menu.filter(m => vus[`${m.categorie}|${m.nom.trim().toLowerCase()}`] > 1).map(m => m.id))
  }, [menu])

  const liste = useMemo(() => menu
    .filter(m => cat === 'tous' || m.categorie === cat)
    .filter(m => !q || m.nom.toLowerCase().includes(q.toLowerCase()))
    .filter(m => !voirDoublons || doublons.has(m.id))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr')), [menu, cat, q, voirDoublons, doublons])

  const ouvrir = (m?: MenuItem) => setEdit(m ? {
    id: m.id, nom: m.nom, categorie: m.categorie, prix_entier: String(m.prix_entier ?? ''), prix_demi: m.prix_demi == null ? '' : String(m.prix_demi),
    a_demi_plat: !!m.a_demi_plat, complement: !!m.complement,
    variantes: (m.variantes || []).map(v => ({ libelle: v.libelle, prix: String(v.prix) })),
  } : { ...VIDE, categorie: cat === 'tous' ? 'plats' : cat })

  const enregistrer = async () => {
    if (!edit) return
    const n = (s: string) => Number(String(s).replace(',', '.'))
    const variantes: Variante[] = edit.variantes.filter(v => v.libelle.trim() && Number.isFinite(n(v.prix)) && v.prix !== '').map(v => ({ libelle: v.libelle.trim(), prix: n(v.prix) }))
    const entier = variantes.length ? Math.max(...variantes.map(v => v.prix)) : n(edit.prix_entier)
    if (!edit.nom.trim() || !Number.isFinite(entier) || (edit.prix_entier === '' && !variantes.length)) { toast.show('Nom et prix obligatoires', 'err'); return }
    if (edit.a_demi_plat && !variantes.length && (!edit.prix_demi || !Number.isFinite(n(edit.prix_demi)))) { toast.show('Indiquez le petit prix', 'err'); return }
    const ligne: Record<string, unknown> = {
      nom: edit.nom.trim(), categorie: edit.categorie, destination: destinationDe(edit.categorie),
      prix_entier: entier,
      prix_demi: variantes.length > 1 ? Math.min(...variantes.map(v => v.prix)) : edit.a_demi_plat ? n(edit.prix_demi) : null,
      a_demi_plat: variantes.length > 1 || edit.a_demi_plat,
      complement: edit.complement,
    }
    if (aColonneVariantes) ligne.variantes = variantes.length > 1 ? variantes : null
    const { error } = edit.id
      ? await supabase.from('menu').update(ligne).eq('id', edit.id)
      : await supabase.from('menu').insert({ ...ligne, disponible: true })
    if (error) { toast.show('Erreur : ' + error.message, 'err'); return }
    toast.show(edit.id ? 'Article modifié ✓' : 'Article ajouté ✓')
    setEdit(null); recharger()
  }

  const supprimer = async (m: MenuItem) => {
    if (!confirm(`Supprimer « ${m.nom} » du menu ? (Les anciennes commandes ne sont pas touchées.)`)) return
    const { error } = await supabase.from('menu').delete().eq('id', m.id)
    if (error) toast.show('Erreur : ' + error.message, 'err'); else { toast.show('Supprimé'); recharger() }
  }

  const toggle = async (m: MenuItem) => {
    setMenu(x => x.map(y => (y.id === m.id ? { ...y, disponible: !m.disponible } : y)))
    try { await basculerDispo(m.id, !m.disponible) } catch { toast.show('Erreur réseau', 'err'); recharger() }
  }

  return (
    <div className="app">
      <TopBar role="Menu" roleClass="role-admin">
        <Link href="/historique" className="icon-btn"><BarChart3 size={20} /><span className="hide-sm">Statistiques</span></Link>
        <button className="icon-btn" onClick={onSortir} aria-label="Verrouiller"><Lock size={20} /></button>
      </TopBar>
      <div className="tabs">
        <button className={`chip ${cat === 'tous' ? 'on' : ''}`} onClick={() => setCat('tous')}>Tout <span className="n">{menu.length}</span></button>
        {CATEGORIES.map(c => (
          <button key={c.id} className={`chip ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(c.id)}>
            {c.emoji} {c.nom} <span className="n">{menu.filter(m => m.categorie === c.id).length}</span>
          </button>
        ))}
      </div>
      <div className="app-scroll">
        <div className="container col" style={{ gap: 12, paddingBottom: 110 }}>
          <div className="row" style={{ gap: 10 }}>
            <div className="search grow"><Search className="ico" size={20} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Chercher un article…" /></div>
          </div>
          {doublons.size > 0 && (
            <button className="banner banner-warn" style={{ borderRadius: 'var(--r-lg)' }} onClick={() => setVoirDoublons(v => !v)}>
              ⚠️ {doublons.size} articles en double dans le menu — {voirDoublons ? 'tout afficher' : 'les voir'}
            </button>
          )}
          {!charge ? <div className="skel" style={{ height: 300 }} /> : liste.length === 0 ? (
            <div className="empty"><div className="ico">🍽️</div><p>Aucun article.</p></div>
          ) : (
            <div className="col" style={{ gap: 8 }}>
              {liste.map(m => (
                <div key={m.id} className="cart-line" style={{ opacity: m.disponible ? 1 : 0.6, borderColor: doublons.has(m.id) ? 'var(--red)' : undefined }}>
                  <span style={{ fontSize: '1.4rem' }}>{CATEGORIES.find(c => c.id === m.categorie)?.emoji}</span>
                  <div className="info">
                    <div className="nm">{m.nom}</div>
                    <div className="meta">
                      <span className="gold" style={{ fontWeight: 800 }}>{prixAffiche(m)}</span>
                      {m.complement && ' · avec accompagnement'}
                      {m.destination === 'cuisine' ? ' · cuisine' : ' · bar'}
                    </div>
                  </div>
                  <button className={`tag ${m.disponible ? 'st-prete' : 'st-nouvelle'}`} style={{ minHeight: 36, padding: '0 12px' }} onClick={() => toggle(m)}>
                    {m.disponible ? 'Disponible' : 'Épuisé'}
                  </button>
                  <button className="icon-btn" onClick={() => ouvrir(m)} aria-label="Modifier"><Pencil size={18} /></button>
                  <button className="icon-btn" onClick={() => supprimer(m)} aria-label="Supprimer"><Trash2 size={18} /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <button className="btn btn-primary fab" onClick={() => ouvrir()}><Plus size={24} /> Ajouter un article</button>

      {edit && (
        <Sheet titre={edit.id ? 'Modifier l’article' : 'Nouvel article'} onClose={() => setEdit(null)}
          pied={<><button className="btn btn-ghost" onClick={() => setEdit(null)}>Annuler</button><button className="btn btn-primary btn-lg grow" onClick={enregistrer}>Enregistrer</button></>}>
          <div className="col" style={{ gap: 16 }}>
            <div className="col" style={{ gap: 6 }}>
              <span className="label">Nom</span>
              <input value={edit.nom} onChange={e => setEdit({ ...edit, nom: e.target.value })} placeholder="Ex. Ndolé royal" autoFocus />
            </div>
            <div className="col" style={{ gap: 6 }}>
              <span className="label">Catégorie</span>
              <div className="row wrap" style={{ gap: 8 }}>
                {CATEGORIES.map(c => <button key={c.id} className={`chip ${edit.categorie === c.id ? 'on' : ''}`} onClick={() => setEdit({ ...edit, categorie: c.id })}>{c.emoji} {c.nom}</button>)}
              </div>
              <span className="faint" style={{ fontSize: '.82rem' }}>{destinationDe(edit.categorie) === 'cuisine' ? '→ envoyé en cuisine' : '→ préparé au bar (jamais en cuisine)'}</span>
            </div>

            {aColonneVariantes && (
              <div className="col" style={{ gap: 8 }}>
                <span className="label">Formats / tailles (facultatif)</span>
                {edit.variantes.map((v, i) => (
                  <div key={i} className="row" style={{ gap: 8 }}>
                    <input value={v.libelle} placeholder="Ex. 25 cl, Grand, Demi-plat" onChange={e => setEdit({ ...edit, variantes: edit.variantes.map((x, j) => (j === i ? { ...x, libelle: e.target.value } : x)) })} />
                    <input value={v.prix} inputMode="decimal" placeholder="Prix €" style={{ maxWidth: 110 }} onChange={e => setEdit({ ...edit, variantes: edit.variantes.map((x, j) => (j === i ? { ...x, prix: e.target.value } : x)) })} />
                    <button className="icon-btn" onClick={() => setEdit({ ...edit, variantes: edit.variantes.filter((_, j) => j !== i) })} aria-label="Retirer"><X size={18} /></button>
                  </div>
                ))}
                <button className="btn btn-dark btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setEdit({ ...edit, variantes: [...edit.variantes, { libelle: '', prix: '' }] })}><Plus size={16} /> Ajouter un format</button>
              </div>
            )}

            {edit.variantes.length === 0 && (
              <>
                <div className="seg">
                  <button className={!edit.a_demi_plat ? 'on' : ''} onClick={() => setEdit({ ...edit, a_demi_plat: false })}>Un seul prix</button>
                  <button className={edit.a_demi_plat ? 'on' : ''} onClick={() => setEdit({ ...edit, a_demi_plat: true })}>Deux tailles</button>
                </div>
                <div className="row" style={{ gap: 10 }}>
                  {edit.a_demi_plat && (
                    <div className="col grow" style={{ gap: 6 }}>
                      <span className="label">Petit prix €</span>
                      <input value={edit.prix_demi} inputMode="decimal" onChange={e => setEdit({ ...edit, prix_demi: e.target.value })} placeholder="7" />
                    </div>
                  )}
                  <div className="col grow" style={{ gap: 6 }}>
                    <span className="label">{edit.a_demi_plat ? 'Grand prix €' : 'Prix €'}</span>
                    <input value={edit.prix_entier} inputMode="decimal" onChange={e => setEdit({ ...edit, prix_entier: e.target.value })} placeholder="13" />
                  </div>
                </div>
              </>
            )}

            {destinationDe(edit.categorie) === 'cuisine' && (
              <label className="row cart-line" style={{ cursor: 'pointer' }}>
                <input type="checkbox" checked={edit.complement} onChange={e => setEdit({ ...edit, complement: e.target.checked })} style={{ width: 24, minHeight: 24 }} />
                <span className="grow"><b>Accompagnement au choix</b><br /><span className="muted" style={{ fontSize: '.85rem' }}>riz, aloco, bobolo, plantain…</span></span>
              </label>
            )}
          </div>
        </Sheet>
      )}
      {toast.node}
    </div>
  )
}
