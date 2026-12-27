"use client";

import { type FormEvent, useState } from "react";
import { createId, type Meal, type Backup } from "@/lib/storage";
import { Conflict, equal } from "@/lib/sync";
import {
  DayField,
  EditActions,
  EditIcon,
  friendlyDate,
  previousDays,
} from "../journal/JournalControls";
import ui from "../journal/Journal.module.css";
import styles from "./NutritionModule.module.css";

interface Props {
  active: boolean;
  today: string;
  records: Meal[];
  checkins: Backup["checkins"];
  onChange: (item: Meal, action: "add" | "edit" | "delete") => Promise<void>;
}

function Bowl() {
  return (
    <svg
      className={styles.bowl}
      viewBox="0 0 128 94"
      aria-hidden="true"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="74" cy="45" r="39" fill="var(--paper)" />
      <g stroke="var(--ink)" strokeWidth="2.6">
        <path d="m68 53 44-41M76 54l44-31" />
        <path
          fill="var(--accent-soft)"
          d="M23 49q3-15 18-14 6-9 15-4 10-5 17 6 11 1 13 12"
        />
        <path d="M45 42l3-2m13-2 3 1" />
        <path
          fill="var(--accent-solid)"
          d="M18 48h77c-2 17-19 31-38 31S22 66 18 48Z"
        />
        <path d="M44 77v6h24v-6M19 54h75" />
        <path d="M32 61q3 5 9 7" stroke="var(--on-accent)" />
      </g>
      <path
        d="M34 26c-6-6 5-8 0-14m13 10c-6-7 6-9 0-16m14 16c-5-5 4-7 0-11"
        stroke="var(--accent-deep)"
        strokeWidth="2.5"
      />
    </svg>
  );
}

export default function NutritionModule({
  active,
  today,
  records,
  checkins,
  onChange,
}: Props) {
  const [selected, select] = useState("");
  const day = selected || today;
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<Meal | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const days = previousDays(today, 7);
  const items = records.filter((r) => r.date === day);
  const logged = new Set(records.map((r) => r.date));
  const stale =
    editing &&
    !equal(
      editing,
      records.find((row) => row.id === editing.id),
    );

  function chooseDate(date: string) {
    select(date === today ? "" : date);
    setError("");
  }

  async function save(item: Meal, action: "add" | "edit" | "delete") {
    if (busy || stale) return;
    setBusy(true);
    try {
      await onChange(item, action);
      if (action === "add") setDrafts((old) => ({ ...old, [day]: "" }));
      setEditing(null);
      setError("");
      if (day === today) select("");
    } catch (e) {
      setError(
        e instanceof Conflict
          ? "记录有变动，请核对后重试。"
          : "没能保存，请检查浏览器存储空间。",
      );
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const food = String(new FormData(e.currentTarget).get("food") ?? "").trim();
    if (!food || food.length > 120) {
      setError("写下吃了什么，最多 120 个字。");
      return;
    }
    if (stale) return;
    if (editing) save({ ...editing, food }, "edit");
    else save({ id: createId(), date: day, food }, "add");
  }

  return (
    <section
      hidden={!active}
      data-module="nutrition"
      className={"app-module " + ui.page + (active ? " is-active" : "")}
      aria-label="饮食模块"
    >
      <section className={ui.hero}>
        <div className={styles.head}>
          <div>
            <DayField
              today={today}
              value={day}
              label="记录日期"
              onChange={chooseDate}
              disabled={busy || !!editing}
            />
            <h2>{editing ? "修改饮食记录" : "吃了什么？"}</h2>
          </div>
          <Bowl />
        </div>
        <form
          key={editing ? "edit:" + editing.id : "new"}
          onSubmit={submit}
          autoComplete="off"
        >
          <div className={styles.inputRow}>
            <input
              className={ui.field}
              aria-label="吃了什么"
              placeholder="比如豆浆和鸡蛋"
              readOnly={busy}
              name="food"
              maxLength={120}
              autoFocus={!!editing}
              defaultValue={editing?.food}
              value={editing ? undefined : (drafts[day] ?? "")}
              onChange={(e) => {
                const text = e.currentTarget.value;
                if (!editing) {
                  setDrafts((old) => ({ ...old, [day]: text }));
                  if (day === today) select(text ? day : "");
                }
                setError("");
              }}
            />
            {!editing && (
              <button type="submit" disabled={busy} className={ui.primary}>
                记下
              </button>
            )}
          </div>
          {editing && (
            <EditActions
              disabled={busy || !!stale}
              description={"「" + editing.food + "」"}
              onCancel={() => {
                setEditing(null);
                setError("");
              }}
              onDelete={() => save(editing, "delete")}
            />
          )}
          {stale && (
            <p role="alert" className={ui.error}>
              记录已更新，取消后可查看。
            </p>
          )}
          {error && (
            <p role="alert" className={ui.error}>
              {error}
            </p>
          )}
        </form>
      </section>

      <div className={styles.week} role="group" aria-label="最近七天">
        {days.map((date) => (
          <button
            key={date}
            type="button"
            aria-label={
              friendlyDate(date, today) + (logged.has(date) ? "，有记录" : "")
            }
            aria-pressed={date === day}
            disabled={busy || !!editing}
            onClick={() => chooseDate(date)}
          >
            <span>
              {date === today
                ? "今天"
                : "周" +
                  "日一二三四五六"[new Date(date + "T12:00:00").getDay()]}
            </span>
            <strong>{Number(date.slice(-2))}</strong>
            <i data-logged={logged.has(date)} />
          </button>
        ))}
      </div>

      <div className={ui.sectionTitle}>
        <h3>
          {day === today ? "今天的记录" : friendlyDate(day, today) + "的记录"}
        </h3>
        <span className={ui.muted} role="status">
          {items.length} 条
        </span>
      </div>
      {items.length ? (
        <ul className={ui.list} aria-label="饮食记录">
          {items.map((record) => (
            <li key={record.id}>
              <button
                type="button"
                className={ui.item}
                disabled={busy || !!editing}
                aria-label={"编辑饮食：" + record.food}
                onClick={() => {
                  setError("");
                  select(day);
                  setEditing(record);
                }}
              >
                <span>{record.food}</span>
                <EditIcon />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={ui.empty}>
          {checkins[day]?.nutrition && !checkins[day].nutritionFromFood
            ? "这天有旧版饮食打卡，没有食物明细。"
            : day === today
              ? "今天还没有记录"
              : "这天没有饮食记录"}
        </p>
      )}
    </section>
  );
}
