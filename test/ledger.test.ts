import test from "node:test";
import assert from "node:assert/strict";
import {
  formatFen,
  maxFen,
  monthSummary,
  parseFen,
  shiftMonth,
  type LedgerEntry,
} from "../src/lib/ledger";
import {
  commitJournal,
  Conflict,
  hasUnclaimedData,
  merge,
  prepareAccount,
} from "../src/lib/sync";
import {
  corruptBackupKey,
  empty,
  keys,
  loadData,
  parseBackup,
  saveData,
  scoped,
  syncWriteSchema,
} from "../src/lib/storage";
import { buildContext, contextSchema } from "../src/lib/ai-coach-shared";

const expense: LedgerEntry = {
  id: "e1",
  date: "2026-12-31",
  type: "expense",
  amountFen: 1280,
  note: "晚饭",
};
const income: LedgerEntry = {
  id: "i1",
  date: "2026-12-30",
  type: "income",
  amountFen: 5000,
  note: "",
};

test("金额按分精确往返，无静默舍入，兼容全角数字与小于一元的输入", () => {
  for (const [text, value] of [
    ["0.01", 1],
    ["0.1", 10],
    [".5", 50],
    ["00.09", 9],
    ["0.29", 29],
    ["１２．８０", 1280],
    ["  105  ", 10500],
    ["99999999.99", maxFen],
  ] as const)
    assert.equal(parseFen(text), value, text);
  for (const value of [
    "",
    " ",
    "0",
    "00",
    "0.00",
    ".",
    "+1",
    "-1",
    "3.141",
    "1e2",
    "NaN",
    "12,34",
    "￥1",
    "1 000",
    "100000000",
    "1.2.3",
    "Infinity",
    "1.",
  ])
    assert.equal(parseFen(value), null, value);
  for (const n of [1, 5, 10, 29, 101, 3750, 100000, maxFen - 1, maxFen])
    assert.equal(parseFen(formatFen(n, false)), n);
  assert.equal(formatFen(parseFen("0.10")! + parseFen("0.20")!), "0.30");
  assert.equal(formatFen(-342725), "−3,427.25");
  assert.equal(formatFen(maxFen), "99,999,999.99");
});

test("自然月收支按天倒序，同一天保持原顺序，跨年和负结余不会串月", () => {
  const next = { ...expense, id: "e2", date: "2027-01-01", amountFen: 1 };
  const another = { ...expense, id: "e3" };
  const rows = [income, next, another, expense];
  const month = monthSummary(rows, "2026-12");
  assert.equal(month.expense, 2560);
  assert.equal(month.income, 5000);
  assert.equal(month.balance, 2440);
  assert.deepEqual(month.days, [
    { day: expense.date, rows: [another, expense] },
    { day: income.date, rows: [income] },
  ]);
  assert.equal(monthSummary(rows, "2027-01").balance, -1);
  assert.deepEqual(monthSummary(rows, "2025-12"), {
    income: 0,
    expense: 0,
    balance: 0,
    days: [],
  });
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2027-01", -1), "2026-12");
  assert.equal(shiftMonth("2024-02", 1), "2024-03");
  assert.equal(shiftMonth("0001-01", -1), "0001-01");
  assert.equal(shiftMonth("9999-12", 1), "9999-12");
  assert.equal(monthSummary([expense, income], "2026-12").balance, 3720);
});

test("统一备份包含账本，旧备份缺失账本时保留现有明细，AI 不读取账本", () => {
  const file = { ...empty, ledger: [expense, income] };
  assert.deepEqual(parseBackup(JSON.parse(JSON.stringify(file))), file);
  const { ledger, ...old } = file;
  assert.deepEqual(parseBackup(old, file), file);
  assert.deepEqual(parseBackup({ progress: {}, notes: [] }, file), file);
  assert.deepEqual(parseBackup({ ...file, ledger: [] }, file), empty);
  assert.equal(Object.hasOwn(syncWriteSchema.parse(old), "ledger"), false);
  const context = buildContext(empty.profile, null, 0, 0, 1);
  assert.deepEqual(contextSchema.parse({ ...context, ledger: file }), context);
  for (const patch of [
    { version: 3 },
    { kind: "fitness" },
    { ledger: [income, income] },
    { extra: true },
    ...[
      { amountFen: 0 },
      { amountFen: 1.2 },
      { amountFen: "12" },
      { amountFen: -3 },
      { amountFen: maxFen + 1 },
      { type: "transfer" },
      { note: "长".repeat(61) },
      { date: "2026-02-29" },
      { date: "0000-01-01" },
      { id: "" },
      { amount: 9 },
    ].map((bad) => ({ ledger: [income, { ...expense, ...bad }] })),
  ])
    assert.throws(() => parseBackup({ ...file, ...patch }));
});

function fakeStorage() {
  const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const bag = new Map<string, string>();
  const storage = {
    getItem: (k: string) => bag.get(k) ?? null,
    removeItem: (k: string) => {
      bag.delete(k);
    },
    setItem: (k: string, value: string) => {
      bag.set(k, value);
    },
  };
  Object.defineProperty(globalThis, "localStorage", {
    value: storage,
    configurable: true,
  });
  return {
    bag,
    storage,
    reset() {
      if (old) Object.defineProperty(globalThis, "localStorage", old);
      else Reflect.deleteProperty(globalThis, "localStorage");
    },
  };
}

test("浏览器缓存按账号隔离，过期编辑和空间不足时原账仍在", () => {
  const { bag, storage, reset } = fakeStorage();
  const first = { ...empty, ledger: [expense] };
  const second = { ...empty, ledger: [income] };
  try {
    commitJournal(empty, first, "one");
    assert.deepEqual(loadData("one").data, first);
    assert.deepEqual([...bag.keys()], [scoped(keys.ledger, "one")]);
    assert.deepEqual(loadData("two").data, empty);
    commitJournal(empty, second, "two");
    assert.deepEqual(loadData("two").data, second);
    assert.throws(() => commitJournal(empty, second, "one"), Conflict);
    storage.setItem = () => {
      throw new Error("quota");
    };
    assert.throws(() => commitJournal(first, second, "one"), /quota/);
    assert.deepEqual(loadData("one").data, first);
    storage.getItem = () => {
      throw new Error("denied");
    };
    assert.equal(loadData("one").warning, true);
  } finally {
    reset();
  }
});

test("本地坏行和重复 ID 逐条容错，原文按账号保留", () => {
  const { bag, storage, reset } = fakeStorage();
  const owner = "one";
  const ledgerKey = scoped(keys.ledger, owner);
  try {
    const raw = JSON.stringify([
      expense,
      { ...income, amountFen: 0 },
      expense,
      income,
    ]);
    bag.set(ledgerKey, raw);
    const result = loadData(owner);
    assert.equal(result.warning, true);
    assert.deepEqual(result.data.ledger, [expense, income]);
    assert.equal(
      JSON.parse(bag.get(scoped(corruptBackupKey, owner))!)[keys.ledger],
      raw,
    );
    assert.equal(bag.get(ledgerKey), raw);
    bag.set(ledgerKey, "broken");
    storage.setItem = () => {
      throw new Error("quota");
    };
    assert.throws(() => commitJournal(empty, result.data, owner), /storage/);
    assert.equal(bag.get(ledgerKey), "broken");
  } finally {
    reset();
  }
});

test("两台设备独立新增、改动和删除能合并，同笔冲突不覆盖，顺序收敛", () => {
  const first = { ...empty, ledger: [expense] };
  const second = { ...empty, ledger: [income] };
  const both = merge(empty, first, second);
  assert.deepEqual(both.ledger, [expense, income]);
  assert.deepEqual(merge(second, second, both), both);
  assert.deepEqual(merge(first, first, both), both);
  const revised = { ...income, amountFen: 1100 };
  const left = { ...empty, ledger: [expense, revised] };
  assert.deepEqual(merge(both, left, second).ledger, [revised]);
  assert.throws(() => merge(both, left, first), Conflict);
  assert.deepEqual(merge(both, left, first, "cloud"), first);
  assert.deepEqual(merge(both, left, first, "local"), left);
});

test("匿名旧记录经选择后只迁移一次，原有账号记录只能迁给本人", () => {
  const { bag, reset } = fakeStorage();
  const sample = {
    ...empty,
    nutrition: [{ id: "old", date: expense.date, food: "面条" }],
  };
  try {
    saveData(sample);
    assert.equal(hasUnclaimedData(), true);
    prepareAccount("one");
    assert.deepEqual(loadData("one").data, empty);
    prepareAccount("one", true);
    assert.deepEqual(loadData("one").data, sample);
    assert.equal(hasUnclaimedData(), false);
    prepareAccount("two", true);
    assert.deepEqual(loadData("two").data, empty);
    bag.clear();
    saveData(sample);
    bag.set("fitness_helper_last_owner_v1", "two");
    assert.equal(hasUnclaimedData(), false);
    prepareAccount("one", true);
    assert.deepEqual(loadData("one").data, empty);
    prepareAccount("two");
    assert.deepEqual(loadData("two").data, sample);
    assert.deepEqual(loadData().data, sample);
  } finally {
    reset();
  }
});
