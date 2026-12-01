-- =====================================================================
-- Migration 2026-12-01 — Formats / tailles de prix (« variantes »)
-- FACULTATIVE : l'application fonctionne sans. Une fois appliquée,
-- la page /admin affiche un éditeur « Formats / tailles » et la prise
-- de commande utilise ces libellés (25 cl, Grand, Demi-plat…).
--
-- À coller dans Supabase > SQL Editor. Sans effet destructeur.
-- Retour arrière : ALTER TABLE menu DROP COLUMN variantes;
-- =====================================================================

ALTER TABLE menu ADD COLUMN IF NOT EXISTS variantes jsonb;

COMMENT ON COLUMN menu.variantes IS
  'Liste [{"libelle":"Petit","prix":5}, ...]. Si NULL : prix_demi / prix_entier sont utilisés.';

-- Valeurs issues de la carte (dossier RestoCMD §6). À ajuster depuis /admin si besoin.
UPDATE menu SET variantes = '[{"libelle":"Demi-plat","prix":7},{"libelle":"Plat entier","prix":13}]'
  WHERE nom ILIKE 'porc tap%' AND nom NOT ILIKE '%aloco%';
UPDATE menu SET variantes = '[{"libelle":"Demi-plat","prix":7},{"libelle":"Plat entier","prix":13}]'
  WHERE nom ILIKE 'ailes de poulet%';
UPDATE menu SET variantes = '[{"libelle":"Normal","prix":15},{"libelle":"Grand","prix":20}]' WHERE nom ILIKE 'tilapia%';
UPDATE menu SET variantes = '[{"libelle":"Normal","prix":25},{"libelle":"Grand","prix":30}]' WHERE nom ILIKE 'bar%capitaine%';
UPDATE menu SET variantes = '[{"libelle":"Normal","prix":50},{"libelle":"Grand","prix":60}]' WHERE nom ILIKE 'sole%';
UPDATE menu SET variantes = '[{"libelle":"Normal","prix":20},{"libelle":"Grand","prix":25}]' WHERE nom ILIKE 'atie%ke%poisson%';
UPDATE menu SET variantes = '[{"libelle":"Petit","prix":5},{"libelle":"Moyen","prix":10},{"libelle":"Grand","prix":15}]' WHERE nom ILIKE 'petit%vin%';
UPDATE menu SET variantes = '[{"libelle":"Petit","prix":3},{"libelle":"Grand","prix":5}]' WHERE nom ILIKE 'coca%';
UPDATE menu SET variantes = '[{"libelle":"Petite","prix":2},{"libelle":"Grande","prix":3}]' WHERE nom ILIKE 'eau%';
UPDATE menu SET variantes = '[{"libelle":"Simple","prix":5},{"libelle":"Double","prix":7.5}]' WHERE nom ILIKE 'conso%';

-- Index utiles aux écrans (idempotents)
CREATE INDEX IF NOT EXISTS idx_commandes_statut ON commandes(statut);
CREATE INDEX IF NOT EXISTS idx_commandes_date   ON commandes(heure_creation);
CREATE INDEX IF NOT EXISTS idx_lignes_cmd       ON lignes_commande(commande_id);
