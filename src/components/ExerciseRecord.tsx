"use client";

import { ids, optionsFor } from "@/data/exercise-swaps";
import { sessionKey, type Backup, type Session } from "@/lib/storage";
import { lastWeight } from "@/lib/sessions";
import type { PlannedExercise } from "@/types/fitness";
import ui from "./Records.module.css";

export interface RecordProps {
  date: string;
  sessions: Backup["sessions"];
  onSessions: (next: Backup["sessions"]) => void;
  onSwap: (slot: string, id?: string) => void;
}

export default function ExerciseRecord({
  date,
  sessions,
  onSessions,
  onSwap,
  exercise,
  light,
  strength,
}: RecordProps & {
  exercise: PlannedExercise;
  light: boolean;
  strength: boolean;
}) {
  const { slotId, exerciseId, originalName } = exercise;
  const choices = optionsFor(exercise, light);
  const key = sessionKey({ date, slotId, exerciseId });
  const record: Session = sessions[key] ?? {
    date,
    slotId,
    exerciseId,
    weight: null,
    sets: [],
  };
  const previous = lastWeight(sessions, exerciseId, date);

  function update(patch: Partial<Session>) {
    const next = { ...record, ...patch };
    const all = { ...sessions, [key]: next };
    if (next.weight === null && !next.sets.length) delete all[key];
    onSessions(all);
  }

  if (!choices.length && !strength) return null;

  return (
    <div className={ui.recordBar}>
      {strength && (
        <div className={ui.row}>
          <label>
            今日重量（kg）
            <input
              type="number"
              min="0"
              max="999"
              step="any"
              inputMode="decimal"
              placeholder={previous !== null ? String(previous) : "选填"}
              defaultValue={record.weight ?? ""}
              onChange={(e) => {
                const n = e.currentTarget;
                if (n.validity.valid)
                  update({ weight: n.value === "" ? null : n.valueAsNumber });
              }}
              onBlur={(e) => {
                if (!e.currentTarget.validity.valid)
                  e.currentTarget.value = String(record.weight ?? "");
              }}
            />
          </label>
          {previous !== null && <small>上次 {previous} kg</small>}
        </div>
      )}

      {choices.length > 0 && (
        <details>
          <summary>
            换动作{originalName !== exercise.name ? " · 仅今天" : ""}
          </summary>
          <div className={ui.row}>
            {choices.map(({ name }) => (
              <button
                key={name}
                type="button"
                disabled={name === exercise.name}
                onClick={() => onSwap(slotId, ids[name])}
              >
                {name}
              </button>
            ))}
            {originalName !== exercise.name && (
              <button
                type="button"
                className={ui.ghost}
                onClick={() => onSwap(slotId)}
              >
                恢复默认 · {originalName}
              </button>
            )}
          </div>
        </details>
      )}

      {strength && (
        <details>
          <summary>
            按组记录（可选）
            {record.sets.length ? " · " + record.sets.length + " 组" : ""}
          </summary>
          {record.sets.map((set, i) => (
            <div key={i} className={ui.row}>
              <span>
                第 {i + 1} 组 · {set.weight} kg × {set.reps} 次
              </span>
              <button
                type="button"
                className={ui.danger}
                onClick={() =>
                  update({
                    sets: record.sets.filter((_, index) => i !== index),
                  })
                }
              >
                删除
              </button>
            </div>
          ))}
          <form
            className={ui.row}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              update({
                sets: [
                  ...record.sets,
                  {
                    weight: Number(f.get("weight")),
                    reps: Number(f.get("reps")),
                  },
                ],
              });
              e.currentTarget.reset();
            }}
          >
            <label>
              <input
                name="weight"
                type="number"
                inputMode="decimal"
                required
                min="0"
                max="999"
                step="any"
                defaultValue={record.weight ?? ""}
              />
              kg
            </label>
            ×{" "}
            <label>
              <input
                name="reps"
                type="number"
                inputMode="numeric"
                required
                min="1"
                max="999"
              />
              次
            </label>
            <button
              type="submit"
              className={ui.primary}
              disabled={record.sets.length >= 100}
            >
              记一组
            </button>
          </form>
        </details>
      )}
    </div>
  );
}
