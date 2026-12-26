import { test } from "node:test";
import assert from "node:assert/strict";
import React, { act } from "react";
import { JSDOM } from "jsdom";
import { todayKey } from "../src/lib/workout-utils";
import { keys, empty, type Backup } from "../src/lib/storage";

function setup() {
  const dom = new JSDOM("<div id='root'></div>", { url: "https://local.test" });
  const { window } = dom;
  const { document, localStorage } = window;
  window.HTMLElement.prototype.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.scrollTo = () => {};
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
  const App = require("../src/components/FitnessApp").default;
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
        (b) => b.textContent?.trim() === text,
      );
      assert.ok(el, text);
      el.click();
    });
  const render = async () =>
    act(async () => root.render(React.createElement(App)));
  const close = async () => {
    await act(async () => root.unmount());
    window.close();
  };
  return { document, window, localStorage, click, button, render, close };
}
test("真实组件交互：按组不触发打卡，切换四个模块保留休息与有氧，换动作重置", async () => {
  const { document, window, localStorage, click, button, render, close } =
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
    await button("今天吃稳了 · 打卡");
    assert.equal(localStorage.getItem(keys.nutrition), null);
    assert.equal(
      document.querySelector(today)?.getAttribute("data-nutrition"),
      "true",
    );
    await button("今天吃稳了 ✓");
    assert.equal(
      document.querySelector(today)?.getAttribute("data-nutrition"),
      "false",
    );
    const select = document.querySelector<HTMLSelectElement>(
      '[aria-label="记录日期"]',
    )!;
    await act(async () => {
      select.selectedIndex = 1;
      select.dispatchEvent(new window.Event("change", { bubbles: true }));
    });
    await button("今天吃稳了 · 打卡");
    assert.equal(
      JSON.parse(localStorage.getItem(keys.checkins)!)[select.value].nutrition,
      true,
    );
    await click("[data-module-target=equipment]");
    await click(calendar + " button:nth-last-child(2)");
    assert.match(
      document.querySelector(calendar + ' [role="status"]')!.textContent!,
      /饮食 ✓/,
    );
    await click("[data-module-target=training]");
    // 继续验证训练表单与计时器。

    assert.equal(document.querySelectorAll(".app-tabbar button").length, 4);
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
    for (const tab of ["equipment", "stretch", "nutrition", "training"]) {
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
    await click("[data-module-target=nutrition]");
    await button("+ 记一餐");
    document.querySelector<HTMLInputElement>("input[name=food]")!.value =
      "豆浆";
    await click("[data-module=nutrition] button[type=submit]");
    assert.equal(
      JSON.parse(localStorage.getItem(keys.nutrition)!)[0].food,
      "豆浆",
    );
    assert.equal(
      JSON.parse(localStorage.getItem(keys.nutrition)!)[0].protein,
      null,
    );
    await click('[aria-label="编辑晚餐：豆浆"]');
    document.querySelector<HTMLInputElement>("input[name=portion]")!.value =
      "一杯";
    await click("[data-module=nutrition] button[type=submit]");
    assert.equal(
      JSON.parse(localStorage.getItem(keys.nutrition)!)[0].portion,
      "一杯",
    );
    await click('[aria-label="编辑晚餐：豆浆"]');
    await button("删除");
    assert.equal(JSON.parse(localStorage.getItem(keys.nutrition)!).length, 0);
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

test("会话恢复、静默合并、离线重试、冲突手动处理与注册", async () => {
  const { document, window, localStorage, click, button, render, close } =
    setup();
  const env = process.env;
  process.env = {
    ...env,
    NEXT_PUBLIC_SUPABASE_URL: "https://local.test",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "test",
  };
  const originalFetch = globalThis.fetch;
  const actions: string[] = [];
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
  const email = "test@example.org";
  globalThis.fetch = async (_, init) => {
    const { action, data } = JSON.parse(String(init?.body));
    actions.push(action);
    if (action === "status" || action === "login")
      return Response.json({ owner: "one", email });
    if (action === "read") {
      if (mode === "offline") throw new TypeError("offline");
      return Response.json({ data: cloud, revision: 1 });
    }
    if (action === "write") {
      if (mode === "conflict") return Response.json({}, { status: 409 });
      cloud = data;
    }
    if (action === "signup")
      return Response.json({ owner: null, email, needsConfirmation: true });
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
    assert.deepEqual(actions, ["status"]);
    await click(".exercise-check input");
    await click("[data-module-target=nutrition]");
    await button("今天吃稳了 · 打卡");
    await button("+ 记一餐");
    const draft = document.querySelector<HTMLInputElement>("input[name=food]")!;
    draft.value = "酸奶";
    assert.ok(localStorage.getItem(keys.checkins));
    assert.deepEqual(actions, ["status"]);
    await flush();
    assert.deepEqual(actions, ["status", "read", "write"]);
    assert.equal(cloud.checkins[todayKey()].nutrition, true);
    assert.ok(localStorage.getItem(keys.notes)?.includes("云端小记"));
    assert.equal(pending, undefined);
    assert.ok(draft.isConnected && draft.value === "酸奶");
    assert.ok(document.querySelector(".rest-player"));
    mode = "offline";
    await button("今天吃稳了 ✓");
    await flush();
    assert.match(document.body.textContent!, /已保存在本机，联网后同步/);
    mode = "conflict";
    await act(async () => {
      window.dispatchEvent(new window.Event("online"));
    });
    await flush();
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
    await button("今天吃稳了 · 打卡");
    await flush();
    assert.equal(dialogs, 0);
    assert.match(document.body.textContent!, /云端有新改动/);
    await button("一键同步");
    assert.equal(dialogs, 1);
    assert.equal(cloud.checkins[day].nutrition, true);
    cloud = { ...cloud, profile: { ...cloud.profile, goal: "fatLoss" } };
    await act(async () => {
      window.dispatchEvent(new window.Event("online"));
    });
    await flush();
    assert.match(document.body.textContent!, /云端有新改动/);
    assert.ok(document.querySelector(".rest-player"));
    assert.ok(draft.isConnected && draft.value === "酸奶");
    assert.equal(dialogs, 1);
    await button("退出登录");
    assert.ok(localStorage.getItem(keys.checkins));
    await button("注册");
    const password = document.querySelector<HTMLInputElement>(
      "input[name=password]",
    )!;
    assert.equal(password.minLength, 6);
    document.querySelector<HTMLInputElement>("input[name=email]")!.value =
      email;
    password.value = "sample123";
    await button("注册");
    assert.equal(actions.at(-1), "signup");
    assert.match(document.body.textContent!, /请到邮箱确认/);
  } finally {
    globalThis.fetch = originalFetch;
    process.env = env;
    await close();
  }
});
