"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import { createId } from "@/lib/storage";
import { Conflict, equal } from "@/lib/sync";
import {
  entrySchema,
  formatFen,
  parseFen,
  type LedgerEntry,
} from "@/lib/ledger";
import { DayField } from "../journal/JournalControls";
import LedgerMonth, { type LedgerDraft } from "./LedgerMonth";
import styles from "./LedgerModule.module.css";
import ui from "../journal/Journal.module.css";

const initial: LedgerDraft = { date: "", type: "expense", amount: "", note: "" };

interface Props {
  active: boolean;
  today: string;
  entries: LedgerEntry[];
  onChange: (entries: LedgerEntry[]) => Promise<void>;
}

export default function LedgerModule({
  active,
  today,
  entries,
  onChange,
}: Props) {
  const [draft, setDraft] = useState<LedgerDraft>(initial);
  const [edit, setEdit] = useState<{
    original: LedgerEntry;
    draft: LedgerDraft;
  } | null>(null);
  const [selectedMonth, setSelectedMonth] = useState("");
  const [addError, setAddError] = useState("");
  const [editError, setEditError] = useState("");
  const [focusAmountNonce, setFocusAmountNonce] = useState(0);
  const [restoreFocusId, setRestoreFocusId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);
  const current = today.slice(0, 7);
  const date = draft.date || today;
  const stale =
    !!edit &&
    !equal(
      edit.original,
      entries.find((item) => item.id === edit.original.id),
    );

  function chooseMonth(month: string) {
    setSelectedMonth(month === current ? "" : month);
  }

  function updateAdd(patch: Partial<LedgerDraft>) {
    setAddError("");
    // 开始输入后固定记录日期，避免午夜切日把草稿悄悄移到第二天。
    setDraft((prev) => ({ ...prev, date: prev.date || today, ...patch }));
  }

  function updateEdit(patch: Partial<LedgerDraft>) {
    setEditError("");
    setEdit((prev) =>
      prev ? { ...prev, draft: { ...prev.draft, ...patch } } : null,
    );
  }

  function beginEdit(item: LedgerEntry) {
    const { date: itemDate, note, type, amountFen } = item;
    setEditError("");
    // 固定当前浏览月份，避免午夜跨月时正在编辑的条目离开视图。
    setSelectedMonth(itemDate.slice(0, 7));
    setEdit({
      original: item,
      draft: {
        date: itemDate,
        note,
        type,
        amount: formatFen(amountFen, false),
      },
    });
  }

  async function commit(nextEntries: LedgerEntry[], isEdit: boolean) {
    if (busy) return false;
    setBusy(true);
    if (isEdit) setEditError("");
    else setAddError("");
    try {
      await onChange(nextEntries);
      return true;
    } catch (err) {
      const msg =
        err instanceof Conflict
          ? "账本有变动，请核对后重试。"
          : "没能保存，请检查浏览器存储空间。";
      if (isEdit) setEditError(msg);
      else setAddError(msg);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submitAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || edit) return;
    const amountFen = parseFen(draft.amount);
    if (amountFen === null) {
      setAddError("请输入 0.01 至 99,999,999.99 元，最多两位小数。");
      amountRef.current?.focus();
      return;
    }
    if (date > today) {
      setAddError("请选择今天或更早的日期。");
      return;
    }
    const result = entrySchema.safeParse({
      id: createId(),
      date,
      type: draft.type,
      amountFen,
      note: draft.note,
    });
    if (!result.success) {
      setAddError("请检查日期和备注。");
      return;
    }
    if (await commit([result.data, ...entries], false)) {
      setDraft(initial);
      chooseMonth(date.slice(0, 7));
    }
  }

  async function submitEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!edit || busy || stale) return;
    const form = edit.draft;
    const editDate = form.date || today;
    const amountFen = parseFen(form.amount);
    if (amountFen === null) {
      setEditError("请输入 0.01 至 99,999,999.99 元，最多两位小数。");
      setFocusAmountNonce((n) => n + 1);
      return;
    }
    if (editDate > today) {
      setEditError("请选择今天或更早的日期。");
      return;
    }
    const result = entrySchema.safeParse({
      id: edit.original.id,
      date: editDate,
      type: form.type,
      amountFen,
      note: form.note,
    });
    if (!result.success) {
      setEditError("请检查日期和备注。");
      return;
    }
    const record = result.data;
    const next = entries.map((row) => (row.id === record.id ? record : row));
    if (await commit(next, true)) {
      setRestoreFocusId(record.id);
      setEdit(null);
      chooseMonth(editDate.slice(0, 7));
    }
  }

  async function remove(neighborId?: string) {
    if (!edit || stale) return;
    if (
      await commit(
        entries.filter((row) => row.id !== edit.original.id),
        true,
      )
    ) {
      chooseMonth(edit.original.date.slice(0, 7));
      setRestoreFocusId(neighborId ?? null);
      setEdit(null);
    }
  }

  const clearRestoreFocus = useCallback(() => setRestoreFocusId(null), []);

  return (
    <section
      hidden={!active}
      data-module="ledger"
      aria-label="记账模块"
      className={"app-module " + ui.page + (active ? " is-active" : "")}
    >
      <form
        className={ui.hero}
        aria-label="记一笔"
        onSubmit={submitAdd}
        autoComplete="off"
      >
        <h2 className={ui.heroTitle + " " + ui.wideOnlyTitle}>记账</h2>
        <div className={styles.top}>
          <div role="group" aria-label="收支类型" className={styles.switcher}>
            {(["expense", "income"] as const).map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={draft.type === type}
                disabled={busy}
                onClick={() => updateAdd({ type })}
              >
                {type === "expense" ? "支出" : "收入"}
              </button>
            ))}
          </div>
          <div className={styles.topRight}>
            <DayField
              today={today}
              value={date}
              label="记账日期"
              onChange={(d) => updateAdd({ date: d })}
              disabled={busy}
            />
          </div>
        </div>
        <label className={styles.amount} data-long={draft.amount.length > 8}>
          <span aria-hidden="true">¥</span>
          <input
            ref={amountRef}
            type="text"
            inputMode="decimal"
            name="amount"
            aria-label="金额（元）"
            value={draft.amount}
            disabled={busy}
            placeholder="0.00"
            onChange={(e) => updateAdd({ amount: e.currentTarget.value })}
          />
        </label>
        <div className={styles.noteRow}>
          <input
            type="text"
            name="note"
            className={ui.field}
            aria-label="备注（选填）"
            maxLength={60}
            disabled={busy}
            value={draft.note}
            placeholder={
              draft.type === "expense" ? "用途（选填）" : "来源（选填）"
            }
            onChange={(e) => updateAdd({ note: e.currentTarget.value })}
          />
          <button
            type="submit"
            className={ui.primary}
            disabled={busy || !!edit}
          >
            记一笔
          </button>
        </div>
        {addError && (
          <p role="alert" className={ui.error}>
            {addError}
          </p>
        )}
      </form>
      <LedgerMonth
        month={selectedMonth || current}
        today={today}
        entries={entries}
        disabled={busy || !!edit}
        editing={
          edit
            ? {
                original: edit.original,
                draft: edit.draft,
                stale,
                error: editError,
                busy,
                focusAmountNonce,
              }
            : null
        }
        restoreFocusId={restoreFocusId}
        onFocusRestored={clearRestoreFocus}
        onMonth={chooseMonth}
        onEdit={beginEdit}
        onEditChange={updateEdit}
        onEditSubmit={submitEdit}
        onEditCancel={() => {
          if (!busy) {
            const editedId = edit?.original.id ?? null;
            setEdit(null);
            setEditError("");
            setRestoreFocusId(editedId);
          }
        }}
        onEditDelete={(neighborId) => void remove(neighborId)}
      />
    </section>
  );
}
