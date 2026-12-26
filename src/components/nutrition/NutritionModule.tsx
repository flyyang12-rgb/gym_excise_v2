"use client";

import { useState } from "react";
import { mealGuide } from "@/data/nutrition-guide";
import { createId, type Meal, type Backup } from "@/lib/storage";
import { todayKey } from "@/lib/workout-utils";
import type { GoalKey } from "@/types/fitness";
import styles from "./NutritionModule.module.css";
import ui from "../Records.module.css";

const labels = {
  breakfast: "早餐",
  lunch: "午餐",
  dinner: "晚餐",
  snack: "加餐",
};
const nutrients = {
  calories: "热量 (kcal)",
  protein: "蛋白质 (g)",
  carbs: "碳水 (g)",
  fat: "脂肪 (g)",
};

function newMeal(date: string, food = "", portion = ""): Meal {
  return {
    date,
    id: createId(),
    meal: "dinner",
    food,
    portion,
    calories: null,
    protein: null,
    carbs: null,
    fat: null,
  };
}

interface Props {
  active: boolean;
  goal: GoalKey;
  train: boolean;
  today: string;
  records: Meal[];
  checkins: Backup["checkins"];
  onCheckin: (day: string, done: boolean) => void;
  onChange: (next: Meal[]) => void;
}

export default function NutritionModule({
  active,
  goal,
  train,
  today,
  records,
  checkins,
  onCheckin,
  onChange,
}: Props) {
  const [selected, select] = useState("");
  const date = selected || today;
  const checked = !!checkins[date]?.nutrition;
  const [edit, setEdit] = useState<Meal | null>(null);
  const items = records.filter((r) => r.date === date);
  const recent = records[0];
  const isEditingExisting = Boolean(
    edit && records.some((r) => r.id === edit.id),
  );

  const save = (meal: Meal) => {
    onChange([meal, ...records.filter((r) => r.id !== meal.id)]);
    setEdit(null);
  };

  return (
    <section
      hidden={!active}
      data-module="nutrition"
      className={"app-module app-module-page" + (active ? " is-active" : "")}
      aria-label="饮食模块"
    >
      <section className={styles.guide}>
        <p className="panel-tag">
          {goal === "muscleGain" ? "增肌" : "减脂"} ·{" "}
          {train ? "训练日" : "休息日"}
        </p>
        <h2>今天怎么吃</h2>
        <p>
          全天搭配可参考每餐一掌心蛋白 / 一拳主食 / 两拳蔬菜，按饥饿感调整。
        </p>
        <div className={styles.times}>
          {mealGuide(goal, train).map(({ title, time, options }) => (
            <article key={title}>
              <small>{time}</small>
              <h3>{title}</h3>
              {options.map((text) => (
                <p key={text}>{text}</p>
              ))}
            </article>
          ))}
        </div>
      </section>

      <section className={styles.logs}>
        <div className={styles.logsHead}>
          <h3>{selected ? "饮食快记" : "今日饮食快记"}</h3>
          <select
            className={styles.dateSelect}
            aria-label="记录日期"
            value={selected}
            onChange={(e) => {
              select(e.target.value);
              setEdit(null);
            }}
          >
            {Array.from({ length: 7 }, (_, i) => {
              const d = new Date(today + "T12:00:00");
              d.setDate(d.getDate() - i);
              const day = todayKey(d);
              return (
                <option key={day} value={i ? day : ""}>
                  {i ? day.slice(5) : "今天"}
                </option>
              );
            })}
          </select>
        </div>

        <button
          className={styles.checkin}
          type="button"
          aria-pressed={checked}
          onClick={() => onCheckin(date, !checked)}
        >
          {checked ? "今天吃稳了 ✓" : "今天吃稳了 · 打卡"}
        </button>
        <p className={styles.muted}>想记就记，份量和营养都可以留空。</p>

        <div className={ui.row}>
          <button
            type="button"
            className={ui.primary}
            onClick={() => setEdit(newMeal(date))}
          >
            + 记一餐
          </button>
          {recent && (
            <button
              type="button"
              onClick={() => save({ ...recent, id: createId(), date })}
            >
              + 再来一份{recent.food}
            </button>
          )}
        </div>

        {edit && (
          <form
            key={edit.id}
            className={ui.block}
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const food = String(form.get("food")).trim();
              if (!food) return;
              const next = {
                ...edit,
                meal: form.get("meal") as Meal["meal"],
                food,
                portion: String(form.get("portion")).trim(),
              };
              for (const key of Object.keys(
                nutrients,
              ) as (keyof typeof nutrients)[])
                next[key] = form.get(key) ? Number(form.get(key)) : null;
              save(next);
            }}
          >
            <div className={ui.row}>
              <select aria-label="餐次" name="meal" defaultValue={edit.meal}>
                {Object.entries(labels).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <input
                aria-label="食物名"
                placeholder="吃了什么，比如鸡蛋和牛奶"
                required
                pattern=".*\S.*"
                name="food"
                maxLength={120}
                defaultValue={edit.food}
              />
              <input
                aria-label="份量"
                placeholder="份量（选填）"
                name="portion"
                maxLength={60}
                defaultValue={edit.portion}
              />
            </div>

            <details>
              <summary>营养信息（可选）</summary>
              <div className={ui.row}>
                {Object.entries(nutrients).map(([k, label]) => (
                  <label key={k}>
                    {label}
                    <input
                      name={k}
                      type="number"
                      step="any"
                      min="0"
                      max="10000"
                      defaultValue={edit[k as keyof typeof nutrients] ?? ""}
                    />
                  </label>
                ))}
              </div>
            </details>

            <div className={ui.row}>
              <button type="submit" className={ui.primary}>
                保存
              </button>
              <button
                type="button"
                className={ui.ghost}
                onClick={() => setEdit(null)}
              >
                取消
              </button>
              {isEditingExisting && (
                <button
                  type="button"
                  className={ui.danger}
                  onClick={() => {
                    onChange(records.filter((x) => x.id !== edit.id));
                    setEdit(null);
                  }}
                >
                  删除
                </button>
              )}
            </div>
          </form>
        )}

        <div className={styles.list} aria-live="polite">
          {items.map((r) => (
            <button
              key={r.id}
              type="button"
              className={styles.itemButton}
              aria-label={`编辑${labels[r.meal]}：${r.food}`}
              onClick={() => setEdit(r)}
            >
              <span>
                <strong>{labels[r.meal]}</strong> · {r.food}
                {r.portion ? ` ${r.portion}` : ""}
              </span>
              <span className={styles.itemMeta}>修改</span>
            </button>
          ))}
        </div>
      </section>
    </section>
  );
}
