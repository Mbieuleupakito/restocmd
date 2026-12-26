'use client'
// Page d'accueil publique : on ouvre la marmite, puis on regarde dedans plat après plat.
import '@/app/site.css'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Logo } from './ui'
import { Marmite, type MarmiteRef } from './Marmite'
import { RESTAURANT } from '@/lib/menu'
import { euro, getVariantes, prixAffiche } from '@/lib/prix'
import type { MenuItem } from '@/lib/types'

const RECIT = [
  { cherche: 'Ndolé Royal', titre: 'Le ndolé', texte: 'Des feuilles amères mijotées avec des arachides pilées. Le plat national du Cameroun.' },
  { cherche: 'Sauce d\'arachide viande', titre: 'La sauce d’arachide', texte: 'Arachides moulues et viande fondante, dans une sauce épaisse qui nappe le riz.' },
  { cherche: 'Bongo Poisson', titre: 'Le bongo', texte: 'Une sauce noire aux épices grillées, autour d’un beau morceau de poisson.' },
  { cherche: 'Kondre Viande', titre: 'Le kondré', texte: 'Plantains et viande cuits ensemble, longtemps. Le plat des fêtes de l’Ouest.' },
]
const sansAccent = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const TEL = `tel:${RESTAURANT.tel.replace(/\s/g, '')}`
const CARTE_MAPS = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Le Bassamba, 41 bis rue Championnet, 75018 Paris')}`

export function Vitrine({ menu }: { menu: MenuItem[] }) {
  const marmite = useRef<MarmiteRef>(null)
  const recit = useRef<HTMLDivElement>(null)
  const [etape, setEtape] = useState(0)

  const plats = menu.filter(m => m.categorie === 'plats')
  const trouver = (nom: string) => menu.find(m => sansAccent(m.nom) === sansAccent(nom))

  // Le défilement pilote la caméra
  useEffect(() => {
    let prevu = 0
    const lire = () => {
      prevu = 0
      const r = recit.current
      if (!r) return
      const h = window.innerHeight, large = window.innerWidth / h > 1, carre = large && window.innerWidth / h < 1.5, tablette = !large && window.innerWidth >= 640
      const p = Math.min(RECIT.length, Math.max(0, -r.getBoundingClientRect().top / h))
      const v = Math.min(1, p / 0.8)
      const mix = (a: number, b: number) => a + (b - a) * v
      setEtape(-r.getBoundingClientRect().top > (RECIT.length + 0.92) * h ? 5 : Math.round(p))
      marmite.current?.regler({
        ouverture: 1, plongee: v, envol: 1 - v, feu: 0.15,
        plat: p < 0.35 ? -1 : Math.min(RECIT.length - 1, Math.max(0, Math.round(p) - 1)),
        dx: large ? (carre ? 0.235 : 0.225) : 0,
        dy: large ? mix(0.06, 0) : mix(tablette ? 0.22 : 0.2, -0.2),
        recul: large ? mix(carre ? 1.3 : 0.98, carre ? 1.08 : 0.92) : mix(tablette ? 1.16 : 1.0, 0.86),
      })
    }
    const surDefil = () => { if (!prevu) prevu = requestAnimationFrame(lire) }
    lire()
    window.addEventListener('scroll', surDefil, { passive: true })
    window.addEventListener('resize', surDefil)
    return () => { window.removeEventListener('scroll', surDefil); window.removeEventListener('resize', surDefil); cancelAnimationFrame(prevu) }
  }, [])

  return (
    <div className="site">
      <header className="s-nav" data-etape={etape}>
        <Link href="/" className="s-marque" aria-label="Le Bassamba, accueil"><Logo size={40} /><span>Le Bassamba</span></Link>
        <nav aria-label="Navigation principale">
          <a href="#carte" className="s-lien masque-petit">La carte</a>
          <a href="#adresse" className="s-lien masque-petit">Nous trouver</a>
          <Link href="/commander" className="s-btn s-btn-encre s-btn-petit">Commander</Link>
        </nav>
      </header>

      <main>
        <div className="s-recit" ref={recit} data-etape={etape}>
          <div className="s-scene">
            <Marmite ref={marmite} interactif />
          </div>

          <section className="s-panneau s-ouverture">
            <div className="s-colonne">
              <h1>La marmite est sur le feu.</h1>
              <p>Cuisine camerounaise mijotée au 41 bis rue Championnet, Paris 18e.</p>
              <div className="s-actions">
                <Link href="/commander" className="s-btn s-btn-jaune">Commander en ligne</Link>
                <a href="#carte" className="s-btn s-btn-contour">Voir la carte</a>
              </div>
            </div>
          </section>

          {RECIT.map(r => {
            const m = trouver(r.cherche)
            return (
              <section key={r.titre} className="s-panneau s-plat">
                <div className="s-colonne">
                  <h2>{r.titre}</h2>
                  <p>{r.texte}</p>
                  {m && (
                    <div className="s-actions">
                      <span className="s-prix">{prixAffiche(m)}</span>
                      <Link href={`/commander?plat=${m.id}`} className="s-btn s-btn-encre">Je le prends</Link>
                    </div>
                  )}
                </div>
              </section>
            )
          })}
        </div>

        <section id="carte" className="s-carte">
          <div className="s-large">
            <h2>La carte des plats</h2>
            {plats.length === 0 ? (
              <p className="s-carte-vide">La carte ne s’affiche pas pour le moment. Appelez-nous au <a href={TEL}>{RESTAURANT.tel}</a>.</p>
            ) : (
              <ul>
                {plats.map(m => {
                  const vs = getVariantes(m)
                  return (
                    <li key={m.id}>
                      <Link href={`/commander?plat=${m.id}`}>
                        <span className="nom">{m.nom}</span>
                        <span className="prix">{vs.length > 1 ? `dès ${euro(Math.min(...vs.map(v => v.prix)))}` : euro(vs[0].prix)}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
            <Link href="/commander" className="s-btn s-btn-rouge">Composer ma commande</Link>
          </div>
        </section>

        <section className="s-retrait">
          <div className="s-large">
            <h2>Prêt quand vous arrivez</h2>
            <p>Vous choisissez vos plats et votre heure. La cuisine lance la cuisson pour ce moment-là, et vous réglez sur place.</p>
          </div>
        </section>

        <section id="adresse" className="s-adresse">
          <div className="s-large">
            <h2>41 bis, rue Championnet</h2>
            <div className="s-infos">
              <p>75018 Paris<br />{RESTAURANT.metro}</p>
              <p><a href={TEL}>{RESTAURANT.tel}</a><br />{RESTAURANT.portable.split(' / ').map((t, i) => <span key={t}>{i > 0 && <br />}<a href={`tel:${t.replace(/\s/g, '')}`}>{t}</a></span>)}</p>
              <a className="s-btn s-btn-encre" href={CARTE_MAPS} target="_blank" rel="noopener noreferrer">Ouvrir l’itinéraire</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="s-pied">
        <div className="s-large">
          <span className="s-pied-nom">Le Bassamba</span>
          <Link href="/equipe">Espace équipe</Link>
        </div>
      </footer>
    </div>
  )
}
