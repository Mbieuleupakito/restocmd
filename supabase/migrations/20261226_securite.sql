-- =====================================================================
-- Migration 2026-12-26 : VERROUILLAGE DE LA BASE
-- Sans elle, toute personne qui connaît l'adresse du site peut lire et
-- modifier les commandes (noms et téléphones des clients compris).
--
-- AVANT : Supabase > Authentication > Users > Add user > Create new user
--         Créer 3 comptes (patron, accueil, cuisine), « Auto Confirm User » coché.
-- PUIS  : remplacer les 3 adresses ci-dessous, coller tout ce fichier dans
--         Supabase > SQL Editor, Run.
-- Si un compte manque, tout est annulé : le restaurant n'est jamais bloqué.
-- Aucune donnée supprimée. Retour arrière : 20261226_securite_retour.sql
-- =====================================================================
begin;

create table if not exists public.equipe (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role    text not null check (role in ('patron','accueil','cuisine'))
);
alter table public.equipe enable row level security;

-- >>>>>>>>>>>>>>>  LES 3 ADRESSES À REMPLACER  <<<<<<<<<<<<<<<
insert into public.equipe (user_id, role)
select u.id, v.role from (values
  ('ADRESSE-DU-PATRON',  'patron'),
  ('ADRESSE-DE-ACCUEIL', 'accueil'),
  ('ADRESSE-DE-CUISINE', 'cuisine')
) as v(email, role) join auth.users u on lower(u.email) = lower(trim(v.email))
on conflict (user_id) do update set role = excluded.role;
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>><<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

do $$ begin
  if (select count(distinct role) from public.equipe) < 3 then
    raise exception 'Il manque un compte. Créez les 3 comptes puis vérifiez les 3 adresses en haut du fichier. Rien n''a été modifié.';
  end if;
end $$;

-- ---------- Rôle de la personne connectée ----------
create or replace function public.role_resto() returns text
language sql stable security definer set search_path = '' as
$$ select role from public.equipe where user_id = (select auth.uid()) $$;
revoke all on function public.role_resto() from public, anon;
grant execute on function public.role_resto() to authenticated;

-- L'application demande si la base est verrouillée
create or replace function public.securite_active() returns boolean
language sql immutable set search_path = '' as $$ select true $$;
grant execute on function public.securite_active() to anon, authenticated;

-- ---------- Colonnes et contraintes ----------
alter table public.commandes add column if not exists jeton_suivi uuid not null default gen_random_uuid();
create unique index if not exists idx_commandes_jeton on public.commandes(jeton_suivi);
alter table public.commandes drop constraint if exists commandes_source_check;
alter table public.commandes add constraint commandes_source_check
  check (source in ('Présentiel','À emporter','Deliveroo','Uber Eats','En ligne')) not valid;
alter table public.lignes_commande alter column plat_id drop not null;

-- ---------- Tout fermer, puis rouvrir au strict nécessaire ----------
do $$
declare t text; p record;
begin
  foreach t in array array['commandes','lignes_commande','menu','historique_journalier','menu_custom','equipe','courses'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    if t in ('historique_journalier','menu_custom') then
      execute format('grant select, insert, update, delete on public.%I to authenticated', t);
      execute format('create policy "patron" on public.%I for all to authenticated using ((select public.role_resto()) = ''patron'') with check ((select public.role_resto()) = ''patron'')', t);
    end if;
    -- Liste des courses (migration 20261230) : réservée à l'équipe
    if t = 'courses' then
      execute 'grant select, insert, update, delete on public.courses to authenticated';
      execute 'create policy "equipe" on public.courses for all to authenticated using ((select public.role_resto()) is not null) with check ((select public.role_resto()) is not null)';
    end if;
  end loop;
end $$;

grant select on public.equipe to authenticated;
create policy "sa propre fiche" on public.equipe for select to authenticated using (user_id = (select auth.uid()));

-- Menu : public en lecture ; prix réservés au patron, ruptures ouvertes à l'équipe
grant select on public.menu to anon, authenticated;
grant insert, update, delete on public.menu to authenticated;
create policy "lecture publique" on public.menu for select to anon, authenticated using (true);
create policy "ajout patron" on public.menu for insert to authenticated with check ((select public.role_resto()) = 'patron');
create policy "suppression patron" on public.menu for delete to authenticated using ((select public.role_resto()) = 'patron');
create policy "mise à jour équipe" on public.menu for update to authenticated using ((select public.role_resto()) is not null) with check ((select public.role_resto()) is not null);

create or replace function public.garde_menu() returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon','authenticated') and public.role_resto() is distinct from 'patron'
     and (to_jsonb(new) - 'disponible') is distinct from (to_jsonb(old) - 'disponible') then
    raise exception 'Seul le patron peut modifier la carte et les prix.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists garde_menu on public.menu;
create trigger garde_menu before update on public.menu for each row execute function public.garde_menu();

-- Commandes
grant select, insert, update, delete on public.commandes to authenticated;
create policy "lecture équipe" on public.commandes for select to authenticated using ((select public.role_resto()) is not null);
create policy "création salle" on public.commandes for insert to authenticated with check ((select public.role_resto()) in ('accueil','patron'));
create policy "mise à jour équipe" on public.commandes for update to authenticated using ((select public.role_resto()) is not null) with check ((select public.role_resto()) is not null);
create policy "suppression salle" on public.commandes for delete to authenticated using ((select public.role_resto()) in ('accueil','patron'));

create or replace function public.garde_commandes() returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon','authenticated') and public.role_resto() = 'cuisine'
     and (to_jsonb(new) - 'statut' - 'heure_modif') is distinct from (to_jsonb(old) - 'statut' - 'heure_modif') then
    raise exception 'La cuisine change seulement l''état des commandes.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists garde_commandes on public.commandes;
create trigger garde_commandes before update on public.commandes for each row execute function public.garde_commandes();

-- Lignes : la cuisine ne reçoit jamais les boissons, même en contournant l'écran
grant select, insert, update, delete on public.lignes_commande to authenticated;
create policy "lecture équipe" on public.lignes_commande for select to authenticated
  using ((select public.role_resto()) in ('accueil','patron') or ((select public.role_resto()) = 'cuisine' and destination = 'cuisine'));
create policy "écriture salle" on public.lignes_commande for insert to authenticated with check ((select public.role_resto()) in ('accueil','patron'));
create policy "mise à jour salle" on public.lignes_commande for update to authenticated using ((select public.role_resto()) in ('accueil','patron')) with check ((select public.role_resto()) in ('accueil','patron'));
create policy "suppression salle" on public.lignes_commande for delete to authenticated using ((select public.role_resto()) in ('accueil','patron'));

do $$ declare s text; begin
  foreach s in array array['commandes','lignes_commande','menu'] loop
    if pg_get_serial_sequence('public.' || s, 'id') is not null then
      execute format('grant usage, select on sequence %s to authenticated', pg_get_serial_sequence('public.' || s, 'id'));
    end if;
  end loop;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'commandes' and column_name = 'numero')
     and pg_get_serial_sequence('public.commandes', 'numero') is not null then
    execute format('grant usage, select on sequence %s to authenticated', pg_get_serial_sequence('public.commandes', 'numero'));
  end if;
end $$;

-- ---------- Commande en ligne : seul chemin ouvert au public ----------
-- Les prix viennent TOUJOURS du menu en base. Règles identiques à lib/prix.ts (getVariantes)
-- et suppléments identiques à COMPLEMENTS dans lib/menu.js : à modifier ensemble.
create or replace function public.commander_en_ligne(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_nom   text := left(btrim(regexp_replace(translate(coalesce(p->>'nom',''),  '<>—', '  -'), '\s+', ' ', 'g')), 60);
  v_tel   text := left(btrim(coalesce(p->>'tel','')), 20);
  v_heure text := coalesce(p->>'heure','');
  v_type  text := case when p->>'type' = 'à emporter' then 'à emporter' else 'sur place' end;
  v_note  text := left(btrim(regexp_replace(translate(coalesce(p->>'note',''), '<>', '  '), '\s+', ' ', 'g')), 200);
  -- Commande depuis le QR code d'une table : pas de téléphone ni d'heure, la commande part tout de suite
  v_qr    boolean := p ? 'table';
  v_table text := btrim(coalesce(p->>'table',''));
  v_chiffres text := regexp_replace(v_tel, '\D', '', 'g');
  v_items jsonb := p->'items';
  it jsonb; m jsonb; vs jsonb; v jsonb; q int; cid int; cnom text; supp numeric; pu numeric; total numeric := 0;
  lignes jsonb := '[]'; v_id bigint; v_jeton uuid; demi numeric; entier numeric; cat text;
begin
  if v_qr then
    if v_table !~ '^[[:alnum:] ]{1,20}$' then return jsonb_build_object('ok', false, 'message', 'Table inconnue.'); end if;
  elsif length(v_nom) < 2 then return jsonb_build_object('ok', false, 'message', 'Merci d’indiquer votre nom.');
  elsif v_tel !~ '^\+?\d[\d .-]{7,17}\d$' then return jsonb_build_object('ok', false, 'message', 'Numéro de téléphone invalide.');
  elsif v_heure !~ '^([01]\d|2[0-3]):[0-5]\d$' then return jsonb_build_object('ok', false, 'message', 'Heure d’arrivée invalide.'); end if;
  if v_items is null or jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) not between 1 and 40 then
    return jsonb_build_object('ok', false, 'message', 'Panier vide.');
  end if;

  -- Une seule création à la fois : les plafonds ci-dessous ne peuvent pas être contournés en parallèle
  perform pg_advisory_xact_lock(718018);
  if v_qr and ((select count(*) from public.commandes where source = 'En ligne' and table_ref = v_table and heure_creation > now() - interval '15 minutes') >= 6
     or (select count(*) from public.commandes where source = 'En ligne' and table_ref !~ '—' and heure_creation > now() - interval '15 minutes') >= 40) then
    return jsonb_build_object('ok', false, 'message', 'Trop de commandes en peu de temps. Faites signe à la serveuse.', 'code', 429);
  end if;
  if not v_qr and ((select count(*) from public.commandes where source = 'En ligne' and heure_creation > now() - interval '15 minutes'
        and right(regexp_replace(table_ref, '^.*\(|\D', '', 'g'), 9) = right(v_chiffres, 9)) >= 3
     or (select count(*) from public.commandes where source = 'En ligne' and table_ref ~ '—' and heure_creation > now() - interval '15 minutes') >= 25) then
    return jsonb_build_object('ok', false, 'message', 'Trop de commandes en peu de temps. Merci d’appeler le restaurant.', 'code', 429);
  end if;

  for it in select * from jsonb_array_elements(v_items) loop
    if coalesce(it->>'plat_id','') !~ '^\d{1,9}$' or coalesce(it->>'quantite','') !~ '^\d{1,2}$' then
      return jsonb_build_object('ok', false, 'message', 'Commande invalide.');
    end if;
    q := (it->>'quantite')::int;
    if q not between 1 and 20 then return jsonb_build_object('ok', false, 'message', 'Quantité invalide.'); end if;
    select to_jsonb(x) into m from public.menu x where x.id = (it->>'plat_id')::int and x.disponible;
    if m is null then return jsonb_build_object('ok', false, 'message', 'Un article vient de passer en rupture de stock. Retirez-le de votre commande.', 'code', 409); end if;

    cat := m->>'categorie'; entier := (m->>'prix_entier')::numeric; demi := (m->>'prix_demi')::numeric;
    if jsonb_typeof(m->'variantes') = 'array' and jsonb_array_length(m->'variantes') > 0 then vs := m->'variantes';
    elsif coalesce((m->>'a_demi_plat')::boolean, false) and demi > 0 and demi <> entier then
      vs := jsonb_build_array(
        jsonb_build_object('libelle', case when cat in ('bieres','vins','sodas','champagnes','whiskys','formules') then 'Petit' when m->>'nom' ~* 'porc|aile' then 'Demi-plat' else 'Normal' end, 'prix', demi),
        jsonb_build_object('libelle', case when cat not in ('bieres','vins','sodas','champagnes','whiskys','formules') and m->>'nom' ~* 'porc|aile' then 'Plat entier' else 'Grand' end, 'prix', entier));
    else vs := jsonb_build_array(jsonb_build_object('libelle', '', 'prix', entier)); end if;
    select e into v from jsonb_array_elements(vs) e where e->>'libelle' = coalesce(it->>'variante','') limit 1;
    if v is null then v := vs->(jsonb_array_length(vs) - 1); end if;

    cid := null; cnom := null; supp := 0;
    if coalesce((m->>'complement')::boolean, false) and coalesce(it->>'complement_id','') ~ '^\d{1,3}$' then
      select c.id, c.nom, c.supp into cid, cnom, supp from (values
        (1, 'Riz', 0::numeric),
        (2, 'Aloco', 0::numeric),
        (3, 'Bobolo', 0::numeric),
        (4, 'Plantain tapé', 0::numeric),
        (5, 'Ignane', 0::numeric),
        (6, 'Tapioca', 0::numeric),
        (7, 'Water fufu', 0::numeric),
        (8, 'Attiéké', 0::numeric),
        (9, 'Frites', 0::numeric),
        (10, 'Complément simple (+3€)', 3::numeric),
        (11, 'Complément maxi (+5€)', 5::numeric)
      ) as c(id, nom, supp) where c.id = (it->>'complement_id')::int;
      supp := coalesce(supp, 0);
    end if;

    pu := round((v->>'prix')::numeric + supp, 2);
    if pu is null or pu <= 0 then return jsonb_build_object('ok', false, 'message', 'Un article n’est plus disponible.', 'code', 409); end if;
    total := total + pu * q;
    lignes := lignes || jsonb_build_object(
      'plat_id', (m->>'id')::int,
      'nom_plat', (m->>'nom') || case when v->>'libelle' <> '' then ' (' || lower(v->>'libelle') || ')' else '' end,
      'complement_id', cid, 'complement_nom', cnom, 'quantite', q, 'prix_unitaire', pu,
      'remarque', left(btrim(translate(coalesce(it->>'remarque',''), '<>', '  ')), 120), 'sous_total', round(pu * q, 2),
      'destination', coalesce(nullif(m->>'destination',''), case when cat = 'plats' then 'cuisine' else 'accueil' end));
  end loop;

  insert into public.commandes (source, table_ref, statut, montant_total, notes)
  values ('En ligne', case when v_qr then v_table else v_type || ' — ' || v_heure || ' — ' || v_nom || ' (' || v_tel || ')' end, 'nouvelle', total,
          case when v_qr then 'QR code, ' || case when v_table ~ '^\d+$' then 'Table ' else '' end || v_table || case when v_nom <> '' then ' · ' || v_nom else '' end
          else 'Commande en ligne · Arrivée prévue : ' || v_heure || ' · ' || v_type end || case when v_note <> '' then ' · ' || v_note else '' end)
  returning id, jeton_suivi into v_id, v_jeton;

  insert into public.lignes_commande (commande_id, plat_id, nom_plat, complement_id, complement_nom, quantite, prix_unitaire, remarque, sous_total, destination)
  select v_id, l.* from jsonb_to_recordset(lignes)
    as l(plat_id int, nom_plat text, complement_id int, complement_nom text, quantite int, prix_unitaire numeric, remarque text, sous_total numeric, destination text);

  return jsonb_build_object('ok', true, 'id', v_id, 'jeton', v_jeton, 'total', total);
end $$;
revoke all on function public.commander_en_ligne(jsonb) from public;
grant execute on function public.commander_en_ligne(jsonb) to anon, authenticated;

-- Suivi client : il faut le jeton secret, et il ne donne que l'état de SA commande
create or replace function public.suivre_commande(p_jeton uuid) returns text
language sql stable security definer set search_path = '' as
$$ select statut from public.commandes where jeton_suivi = p_jeton and heure_creation > now() - interval '24 hours' $$;
revoke all on function public.suivre_commande(uuid) from public;
grant execute on function public.suivre_commande(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
