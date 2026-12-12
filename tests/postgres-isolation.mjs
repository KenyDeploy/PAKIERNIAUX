import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";

const { PGlite } = createRequire(import.meta.url)(process.env.PAKIERNIA_PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
const accountA = "10000000-0000-4000-8000-000000000001";
const accountB = "10000000-0000-4000-8000-000000000002";
const run = file => readFile(new URL(`../supabase/${file}`, import.meta.url), "utf8").then(sql => db.exec(sql));
const signIn = id => db.exec(`reset role; set role authenticated; set request.jwt.claim.sub = '${id}';`);
const save = async (rev, patch) => (await db.query("select public.pakiernia_save($1,$2,'{}') as result", [rev, JSON.stringify(patch)])).rows[0].result;

try {
  await db.exec(`
    create role authenticated; create role anon;
    create schema auth; grant usage on schema auth to authenticated, anon;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
    insert into auth.users values ('${accountA}'), ('${accountB}');
    create table public.products(id integer primary key, name text);
    insert into public.products values (1,'Przykład');
    grant all on public.products to authenticated, anon;
    create schema storage; grant usage on schema storage to authenticated, anon;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select split_part($1,'/',1) || array[split_part($1,'/',2)] $$;
    create function storage.filename(name text) returns text language sql immutable as $$ select split_part($1,'/',3) $$;
    alter table storage.objects enable row level security;
    grant select,insert,delete on storage.objects to authenticated,anon;
  `);
  await run("schema.sql");
  await db.exec(`insert into public.user_data (user_id,data) values ('${accountA}','{"workouts":[{"id":"legacy"}]}');`);
  await db.exec("grant select,insert,update on public.user_data to authenticated");
  await run("migrations/20261210193000_revisioned_sync.sql");
  await signIn(accountA);
  assert.equal((await db.exec("update public.user_data set data=data"))[0].affectedRows, 1);
  await db.exec("reset role");
  await run("release/stop_legacy_writes.sql");
  await signIn(accountA);
  assert.equal((await db.query("select data from public.user_data")).rows[0].data.workouts[0].id, "legacy");
  assert.deepEqual(await save(0, { workouts: [], workoutTrash: [{ id: "legacy" }] }), { ok: true, revision: 1 });
  const conflict = await save(0, { workouts: [{ id: "legacy" }] });
  assert.deepEqual(conflict, { ok: false, revision: 1, data: { workouts: [], workoutTrash: [{ id: "legacy" }] } });
  await assert.rejects(db.exec("update public.user_data set data='{}'"), { code: "42501" });
  await signIn(accountB);
  assert.equal((await db.query("select * from public.user_data")).rows.length, 0);
  assert.deepEqual(await save(0, { exercises: [{ id: 2 }] }), { ok: true, revision: 1 });
  assert.equal((await db.query("select * from public.user_data where user_id=$1", [accountA])).rows.length, 0);
  await signIn(accountA);
  assert.equal((await db.query("select * from public.user_data where user_id=$1", [accountB])).rows.length, 0);
  assert.deepEqual(await save(1, {}), { ok: true, revision: 1 });
  await db.exec("reset role; set role anon; reset request.jwt.claim.sub;");
  await assert.rejects(db.query("select public.pakiernia_save(0,'{}','{}')"), { code: "42501" });
  await db.exec("reset role; set pakiernia.products_visibility='public_read';");
  await run("release/products_access.sql");
  await db.exec("set role anon");
  assert.equal((await db.query("select * from public.products")).rows.length, 1);
  await assert.rejects(db.exec("delete from public.products"), { code: "42501" });
  await db.exec("reset role; set pakiernia.products_visibility='private';");
  await run("release/products_access.sql");
  await db.exec("set role anon");
  await assert.rejects(db.query("select * from public.products"), { code: "42501" });
  await db.exec("reset role");
  await run("migrations/20261210194500_progress_photo_storage.sql");
  await run("migrations/20261210195000_guard_legacy_relationships.sql");
  const image = `${accountA}/2026-12-10/${accountA}.jpg`;
  await signIn(accountA);
  await db.query("insert into storage.objects(bucket_id,name) values ('pakiernia-progress',$1)",[image]);
  assert.equal((await db.query("select * from storage.objects")).rows.length,1);
  await signIn(accountB);
  assert.equal((await db.query("select * from storage.objects")).rows.length,0);
  assert.equal((await db.query("delete from storage.objects where name=$1 returning name",[image])).rows.length,0);
  await assert.rejects(db.query("insert into storage.objects(bucket_id,name) values ('pakiernia-progress',$1)",[image]),{ code:"42501" });
  await db.exec("reset role; set role anon; reset request.jwt.claim.sub");
  assert.equal((await db.query("select * from storage.objects")).rows.length,0);
  await signIn(accountA);
  assert.equal((await db.query("delete from storage.objects where name=$1 returning name",[image])).rows.length,1);
  console.log("PASS: dane legacy, rewizje, usunięcia, izolacja SQL dwóch kont i zdjęć, public.products, polityki relacji.");
} finally {
  await db.close();
}
