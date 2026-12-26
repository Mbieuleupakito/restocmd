@AGENTS.md

# RestoCMD — consignes projet

- Lire `README.md` (écrans, organisation du code, reste à faire).
- Interface 100 % en français, vocabulaire simple, grosses cibles tactiles, portrait ET paysage.
- Catégories / sources / codes / réglages : uniquement dans `lib/config.ts` (jamais recopiés dans une page).
- Les prix des commandes en ligne sont recalculés côté serveur (`app/api/commande/route.ts`) : ne jamais faire confiance aux prix du navigateur.
- La cuisine ne voit jamais de ligne `destination = 'accueil'` ni de commande sans plat.
- Changements de base : migration SQL versionnée dans `supabase/migrations/`, jamais de suppression de données sans accord.
- Vérifier `npm run build` et `npx eslint app lib components proxy.ts` avant chaque push.
- Site public : `/` et `/commander`. Le client à table passe par `/commander?table=…` (QR code). Équipe : `app/(equipe)/`, entrée `/equipe`, sans 3D (rapidité en service).
- Deux modes de base : ancien (codes) et verrouillé (comptes + RLS), détectés par la fonction SQL `securite_active`. Garder les deux tant que la migration n'est pas appliquée.
- Dépôt public : jamais de mot de passe, de clé `service_role` ni d'adresse e-mail dans le code.
- Pas d'émojis dans l'interface : icônes lucide ou `components/icones.tsx`.
