import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { empty } from "../src/lib/storage";
import { changeMeals } from "../src/lib/meals";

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
    const save = async (revision = 0, data: unknown = empty) =>
      (
        await pg.query("select public.fitness_sync($1,$2::jsonb) as result", [
          revision,
          JSON.stringify(data),
        ])
      ).rows[0];
    const read = async () =>
      (await pg.query("select public.fitness_sync() as result")).rows[0];
    assert.deepEqual(await save(), { result: { revision: 1 } });
    assert.deepEqual(await save(), { result: { conflict: true } });
    assert.deepEqual(await read(), { result: { revision: 1, data: empty } });
    const day = "2026-12-23",
      other = "2026-12-22";
    const updatedAt = "2026-12-23T02:00:00Z";
    const checked = { training: true, updatedAt };
    const data = { ...empty, checkins: { [day]: checked, [other]: checked } };
    const records = async () =>
      (
        await pg.query(
          "select checkin_date::text as day, training_done, nutrition_done from public.checkin_records order by checkin_date",
        )
      ).rows;
    assert.deepEqual(await save(1, data), { result: { revision: 2 } });
    assert.deepEqual(await read(), { result: { revision: 2, data } });
    assert.deepEqual(
      (await pg.query("select payload from public.daily_checkins")).rows,
      [{ payload: data.checkins }],
    );
    assert.deepEqual(
      await records(),
      [other, day].map((day) => ({
        day,
        training_done: true,
        nutrition_done: false,
      })),
    );
    await assert.rejects(
      save(2, { ...empty, checkins: { "bad-date": checked } }),
    );
    assert.deepEqual(await read(), { result: { revision: 2, data } });
    await pg.exec(`set app.uid='${second}'`);
    assert.deepEqual(await read(), { result: { revision: 0, data: null } });
    for (const table of [
      "profiles",
      "workout_logs",
      "training_notes",
      "nutrition_logs",
      "ledger_logs",
      "plan_overrides",
      "workout_sessions",
      "daily_checkins",
      "checkin_records",
    ]) {
      assert.deepEqual(
        (await pg.query("select * from public." + table)).rows,
        [],
      );
    }
    await assert.rejects(
      pg.query(
        "insert into public.daily_checkins(user_id,payload) values($1,'{}')",
        [first],
      ),
      /row-level security/,
    );
    await assert.rejects(
      pg.query(
        "insert into public.checkin_records(user_id,checkin_date) values($1,'2026-12-20')",
        [first],
      ),
      /row-level security/,
    );
    await assert.rejects(
      pg.query(
        "insert into public.ledger_logs(user_id,payload) values($1,'[]')",
        [first],
      ),
      /row-level security/,
    );
    const { checkins, ledger, ...legacy } = empty;
    assert.deepEqual(await save(0, legacy), { result: { revision: 1 } });
    assert.deepEqual(await read(), { result: { revision: 1, data: empty } });
    await save(1, data);
    await pg.exec(`set app.uid='${first}'`);
    const revised = {
      ...empty,
      checkins: {
        [day]: { ...checked, nutrition: true },
        [other]: { training: false, nutrition: false, updatedAt },
      },
    };
    assert.deepEqual(await save(2, revised), { result: { revision: 3 } });
    assert.deepEqual(await records(), [
      { day, training_done: true, nutrition_done: true },
    ]);
    assert.deepEqual(await read(), { result: { revision: 3, data: revised } });
    await save(3, empty);
    assert.deepEqual(await records(), []);
    const food = { id: "food", date: day, food: "番茄鸡蛋面" };
    const withMeal = changeMeals(empty, food, "add", updatedAt);
    assert.deepEqual(await save(4, withMeal), { result: { revision: 5 } });
    assert.deepEqual(await read(), { result: { revision: 5, data: withMeal } });
    assert.deepEqual(await records(), [
      { day, training_done: false, nutrition_done: true },
    ]);
    const receipt = {
      id: "bus",
      date: day,
      type: "expense",
      note: "公交车",
      amountFen: 200,
    };
    const both = { ...withMeal, ledger: [receipt] };
    await save(5, both);
    await assert.rejects(save(6, { ...empty, ledger: {} }));
    assert.deepEqual(await save(5, empty), { result: { conflict: true } });
    assert.deepEqual(await read(), { result: { revision: 6, data: both } });
    const { ledger: omitted, ...older } = changeMeals(
      withMeal,
      food,
      "delete",
      updatedAt,
    );
    await save(6, older);
    assert.deepEqual(await read(), {
      result: { revision: 7, data: { ...older, ledger: [receipt] } },
    });
    assert.deepEqual(await records(), []);
    await pg.exec(`set app.uid='${second}'`);
    assert.equal((await records()).length, 2);
    assert.deepEqual(
      (await pg.query("select payload from public.ledger_logs")).rows,
      [{ payload: [] }],
    );
    await pg.exec(`set app.uid='${first}'`);
    await save(7, empty);
    assert.deepEqual(await read(), { result: { revision: 8, data: empty } });
    await pg.exec("reset role;set role anon");
    await assert.rejects(read(), /permission denied/);
    await assert.rejects(
      pg.query("select * from public.ledger_logs"),
      /permission denied/,
    );
  } finally {
    await pg.close();
  }
});
