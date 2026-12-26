'use client'
// Page d'accueil publique : les vrais plats du restaurant arrivent sur la table, l'un après l'autre.
import '@/app/site.css'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Logo, Monogramme } from './Logo'
import { Plat3D, type PlatRef } from './Plat3D'
import { RESTAURANT } from '@/lib/menu'
import { LIVRAISON } from '@/lib/config'
import { clePlat, sansAccent } from '@/lib/plats'
import { euro, getVariantes, prixAffiche } from '@/lib/prix'
import type { MenuItem } from '@/lib/types'

const HERO = 'bar'
const RECIT = [
  { cherche: 'Ndolé Royal', cle: 'ndole-royal', ton: 'noir', titre: 'Le ndolé royal', texte: 'Feuilles de ndolé et arachides pilées, mijotées ensemble, puis des crevettes entières.' },
  { cherche: 'Taro Royal', cle: 'taro-royal', ton: 'blanc', titre: 'Le taro sauce jaune', texte: 'Taro pilé, sauce jaune au milieu, viandes et tripes tout autour. Il se mange avec les doigts.' },
  { cherche: 'Bongo Poisson', cle: 'bongo', ton: 'jaune', titre: 'Le bongo', texte: 'Une sauce noire aux épices grillées, avec de belles darnes de poisson.' },
  { cherche: 'Poulet DG 1/2 plat', cle: 'poulet-dg', ton: 'noir', titre: 'Le poulet DG', texte: 'Poulet sauté, plantains mûrs, carottes, haricots verts et poivrons.' },
]
const TONS = ['jaune', ...RECIT.map(r => r.ton)]
const TEL = `tel:${RESTAURANT.tel.replace(/\s/g, '')}`
const CARTE_MAPS = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Le Bassamba, 41 bis rue Championnet, 75018 Paris')}`

export function Vitrine({ menu }: { menu: MenuItem[] }) {
  const plat = useRef<PlatRef>(null)
  const recit = useRef<HTMLDivElement>(null)
  const [etape, setEtape] = useState(0)

  const plats = menu.filter(m => m.categorie === 'plats')
  const trouver = (nom: string) => menu.find(m => sansAccent(m.nom) === sansAccent(nom))

  // Le défilement choisit le plat et place la caméra
  useEffect(() => {
    let prevu = 0
    const lire = () => {
      prevu = 0
      const r = recit.current
      if (!r) return
      const h = window.innerHeight, l = window.innerWidth, large = l > h, carre = large && l / h < 1.5
      const trapu = Math.max(1, l / h / 0.58) // fenêtre haute mais presque carrée : assiette plus petite et plus basse
      const haut = -r.getBoundingClientRect().top, p = Math.min(RECIT.length, Math.max(0, haut / h)), n = Math.round(p), v = Math.min(1, p / 0.8)
      setEtape(haut > (RECIT.length + 0.92) * h ? -1 : n)
      plat.current?.regler({
        plat: n ? RECIT[n - 1].cle : HERO,
        dessus: 0.3 + v * 0.24,
        dx: large ? (carre ? 0.25 : 0.235) : 0,
        dy: large ? 0.02 : 0.2 + (trapu - 1) * 0.1 - v * 0.36,
        recul: large ? (carre ? 1.5 : n ? 1.06 : 1.2) : 0.86 * trapu,
        vapeur: n ? 0.75 : 0.45,
      })
    }
    const surDefil = () => { if (!prevu) prevu = requestAnimationFrame(lire) }
    lire()
    window.addEventListener('scroll', surDefil, { passive: true })
    window.addEventListener('resize', surDefil)
    return () => { window.removeEventListener('scroll', surDefil); window.removeEventListener('resize', surDefil); cancelAnimationFrame(prevu) }
  }, [])
  const ton = etape < 0 ? 'blanc' : TONS[etape]

  return (
    <div className="site">
      <header className="s-nav" data-ton={ton} data-pose={etape < 0 || undefined}>
        <Link href="/" className="s-marque" aria-label="Le Bassamba, accueil"><Logo size={46} /><span>Le Bassamba</span></Link>
        <nav aria-label="Navigation principale">
          <a href="#carte" className="s-lien masque-petit">La carte</a>
          <a href="#adresse" className="s-lien masque-petit">Nous trouver</a>
          <Link href="/commander" className="s-btn s-btn-principal s-btn-petit">Commander</Link>
        </nav>
      </header>

      <main>
        <div className="s-recit" ref={recit} data-ton={etape < 0 ? TONS[RECIT.length] : ton}>
          <div className="s-rail">
            <div className="s-scene">
              <Plat3D ref={plat} reglage={{ plat: HERO }} suivants={RECIT.map(r => r.cle).join()} />
            </div>
          </div>

          <section className="s-panneau s-ouverture" data-ton="jaune">
            <div className="s-colonne">
              <h1>Bienvenue <br />au Bassamba</h1>
              <p>Cuisine camerounaise au 41 bis rue Championnet, Paris 18e.</p>
              <div className="s-actions">
                <Link href="/commander" className="s-btn s-btn-principal">Commander</Link>
                <a href="#carte" className="s-btn s-btn-contour">Voir les plats</a>
              </div>
            </div>
          </section>

          {RECIT.map(r => {
            const m = trouver(r.cherche)
            return (
              <section key={r.titre} className="s-panneau s-plat" data-ton={r.ton}>
                <div className="s-colonne">
                  <h2>{r.titre}</h2>
                  <p>{r.texte}</p>
                  {m && (
                    <div className="s-actions">
                      <span className="s-prix">{prixAffiche(m)}</span>
                      <Link href={`/commander?plat=${m.id}`} className="s-btn s-btn-principal">Je le prends</Link>
                    </div>
                  )}
                </div>
              </section>
            )
          })}
        </div>

        <section id="carte" className="s-carte">
          <div className="s-large">
            <h2>Tous nos plats</h2>
            {plats.length === 0 ? (
              <p className="s-carte-vide">La carte ne s’affiche pas pour le moment. Appelez-nous au <a href={TEL}>{RESTAURANT.tel}</a>.</p>
            ) : (
              <ul>
                {plats.map(m => {
                  const vs = getVariantes(m), cle = clePlat(m)
                  return (
                    <li key={m.id}>
                      <Link href={`/commander?plat=${m.id}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {cle ? <img src={`/plats/${cle}.webp`} alt="" width={720} height={585} loading="lazy" decoding="async" /> : <Monogramme className="sans-photo" />}
                        <span className="nom">{m.nom}</span>
                        <span className="prix">{vs.length > 1 ? `dès ${euro(Math.min(...vs.map(v => v.prix)))}` : euro(vs[0].prix)}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
            <Link href="/commander" className="s-btn s-btn-encre">Composer ma commande</Link>
          </div>
        </section>

        <section className="s-facons">
          <div className="s-large">
            <h2>Où que vous soyez</h2>
            <dl>
              <div><dt>À table</dt><dd>Scannez le QR code posé sur votre table. Votre commande part en cuisine et vous suivez sa préparation.</dd></div>
              <div><dt>À emporter</dt><dd>Choisissez votre heure, la cuisine s’organise pour que ce soit prêt. <Link href="/commander">Commander à emporter</Link></dd></div>
              <div><dt>Chez vous</dt><dd>Pour être livré, retrouvez-nous sur <a href={LIVRAISON.url} target="_blank" rel="noopener noreferrer">{LIVRAISON.nom}</a>.</dd></div>
            </dl>
          </div>
        </section>

        <section id="adresse" className="s-adresse">
          <div className="s-large">
            <Monogramme className="s-mono" />
            <div>
              <h2>41 bis, rue Championnet</h2>
              <p>75018 Paris<br />{RESTAURANT.metro}</p>
              <p className="s-tels"><a href={TEL}>{RESTAURANT.tel}</a>{RESTAURANT.portable.split(' / ').map(t => <a key={t} href={`tel:${t.replace(/\s/g, '')}`}>{t}</a>)}</p>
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
