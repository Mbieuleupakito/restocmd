// Vérifie la migration de sécurité sur un Postgres local (aucun accès à la vraie base).
// npm i --no-save @electric-sql/pglite && node supabase/tests/securite.test.mjs
import { readFileSync } from 'fs'
import { createRequire } from 'module'
const { PGlite } = await import(process.env.PGLITE || createRequire(import.meta.url).resolve('@electric-sql/pglite'))
const lire = f => readFileSync(new URL(`../migrations/${f}`, import.meta.url), 'utf8')
const db = new PGlite()
let ko = 0, ok = 0
const test = (nom, vrai) => { if (vrai) ok++; else { ko++; console.log('ÉCHEC :', nom) } }
await db.exec(`
create role anon; create role authenticated; create schema auth; grant usage on schema auth, public to anon, authenticated;
create table auth.users(id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('jwt.sub', true),'')::uuid $$;
create table commandes(id bigserial primary key, numero bigserial, source text not null default 'Présentiel' constraint commandes_source_check check(source in ('Présentiel','À emporter','Deliveroo','Uber Eats')), table_ref text default '', statut text not null default 'nouvelle', montant_total numeric(8,2) default 0, heure_creation timestamptz default now(), heure_modif timestamptz default now(), notes text default '');
create table lignes_commande(id bigserial primary key, commande_id bigint not null references commandes(id) on delete cascade, plat_id integer not null, nom_plat text not null, complement_id int, complement_nom text, quantite int not null default 1, prix_unitaire numeric(8,2) not null, remarque text default '', sous_total numeric(8,2) not null default 0, destination text not null default 'cuisine');
create table historique_journalier(id bigserial primary key); create table menu_custom(id bigserial primary key);
create table menu(id bigserial primary key, categorie text, nom text, complement boolean, disponible boolean default true, destination text, created_at timestamptz default now(), prix_demi numeric, prix_entier numeric, a_demi_plat boolean);
grant all on all tables in schema public to anon, authenticated; grant all on all sequences in schema public to anon, authenticated;
create policy "ancienne ouverte" on commandes for all using (true);
insert into menu(categorie,nom,complement,destination,prix_demi,prix_entier,a_demi_plat) values ('plats','Ndolé Royal',true,'cuisine',null,25,false),('plats','Porc Tapé',false,'cuisine',7,13,true),('bieres','33 Export',false,'accueil',null,5,false),('plats','Tilapia',true,'cuisine',15,20,true);
insert into commandes(table_ref) values ('Table 4'); insert into lignes_commande(commande_id,plat_id,nom_plat,prix_unitaire,destination) values (1,1,'Ndolé',25,'cuisine'),(1,3,'Bière',5,'accueil');
`)
const sql = lire('20261226_securite.sql')
const mails = s => s.replace('ADRESSE-DU-PATRON', 'P@x.fr').replace('ADRESSE-DE-ACCUEIL', 'a@x.fr').replace('ADRESSE-DE-CUISINE', 'c@x.fr')
const uid = async e => (await db.query('select id from auth.users where email=$1', [e])).rows[0].id
const comme = async (role, mail, f) => { await db.exec(`set jwt.sub='${mail ? await uid(mail) : ''}'; set role ${role}`); try { return await f() } finally { await db.exec('reset role') } }
const n = async q => (await db.query(q)).rows.length
const interdit = async q => { try { const r = await db.query(q); return (r.affectedRows ?? 0) === 0 && r.rows.length === 0 } catch { return true } }
const courses = lire('20261230_courses.sql')
const etatCourses = async quand => {
  for (const [qui, role, mail] of [['anonyme', 'anon', null], ['inscrit inconnu', 'authenticated', 'intrus@x.fr']]) await comme(role, mail, async () => {
    for (const q of ['select * from courses', "insert into courses(nom) values ('Piège') returning id", 'update courses set achete=true returning id', 'delete from courses returning id']) test(`${quand} : ${qui} bloqué : ${q}`, await interdit(q))
  })
  for (const mail of ['c@x.fr', 'a@x.fr', 'p@x.fr']) await comme('authenticated', mail, async () => {
    const id = (await db.query("insert into courses(nom,quantite) values ('Tomates','5 kg') returning id")).rows[0].id
    test(`${quand} : ${mail} note, lit, coche et retire`, (await n('select * from courses')) > 0 && (await db.query('update courses set achete=true, achete_le=now() where id=$1 returning id', [id])).rows.length === 1 && (await db.query('delete from courses where id=$1 returning id', [id])).rows.length === 1)
  })
}
// Courses avant verrouillage : rejouable, ouvertes comme le reste, tailles limitées
await db.exec(courses); await db.exec(courses)
await db.exec('set role anon')
test('courses avant verrouillage', (await db.query("insert into courses(nom) values ('Riz') returning id")).rows.length === 1)
test('courses : nom vide ou trop long refusé', await interdit("insert into courses(nom) values ('  ') returning id") && await interdit("insert into courses(nom) values (repeat('x',81)) returning id") && await interdit("insert into courses(nom,quantite) values ('Riz',repeat('x',41)) returning id"))
await db.exec('reset role')
// 1. Sans compte : refus, rien ne change
let refus = false; try { await db.exec(mails(sql)) } catch { refus = true; await db.exec('rollback') }
test('refuse sans comptes', refus && (await db.query("select relrowsecurity r from pg_class where relname='commandes'")).rows[0].r === false)
await db.exec("insert into auth.users(email) values ('p@x.fr'),('a@x.fr'),('c@x.fr'),('intrus@x.fr')")
await db.exec(mails(sql)); await db.exec(mails(sql)) // rejouable
for (const [qui, role, mail] of [['anonyme', 'anon', null], ['inscrit inconnu', 'authenticated', 'intrus@x.fr']]) await comme(role, mail, async () => {
  for (const q of ['select * from commandes', 'select * from lignes_commande', 'select * from historique_journalier', 'select * from menu_custom', 'select * from equipe', "update commandes set statut='servie' returning id", 'delete from commandes returning id', 'delete from menu returning id', 'update menu set prix_entier=1 returning id', "insert into commandes(source) values ('En ligne') returning id", "insert into equipe select id,'patron' from auth.users returning role", 'update menu set disponible=false returning id'])
    test(`${qui} bloqué : ${q}`, await interdit(q))
  test(`${qui} lit le menu`, (await n('select * from menu')) === 4)
})
await etatCourses('verrouillée'); await db.exec(courses); await etatCourses('courses rejouées après')
await db.exec('drop table courses'); await db.exec(courses); await etatCourses('courses créées après')
const cmd = async o => (await db.query('select commander_en_ligne($1::jsonb) r', [JSON.stringify({ nom: 'Marie — <b>', tel: '06 12 34 56 78', heure: '19:30', type: 'à emporter', items: [{ plat_id: 1, complement_id: 10, quantite: 2 }, { plat_id: 2, variante: 'Demi-plat', quantite: 1 }], ...o })])).rows[0].r
await comme('anon', null, async () => {
  const r = await cmd({ total: 1 }); test('commande acceptée, prix de la base (2×28 + 7 = 63)', r.ok && Number(r.total) === 63)
  test('suivi avec jeton', (await db.query('select suivre_commande($1) s', [r.jeton])).rows[0].s === 'nouvelle')
  test('suivi sans bon jeton', (await db.query("select suivre_commande(gen_random_uuid()) s")).rows[0].s === null)
  test('plat inconnu', !(await cmd({ items: [{ plat_id: 99, quantite: 1 }] })).ok)
  test('quantité négative', !(await cmd({ items: [{ plat_id: 1, quantite: -3 }] })).ok)
  test('quantité 99', !(await cmd({ items: [{ plat_id: 1, quantite: 99 }] })).ok)
  test('injection id', !(await cmd({ items: [{ plat_id: '1 or 1=1', quantite: 1 }] })).ok)
  test('panier vide', !(await cmd({ items: [] })).ok); test('items texte', !(await cmd({ items: 'x' })).ok); test('téléphone', !(await cmd({ tel: '12' })).ok); test('heure', !(await cmd({ heure: '25:00' })).ok)
  test('2e et 3e', (await cmd({})).ok && (await cmd({ tel: '+33612345678' })).ok)
  test('4e même téléphone refusée', (await cmd({ tel: '0612345678' })).code === 429)
  test('autre client accepté', (await cmd({ tel: '0700000000' })).ok)
  const qr = o => cmd({ table: '4', nom: '', tel: '', heure: '', note: 'sans oignon', ...o })
  test('QR de table accepté sans nom ni téléphone', (await qr({})).ok)
  test('QR table piégée refusée', !(await qr({ table: 'x — 19:00 — y' })).ok && !(await qr({ table: '' })).ok && !(await qr({ table: "4'; drop" })).ok)
  for (let i = 0; i < 5; i++) await qr({})
  test('7e commande de la même table refusée', (await qr({})).code === 429); test('autre table acceptée', (await qr({ table: 'Terrasse', nom: 'Léa' })).ok)
  for (let i = 0; i < 30; i++) await cmd({ tel: `07${String(10000000 + i)}` })
})
test('plafond à distance 25, tables à part', (await n("select 1 from commandes where source='En ligne' and table_ref ~ '—'")) === 25)
const id1 = (await db.query("select min(id) i from commandes where source='En ligne'")).rows[0].i
const l = (await db.query('select * from lignes_commande where commande_id=$1 order by id', [id1])).rows
test('lignes', l.length === 2 && l[0].complement_nom.startsWith('Complément simple') && l[1].nom_plat === 'Porc Tapé (demi-plat)')
test('texte nettoyé', /^à emporter — 19:30 — Marie - b \(06/.test((await db.query('select table_ref from commandes where id=$1', [id1])).rows[0].table_ref))
await comme('authenticated', 'c@x.fr', async () => {
  test('cuisine lit les commandes', (await n('select * from commandes')) > 1)
  test('cuisine ne voit pas les boissons', (await n("select * from lignes_commande where destination='accueil'")) === 0 && (await n('select * from lignes_commande where commande_id=1')) === 1)
  test('cuisine change un état', (await db.query("update commandes set statut='prete', heure_modif=now() where id=1 returning id")).rows.length === 1)
  test('cuisine ne change pas un montant', await interdit('update commandes set montant_total=1 where id=1 returning id'))
  test('cuisine ne supprime pas', await interdit('delete from commandes where id=1 returning id'))
  test('cuisine remet en vente', (await db.query('update menu set disponible=true where id=4 returning id')).rows.length === 1)
  test('cuisine signale une rupture', (await db.query('update menu set disponible=false where id=4 returning id')).rows.length === 1)
  test('cuisine ne change pas un prix', await interdit('update menu set prix_entier=1 where id=1 returning id'))
  test('cuisine ne devient pas patron', await interdit("update equipe set role='patron' returning role"))
})
await comme('authenticated', 'a@x.fr', async () => {
  const id = (await db.query("insert into commandes(source,table_ref) values ('Présentiel','5') returning id")).rows[0].id
  test('accueil crée (plat hors carte compris)', (await db.query("insert into lignes_commande(commande_id,plat_id,nom_plat,prix_unitaire,destination) values ($1,null,'Hors carte',5,'accueil') returning id", [id])).rows.length === 1)
  test('accueil supprime', (await db.query('delete from commandes where id=$1 returning id', [id])).rows.length === 1)
  test('accueil ne change pas un prix', await interdit('update menu set prix_entier=1 where id=1 returning id'))
})
await comme('authenticated', 'p@x.fr', async () => {
  test('patron change un prix', (await db.query('update menu set prix_entier=26 where id=1 returning id')).rows.length === 1)
  test('patron ajoute un plat', (await db.query("insert into menu(nom,categorie) values ('Test','plats') returning id")).rows.length === 1)
})
test('rupture refusée à la commande en ligne', await comme('anon', null, async () => !(await cmd({ tel: '0799999999', items: [{ plat_id: 4, variante: 'Plat entier', quantite: 1 }] })).ok))
await db.exec(lire('20261226_securite_retour.sql'))
await comme('anon', null, async () => test('retour arrière', (await n('select * from commandes')) > 0))
console.log(`${ok} vérifications réussies, ${ko} échec(s)`); process.exit(ko ? 1 : 0)
