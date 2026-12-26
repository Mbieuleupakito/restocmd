# RestoCMD — Le Bassamba

Application de commandes temps réel du restaurant **Le Bassamba** (41 bis rue Championnet, Paris 18e).
Next.js + Supabase, déployée sur Vercel à chaque `git push` sur `main`.

## Les écrans

| Adresse | Pour qui | Ce qu'on y fait |
|---|---|---|
| `/` | clients (public) | Site du restaurant : marmite 3D, plats, carte, adresse |
| `/equipe` | l'équipe | Choisir son espace. C'est l'adresse à ouvrir sur les tablettes |
| `/accueil` | serveuse (tablette) | Prendre une commande en 3 touches, voir ce qui est prêt, servir, imprimer le ticket, déclarer un plat épuisé |
| `/cuisine` | cuisinière (écran fixe) | Voir les plats à préparer (jamais les boissons), « Je lance » puis « C'est prêt » |
| `/patron` (code) | le patron | En direct, journée (ventes heure par heure, « combien entre 12h et 15h »), semaine comparée à la précédente, plats les plus vendus |
| `/historique` | accueil | Mêmes chiffres, sans les actions |
| `/admin` (code) | gérant | Gérer le menu : ajouter, modifier, prix à deux tailles, épuisé, doublons |
| `/commander` | clients (public) | Commander en ligne, choisir l'heure d'arrivée, suivre l'état de la commande |

Tout s'adapte au **portrait et au paysage** (tablette tournée, téléphone, PC).

## Que faire si… ?

- **La cuisine ne sonne pas** → au démarrage, toucher « Démarrer le service » (obligatoire : les navigateurs bloquent le son tant qu'on n'a pas touché l'écran). Le bouton « Tester le son » permet de vérifier.
- **L'alarme sonne trop longtemps** → toucher l'écran. Elle s'arrête toute seule au bout d'une minute.
- **La pastille en haut est orange « Synchro auto »** → le temps réel est coupé, l'app se met à jour toutes les 5 secondes. Rien à faire.
- **La pastille est rouge « Hors ligne »** → plus d'Internet : vérifier le Wi-Fi / le répéteur.
- **La cuisinière a appuyé « C'est prêt » par erreur** → bouton « Annuler » pendant 8 secondes.
- **Un plat est épuisé** → bouton « Ruptures » (accueil, cuisine ou patron) : il disparaît de la prise de commande et du site client.
- **La cuisine a oublié de valider** → à l'accueil, « Marquer prête ».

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
components/         Vitrine, Boutique, Suivi, Marmite (3D), GardeEquipe (connexion),
                    Composer (prise de commande), Tableau (stats), Ticket, Ruptures, ui (barre, feuilles, PIN…)
lib/config.ts       catégories, sources, codes, réglages d'alarme  ← une seule source de vérité
lib/3d/             scène three.js : marmite et ingrédients, qualité adaptée à l'appareil
lib/equipe.tsx      session et rôle de l'équipe
lib/prix.ts         variantes de prix (tailles / formats), totaux
lib/hooks.ts        temps réel robuste (reconnexion + synchro de secours), menu, anti-veille
lib/sons.ts         sons partagés (alarme, bips, « prêt »)
lib/ticket.ts       ticket 58 mm bilingue (document non fiscal)
supabase/migrations migrations SQL versionnées
```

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
