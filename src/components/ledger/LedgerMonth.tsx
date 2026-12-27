"use client";

import { useMemo, useRef, useState, useEffect, type FormEvent } from "react";
import {
  monthSummary,
  formatFen,
  shiftMonth,
  type LedgerEntry,
} from "@/lib/ledger";
import {
  DayField,
  EditActions,
  EditIcon,
  friendlyDate,
} from "../journal/JournalControls";
import ui from "../journal/Journal.module.css";
import styles from "./LedgerModule.module.css";

export type LedgerDraft = Pick<LedgerEntry, "date" | "type" | "note"> & {
  amount: string;
};

interface Props {
  entries: LedgerEntry[];
  month: string;
  today: string;
  disabled: boolean;
  editing: {
    original: LedgerEntry;
    draft: LedgerDraft;
    stale: boolean;
    error: string;
    busy: boolean;
    focusAmountNonce: number;
  } | null;
  restoreFocusId: string | null;
  onFocusRestored: () => void;
  onMonth: (month: string) => void;
  onEdit: (entry: LedgerEntry) => void;
  onEditChange: (patch: Partial<LedgerDraft>) => void;
  onEditSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onEditCancel: () => void;
  onEditDelete: (neighborId?: string) => void;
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
  editing,
  restoreFocusId,
  onFocusRestored,
  onMonth,
  onEdit,
  onEditChange,
  onEditSubmit,
  onEditCancel,
  onEditDelete,
}: Props) {
  const current = today.slice(0, 7);
  const [page, show] = useState({ month, limit: 50 });
  const containerRef = useRef<HTMLElement>(null);
  const editAmountRef = useRef<HTMLInputElement>(null);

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
  const visibleRows = visible.flatMap((group) => group.rows);
  const editingVisible =
    !!editing && visibleRows.some((r) => r.id === editing.original.id);

  useEffect(() => {
    if (!editing || !editingVisible) return;
    const id = requestAnimationFrame(() => {
      const input = editAmountRef.current;
      if (!input) return;
      input.focus();
      input.scrollIntoView?.({ block: "center", behavior: "auto" });
    });
    return () => cancelAnimationFrame(id);
  }, [editing?.original.id, editingVisible, editing?.focusAmountNonce]);

  useEffect(() => {
    if (!restoreFocusId || editing) return;
    const id = requestAnimationFrame(() => {
      containerRef.current
        ?.querySelector<HTMLButtonElement>(
          `[data-entry-id="${restoreFocusId}"]`,
        )
        ?.focus({ preventScroll: true });
      onFocusRestored();
    });
    return () => cancelAnimationFrame(id);
  }, [restoreFocusId, editing, month, onFocusRestored]);

  const totals = [
    ["支出", formatFen(expense)],
    ["收入", formatFen(income)],
    ["结余", formatFen(balance)],
  ];

  function handleDelete() {
    if (!editing) return;
    const idx = visibleRows.findIndex((r) => r.id === editing.original.id);
    const neighborId = visibleRows[idx + 1]?.id ?? visibleRows[idx - 1]?.id;
    onEditDelete(neighborId);
  }

  return (
    <section ref={containerRef} aria-label="月度收支">
      <div className={styles.monthBar}>
        <button
          type="button"
          aria-label="上个月"
          onClick={() => onMonth(shiftMonth(month, -1))}
          disabled={month === "0001-01" || !!editing}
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
            disabled={!!editing}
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
          disabled={month >= months[0] || !!editing}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20">
            <path d="m8 5 5 5-5 5" />
          </svg>
        </button>
        {month !== current && (
          <button
            type="button"
            className={styles.thisMonth}
            disabled={!!editing}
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

      {editing && !editingVisible && (
        <div data-editing-fallback="true" className={ui.inlineEdit}>
          <p role="alert" className={ui.error}>
            这笔账已被更新、移出当前列表或删除，关闭后可查看最新账目。
          </p>
          <div className={ui.actions}>
            <button
              type="button"
              className={ui.secondary}
              onClick={onEditCancel}
            >
              关闭编辑
            </button>
          </div>
        </div>
      )}

      {visible.length ? (
        visible.map(({ day, rows, total }) => (
          <section key={day} aria-label={day + " 收支"}>
            <div className={ui.sectionTitle}>
              <h3>{friendlyDate(day, today)}</h3>
              <span className={ui.muted}>{total} 笔</span>
            </div>
            <ul className={ui.list}>
              {rows.map((entry) => {
                const isEditing = editing?.original.id === entry.id;
                const spend = entry.type === "expense";
                if (isEditing && editing) {
                  const form = editing.draft;
                  return (
                    <li key={entry.id}>
                      <form
                        data-editing="true"
                        className={ui.inlineEdit}
                        aria-label="修改账目"
                        onSubmit={onEditSubmit}
                        autoComplete="off"
                      >
                        <div className={styles.top}>
                          <div
                            role="group"
                            aria-label="修改收支类型"
                            className={styles.switcher}
                          >
                            {(["expense", "income"] as const).map((type) => (
                              <button
                                key={type}
                                type="button"
                                aria-pressed={form.type === type}
                                disabled={editing.busy}
                                onClick={() => onEditChange({ type })}
                              >
                                {type === "expense" ? "支出" : "收入"}
                              </button>
                            ))}
                          </div>
                          <div className={styles.topRight}>
                            <DayField
                              today={today}
                              value={form.date || today}
                              label="修改记账日期"
                              onChange={(d) => onEditChange({ date: d })}
                              disabled={editing.busy}
                            />
                          </div>
                        </div>
                        <label
                          className={styles.amount}
                          data-long={form.amount.length > 8}
                        >
                          <span aria-hidden="true">¥</span>
                          <input
                            ref={editAmountRef}
                            type="text"
                            inputMode="decimal"
                            name="amount"
                            aria-label="修改金额（元）"
                            value={form.amount}
                            disabled={editing.busy}
                            placeholder="0.00"
                            onChange={(e) =>
                              onEditChange({ amount: e.currentTarget.value })
                            }
                          />
                        </label>
                        <input
                          type="text"
                          name="note"
                          className={ui.field}
                          aria-label="修改备注（选填）"
                          maxLength={60}
                          disabled={editing.busy}
                          value={form.note}
                          placeholder={
                            form.type === "expense"
                              ? "用途（选填）"
                              : "来源（选填）"
                          }
                          onChange={(e) =>
                            onEditChange({ note: e.currentTarget.value })
                          }
                        />
                        {editing.stale && (
                          <p role="alert" className={ui.error}>
                            这笔账已更新，取消后可查看。
                          </p>
                        )}
                        {editing.error && (
                          <p role="alert" className={ui.error}>
                            {editing.error}
                          </p>
                        )}
                        <EditActions
                          description={
                            "这笔" + entryDescription(editing.original)
                          }
                          disabled={editing.busy || editing.stale}
                          onCancel={onEditCancel}
                          onDelete={handleDelete}
                        />
                      </form>
                    </li>
                  );
                }
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      data-entry-id={entry.id}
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
