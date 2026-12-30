-- Retour arrière de 20261226_securite.sql : ROUVRE la base à tout le monde.
-- À n'utiliser qu'en dépannage. Les comptes et les données sont conservés.
begin;
do $$ declare t text; p record; begin
  foreach t in array array['commandes','lignes_commande','menu','historique_journalier','menu_custom','courses'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    execute format('alter table public.%I disable row level security', t);
    execute format('grant all on public.%I to anon, authenticated', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to anon, authenticated;
drop trigger if exists garde_menu on public.menu;
drop trigger if exists garde_commandes on public.commandes;
drop function if exists public.garde_menu();
drop function if exists public.garde_commandes();
drop function if exists public.commander_en_ligne(jsonb);
drop function if exists public.suivre_commande(uuid);
drop function if exists public.securite_active();
notify pgrst, 'reload schema';
commit;
