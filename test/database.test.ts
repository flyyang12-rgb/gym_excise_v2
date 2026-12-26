import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { empty } from "../src/lib/storage";

test("建表可重复执行，用户快照隔离，过期版本不能覆盖", async () => {
  const pg = new PGlite();
  const first = "00000000-0000-4000-8000-000000000001";
  const second = "00000000-0000-4000-8000-000000000002";
  try {
    await pg.exec(`create role anon;create role authenticated;create schema auth;
 create table auth.users (id uuid primary key);
 insert into auth.users values ('${first}'),('${second}');
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('app.uid')::uuid $$;
 grant usage on schema auth to authenticated;`);
    const sql = readFileSync("supabase/schema.sql", "utf8");
    await pg.exec(sql);
    await pg.exec(sql);
    await pg.exec(`set role authenticated; set app.uid='${first}'`);
    const save = async () =>
      (await pg.query("select public.fitness_sync(0,$1::jsonb) as result", [JSON.stringify(empty)])).rows[0];
    const read = async () => (await pg.query("select public.fitness_sync() as result")).rows[0];
    assert.deepEqual(await save(), { result: { revision: 1 } });
    assert.deepEqual(await save(), { result: { conflict: true } });
    assert.deepEqual(await read(), { result: { revision: 1, data: empty } });
    await pg.exec(`set app.uid='${second}'`);
    assert.deepEqual(await read(), { result: { revision: 0, data: null } });
    for (const table of [
      "profiles",
      "workout_logs",
      "training_notes",
      "nutrition_logs",
      "plan_overrides",
      "workout_sessions",
    ]) {
      assert.deepEqual((await pg.query("select * from public." + table)).rows, []);
    }
    assert.deepEqual(await save(), { result: { revision: 1 } });
  } finally {
    await pg.close();
  }
});
