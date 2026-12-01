// Sons partagés (Web Audio). Un seul AudioContext, débloqué par un geste utilisateur.
// Les navigateurs bloquent le son tant que l'écran n'a pas été touché : d'où l'écran « Démarrer le service ».

let ctx: AudioContext | null = null

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
  }
  return ctx
}

/** À appeler dans un clic/toucher. Renvoie true si le son est opérationnel. */
export async function debloquerSon(): Promise<boolean> {
  const c = getCtx()
  if (!c) return false
  try {
    if (c.state !== 'running') await c.resume()
    // Son quasi muet pour « amorcer » iOS
    const o = c.createOscillator(); const g = c.createGain()
    g.gain.value = 0.0001; o.connect(g); g.connect(c.destination)
    o.start(); o.stop(c.currentTime + 0.02)
  } catch { /* ignoré */ }
  return c.state === 'running'
}

export const sonActif = () => !!ctx && ctx.state === 'running'

function jouer(notes: number[], opts: { type: OscillatorType; pas: number; duree: number; volume: number }) {
  const c = getCtx()
  if (!c) return
  if (c.state !== 'running') c.resume().catch(() => {})
  const t0 = c.currentTime + 0.02
  notes.forEach((f, i) => {
    const o = c.createOscillator(); const g = c.createGain()
    o.type = opts.type; o.frequency.value = f
    o.connect(g); g.connect(c.destination)
    const t = t0 + i * opts.pas
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(opts.volume, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.duree)
    o.start(t); o.stop(t + opts.duree + 0.05)
  })
}

const vibrer = (p: number | number[]) => { try { navigator.vibrate?.(p) } catch { /* ignoré */ } }

/** Alarme forte (cuisine vide + nouvelle commande). */
export function sonAlarme() {
  jouer([880, 1100, 880, 1320, 880, 1100, 1320, 1760], { type: 'square', pas: 0.12, duree: 0.1, volume: 0.5 })
  vibrer([400, 100, 400, 100, 800])
}

/** 3 bips discrets (cuisine déjà occupée). */
export function sonBips() {
  jouer([880, 1100, 1320], { type: 'sine', pas: 0.14, duree: 0.12, volume: 0.8 })
  vibrer([150, 80, 150])
}

/** « Ding » trois notes : commande prête. */
export function sonPret() {
  jouer([1047, 1319, 1568], { type: 'sine', pas: 0.15, duree: 0.55, volume: 0.6 })
  vibrer([200, 100, 200])
}

/** Petit clic de confirmation. */
export function sonClic() {
  jouer([1400], { type: 'sine', pas: 0, duree: 0.06, volume: 0.15 })
}

export const arreterVibration = () => vibrer(0)
