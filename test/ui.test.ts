import { test } from "node:test";
import assert from "node:assert/strict";
import React, { act } from "react";
import { JSDOM } from "jsdom";
import { todayKey } from "../src/lib/workout-utils";
import { keys, empty, scoped, type Backup } from "../src/lib/storage";
import { activeAccountKey, baseKey } from "../src/lib/sync";
import { type LedgerEntry, shiftMonth } from "../src/lib/ledger";

const ledgerKey = keys.ledger;

function setup(authenticated = false) {
  const dom = new JSDOM("<div id='root'></div>", { url: "https://local.test" });
  const { window } = dom;
  const { document, localStorage } = window;
  let scrollCalls = 0;
  window.HTMLElement.prototype.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.scrollTo = () => {
    scrollCalls++;
  };
  window.requestAnimationFrame = (fn) => {
    fn(0);
    return 1;
  };
  window.cancelAnimationFrame = () => {};
  Object.assign(globalThis, {
    React,
    FormData: window.FormData,
    window,
    document,
    localStorage,
    IS_REACT_ACT_ENVIRONMENT: true,
    requestAnimationFrame: (fn: FrameRequestCallback) => {
      fn(0);
      return 1;
    },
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
  const openJournal = async (mode: "nutrition" | "ledger") => {
    await click("[data-module-target=journal]");
    await click(`[data-journal-target=${mode}]`);
  };
  const openEquipment = async (view: "guide" | "account") => {
    await click("[data-module-target=equipment]");
    await click(`[data-equipment-view=${view}]`);
  };
  const render = async () =>
    act(async () => root.render(React.createElement(App)));
  const close = async () => {
    await act(async () => root.unmount());
    window.close();
  };
  return {
    document,
    window,
    localStorage,
    click,
    button,
    fill,
    openJournal,
    openEquipment,
    render,
    close,
    getScrollCalls: () => scrollCalls,
    resetScrollCalls: () => {
      scrollCalls = 0;
    },
  };
}

test("真实组件交互：4底栏、无AI、原位编辑保留草稿、切换模块与子视图保留休息与有氧计时", async () => {
  const {
    document,
    localStorage,
    click,
    button,
    fill,
    openJournal,
    openEquipment,
    render,
    close,
  } = setup();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  try {
    await render();
    assert.equal(document.querySelectorAll(".app-tabbar button").length, 4);
    assert.equal(document.querySelector("#aiObserveButton"), null);
    assert.equal(document.body.textContent?.includes("AI 问答"), false);
    assert.ok(!document.body.textContent?.includes("云同步"));

    const calendar = '[aria-label="近 28 天打卡"]';
    assert.equal(document.querySelectorAll(calendar + " button").length, 28);
    const today = calendar + ' [aria-current="date"]';

    await openJournal("nutrition");
    const nutrition = document.querySelector("[data-module=nutrition]")!;
    assert.doesNotMatch(
      nutrition.textContent!,
      /吃稳|今天怎么吃|餐次|蛋白质|份量|营养|热量/,
    );
    assert.equal(nutrition.querySelectorAll("form input").length, 1);

    await fill("[data-module=nutrition] input[name=food]", "  ");
    await button("记下");
    assert.equal(localStorage.getItem(keys.nutrition), null);

    await fill("[data-module=nutrition] input[name=food]", "  牛奶  ");
    await button("记下");
    const [row] = JSON.parse(localStorage.getItem(keys.nutrition)!);
    assert.deepEqual(row, { id: row.id, date: todayKey(), food: "牛奶" });
    assert.equal(
      document.querySelector(today)?.getAttribute("data-nutrition"),
      "true",
    );

    // 顶部保留新增草稿时，原位编辑不破坏新增草稿
    await fill("[data-module=nutrition] input[name=food]", "待输入草稿");
    await click('[aria-label="编辑饮食：牛奶"]');
    await button("删除");
    await button("保留");
    await button("取消");
    assert.equal(JSON.parse(localStorage.getItem(keys.nutrition)!).length, 1);
    assert.equal(
      document.querySelector<HTMLInputElement>(
        "[data-module=nutrition] > section input[name=food]",
      )!.value,
      "待输入草稿",
    );
    await fill("[data-module=nutrition] > section input[name=food]", "");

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
    await fill("[data-module=nutrition] input[name=food]", "苹果");
    await button("记下");
    assert.equal(
      JSON.parse(localStorage.getItem(keys.checkins)!)[select.value].nutrition,
      true,
    );
    await click('[aria-label="最近七天"] button:last-child');
    await openEquipment("account");
    await click(calendar + " button:nth-last-child(2)");
    assert.match(
      document.querySelector(calendar + ' [role="status"]')!.textContent!,
      /饮食 ✓/,
    );

    await click("[data-module-target=training]");
    assert.equal(document.body.textContent?.includes("配置 Supabase"), false);
    assert.ok(document.querySelector("#heroMascot"));
    assert.ok(
      document.body.textContent?.includes(
        "简单的事情重复做，重复的事情一直做",
      ),
    );
    assert.equal(document.querySelector("input[name=weight]"), null);
    assert.equal(document.body.textContent?.includes("按组记录"), false);
    assert.equal(document.body.textContent?.includes("换动作"), false);
    assert.ok(document.querySelector('[data-step-direction="prev"]'));
    assert.ok(document.querySelector('[data-step-direction="next"]'));

    await click(".exercise-check input");
    assert.match(localStorage.getItem(keys.progress)!, /平板卧推/);

    for (const action of [
      () => openEquipment("guide"),
      () => openEquipment("account"),
      () => click("[data-module-target=stretch]"),
      () => click("[data-stretch-stage=post]"),
      () => openJournal("nutrition"),
      () => openJournal("ledger"),
      () => click("[data-module-target=training]"),
    ]) {
      await action();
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
    await openJournal("ledger");
    await fill("[data-module=ledger] input[name=amount]", "12.8");
    await button("记一笔");
    await openJournal("nutrition");
    await fill("[data-module=nutrition] input[name=food]", "豆浆");
    await button("记下");
    assert.equal(
      JSON.parse(localStorage.getItem(keys.nutrition)!)[0].food,
      "豆浆",
    );
    const originalId = JSON.parse(localStorage.getItem(keys.nutrition)!)[0].id;
    await click('[aria-label="编辑饮食：豆浆"]');
    await fill("[data-editing=true] input[name=food]", "豆浆和油条");
    await button("保存修改");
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
    await click("[data-exercise-timer-reset]");
    assert.equal(
      document.querySelector("[data-exercise-timer-toggle]")!.textContent,
      "开始",
    );
  } finally {
    if (url !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = url;
    await close();
  }
});

test("只填金额即可记账，原位编辑不跳顶且保留新增草稿，跨月修改保持 ID，删除可取消", async () => {
  const {
    document,
    localStorage,
    click,
    button,
    fill,
    openJournal,
    render,
    close,
    getScrollCalls,
    resetScrollCalls,
  } = setup();
  const env = process.env;
  process.env = { ...env, NEXT_PUBLIC_SUPABASE_URL: "" };
  const rows = (): LedgerEntry[] =>
    JSON.parse(localStorage.getItem(ledgerKey) || "[]");
  const totals = () =>
    Array.from(
      document.querySelectorAll("[data-module=ledger] dd"),
      (el) => el.textContent,
    );
  const addAmount = "[data-module=ledger] > form input[name=amount]";
  const addNote = "[data-module=ledger] > form input[name=note]";
  const editAmount = "[data-module=ledger] [data-editing=true] input[name=amount]";
  const editNote = "[data-module=ledger] [data-editing=true] input[name=note]";
  const day = todayKey();
  const past = shiftMonth(day.slice(0, 7), -1) + "-01";
  try {
    await render();
    await openJournal("ledger");
    assert.deepEqual(totals(), ["0.00", "0.00", "0.00"]);
    await fill(addAmount, "12.80");
    await button("记一笔");
    const id = rows()[0].id;
    assert.deepEqual(rows(), [
      { id, type: "expense", date: day, amountFen: 1280, note: "" },
    ]);
    await button("收入");
    await fill(addNote, " 报销 ");
    await fill(addAmount, "0.002");
    await button("记一笔");
    assert.equal(rows().length, 1);
    assert.match(
      document.querySelector("[data-module=ledger] [role=alert]")!.textContent!,
      /两位小数/,
    );
    await fill(addAmount, "50");
    await button("记一笔");
    assert.equal(rows()[0].note, "报销");
    assert.deepEqual(totals(), ["12.80", "50.00", "37.20"]);

    await fill(addAmount, "6.80");
    await openJournal("nutrition");
    await openJournal("ledger");
    resetScrollCalls();
    await click('[aria-label="编辑支出12.80元"]');
    assert.equal(getScrollCalls(), 0);
    assert.equal(
      document.querySelector<HTMLInputElement>(editAmount)!.value,
      "12.80",
    );
    assert.equal(
      document.querySelector<HTMLInputElement>(addAmount)!.value,
      "6.80",
    );
    await fill(editAmount, "6");
    await fill(editNote, "地铁");
    await fill('[aria-label="修改记账日期"]', past);
    await button("保存修改");
    assert.equal(
      document.querySelector<HTMLInputElement>(addAmount)!.value,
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

test("登录恢复、未打开账号子页仍后台同步、离线重试、冲突手动处理、退出与账号隔离", async () => {
  const {
    document,
    window,
    localStorage,
    click,
    button,
    fill,
    openJournal,
    openEquipment,
    render,
    close,
  } = setup(true);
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
    // 从未打开器械页或概览与账号子页，后台同步依然正常工作
    assert.deepEqual(actions, ["status", "read"]);
    await openJournal("ledger");
    await fill("[data-module=ledger] > form input[name=amount]", "123.01");
    await fill("[data-module=ledger] > form input[name=note]", "账本私密备注");
    await button("记一笔");
    assert.match(localStorage.getItem(owned(ledgerKey))!, /账本私密备注/);
    await click("[data-module-target=training]");
    await click(".exercise-check input");
    await openJournal("nutrition");
    await fill("[data-module=nutrition] > section input[name=food]", "牛奶");
    await button("记下");
    const draft = () =>
      document.querySelector<HTMLInputElement>(
        "[data-module=nutrition] > section input[name=food]",
      )!;
    await fill("[data-module=nutrition] > section input[name=food]", "酸奶");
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
    await openEquipment("account");
    await button("一键同步");
    assert.equal(cloud.checkins[todayKey()].nutrition, false);

    const day = todayKey();
    const { [day]: removed, ...rest } = cloud.checkins;
    void removed;
    cloud = { ...cloud, checkins: rest };
    await openJournal("nutrition");
    await button("记下");
    await fill("[data-module=nutrition] > section input[name=food]", "下一餐");
    await flush();
    assert.equal(dialogs, 0);
    assert.match(document.body.textContent!, /云端有新改动/);
    await openEquipment("account");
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
    await openJournal("ledger");
    assert.doesNotMatch(document.body.textContent!, /账本私密备注|云端小记/);
    assert.equal(cloud.ledger.length, 0);
    assert.equal(localStorage.getItem(scoped(keys.ledger, "two")), null);
  } finally {
    globalThis.fetch = originalFetch;
    process.env = env;
    await close();
  }
});

test("登录前不展示数据，离开页面前用已知版本提交，训练页账号按钮直达概览与账号子页，跨标签退出隐藏", async () => {
  const {
    document,
    window,
    localStorage,
    click,
    button,
    fill,
    openJournal,
    render,
    close,
  } = setup(true);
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
    await openJournal("ledger");
    await fill("[data-module=ledger] > form input[name=amount]", "3.70");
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
      document
        .querySelector('[data-equipment-view="account"]')
        ?.getAttribute("aria-pressed"),
      "true",
    );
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

test("记录页记住上次子页、训练与拉伸入口固定进饮食、器械跳回不重放、拉伸恢复日隐藏分段", async () => {
  const {
    document,
    click,
    button,
    openJournal,
    openEquipment,
    render,
    close,
  } = setup();
  const env = process.env;
  process.env = { ...env, NEXT_PUBLIC_SUPABASE_URL: "" };
  try {
    await render();
    // 1. 记录页记住上次停留在记账
    await openJournal("ledger");
    await click("[data-module-target=training]");
    await click("[data-module-target=journal]");
    assert.equal(
      document
        .querySelector("[data-journal-target=ledger]")
        ?.getAttribute("aria-pressed"),
      "true",
    );

    // 2. 训练页不再展示底部「练后拉伸 / 记录吃了什么」跳转栏；练后拉伸弹窗末页仍固定进饮食
    await click("[data-module-target=training]");
    assert.equal(document.querySelector("#stretchOpenButton"), null);
    assert.equal(document.body.textContent?.includes("记录吃了什么"), false);
    await click("#checkinButton");
    const stretchModalText =
      document.querySelector("#stretchModal")?.textContent || "";
    assert.ok(stretchModalText.includes("靠墙举大拇指"));
    assert.equal(stretchModalText.includes("动作细节"), false);
    assert.equal(stretchModalText.includes("保持约"), false);
    assert.equal(stretchModalText.includes("疼就停"), false);
    const nextStretch = () =>
      document.querySelector<HTMLButtonElement>("#stretchNext");
    while (nextStretch() && !nextStretch()!.hasAttribute("hidden")) {
      await click("#stretchNext");
    }
    await button("记录吃了什么 →");
    assert.equal(
      document
        .querySelector("[data-journal-target=nutrition]")
        ?.getAttribute("aria-pressed"),
      "true",
    );

    // 3. 动作卡「看卧推凳」跳器械指南并选中对应器械，切到概览与账号再切回不重放旧跳转
    await click("[data-module-target=training]");
    await click('[data-equipment-target="bench"]');
    assert.equal(
      document
        .querySelector('[data-equipment-view="guide"]')
        ?.getAttribute("aria-pressed"),
      "true",
    );
    assert.equal(
      document.querySelector("#equipment-bench")?.getAttribute("aria-hidden"),
      "false",
    );
    // 手动切到跑步机，再切换子页并切回，应停留在跑步机而非重放旧的 bench 跳转
    await button("跑步机");
    await openEquipment("account");
    await openEquipment("guide");
    assert.equal(
      document
        .querySelector("#equipment-treadmill")
        ?.getAttribute("aria-hidden"),
      "false",
    );

    // 4. 拉伸页切换热身/拉伸、直接切换训练日，恢复日隐藏分段只展示休息文案
    await click("[data-module-target=stretch]");
    assert.equal(
      document
        .querySelector('[data-stretch-stage="warmup"]')
        ?.getAttribute("aria-pressed"),
      "true",
    );
    await click('[data-stretch-stage="post"]');
    assert.equal(
      document
        .querySelector('[data-stretch-stage="post"]')
        ?.getAttribute("aria-pressed"),
      "true",
    );

    // 切到恢复日（最后一项）
    await click("[data-module-target=training]");
    const days = document.querySelectorAll("#calendarStrip button");
    assert.equal(days.length, 5);
    await act(async () => {
      (days[days.length - 1] as HTMLButtonElement).click();
    });
    await click("[data-module-target=stretch]");
    assert.equal(document.querySelector("[data-stretch-stage]"), null);
    assert.match(
      document.querySelector("[data-module=stretch]")!.textContent!,
      /休息是为了更好的下一次全神贯注/,
    );

    // 5. 核对两目标 × 三频率均正常渲染周历
    await click("[data-module-target=training]");
    for (const goal of ["muscleGain", "fatLoss"] as const) {
      await click(`[data-goal=${goal}]`);
      for (const freq of [3, 4, 5] as const) {
        await click(`[data-frequency="${freq}"]`);
        assert.equal(
          document.querySelectorAll("#calendarStrip button").length,
          freq + 1,
        );
      }
    }
  } finally {
    process.env = env;
    await close();
  }
});

test("边界回归：拉伸页切日不中断休息计时、同步删掉编辑中条目可恢复退出、宽屏缩窄保留正在操作栏", async () => {
  const {
    document,
    window,
    localStorage,
    click,
    button,
    fill,
    openJournal,
    render,
    close,
  } = setup();
  const env = process.env;
  process.env = { ...env, NEXT_PUBLIC_SUPABASE_URL: "" };
  // 模拟可动态切换的 960px 宽屏媒体查询
  let wide = true;
  const listeners = new Set<() => void>();
  window.matchMedia = ((query: string) => ({
    get matches() {
      return query.includes("960px") ? wide : false;
    },
    media: query,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  })) as unknown as typeof window.matchMedia;

  try {
    await render();
    // 1. 休息倒计时进行中，到拉伸页切换查看其他训练日，不中断训练计时
    await click(".exercise-check input");
    assert.ok(document.querySelector(".rest-player"));
    await click("[data-module-target=stretch]");
    const daySelect =
      document.querySelector<HTMLSelectElement>("#stretchDaySelect")!;
    assert.ok(daySelect && daySelect.options.length > 1);
    await act(async () => {
      daySelect.value = daySelect.options[daySelect.options.length - 1].value;
      daySelect.dispatchEvent(new window.Event("change", { bubbles: true }));
    });
    assert.match(
      document.querySelector("[data-module=stretch]")!.textContent!,
      /休息是为了更好的下一次全神贯注/,
    );
    await click("[data-module-target=training]");
    assert.ok(document.querySelector(".rest-player"));

    // 2. 宽屏同时展示饮食和记账，交互记账后缩回手机宽，仍停留在记账
    await click("[data-module-target=journal]");
    assert.equal(
      document.querySelector("[data-module=nutrition]")?.hasAttribute("hidden"),
      false,
    );
    assert.equal(
      document.querySelector("[data-module=ledger]")?.hasAttribute("hidden"),
      false,
    );
    await fill("[data-module=ledger] > form input[name=amount]", "18.50");
    await button("记一笔");
    await act(async () => {
      wide = false;
      listeners.forEach((fn) => fn());
    });
    assert.equal(
      document.querySelector("[data-module=ledger]")?.hasAttribute("hidden"),
      false,
    );
    assert.equal(
      document.querySelector("[data-module=nutrition]")?.hasAttribute("hidden"),
      true,
    );

    // 3. 正在原位编辑某条记录时，若跨标签同步将其删除，展示兜底提示且可关闭编辑不锁死
    await click('[aria-label="编辑支出18.50元"]');
    assert.equal(
      document
        .querySelector<HTMLButtonElement>(
          "[data-module=ledger] > form button[type=submit]",
        )
        ?.hasAttribute("disabled"),
      true,
    );
    localStorage.setItem(keys.ledger, "[]");
    await act(async () => {
      window.dispatchEvent(
        new window.StorageEvent("storage", {
          key: keys.ledger,
          newValue: "[]",
        }),
      );
    });
    assert.ok(
      document.querySelector("[data-module=ledger] [data-editing-fallback=true]"),
    );
    await button("关闭编辑");
    assert.equal(
      document.querySelector("[data-module=ledger] [data-editing-fallback=true]"),
      null,
    );
    assert.equal(
      document
        .querySelector<HTMLButtonElement>(
          "[data-module=ledger] > form button[type=submit]",
        )
        ?.hasAttribute("disabled"),
      false,
    );

    // 饮食同理：同步删掉编辑中条目时可正常关闭编辑
    await openJournal("nutrition");
    await fill("[data-module=nutrition] > section input[name=food]", "鸡蛋");
    await button("记下");
    await click('[aria-label="编辑饮食：鸡蛋"]');
    localStorage.setItem(keys.nutrition, "[]");
    await act(async () => {
      window.dispatchEvent(
        new window.StorageEvent("storage", {
          key: keys.nutrition,
          newValue: "[]",
        }),
      );
    });
    assert.ok(
      document.querySelector(
        "[data-module=nutrition] [data-editing-fallback=true]",
      ),
    );
    await button("关闭编辑");
    assert.equal(
      document.querySelector(
        "[data-module=nutrition] [data-editing-fallback=true]",
      ),
      null,
    );
  } finally {
    process.env = env;
    await close();
  }
});
