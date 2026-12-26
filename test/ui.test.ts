import { test } from "node:test";
import assert from "node:assert/strict";
import React, { act } from "react";
import { JSDOM } from "jsdom";
import { keys } from "../src/lib/storage";

test("真实组件交互：按组不触发打卡，切换四个模块保留休息与有氧，换动作重置", async () => {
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
  try {
    await act(async () => root.render(React.createElement(App)));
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
    await act(async () => root.unmount());
    window.close();
  }
});
