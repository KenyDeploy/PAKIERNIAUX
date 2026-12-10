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
  `);
  await run("schema.sql");
  await db.exec(`insert into public.user_data (user_id,data) values ('${accountA}','{"workouts":[{"id":"legacy"}]}');`);
  await run("migrations/20261210193000_revisioned_sync.sql");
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
  console.log("PASS: schema legacy, CAS, trwałe usunięcie, izolacja dwóch ról użytkowników, public.products.");
} finally {
  await db.close();
}
