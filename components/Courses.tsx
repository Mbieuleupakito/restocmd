'use client'
// Liste des courses. Cuisine : noter ce qui manque. Patron : être averti, acheter, cocher.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Bell, Check, Plus, Send, ShoppingBasket, Trash2, Undo2 } from 'lucide-react'
import { Sheet, useToast } from './ui'
import { memeNom, notifier, texteCourses, useCourses, type Course } from '@/lib/courses'
import { PRODUITS_COURANTS } from '@/lib/config'
import { sonBips } from '@/lib/sons'

type Liste = ReturnType<typeof useCourses>

/** Envoi par message (WhatsApp, SMS…) : arrive même si l'application du patron est fermée. */
async function envoyer(l: Course[]) {
  const text = texteCourses(l)
  if (navigator.share) { try { await navigator.share({ text }) } catch { /* fermé sans envoyer */ } return }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
}

export function FeuilleCourses({ liste, onClose }: { liste: Liste; onClose: () => void }) {
  const { aAcheter, mode, erreur, ajouter, retirer } = liste
  const toast = useToast()
  const [nom, setNom] = useState('')
  const [qte, setQte] = useState('')
  const champ = useRef<HTMLInputElement>(null)
  const mettre = async (n: string, q = '') => {
    const ok = await ajouter(n, q)
    toast.show(ok ? `${n.trim()} : c’est noté` : 'Pas de réseau, rien n’est noté. Réessayez.', ok ? 'ok' : 'err')
    return ok
  }
  const valider = async (e: FormEvent) => {
    e.preventDefault()
    if (nom.trim() && await mettre(nom, qte)) { setNom(''); setQte(''); champ.current?.focus() }
  }
  const restants = PRODUITS_COURANTS.filter(p => !aAcheter.some(c => memeNom(c.nom) === memeNom(p)))
  return (
    <Sheet titre="Liste des courses" onClose={onClose}
      pied={aAcheter.length > 0 && <button className="btn btn-primary btn-lg grow" onClick={() => envoyer(aAcheter)}><Send size={20} /> Envoyer au patron par message</button>}>
      <form className="c-ajout" onSubmit={valider}>
        <input ref={champ} value={nom} onChange={e => setNom(e.target.value)} maxLength={80} placeholder="Ce qui manque" aria-label="Produit qui manque" enterKeyHint="done" />
        <input value={qte} onChange={e => setQte(e.target.value)} maxLength={40} placeholder="Combien ?" aria-label="Quantité, facultatif" enterKeyHint="done" />
        <button className="btn btn-primary" disabled={!nom.trim() || !mode}><Plus size={20} /> Noter</button>
      </form>
      {restants.length > 0 && <div className="c-rapides" role="group" aria-label="Produits courants">{restants.map(p => <button key={p} className="chip" disabled={!mode} onClick={() => mettre(p)}><Plus size={15} /> {p}</button>)}</div>}
      {erreur && <p className="red" role="alert">Pas de réseau. La liste se mettra à jour toute seule.</p>}
      {mode === 'appareil' && <p className="muted" style={{ marginBottom: 12 }}>La liste est gardée sur cet appareil. Envoyez-la au patron par message.</p>}
      <h3 className="r-titre">{aAcheter.length ? `À acheter (${aAcheter.length})` : 'Rien à acheter pour l’instant'}</h3>
      <ul className="r-liste">
        {aAcheter.map(c => (
          <li key={c.id}><span>{c.nom}{c.quantite && <small>{c.quantite}</small>}</span>
            <button className="icon-btn" aria-label={`Retirer ${c.nom}`} onClick={async () => { if (!await retirer(c.id)) toast.show('Pas de réseau, réessayez', 'err') }}><Trash2 size={20} /></button></li>
        ))}
      </ul>
      {toast.node}
    </Sheet>
  )
}

const CLE_VUES = 'patron-courses-vues'
const lireVues = (): number[] => { try { return JSON.parse(localStorage.getItem(CLE_VUES) || '[]') } catch { return [] } }

/** Patron : bloc en tête du tableau de bord. */
export function CoursesPatron() {
  const liste = useCourses()
  const { aAcheter, achetees, mode, ajouter, marquer } = liste
  const toast = useToast()
  const [vues, setVues] = useState<number[] | null>(null)
  const [permission, setPermission] = useState<NotificationPermission | null>(null)
  const [noter, setNoter] = useState(false)
  const connues = useRef<Set<number> | null>(null)
  useEffect(() => { setVues(lireVues()); setPermission(typeof Notification === 'undefined' ? null : Notification.permission) }, [])
  const nouvelles = vues && mode === 'partagee' ? aAcheter.filter(c => !vues.includes(c.id)) : []

  // Un produit noté pendant que l'écran est ouvert : son + notification
  const cle = aAcheter.map(c => c.id).join()
  useEffect(() => {
    if (mode !== 'partagee') return
    const avant = connues.current, plus = avant ? aAcheter.filter(c => !avant.has(c.id)) : []
    connues.current = new Set(aAcheter.map(c => c.id))
    if (plus.length) { sonBips(); notifier('Il manque en cuisine', plus.map(c => c.nom + (c.quantite ? ` (${c.quantite})` : '')).join(', ')) }
    try { (aAcheter.length ? navigator.setAppBadge?.(aAcheter.length) : navigator.clearAppBadge?.())?.catch(() => {}) } catch { /* non prévu */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seule la liste des numéros compte
  }, [cle, mode])

  const vu = () => { const ids = aAcheter.map(c => c.id); setVues(ids); try { localStorage.setItem(CLE_VUES, JSON.stringify(ids)) } catch { /* navigation privée */ } }
  const cocher = async (c: Course, a: boolean) => { if (!await marquer(c.id, a)) toast.show('Pas de réseau, réessayez', 'err') }
  if (!mode) return null
  return (
    <section className="tb-bloc" aria-label="Courses">
      <div className="c-tete">
        <h2>{aAcheter.length ? `${aAcheter.length} produit${aAcheter.length > 1 ? 's' : ''} à acheter` : 'Courses'}</h2>
        {permission === 'default' && mode === 'partagee' && <button className="btn btn-dark" onClick={async () => setPermission(await Notification.requestPermission())}><Bell size={18} /> M’avertir</button>}
        {aAcheter.length > 0 && <button className="btn btn-dark" onClick={() => envoyer(aAcheter)}><Send size={18} /> Partager</button>}
        <button className="btn btn-dark" onClick={() => setNoter(true)}><Plus size={18} /> Ajouter</button>
      </div>
      {mode === 'appareil' && <p>La liste commune avec la cuisine n’est pas encore ouverte. En attendant, la cuisine vous l’envoie par message.</p>}
      {mode === 'partagee' && !aAcheter.length && <p>Il ne manque rien. Dès que la cuisine note un produit, il s’affiche ici.</p>}
      {nouvelles.length > 0 && (
        <div className="c-nouveau" role="status"><ShoppingBasket size={22} /><span className="grow">La cuisine a noté : {nouvelles.map(c => c.nom).join(', ')}</span><button className="btn btn-encre" onClick={vu}>J’ai vu</button></div>
      )}
      {aAcheter.length > 0 && (
        <ul className="r-liste deux">
          {aAcheter.map(c => (
            <li key={c.id}><span>{c.nom}{c.quantite && <small>{c.quantite}</small>}</span><button className="btn btn-success" onClick={() => cocher(c, true)} aria-label={`${c.nom} acheté`}><Check size={18} /> Acheté</button></li>
          ))}
        </ul>
      )}
      {achetees.length > 0 && (
        <details className="c-faites"><summary>Déjà acheté ({achetees.length})</summary>
          <ul className="r-liste deux">{achetees.map(c => <li key={c.id} className="off"><span>{c.nom}{c.quantite && <small>{c.quantite}</small>}</span><button className="btn btn-dark" onClick={() => cocher(c, false)} aria-label={`Remettre ${c.nom} sur la liste`}><Undo2 size={18} /> Remettre</button></li>)}</ul>
        </details>
      )}
      {noter && <FeuilleCourses liste={{ ...liste, ajouter }} onClose={() => setNoter(false)} />}
      {toast.node}
    </section>
  )
}
