import { test } from "node:test";
import assert from "node:assert/strict";
import React, { act } from "react";
import { JSDOM } from "jsdom";
import { todayKey } from "../src/lib/workout-utils";
import { keys, empty, scoped, type Backup } from "../src/lib/storage";
import { activeAccountKey, baseKey } from "../src/lib/sync";
const ledgerKey = keys.ledger;
import { type LedgerEntry, shiftMonth } from "../src/lib/ledger";

function setup(authenticated = false) {
  const dom = new JSDOM("<div id='root'></div>", { url: "https://local.test" });
  const { window } = dom;
  const { document, localStorage } = window;
  window.HTMLElement.prototype.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.scrollTo = () => {};
  window.requestAnimationFrame = (fn) => {
    fn(0);
    return 1;
  };
  Object.assign(globalThis, {
    React,
    FormData: window.FormData,
    window,
    document,
    localStorage,
    IS_REACT_ACT_ENVIRONMENT: true,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
  });
  require.extensions[".css"] = (m) => {
    m.exports = {};
  };
  const App = authenticated
    ? require("../src/components/AccountGate").default
    : require("../src/components/FitnessApp").default;
  const { createRoot } =
    require("react-dom/client") as typeof import("react-dom/client");
  const root = createRoot(document.getElementById("root")!);
  const click = async (selector: string) =>
    act(async () => {
      const el = document.querySelector<HTMLElement>(selector);
      assert.ok(el, selector);
      el.click();
    });
  const button = async (text: string) =>
    act(async () => {
      const el = Array.from(document.querySelectorAll("button")).find(
        (b) => !b.closest("[hidden]") && b.textContent?.trim() === text,
      );
      assert.ok(el, text);
      el.click();
    });
  const fill = async (selector: string, value: string) =>
    act(async () => {
      const input = document.querySelector<HTMLInputElement>(selector);
      assert.ok(input, selector);
      Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value",
      )!.set!.call(input, value);
      input.dispatchEvent(new window.Event("input", { bubbles: true }));
      input.dispatchEvent(new window.Event("change", { bubbles: true }));
    });
  const render = async () =>
    act(async () => root.render(React.createElement(App)));
  const close = async () => {
    await act(async () => root.unmount());
    window.close();
  };
  return { document, window, localStorage, click, button, fill, render, close };
}
test("真实组件交互：按组不触发打卡，切换五个模块保留休息与有氧，换动作重置", async () => {
  const { document, localStorage, click, button, fill, render, close } =
    setup();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  try {
    await render();
    assert.ok(!document.body.textContent?.includes("云同步"));
    const calendar = '[aria-label="近 28 天打卡"]';
    assert.equal(document.querySelectorAll(calendar + " button").length, 28);
    const today = calendar + ' [aria-current="date"]';
    await click("[data-module-target=nutrition]");
    const nutrition = document.querySelector("[data-module=nutrition]")!;
    assert.doesNotMatch(
      nutrition.textContent!,
      /吃稳|今天怎么吃|餐次|蛋白质|份量|营养|热量/,
    );
    assert.equal(nutrition.querySelectorAll("form input").length, 1);
    await fill("input[name=food]", "  ");
    await button("记下");
    assert.equal(localStorage.getItem(keys.nutrition), null);
    await fill("input[name=food]", "  牛奶  ");
    await button("记下");
    const [row] = JSON.parse(localStorage.getItem(keys.nutrition)!);
    assert.deepEqual(row, { id: row.id, date: todayKey(), food: "牛奶" });
    assert.equal(
      document.querySelector(today)?.getAttribute("data-nutrition"),
      "true",
    );
    await click('[aria-label="编辑饮食：牛奶"]');
    await button("删除");
    await button("保留");
    await button("取消");
    assert.equal(JSON.parse(localStorage.getItem(keys.nutrition)!).length, 1);
    await click('[aria-label="编辑饮食：牛奶"]');
    await button("删除");
    await button("确认删除");
    assert.equal(
      document.querySelector(today)?.getAttribute("data-nutrition"),
      "false",
    );
    const select = document.querySelector<HTMLInputElement>(
      '[aria-label="记录日期"]',
    )!;
    await click('[aria-label="最近七天"] button:nth-last-child(2)');
    assert.notEqual(select.value, todayKey());
    await fill("input[name=food]", "苹果");
    await button("记下");
    assert.equal(
      JSON.parse(localStorage.getItem(keys.checkins)!)[select.value].nutrition,
      true,
    );
    await click('[aria-label="最近七天"] button:last-child');
    await click("[data-module-target=equipment]");
    await click(calendar + " button:nth-last-child(2)");
    assert.match(
      document.querySelector(calendar + ' [role="status"]')!.textContent!,
      /饮食 ✓/,
    );
    await click("[data-module-target=training]");
    // 继续验证训练表单与计时器。

    assert.equal(document.querySelectorAll(".app-tabbar button").length, 5);
    assert.equal(document.body.textContent?.includes("配置 Supabase"), false);
    const weight =
      document.querySelector<HTMLInputElement>("input[name=weight]")!;
    weight.value = "20";
    document.querySelector<HTMLInputElement>("input[name=reps]")!.value = "10";
    await button("记一组");
    assert.match(localStorage.getItem(keys.sessions)!, /"reps":10/);
    assert.equal(localStorage.getItem(keys.progress), null);
    assert.equal(document.querySelector(".rest-player, #stretchModal"), null);
    await click('[data-step-index="4"]');
    assert.equal(document.querySelector("input[name=weight]"), null);
    await click('[data-step-index="0"]');
    await button("坐姿器械推胸");
    await click(".exercise-check input");
    assert.match(localStorage.getItem(keys.progress)!, /平板卧推/);
    for (const tab of [
      "equipment",
      "stretch",
      "nutrition",
      "ledger",
      "training",
    ]) {
      await click("[data-module-target=" + tab + "]");
      assert.ok(document.querySelector(".rest-player"));
    }
    await click("[data-rest-skip]");
    await click("#checkinButton");
    const done = () =>
      JSON.parse(localStorage.getItem(keys.checkins)!)[todayKey()].training;
    assert.equal(done(), true);
    assert.equal(
      document.querySelector(today)?.getAttribute("data-training"),
      "true",
    );
    await click("#stretchModal button");
    await click(".exercise-check input");
    assert.equal(done(), false);
    assert.equal(
      document.querySelector(today)?.getAttribute("data-training"),
      "false",
    );
    await click("[data-goal=fatLoss]");
    await click('[data-step-index="2"]');
    assert.ok(!document.querySelector("input[name=weight]"));
    await click("[data-exercise-timer-toggle]");
    await click("[data-module-target=ledger]");
    await fill("input[name=amount]", "12.8");
    await button("记一笔");
    await click("[data-module-target=nutrition]");
    await fill("input[name=food]", "豆浆");
    await click("[data-module=nutrition] button[type=submit]");
    assert.equal(
      JSON.parse(localStorage.getItem(keys.nutrition)!)[0].food,
      "豆浆",
    );
    const originalId = JSON.parse(localStorage.getItem(keys.nutrition)!)[0].id;
    await click('[aria-label="编辑饮食：豆浆"]');
    await fill("input[name=food]", "豆浆和油条");
    await click("[data-module=nutrition] button[type=submit]");
    assert.deepEqual(JSON.parse(localStorage.getItem(keys.nutrition)!)[0], {
      date: todayKey(),
      id: originalId,
      food: "豆浆和油条",
    });
    await click('[aria-label="编辑饮食：豆浆和油条"]');
    await button("删除");
    await button("确认删除");
    assert.equal(JSON.parse(localStorage.getItem(keys.nutrition)!).length, 1);
    await click("[data-module-target=training]");
    assert.equal(
      document.querySelector("[data-exercise-timer-toggle]")!.textContent,
      "暂停",
    );
    await button("动感单车匀速骑行");
    assert.equal(
      document.querySelector("[data-exercise-timer-toggle]")!.textContent,
      "开始",
    );
  } finally {
    if (url !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = url;
    await close();
  }
});

test("只填金额即可记账，跨月修改保持 ID，删除可取消，切换标签保留新增草稿", async () => {
  const { document, localStorage, click, button, fill, render, close } =
    setup();
  const env = process.env;
  process.env = { ...env, NEXT_PUBLIC_SUPABASE_URL: "" };
  const rows = (): LedgerEntry[] =>
    JSON.parse(localStorage.getItem(ledgerKey) || "[]");
  const totals = () =>
    Array.from(
      document.querySelectorAll("[data-module=ledger] dd"),
      (el) => el.textContent,
    );
  const amount = "input[name=amount]";
  const note = "[data-module=ledger] input[name=note]";
  const day = todayKey();
  const past = shiftMonth(day.slice(0, 7), -1) + "-01";
  try {
    await render();
    await click("[data-module-target=ledger]");
    assert.deepEqual(totals(), ["0.00", "0.00", "0.00"]);
    await fill(amount, "12.80");
    await button("记一笔");
    const id = rows()[0].id;
    assert.deepEqual(rows(), [
      { id, type: "expense", date: day, amountFen: 1280, note: "" },
    ]);
    await button("收入");
    await fill(note, " 报销 ");
    await fill(amount, "0.002");
    await button("记一笔");
    assert.equal(rows().length, 1);
    assert.match(
      document.querySelector("[data-module=ledger] [role=alert]")!.textContent!,
      /两位小数/,
    );
    await fill(amount, "50");
    await button("记一笔");
    assert.equal(rows()[0].note, "报销");
    assert.deepEqual(totals(), ["12.80", "50.00", "37.20"]);
    await fill(amount, "6.80");
    await click("[data-module-target=nutrition]");
    await click("[data-module-target=ledger]");
    await click('[aria-label="编辑支出12.80元"]');
    assert.equal(
      document.querySelector<HTMLInputElement>(amount)!.value,
      "12.80",
    );
    await fill(amount, "6");
    await fill(note, "地铁");
    await fill('[aria-label="记账日期"]', past);
    await button("保存修改");
    assert.equal(
      document.querySelector<HTMLInputElement>(amount)!.value,
      "6.80",
    );
    assert.equal(rows().length, 2);
    assert.deepEqual(rows()[1], {
      id,
      type: "expense",
      date: past,
      amountFen: 600,
      note: "地铁",
    });
    assert.deepEqual(totals(), ["6.00", "0.00", "−6.00"]);
    await click('[aria-label="编辑支出6.00元，地铁"]');
    await button("删除");
    await button("保留");
    await button("取消");
    assert.equal(rows().length, 2);
    await click('[aria-label="编辑支出6.00元，地铁"]');
    await button("删除");
    await button("确认删除");
    assert.deepEqual(totals(), ["0.00", "0.00", "0.00"]);
    await button("回本月");
    assert.deepEqual(totals(), ["0.00", "50.00", "50.00"]);
    assert.equal(rows().length, 1);
    assert.equal(localStorage.getItem(keys.checkins), null);
    assert.equal(localStorage.getItem(keys.nutrition), null);
  } finally {
    process.env = env;
    await close();
  }
});

test("登录恢复、自动合并、离线重试、冲突手动处理、退出与账号隔离", async () => {
  const { document, window, localStorage, click, button, fill, render, close } =
    setup(true);
  const env = process.env;
  process.env = {
    ...env,
    NEXT_PUBLIC_SUPABASE_URL: "https://local.test",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "test",
  };
  const originalFetch = globalThis.fetch;
  const actions: string[] = [];
  const payloads: string[] = [];
  let dialogs = 0;
  window.confirm = () => {
    dialogs++;
    return true;
  };
  let cloud: Backup = {
    ...empty,
    notes: [
      { id: "cloud", text: "云端小记", createdAt: new Date().toISOString() },
    ],
  };
  let mode = "online";
  const name = "tester";
  const owned = (key: string) => scoped(key, "one");
  globalThis.fetch = async (_, init) => {
    payloads.push(String(init?.body));
    const { action, data } = JSON.parse(String(init?.body));
    actions.push(action);
    if (action === "status" || action === "login")
      return Response.json({
        owner: action === "status" ? "one" : "two",
        name,
      });
    if (action === "read") {
      if (mode === "offline") throw new TypeError("offline");
      return Response.json({ data: cloud, revision: 1 });
    }
    if (action === "write") {
      if (mode === "conflict") return Response.json({}, { status: 409 });
      cloud = data;
    }
    if (action === "logout") cloud = empty;
    return Response.json({});
  };
  // 单独推进防抖定时器，保留真实的训练计时器。
  const schedule = window.setTimeout.bind(window);
  const cancel = window.clearTimeout.bind(window);
  let pending: (() => void) | undefined;
  window.setTimeout = (fn, ms, ...args) => {
    if (ms !== 1500) return schedule(fn, ms, ...args);
    pending = fn as () => void;
    return -1;
  };
  window.clearTimeout = (id) => {
    if (id === -1) pending = undefined;
    else cancel(id);
  };
  const flush = async () =>
    act(async () => {
      const fn = pending;
      assert.ok(fn);
      pending = undefined;
      fn();
    });
  try {
    await render();
    assert.deepEqual(actions, ["status", "read"]);
    await click("[data-module-target=ledger]");
    await fill("input[name=amount]", "123.01");
    await fill("[data-module=ledger] input[name=note]", "账本私密备注");
    await button("记一笔");
    assert.match(localStorage.getItem(owned(ledgerKey))!, /账本私密备注/);
    await click("[data-module-target=training]");
    await click(".exercise-check input");
    await click("[data-module-target=nutrition]");
    await fill("input[name=food]", "牛奶");
    await button("记下");
    const draft = () =>
      document.querySelector<HTMLInputElement>("input[name=food]")!;
    await fill("input[name=food]", "酸奶");
    assert.ok(localStorage.getItem(owned(keys.checkins)));
    assert.deepEqual(actions, ["status", "read"]);
    await flush();
    assert.deepEqual(actions, ["status", "read", "read", "write"]);
    assert.equal(cloud.checkins[todayKey()].nutrition, true);
    assert.equal(cloud.nutrition[0].food, "牛奶");
    assert.equal(cloud.ledger[0].amountFen, 12301);
    assert.equal(cloud.ledger[0].note, "账本私密备注");
    assert.match(localStorage.getItem(owned(baseKey))!, /账本私密备注/);
    assert.ok(localStorage.getItem(owned(keys.notes))?.includes("云端小记"));
    assert.equal(localStorage.getItem(ledgerKey), null);
    assert.ok(
      payloads
        .filter((body) => JSON.parse(body).action !== "write")
        .every((body) => !body.includes("账本私密备注")),
    );
    assert.equal(pending, undefined);
    assert.equal(draft().value, "酸奶");
    assert.ok(document.querySelector(".rest-player"));
    mode = "offline";
    await click('[aria-label="编辑饮食：牛奶"]');
    await button("删除");
    await button("确认删除");
    assert.equal(draft().value, "酸奶");
    await flush();
    assert.match(document.body.textContent!, /已保存在本机，联网后同步/);
    mode = "conflict";
    await act(async () => {
      window.dispatchEvent(new window.Event("online"));
    });
    assert.match(document.body.textContent!, /云端有新改动/);
    assert.equal(dialogs, 0);
    mode = "online";
    await click("[data-module-target=equipment]");
    await button("一键同步");
    assert.equal(cloud.checkins[todayKey()].nutrition, false);
    // 同一天打卡分别被修改和移除时，自动合并不弹窗，手动合并才询问。
    const day = todayKey();
    const { [day]: removed, ...rest } = cloud.checkins;
    cloud = { ...cloud, checkins: rest };
    await click("[data-module-target=nutrition]");
    await button("记下");
    await fill("input[name=food]", "下一餐");
    await flush();
    assert.equal(dialogs, 0);
    assert.match(document.body.textContent!, /云端有新改动/);
    await click("[data-module-target=equipment]");
    await button("一键同步");
    assert.equal(dialogs, 1);
    assert.equal(cloud.checkins[day].nutrition, true);
    cloud = { ...cloud, profile: { ...cloud.profile, goal: "fatLoss" } };
    await act(async () => {
      window.dispatchEvent(new window.Event("online"));
    });
    assert.match(document.body.textContent!, /云端有新改动/);
    assert.ok(document.querySelector(".rest-player"));
    assert.equal(draft().value, "下一餐");
    assert.equal(dialogs, 1);
    await button("退出登录");
    assert.ok(localStorage.getItem(owned(keys.checkins)));
    assert.match(localStorage.getItem(owned(ledgerKey))!, /账本私密备注/);
    assert.equal(localStorage.getItem(activeAccountKey), null);
    assert.doesNotMatch(
      document.body.textContent!,
      /账本私密备注|牛奶|下一餐|注册/,
    );
    assert.equal(document.querySelector("[data-module]"), null);
    await fill("input[name=account]", "second");
    await fill("input[name=password]", "example-only");
    await button("登录");
    assert.equal(localStorage.getItem(activeAccountKey), "two");
    await click("[data-module-target=ledger]");
    assert.doesNotMatch(document.body.textContent!, /账本私密备注|云端小记/);
    assert.equal(cloud.ledger.length, 0);
    assert.equal(localStorage.getItem(scoped(keys.ledger, "two")), null);
  } finally {
    globalThis.fetch = originalFetch;
    process.env = env;
    await close();
  }
});

test("登录前不展示数据，离开页面前用已知版本提交，切回设备拉取云端，跨标签退出立即隐藏", async () => {
  const { document, window, localStorage, click, button, fill, render, close } =
    setup(true);
  const original = globalThis.fetch;
  let signedIn = false;
  let cloud: Backup = empty;
  let revision = 7;
  const calls: string[] = [];
  const owner = "mobile";
  const name = "test-user";
  const username = "input[name=account]";
  globalThis.fetch = async (_, init) => {
    const payload = JSON.parse(String(init?.body));
    calls.push(payload.action);
    if (payload.action === "login") {
      if (payload.password !== "demo-test")
        return Response.json({}, { status: 401 });
      signedIn = true;
    }
    if (payload.action === "login" || payload.action === "status")
      return Response.json(signedIn ? { owner, name } : { owner: null });
    if (payload.action === "read")
      return Response.json({ data: cloud, revision });
    if (payload.action === "write") {
      assert.ok(init?.keepalive);
      assert.equal(payload.revision, revision);
      cloud = payload.data;
      return Response.json({ revision: ++revision });
    }
    return Response.json({});
  };
  try {
    await render();
    assert.equal(document.querySelector("[data-module]"), null);
    await fill(username, name);
    await fill("input[name=password]", "wrong");
    await button("登录");
    assert.equal(document.querySelector("[data-module]"), null);
    assert.match(
      document.querySelector("[role=alert]")!.textContent!,
      /账号和密码/,
    );
    await fill("input[name=password]", "demo-test");
    await button("登录");
    await click("[data-module-target=ledger]");
    await fill("input[name=amount]", "3.70");
    await button("记一笔");
    await act(async () => {
      window.dispatchEvent(new window.Event("pagehide"));
    });
    assert.deepEqual(calls, ["status", "login", "login", "read", "write"]);
    assert.equal(cloud.ledger[0].amountFen, 370);
    assert.equal(revision, 8);
    cloud = { ...cloud, ledger: [{ ...cloud.ledger[0], note: "另一台设备" }] };
    revision++;
    await act(async () => {
      window.dispatchEvent(new window.Event("focus"));
    });
    assert.match(document.body.textContent!, /另一台设备/);
    assert.equal(calls.at(-1), "read");
    await click("[data-module-target=training]");
    await button("账号");
    assert.equal(
      document.querySelector("details[open] summary")?.textContent,
      "账号与备份",
    );
    await button("修改密码");
    await fill("input[name=current]", "demo-test");
    await fill("input[name=password]", "another-demo");
    await button("保存密码");
    assert.equal(calls.at(-1), "password");
    assert.equal(document.querySelector("input[name=current]"), null);
    assert.doesNotMatch(JSON.stringify(localStorage), /demo-test|another-demo/);
    signedIn = false;
    localStorage.removeItem(activeAccountKey);
    await act(async () => {
      window.dispatchEvent(
        new window.StorageEvent("storage", {
          key: activeAccountKey,
          oldValue: owner,
          newValue: null,
        }),
      );
    });
    assert.equal(document.querySelector("[data-module]"), null);
    assert.ok(document.querySelector(username));
    assert.doesNotMatch(document.body.textContent!, /另一台设备/);
  } finally {
    globalThis.fetch = original;
    await close();
  }
});
