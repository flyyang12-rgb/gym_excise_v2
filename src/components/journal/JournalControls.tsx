"use client";

import { useState } from "react";
import { todayKey } from "@/lib/workout-utils";
import styles from "./Journal.module.css";

export function friendlyDate(date: string, today: string) {
  const [year, month, day] = date.split("-");
  const when = Number(month) + "月" + Number(day) + "日";
  if (date === today) return "今天 · " + when;
  return year === today.slice(0, 4) ? when : year + "年" + when;
}

export function previousDays(today: string, count: number) {
  const d = new Date(today + "T12:00:00");
  return Array.from({ length: count }, () => {
    const day = todayKey(d);
    d.setDate(d.getDate() - 1);
    return day;
  }).reverse();
}

export function DayField({
  today,
  value,
  label,
  onChange,
  disabled = false,
}: {
  today: string;
  value: string;
  label: string;
  onChange: (day: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className={styles.date}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M7 3v4m10-4v4M3 10h18m-13 5h3" />
      </svg>
      <span aria-hidden="true">{friendlyDate(value, today)}</span>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="m4 6 4 4 4-4" />
      </svg>
      <input
        type="date"
        aria-label={label}
        min="0001-01-01"
        max={today}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const next = event.currentTarget.value;
          if (next && event.currentTarget.validity.valid) onChange(next);
        }}
      />
    </label>
  );
}

export function EditIcon() {
  return (
    <svg className={styles.editIcon} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M13 5H6a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-6" />
      <path d="M9 15l1-4 8-8a2.12 2.12 0 0 1 3 3l-8 8-4 1Zm7-10 3 3" />
    </svg>
  );
}

export function EditActions({
  description,
  onCancel,
  onDelete,
  disabled = false,
}: {
  description: string;
  onCancel: () => void;
  onDelete: () => void;
  disabled?: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  return confirming ? (
    <div className={styles.confirm}>
      <p role="status">删除{description}？</p>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.ghost}
          onClick={() => setConfirming(false)}
        >
          保留
        </button>
        <button
          type="button"
          disabled={disabled}
          className={styles.primary}
          onClick={onDelete}
        >
          确认删除
        </button>
      </div>
    </div>
  ) : (
    <div className={styles.actions}>
      <button
        type="button"
        disabled={disabled}
        className={styles.danger}
        onClick={() => setConfirming(true)}
      >
        删除
      </button>
      <button type="button" className={styles.ghost} onClick={onCancel}>
        取消
      </button>
      <button type="submit" disabled={disabled} className={styles.primary}>
        保存修改
      </button>
    </div>
  );
}
