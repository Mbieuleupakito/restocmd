'use client'
// Hooks partagés : temps réel robuste, menu, horloge, anti-veille.
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import type { Commande, Ligne, MenuItem } from './types'

export type EtatConnexion = 'connexion' | 'en_ligne' | 'secours' | 'hors_ligne'

const COLS = 'id,source,table_ref,statut,montant_total,heure_creation,heure_modif,notes'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Requete = (q: any) => PromiseLike<{ data: unknown; error: unknown }>

/**
 * Charge des commandes + leurs lignes et reste synchronisé :
 * - abonnement Realtime (commandes + lignes_commande), rechargement groupé (anti-rafale)
 * - repli par sondage : 15 s si le temps réel marche, 5 s sinon ; immédiat au retour du réseau / de l'onglet
 * - indicateur de connexion
 */
export function useCommandes(opts: {
  canal: string
  filtre: Requete
  destination?: 'cuisine'
  actif?: boolean
  onCharge?: (cmds: Commande[]) => void
}) {
  const { canal, destination, actif = true } = opts
  const [commandes, setCommandes] = useState<Commande[]>([])
  const [restOk, setRestOk] = useState<boolean | null>(null)
  const [rtOk, setRtOk] = useState(false)
  const rtRef = useRef(false)
  const dernier = useRef(0)
  const [premierChargement, setPremierChargement] = useState(true)
  const filtreRef = useRef(opts.filtre)
  const onChargeRef = useRef(opts.onCharge)
  useEffect(() => { filtreRef.current = opts.filtre; onChargeRef.current = opts.onCharge })
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const enCours = useRef(false)
  const aRefaire = useRef(false)

  // eslint-disable-next-line react-hooks/preserve-manual-memoization -- rappel récursif volontaire
  const charger = useCallback(async () => {
    if (enCours.current) { aRefaire.current = true; return }
    enCours.current = true
    try {
      const { data, error } = await filtreRef.current(supabase.from('commandes').select(COLS))
      if (error) throw error
      const cmds = (data as Omit<Commande, 'lignes'>[]) || []
      const ids = cmds.map(c => c.id)
      const map: Record<number, Ligne[]> = {}
      if (ids.length) {
        let q = supabase.from('lignes_commande').select('*').in('commande_id', ids).order('id')
        if (destination) q = q.eq('destination', destination)
        const { data: lignes, error: e2 } = await q
        if (e2) throw e2
        ;(lignes as Ligne[] | null)?.forEach(l => {
          // Jamais de ligne vide affichée
          if (!l.nom_plat || !String(l.nom_plat).trim()) return
          ;(map[l.commande_id!] ||= []).push(l)
        })
      }
      const res = cmds.map(c => ({ ...c, montant_total: Number(c.montant_total) || 0, lignes: map[c.id] || [] }))
      setCommandes(res)
      onChargeRef.current?.(res)
      dernier.current = Date.now()
      setRestOk(true)
    } catch {
      setRestOk(false)
    } finally {
      enCours.current = false
      setPremierChargement(false)
      if (aRefaire.current) { aRefaire.current = false; charger() }
    }
  }, [destination])

  const planifier = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(charger, 250)
  }, [charger])

  useEffect(() => {
    if (!actif) return
    charger()
    const ch = supabase
      .channel(`${canal}-${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'commandes' }, planifier)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lignes_commande' }, planifier)
      .subscribe(status => {
        const ok = status === 'SUBSCRIBED'
        rtRef.current = ok; setRtOk(ok)
        if (ok) planifier() // rattrapage de ce qui a pu être manqué pendant la coupure
      })
    const poll = setInterval(() => {
      if (!rtRef.current || Date.now() - dernier.current > 15_000) charger()
    }, 5_000)
    const reveil = () => { if (document.visibilityState === 'visible') charger() }
    const enLigne = () => charger()
    const horsLigne = () => setRestOk(false)
    document.addEventListener('visibilitychange', reveil)
    window.addEventListener('online', enLigne)
    window.addEventListener('offline', horsLigne)
    return () => {
      supabase.removeChannel(ch)
      clearInterval(poll)
      if (timer.current) clearTimeout(timer.current)
      document.removeEventListener('visibilitychange', reveil)
      window.removeEventListener('online', enLigne)
      window.removeEventListener('offline', horsLigne)
    }
  }, [canal, actif, charger, planifier])

  const etat: EtatConnexion = restOk === false ? 'hors_ligne' : restOk === null ? 'connexion' : rtOk ? 'en_ligne' : 'secours'
  return { commandes, setCommandes, etat, recharger: charger, premierChargement }
}

/** Toute la carte, ruptures comprises (`disponible` à faux) : à griser, jamais à vendre. */
export function useMenu() {
  const [menu, setMenu] = useState<MenuItem[]>([])
  const [charge, setCharge] = useState(false)
  const charger = useCallback(async () => {
    const { data } = await supabase.from('menu').select('*').order('nom')
    if (data) {
      setMenu((data as MenuItem[]).map(m => ({ ...m, prix_entier: Number(m.prix_entier), prix_demi: m.prix_demi == null ? null : Number(m.prix_demi) })))
    }
    setCharge(true)
  }, [])
  useEffect(() => {
    charger()
    const ch = supabase
      .channel(`menu-${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu' }, () => charger())
      .subscribe()
    // Secours : une rupture doit se voir partout même sans temps réel
    const t = setInterval(() => { if (!document.hidden) charger() }, 20_000)
    const reveil = () => { if (!document.hidden) charger() }
    document.addEventListener('visibilitychange', reveil)
    return () => { supabase.removeChannel(ch); clearInterval(t); document.removeEventListener('visibilitychange', reveil) }
  }, [charger])
  return { menu, setMenu, recharger: charger, charge }
}

/** Heure courante, rafraîchie à intervalle régulier. */
export function useMaintenant(intervalle = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalle)
    return () => clearInterval(t)
  }, [intervalle])
  return now
}

/** Empêche la mise en veille de l'écran (tablettes). */
export function useAntiVeille(actif: boolean) {
  useEffect(() => {
    if (!actif || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    const demander = async () => {
      try { lock = await navigator.wakeLock.request('screen') } catch { /* refusé */ }
    }
    demander()
    const reveil = () => { if (document.visibilityState === 'visible') demander() }
    document.addEventListener('visibilitychange', reveil)
    return () => {
      document.removeEventListener('visibilitychange', reveil)
      lock?.release().catch(() => {})
    }
  }, [actif])
}

/** Plats les plus vendus sur 14 jours (pour les favoris de l'accueil). */
export function usePopulaires(n = 12) {
  const [ids, setIds] = useState<number[]>([])
  useEffect(() => {
    const depuis = new Date(Date.now() - 14 * 86400000).toISOString()
    supabase
      .from('commandes').select('id').gte('heure_creation', depuis).limit(1000)
      .then(async ({ data }) => {
        const cids = (data || []).map((c: { id: number }) => c.id)
        if (!cids.length) return
        const { data: lignes } = await supabase.from('lignes_commande').select('plat_id,quantite').in('commande_id', cids.slice(0, 900))
        const compte: Record<number, number> = {}
        ;(lignes || []).forEach((l: { plat_id: number | null; quantite: number }) => {
          if (l.plat_id) compte[l.plat_id] = (compte[l.plat_id] || 0) + (l.quantite || 1)
        })
        setIds(Object.entries(compte).sort((a, b) => b[1] - a[1]).slice(0, n).map(([id]) => Number(id)))
      })
  }, [n])
  return ids
}

