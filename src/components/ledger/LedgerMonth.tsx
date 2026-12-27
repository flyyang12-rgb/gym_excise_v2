"use client";

import { useMemo, useState } from "react";
import {
  monthSummary,
  formatFen,
  shiftMonth,
  type LedgerEntry,
} from "@/lib/ledger";
import { EditIcon, friendlyDate } from "../journal/JournalControls";
import ui from "../journal/Journal.module.css";
import styles from "./LedgerModule.module.css";

interface Props {
  entries: LedgerEntry[];
  month: string;
  today: string;
  disabled: boolean;
  onMonth: (month: string) => void;
  onEdit: (entry: LedgerEntry) => void;
}

function monthLabel(month: string) {
  return month.slice(0, 4) + "年" + Number(month.slice(-2)) + "月";
}

export function entryDescription(entry: LedgerEntry) {
  return (
    (entry.type === "expense" ? "支出" : "收入") +
    formatFen(entry.amountFen) +
    "元" +
    (entry.note ? "，" + entry.note : "")
  );
}

export default function LedgerMonth({
  entries,
  month,
  today,
  disabled,
  onMonth,
  onEdit,
}: Props) {
  const current = today.slice(0, 7);
  const [page, show] = useState({ month, limit: 50 });
  const months = useMemo(
    () =>
      Array.from(
        new Set([
          current,
          month,
          ...entries.map((row) => row.date.slice(0, 7)),
        ]),
      )
        .sort()
        .reverse(),
    [current, entries, month],
  );
  const { income, expense, balance, days } = useMemo(
    () => monthSummary(entries, month),
    [entries, month],
  );
  // 合计始终用整月明细。长账本按批渲染，避免拖慢后台的训练页。
  const limit = month === page.month ? page.limit : 50;
  const visible = [];
  let count = 0;
  for (const { day, rows } of days) {
    if (count < limit)
      visible.push({
        day,
        total: rows.length,
        rows: rows.slice(0, limit - count),
      });
    count += rows.length;
  }
  const totals = [
    ["支出", formatFen(expense)],
    ["收入", formatFen(income)],
    ["结余", formatFen(balance)],
  ];

  return (
    <section aria-label="月度收支">
      <div className={styles.monthBar}>
        <button
          type="button"
          aria-label="上个月"
          onClick={() => onMonth(shiftMonth(month, -1))}
          disabled={month === "0001-01"}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20">
            <path d="m12 5-5 5 5 5" />
          </svg>
        </button>
        <label className={styles.monthPicker}>
          {monthLabel(month)}
          <select
            aria-label="查看月份"
            value={month}
            onChange={(e) => onMonth(e.target.value)}
          >
            {months.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          aria-label="下个月"
          onClick={() => onMonth(shiftMonth(month, 1))}
          disabled={month >= months[0]}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20">
            <path d="m8 5 5 5-5 5" />
          </svg>
        </button>
        {month !== current && (
          <button
            type="button"
            className={styles.thisMonth}
            onClick={() => onMonth(current)}
          >
            回本月
          </button>
        )}
      </div>
      <dl
        className={styles.totals}
        data-wide={totals.some(([, value]) => value.length > 8)}
        aria-label="月度合计（元）"
        aria-live="polite"
      >
        {totals.map(([label, amount]) => (
          <div key={label}>
            <dt>{label}（元）</dt>
            <dd>{amount}</dd>
          </div>
        ))}
      </dl>
      {visible.length ? (
        visible.map(({ day, rows, total }) => (
          <section key={day} aria-label={day + " 收支"}>
            <div className={ui.sectionTitle}>
              <h3>{friendlyDate(day, today)}</h3>
              <span className={ui.muted}>{total} 笔</span>
            </div>
            <ul className={ui.list}>
              {rows.map((entry) => {
                const spend = entry.type === "expense";
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className={ui.item + " " + styles.entry}
                      data-type={entry.type}
                      data-long={entry.note.length > 12}
                      aria-label={"编辑" + entryDescription(entry)}
                      disabled={disabled}
                      onClick={() => onEdit(entry)}
                    >
                      <span className={styles.arrow} aria-hidden="true">
                        <svg viewBox="0 0 20 20">
                          <path d="M5 15 15 5M5 5h10v10" />
                        </svg>
                      </span>
                      <span className={styles.note}>
                        {entry.note || (spend ? "支出" : "收入")}
                      </span>
                      <strong>
                        {spend ? "−" : "+"}
                        {formatFen(entry.amountFen)}
                      </strong>
                      <EditIcon />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      ) : (
        <p className={ui.empty}>
          {month === current ? "这个月还没有收支记录" : "这个月没有收支记录"}
        </p>
      )}
      {count > limit && (
        <button
          type="button"
          className={ui.secondary + " " + styles.more}
          onClick={() => show({ month, limit: limit + 50 })}
        >
          再看 {Math.min(count - limit, 50)} 笔
        </button>
      )}
    </section>
  );
}
