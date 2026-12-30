// Liste des courses : la cuisine note ce qui manque, le patron le voit et l'achète.
// Table « courses » (migration 20261230). Tant qu'elle n'existe pas, la liste reste sur l'appareil et s'envoie par message.
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

export type Course = { id: number; nom: string; quantite: string; achete: boolean; cree_le: string; achete_le: string | null }
export type ModeCourses = 'partagee' | 'appareil'
const CLE = 'bassamba-courses'
const JOUR = 86400_000
export const memeNom = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/s$/, '')
const tableAbsente = (e: { code?: string } | null) => e?.code === 'PGRST205' || e?.code === '42P01'
const lireLocal = (): Course[] => { try { return (JSON.parse(localStorage.getItem(CLE) || '[]') as Course[]).filter(c => c?.nom && (!c.achete || Date.now() - +new Date(c.achete_le ?? 0) < JOUR)) } catch { return [] } }
const ecrireLocal = (l: Course[]) => { try { localStorage.setItem(CLE, JSON.stringify(l)) } catch { /* navigation privée */ } }

// À acheter, plus ce qui a été acheté depuis 24 h
const lireBase = () => supabase.from('courses').select('id,nom,quantite,achete,cree_le,achete_le')
  .or(`achete.eq.false,achete_le.gte.${new Date(Date.now() - JOUR).toISOString()}`).order('cree_le', { ascending: true }).limit(300)

export function useCourses() {
  const [courses, setCourses] = useState<Course[]>([])
  const [mode, setMode] = useState<ModeCourses | null>(null)
  const [erreur, setErreur] = useState(false)
  const modeRef = useRef<ModeCourses | null>(null)
  const tour = useRef(0)

  const charger = useCallback(async () => {
    const moi = ++tour.current
    let { data, error } = await lireBase()
    if (moi !== tour.current) return
    if (tableAbsente(error)) { modeRef.current = 'appareil'; setMode('appareil'); setCourses(lireLocal()); setErreur(false); return }
    if (error) { setErreur(true); return }
    // Ce qui avait été noté sur l'appareil avant l'ouverture de la table rejoint la liste commune
    const locales = lireLocal().filter(c => !c.achete)
    if (locales.length) {
      const deja = new Set((data as Course[]).filter(c => !c.achete).map(c => memeNom(c.nom)))
      const plus = locales.filter(c => !deja.has(memeNom(c.nom))).map(c => ({ nom: c.nom, quantite: c.quantite }))
      ecrireLocal([]) // avant l'envoi : deux lectures en même temps ne doivent pas l'envoyer deux fois
      if (plus.length && (await supabase.from('courses').insert(plus)).error) ecrireLocal(locales)
      ;({ data, error } = await lireBase())
      if (moi !== tour.current) return
      if (error) { setErreur(true); return }
    }
    modeRef.current = 'partagee'; setMode('partagee'); setCourses(data as Course[]); setErreur(false)
  }, [])

  useEffect(() => {
    charger()
    const ch = supabase.channel(`courses-${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'courses' }, charger).subscribe()
    const t = setInterval(() => { if (!document.hidden) charger() }, 20_000)
    const reveil = () => { if (!document.hidden) charger() }
    document.addEventListener('visibilitychange', reveil)
    return () => { supabase.removeChannel(ch); clearInterval(t); document.removeEventListener('visibilitychange', reveil) }
  }, [charger])

  /** Renvoie faux si l'écriture n'est pas passée. */
  const ecrire = async (local: (l: Course[]) => Course[], base: () => PromiseLike<{ error: { code?: string } | null; data?: unknown }>) => {
    if (modeRef.current !== 'partagee') {
      if (modeRef.current === null) return false
      const l = local(lireLocal()); ecrireLocal(l); setCourses(l); return true
    }
    tour.current++ // une lecture déjà partie ne doit pas effacer ce geste
    setCourses(local)
    const { error, data } = await base()
    const ok = !error && !(Array.isArray(data) && !data.length)
    await charger()
    return ok
  }
  const ajouter = async (nom: string, quantite = '') => {
    const n = nom.replace(/\s+/g, ' ').trim().slice(0, 80), qte = quantite.trim().slice(0, 40)
    if (!n) return false
    const deja = courses.find(c => !c.achete && memeNom(c.nom) === memeNom(n))
    if (deja) return qte && qte !== deja.quantite ? ecrire(l => l.map(c => (c.id === deja.id ? { ...c, quantite: qte } : c)), () => supabase.from('courses').update({ quantite: qte }).eq('id', deja.id).select('id')) : true
    return ecrire(l => [...l, { id: -Date.now(), nom: n, quantite: qte, achete: false, cree_le: new Date().toISOString(), achete_le: null }], () => supabase.from('courses').insert({ nom: n, quantite: qte }))
  }
  const marquer = (id: number, achete: boolean) => {
    const v = { achete, achete_le: achete ? new Date().toISOString() : null }
    return ecrire(l => l.map(c => (c.id === id ? { ...c, ...v } : c)), () => supabase.from('courses').update(v).eq('id', id).select('id'))
  }
  const retirer = (id: number) => ecrire(l => l.filter(c => c.id !== id), () => supabase.from('courses').delete().eq('id', id).select('id'))

  return { courses, aAcheter: courses.filter(c => !c.achete), achetees: courses.filter(c => c.achete), mode, erreur, ajouter, marquer, retirer }
}

export const texteCourses = (l: Course[]) => `Courses pour Le Bassamba :\n${l.map(c => `- ${c.nom}${c.quantite ? ` (${c.quantite})` : ''}`).join('\n')}`

/** Notification du téléphone ou de l'ordinateur, tant que l'application est ouverte (même en arrière-plan). */
export async function notifier(titre: string, texte: string) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  try { await (await navigator.serviceWorker.ready).showNotification(titre, { body: texte, icon: '/icon-192.png', tag: 'courses', data: '/patron' }) } catch { /* non prévu par ce navigateur */ }
}
