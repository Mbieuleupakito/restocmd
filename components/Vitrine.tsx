'use client'
// Page d'accueil publique : les vrais plats du restaurant arrivent sur la table, l'un après l'autre.
import '@/app/site.css'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Logo, Monogramme } from './Logo'
import { RESTAURANT } from '@/lib/menu'
import { LIVRAISON } from '@/lib/config'
import { clePlat, imagePlat, sansAccent } from '@/lib/plats'
import { euro, getVariantes, prixAffiche } from '@/lib/prix'
import type { MenuItem } from '@/lib/types'

const RECIT = [
  { cherche: 'Ndolé Royal', cle: 'ndole-royal', ton: 'noir', titre: 'Le ndolé royal', texte: 'Feuilles de ndolé et arachides pilées, mijotées ensemble, puis des crevettes entières.' },
  { cherche: 'Okok Bobolo', cle: 'okok', ton: 'blanc', titre: 'L’okok bobolo', texte: 'Feuilles d’okok longuement cuisinées, servies avec le bobolo, notre bâton de manioc.' },
  { cherche: 'Eru', cle: 'eru', ton: 'jaune', titre: 'L’eru', texte: 'Un ragoût de feuilles d’eru et de viande. Il se mange avec le water fufu.' },
  { cherche: 'Bar / Capitaine', cle: 'bar', ton: 'noir', titre: 'Le poisson braisé', texte: 'Entier, braisé, couvert d’oignons frais, avec du bâton de manioc.' },
]
const PHOTOS = ['tilapia', ...RECIT.map(r => r.cle)]
const TONS = ['jaune', ...RECIT.map(r => r.ton)]
const TEL = `tel:${RESTAURANT.tel.replace(/\s/g, '')}`
const CARTE_MAPS = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Le Bassamba, 41 bis rue Championnet, 75018 Paris')}`

export function Vitrine({ menu }: { menu: MenuItem[] }) {
  const scene = useRef<HTMLDivElement>(null)
  const recit = useRef<HTMLDivElement>(null)
  const [etape, setEtape] = useState(0)

  const plats = menu.filter(m => m.categorie === 'plats')
  const trouver = (nom: string) => menu.find(m => sansAccent(m.nom) === sansAccent(nom))

  // Le défilement fait entrer une assiette et sortir la précédente
  useEffect(() => {
    let prevu = 0
    const lire = () => {
      prevu = 0
      const r = recit.current
      if (!r) return
      const h = window.innerHeight, haut = -r.getBoundingClientRect().top, p = Math.min(RECIT.length, Math.max(0, haut / h))
      setEtape(haut > (RECIT.length + 0.92) * h ? -1 : Math.round(p))
      ;[...(scene.current?.children ?? [])].forEach((x, i) => {
        const e = i - p, d = Math.sign(e) * Math.max(0, Math.abs(e) - 0.12) / 0.88 // l'assiette reste posée un instant
        const s = (x as HTMLElement).style
        s.setProperty('--d', d.toFixed(3)); s.opacity = String(Math.max(0, 1 - Math.abs(d) * 1.7)); s.visibility = Math.abs(d) > 0.6 ? 'hidden' : 'visible'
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
            <div className="s-scene" ref={scene}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {PHOTOS.map((cle, i) => <img key={cle} src={`/photos/grand-${cle}.webp`} alt="" fetchPriority={i ? 'low' : 'high'} style={i ? { opacity: 0 } : undefined} />)}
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
                      <span className="s-prix">{prixAffiche(m)}{getVariantes(m).length > 1 && ' €'}</span>
                      {m.disponible ? <Link href={`/commander?plat=${m.id}`} className="s-btn s-btn-principal">Je le prends</Link> : <span className="s-rupture">Rupture de stock</span>}
                    </div>
                  )}
                </div>
              </section>
            )
          })}
        </div>

        <div className="s-table">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/photos/table.webp" alt="Une table du Bassamba : poisson braisé et plantains, ndolé aux crevettes, okok, eru" width={2000} height={1125} loading="lazy" decoding="async" />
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
                  const contenu = (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {cle ? <img src={imagePlat(cle)} alt="" width={720} height={585} loading="lazy" decoding="async" /> : <Monogramme className="sans-photo" />}
                      <span className="nom">{m.nom}</span>
                      {m.disponible ? <span className="prix">{vs.length > 1 ? `dès ${euro(Math.min(...vs.map(v => v.prix)))}` : euro(vs[0].prix)}</span> : <span className="s-rupture">Rupture de stock</span>}
                    </>
                  )
                  return <li key={m.id}>{m.disponible ? <Link href={`/commander?plat=${m.id}`}>{contenu}</Link> : <div className="epuise">{contenu}</div>}</li>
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
