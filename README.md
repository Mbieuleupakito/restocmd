# RestoCMD — Le Bassamba

Application de commandes temps réel du restaurant **Le Bassamba** (41 bis rue Championnet, Paris 18e).
Next.js + Supabase, déployée sur Vercel à chaque `git push` sur `main`.

## Les écrans

| Adresse | Pour qui | Ce qu'on y fait |
|---|---|---|
| `/` | clients (public) | Site du restaurant : plats en 3D, carte, adresse |
| `/equipe` | l'équipe | Choisir son espace. C'est l'adresse à ouvrir sur les tablettes |
| `/accueil` | serveuse (tablette) | « À faire maintenant » (appels, plats prêts, boissons), plan de salle, prise de commande, ticket, « Donner au client », « Mes ventes » |
| `/tables` | patron, accueil | QR codes des tables, à imprimer et découper |
| `/cuisine` | cuisinière (écran fixe) | Voir les plats à préparer (jamais les boissons), « Je lance » puis « C'est prêt », total « Par plat », rappel des commandes envoyées |
| `/patron` (code) | le patron | En ce moment, puis jour, hier, 7 jours, 30 jours, mois ou date au choix : ventes comparées, heures, origines, ventes par serveuse, plats, boissons, tables, export |
| `/historique` | accueil | Mêmes chiffres, sans les actions |
| `/admin` (code) | gérant | Gérer le menu : ajouter, modifier, prix à deux tailles, rupture, doublons |
| `/commander` | clients (public) | Commander à distance (nom, téléphone, heure) et suivre la commande |
| `/commander?table=4` | clients à table | Page du QR code : commande directe en cuisine, suivi, appeler la serveuse, demander l'addition |

**Tablette donnée au client** : à l'accueil, ouvrir la table puis « Donner au client ». La tablette ne montre plus que la carte ; le cadenas et le code `CODES.tablette` (`lib/config.ts`) la rendent à la serveuse.

**QR codes** : l'adresse imprimée vient de `SITE_URL` (`lib/config.ts`). Changer d'adresse oblige à réimprimer. Les tables viennent de `TABLES_RAPIDES`.

Tout s'adapte au **portrait et au paysage** (tablette tournée, téléphone, PC).

## Que faire si… ?

- **La cuisine ne sonne pas** → au démarrage, toucher « Démarrer le service » (obligatoire : les navigateurs bloquent le son tant qu'on n'a pas touché l'écran). Le bouton « Tester le son » permet de vérifier.
- **L'alarme sonne trop longtemps** → toucher l'écran. Elle s'arrête toute seule au bout d'une minute.
- **La pastille en haut est orange « Synchro auto »** → le temps réel est coupé, l'app se met à jour toutes les 5 secondes. Rien à faire.
- **La pastille est rouge « Hors ligne »** → plus d'Internet : vérifier le Wi-Fi / le répéteur.
- **La cuisinière a appuyé « C'est prêt » par erreur** → bouton « Annuler » pendant 8 secondes.
- **Un plat est en rupture de stock** → en cuisine, bouton « Rupture de stock » en bas de l'écran (« Ruptures » à l'accueil et chez le patron). Le plat reste visible, grisé, et ne peut plus être commandé ni par le client ni par la serveuse. « Remettre en vente » le rend disponible.
- **Il manque des produits** → en cuisine, bouton « Liste des courses ». Le patron voit la liste en haut de son écran et coche ce qu'il achète. Application du patron fermée : « Envoyer au patron par message ».
- **La cuisine a oublié de valider** → à l'accueil, ouvrir la table puis « Déjà prête ».

## Développement

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # à lancer avant chaque push
```

Variables (Vercel) : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (repli sur les valeurs actuelles si absentes).

### Organisation du code

```
app/                site public (/) et commande en ligne (/commander)
app/(equipe)/       écrans de l'équipe (equipe, accueil, cuisine, patron, historique, admin)
proxy.ts            en-têtes de sécurité (CSP avec nonce), pages équipe non indexées
app/api/commande    commande en ligne : prix recalculés côté serveur
components/         Vitrine, Boutique, Suivi, Plat3D, Logo, GardeEquipe (connexion),
                    Composer (prise de commande), Serveuse (prénom, ventes), Tableau (chiffres), Ticket, Ruptures, ui (barre, feuilles, PIN…)
lib/config.ts       catégories, sources, codes, réglages d'alarme  ← une seule source de vérité
lib/3d/             scène three.js, aliments et recettes des plats
lib/plats.ts        quel plat du menu correspond à quel visuel 3D (public/plats)
lib/appels.ts       appels de la salle (serveuse, addition), sans écriture en base
lib/stats.ts        périodes et calculs du tableau de bord
lib/equipe.tsx      session et rôle de l'équipe
lib/prix.ts         variantes de prix (tailles / formats), totaux
lib/hooks.ts        temps réel robuste (reconnexion + synchro de secours), menu, anti-veille
lib/sons.ts         sons partagés (alarme, bips, « prêt »)
lib/ticket.ts       ticket 58 mm bilingue (document non fiscal)
supabase/migrations migrations SQL versionnées
```

### Liste des courses

Coller `supabase/migrations/20261230_courses.sql` dans Supabase > SQL Editor, puis Run (rejouable, aucune donnée touchée, avant ou après le verrouillage). Sans elle, la liste reste sur l'appareil de la cuisine. Retour arrière : `20261230_courses_retour.sql`.

### Photos des plats

`public/photos/` : vraies photos du restaurant (Uber Eats, Deliveroo). Pour en ajouter une : déposer `<cle>.webp` (720 × 585) et l'ajouter à `PHOTOS` dans `lib/plats.ts`. Les autres plats gardent l'illustration de `public/plats/`.

### Migration facultative

`supabase/migrations/20261201_variantes.sql` ajoute la colonne `menu.variantes` (formats à 2 ou 3 prix, ex. Petits vins 5 / 10 / 15 €).
L'application marche avec ou sans ; une fois appliquée, `/admin` affiche l'éditeur de formats.

### Verrouiller la base (à faire une fois)

Tant que cette étape n'est pas faite, l'application marche comme avant (codes), mais la base reste ouverte.

1. Supabase, Authentication, Users, *Add user* : créer trois comptes (patron, accueil, cuisine) en cochant *Auto Confirm User*.
2. Copier `supabase/migrations/20261226_securite.sql` et y remplacer `ADRESSE-DU-PATRON`, `ADRESSE-DE-ACCUEIL` et `ADRESSE-DE-CUISINE` par les trois adresses (ne pas les enregistrer dans GitHub, le dépôt est public).
3. Coller le tout dans SQL Editor et lancer. S'il manque un compte, rien n'est modifié.
4. Se connecter une fois sur chaque tablette depuis `/equipe`.

Retour arrière : `20261226_securite_retour.sql`. Tests : `supabase/tests/securite.test.mjs` (base locale PGlite, jamais la production).

## Reste à faire (voir le dossier de passation)

- **Sécurité** : appliquer `20261226_securite.sql` (voir ci-dessus).
- Colonnes dédiées pour les commandes en ligne (`client_nom`, `client_tel`, `heure_arrivee`) et numéro de ticket journalier.
- Purge automatique après 7 jours (RGPD) ; purger les commandes de test avant la mise en service.
- Questions à l'oncle : compléments inclus ou payants, TVA, SIRET, moyens de paiement, horaires.

⚠️ RestoCMD n'est pas une caisse certifiée : ses tickets ne remplacent pas le ticket de caisse légal.
