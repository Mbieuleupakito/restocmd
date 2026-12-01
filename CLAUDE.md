@AGENTS.md

# RestoCMD — consignes projet

- Lire `README.md` (écrans, organisation du code, reste à faire).
- Interface 100 % en français, vocabulaire simple, grosses cibles tactiles, portrait ET paysage.
- Catégories / sources / codes / réglages : uniquement dans `lib/config.ts` (jamais recopiés dans une page).
- Les prix des commandes en ligne sont recalculés côté serveur (`app/api/commande/route.ts`) : ne jamais faire confiance aux prix du navigateur.
- La cuisine ne voit jamais de ligne `destination = 'accueil'` ni de commande sans plat.
- Changements de base : migration SQL versionnée dans `supabase/migrations/`, jamais de suppression de données sans accord.
- Vérifier `npm run build` et `npx eslint app lib components` avant chaque push.
