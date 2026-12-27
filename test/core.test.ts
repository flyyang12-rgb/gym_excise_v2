import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  getNearestPlanId,
  getPlanByFrequency,
  countCompletedExercises,
  weekProgress,
  completedThisWeek,
} from "../src/lib/workout-utils";
import {
  getAllStretches,
  getHoldSeconds,
  getWarmups,
  getWorkoutStretches,
} from "../src/data/stretch-guide";
import { getExerciseGuide } from "../src/data/exercise-guides";
import { ids, optionsFor } from "../src/data/exercise-swaps";
import { changeMeals } from "../src/lib/meals";
import {
  corruptBackupKey,
  empty,
  loadData,
  parseBackup,
  keys,
  sessionKey,
  type Meal,
} from "../src/lib/storage";
import { recentCheckins, trainingDone, setCheckin } from "../src/lib/checkins";
import { lastWeight } from "../src/lib/sessions";
import { merge, Conflict, equal } from "../src/lib/sync";
import { admit } from "../src/lib/http";
const plan = getPlanByFrequency(4, "muscleGain");
const monday = "2026-12-21",
  wednesday = "2026-12-23";
const now = new Date(wednesday + "T19:00:00");
const checks = (i: number) =>
  Object.fromEntries(plan[i].exercises.map((e) => [e.name, true]));
test("周三保留周二，跨日续练，练完转恢复，下周重置", () => {
  const store = { [monday]: { [plan[0].id]: checks(0) } };
  assert.equal(getNearestPlanId(plan, store, now), plan[1].id);
  assert.equal(
    getNearestPlanId(plan, store, new Date("2026-12-28T00:01:00")),
    plan[0].id,
  );
  const full = {
    [monday]: Object.fromEntries(plan.map((w, i) => [w.id, checks(i)])),
  };
  assert.equal(getNearestPlanId(plan, full, now), plan.at(-1)?.id);
  const partial = weekProgress(
    { ...store, [wednesday]: { [plan[0].id]: { 平板卧推: false } } },
    now,
  );
  assert.equal(
    countCompletedExercises(partial, plan[0], wednesday).completed,
    4,
  );
});
test("动作 ID 稳定，替换后使用原始打卡名与旧别名", () => {
  const workout = getPlanByFrequency(4, "muscleGain", {
    "push.bench-press": "chest-press",
  })[0];
  const e = workout.exercises[0];
  assert.equal(e.name, "坐姿器械推胸");
  assert.equal(e.equipment, "cable");
  assert.equal(e.slotId, plan[0].exercises[0].slotId);
  assert.equal(
    countCompletedExercises(
      { [monday]: { [workout.id]: { 平板卧推: true, "夹胸 / 飞鸟": true } } },
      workout,
      monday,
    ).completed,
    2,
  );
  for (const goal of ["muscleGain", "fatLoss"] as const)
    for (const freq of [3, 4, 5] as const) {
      const all = getPlanByFrequency(freq, goal).flatMap((w) => w.exercises);
      assert.equal(new Set(all.map((e) => e.slotId)).size, all.length);
      for (const ex of all) {
        assert.ok(ex.exerciseId);
        for (const alt of optionsFor(ex, goal === "fatLoss")) {
          assert.ok(ids[alt.name]);
          assert.ok(
            getExerciseGuide(alt, { mediaEnabled: false }).hasSpecificGuide,
            alt.name,
          );
          if (ex.timerSegments)
            assert.equal(alt.durationSeconds, ex.durationSeconds);
        }
      }
    }
});
const session = {
  date: monday,
  slotId: "push.bench-press",
  exerciseId: "bench-press",
  weight: null,
  sets: [{ weight: 25, reps: 8 }],
};
const sessions = { [sessionKey(session)]: session };
test("按组重量回显隔离日期和动作，单数字优先", () => {
  assert.equal(lastWeight(sessions, "bench-press", wednesday), 25);
  assert.equal(lastWeight(sessions, "bench-press", monday), null);
  assert.equal(lastWeight(sessions, "db-press", wednesday), null);
  assert.equal(
    lastWeight({ a: { ...session, weight: 30 } }, "bench-press", wednesday),
    30,
  );
});
const meal: Meal = {
  date: monday,
  id: "meal",
  meal: "snack",
  food: "牛奶",
  portion: "",
  calories: null,
  protein: null,
  carbs: null,
  fat: null,
};
const backup = {
  ...empty,
  sessions,
  nutrition: [meal],
  progress: { [monday]: { [plan[0].id]: checks(0) } },
  overrides: { [monday]: { "push.bench-press": "chest-press" } },
};
test("一句话记录与旧餐次共存，改名不丢附加数据，旧版手动打卡独立保留", () => {
  const time = now.toISOString();
  const food = { id: "light", date: monday, food: "豆浆和鸡蛋" };
  const legacy = { ...meal, portion: "1 杯", protein: 8, calories: 128 };
  const data = {
    ...backup,
    nutrition: [legacy],
    checkins: {
      [monday]: { training: true, nutrition: true, updatedAt: time },
    },
  };
  const added = changeMeals(data, food, "add", time);
  assert.deepEqual(parseBackup(JSON.parse(JSON.stringify(added))).nutrition, [
    food,
    legacy,
  ]);
  const edited = changeMeals(
    added,
    { ...legacy, food: "热牛奶" },
    "edit",
    time,
  );
  assert.deepEqual(edited.nutrition[1], { ...legacy, food: "热牛奶" });
  const cleared = changeMeals(
    changeMeals(edited, food, "delete", time),
    legacy,
    "delete",
    time,
  );
  assert.deepEqual(cleared.checkins, data.checkins);
  assert.throws(() => changeMeals(added, food, "add", time));
  for (const patch of [
    { food: " " },
    { food: "牛".repeat(121) },
    { date: "2025-02-29" },
    { meal: "dinner" },
    { amount: 10 },
  ])
    assert.throws(() =>
      parseBackup({ ...empty, nutrition: [{ ...food, ...patch }] }),
    );
});
test("合并后重算饮食打卡，两端分别删一条、同时新增，均不影响训练", () => {
  const time = now.toISOString();
  const first = { id: "a", date: monday, food: "茶" };
  const other = { id: "b", date: monday, food: "面" };
  const trained = {
    ...empty,
    checkins: setCheckin({}, monday, "training", true, time),
  };
  const a = changeMeals(trained, first, "add", time);
  const b = changeMeals(trained, other, "add", time);
  const both = merge(trained, a, b);
  assert.equal(both.checkins[monday].nutrition, true);
  assert.equal(both.nutrition.length, 2);
  const left = changeMeals(both, first, "delete", time);
  const right = changeMeals(both, other, "delete", time);
  assert.equal(left.checkins[monday].nutrition, true);
  const removed = merge(both, left, right);
  assert.deepEqual(removed.nutrition, []);
  assert.equal(removed.checkins[monday].nutrition, false);
  assert.equal(removed.checkins[monday].training, true);
  assert.equal(left.checkins[monday].nutrition, true);
  assert.deepEqual(merge(removed, removed, removed), removed);
  const replaced = merge(a, changeMeals(a, first, "delete", time), both);
  assert.deepEqual(replaced.nutrition, [other]);
  assert.equal(replaced.checkins[monday].nutrition, true);
  assert.throws(
    () =>
      merge(
        a,
        changeMeals(a, first, "delete", time),
        changeMeals(a, { ...first, food: "牛奶" }, "edit", time),
      ),
    Conflict,
  );
  assert.equal(recentCheckins(monday, {}, {}, [first]).nutritionDays, 1);
});
test("备份往返及旧格式迁移，拒绝错误结构与值", () => {
  const { checkins, ...legacy } = backup;
  assert.deepEqual(parseBackup(legacy).checkins, {});
  assert.throws(() =>
    parseBackup({ ...backup, checkins: { [monday]: { training: "yes" } } }),
  );
  assert.deepEqual(parseBackup(JSON.parse(JSON.stringify(backup))), backup);
  assert.deepEqual(
    parseBackup({ progress: backup.progress, notes: [] }, backup),
    backup,
  );
  assert.deepEqual(
    parseBackup({ [keys.progress]: backup.progress, [keys.notes]: [] })
      .progress,
    backup.progress,
  );
  for (const bad of [
    { version: 3 },
    { extra: 1 },
    { progress: { [monday]: { [plan[0].id]: { 卧推: "yes" } } } },
    { nutrition: [meal, meal] },
    { nutrition: [{ ...meal, date: "2026-02-30" }] },
    { nutrition: [{ ...meal, protein: -1 }] },
    { sessions: { bad: session } },
    { overrides: { [monday]: { "bad slot!": "bad" } } },
    { notes: [{ id: "a", text: "x", createdAt: "today" }] },
  ])
    assert.throws(() => parseBackup({ ...backup, ...bad }));
});
test("改名或单条损坏不会清空其他有效本地记录，并保留原始备份", () => {
  const renamedSession = {
    date: monday,
    slotId: "legacy.old-slot",
    exerciseId: "legacy-exercise",
    weight: 42.5,
    sets: [],
  };
  const bag = new Map<string, string>();
  const prevStorage = globalThis.localStorage;
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => bag.get(k) ?? null,
      setItem: (k: string, v: string) => {
        bag.set(k, v);
      },
      removeItem: (k: string) => {
        bag.delete(k);
      },
    },
  });
  try {
    bag.set(
      keys.sessions,
      JSON.stringify({
        [sessionKey(renamedSession)]: renamedSession,
        broken: { bad: true },
      }),
    );
    bag.set(
      keys.overrides,
      JSON.stringify({
        [monday]: { "legacy.old-slot": "legacy-exercise" },
      }),
    );
    bag.set(keys.nutrition, JSON.stringify([meal, { id: "bad", food: "" }]));
    const record = { nutrition: true, updatedAt: now.toISOString() };
    const raw = JSON.stringify({
      [monday]: record,
      [wednesday]: { ...record, training: "yes" },
      "2026-02-30": record,
    });
    bag.set(keys.checkins, raw);
    const loaded = loadData();
    assert.deepEqual(loaded.data.checkins, { [monday]: record });
    assert.equal(JSON.parse(bag.get(corruptBackupKey)!)[keys.checkins], raw);
    assert.equal(loaded.warning, true);
    assert.deepEqual(
      loaded.data.sessions[sessionKey(renamedSession)],
      renamedSession,
    );
    assert.equal(
      loaded.data.overrides[monday]?.["legacy.old-slot"],
      "legacy-exercise",
    );
    assert.equal(loaded.data.nutrition.length, 1);
    assert.equal(loaded.data.nutrition[0].id, meal.id);
    assert.ok(bag.has(corruptBackupKey));
  } finally {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: prevStorage,
    });
  }
});
test("同步合并不同记录，识别删除和双端冲突，重复合并幂等", () => {
  const result = merge(
    empty,
    { ...empty, sessions },
    { ...empty, nutrition: [meal] },
  );
  assert.deepEqual(result, { ...empty, sessions, nutrition: [meal] });
  assert.deepEqual(merge(result, result, result), result);
  assert.deepEqual(
    merge(result, result, { ...result, nutrition: [] }).nutrition,
    [],
  );
  assert.throws(
    () =>
      merge(
        result,
        { ...result, nutrition: [] },
        { ...result, nutrition: [{ ...meal, portion: "半杯" }] },
      ),
    Conflict,
  );
});
test("滑动窗口限流每分钟最多 10 次并按时间恢复", () => {
  for (let i = 0; i < 10; i++) assert.equal(admit("test", i), true);
  assert.equal(admit("test", 11), false);
  assert.equal(admit("test", 60000), true);
});

test("JSONB 对象顺序无关，组的顺序保留", () => {
  assert.ok(
    equal({ a: 1, other: { b: 2, c: 3 } }, { other: { c: 3, b: 2 }, a: 1 }),
  );
  assert.ok(!equal([1, 2], [2, 1]));
});
test("切换目标仍保留本周已练次数，恢复日不计入", () => {
  const cardio = getPlanByFrequency(3, "fatLoss")[0];
  const day = {
    [plan[0].id]: checks(0),
    [plan[4].id]: checks(4),
    [cardio.id]: Object.fromEntries(
      cardio.exercises.map((e) => [e.name, true]),
    ),
  };
  assert.equal(completedThisWeek({ [monday]: day }, monday), 2);
});

test("近 28 天含今天，兼容历史勾选，取消整套后保留饮食", () => {
  const updatedAt = now.toISOString();
  const progress = {
    [monday]: { [plan[0].id]: { 平板卧推: true } },
    [wednesday]: { [plan[0].id]: checks(0) },
  };
  assert.equal(trainingDone(progress, wednesday), true);
  assert.equal(
    trainingDone({ [monday]: progress[wednesday] }, wednesday),
    false,
  );
  progress[wednesday][plan[0].id].平板卧推 = false;
  assert.equal(trainingDone(progress, wednesday), false);
  const food = setCheckin({}, wednesday, "nutrition", true, updatedAt);
  const both = setCheckin(food, wednesday, "training", true, updatedAt);
  assert.equal(recentCheckins(wednesday, both, progress).trainingDays, 2);
  const cancelled = setCheckin(both, wednesday, "training", false, updatedAt);
  const result = recentCheckins(wednesday, cancelled, progress);
  assert.equal(result.days.length, 28);
  assert.equal(result.days[0].day, "2026-11-26");
  assert.deepEqual(result.days.at(-1), {
    day: wednesday,
    training: false,
    nutrition: true,
  });
  assert.equal(result.trainingDays, 1);
  assert.equal(result.nutritionDays, 1);
});
test("同步按日合并，同一天的训练和饮食各自保留，可同步取消", () => {
  const first = now.toISOString(),
    later = new Date(+now + 1000).toISOString();
  const local = {
    ...empty,
    checkins: setCheckin({}, monday, "training", true, first),
  };
  const cloud = {
    ...empty,
    checkins: setCheckin({}, monday, "nutrition", true, later),
  };
  const both = merge(empty, local, cloud);
  assert.deepEqual(both.checkins[monday], {
    nutrition: true,
    training: true,
    updatedAt: later,
  });
  assert.deepEqual(merge(empty, cloud, local), both);
  const cancel = {
    ...both,
    checkins: setCheckin(both.checkins, monday, "training", false, later),
  };
  assert.deepEqual(merge(both, both, cancel), cancel);
  assert.deepEqual(merge(both, both, empty).checkins, {});
  assert.throws(() => merge(both, cancel, empty), Conflict);
});

test("注册校验同源、密码长度和邮箱确认，注册登录共用频控", async (t) => {
  const headers = require("next/headers");
  t.mock.method(headers, "cookies", async () => ({
    getAll: () => [],
    set: () => {},
  }));
  const env = process.env;
  process.env = {
    ...env,
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "test",
  };
  const email = "one@example.org";
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json({ id: "example", email, identities: [] });
  });
  try {
    const { POST } =
      require("../src/app/api/sync/route") as typeof import("../src/app/api/sync/route");
    const call = (
      password = "123456",
      action = "signup",
      origin = "https://local.test",
    ) =>
      POST(
        new Request("https://local.test/api/sync", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin,
            "x-real-ip": "192.0.2.44",
          },
          body: JSON.stringify({ action, email, password }),
        }),
      );
    assert.equal(
      (await call("123456", "signup", "https://different.invalid")).status,
      403,
    );
    assert.equal((await call("12345")).status, 400);
    assert.equal(calls, 0);
    assert.deepEqual(await (await call()).json(), {
      owner: null,
      email,
      needsConfirmation: true,
    });
    assert.equal(calls, 1);
    for (let i = 0; i < 9; i++) await call();
    assert.equal((await call("123456", "login")).status, 429);
  } finally {
    process.env = env;
  }
});

test("拉伸动作库含靠墙举大拇指与靠墙反手拉二头，10个训练日、素材路径与恢复日全部一致", () => {
  const all = getAllStretches({ mediaEnabled: true });
  assert.ok(all.some((s) => s.id === "wallThumb" && s.title === "靠墙举大拇指"));
  assert.ok(
    all.some((s) => s.id === "wallBiceps" && s.title === "靠墙反手拉二头"),
  );
  const pubDir = path.join(process.cwd(), "public");
  for (const item of [...all, ...getWarmups({ mediaEnabled: true })]) {
    assert.ok(item.memoryCue.length > 0 && item.memoryCue.length <= 16);
    assert.ok(item.media);
    assert.ok(item.media.src.endsWith(".gif"), `expected gif: ${item.media.src}`);
    assert.ok(
      fs.existsSync(path.join(pubDir, item.media.src)),
      `missing ${item.media.src}`,
    );
    assert.ok(
      fs.existsSync(path.join(pubDir, item.media.poster)),
      `missing ${item.media.poster}`,
    );
  }
  assert.equal(getAllStretches({ mediaEnabled: false })[0].media, null);

  for (const goal of ["muscleGain", "fatLoss"] as const) {
    for (const freq of [3, 4, 5] as const) {
      for (const day of getPlanByFrequency(freq, goal)) {
        const items = getWorkoutStretches(day, { mediaEnabled: true });
        if (day.type === "recovery") {
          assert.equal(items.length, 0);
        } else {
          assert.ok(items.length >= 2 && items.length <= 3, day.key);
          assert.equal(new Set(items.map((x) => x.id)).size, items.length);
          assert.ok(getHoldSeconds(items) >= 60);
        }
      }
    }
  }

  // 兜底名称匹配覆盖新动作 ID
  const fallback = getWorkoutStretches(
    {
      type: "train",
      exercises: [
        { name: "平板卧推" } as never,
        { name: "哑铃弯举" } as never,
      ],
    },
    { mediaEnabled: false },
  );
  assert.ok(fallback.some((x) => x.id === "wallThumb"));
  assert.ok(fallback.some((x) => x.id === "wallBiceps"));
});
