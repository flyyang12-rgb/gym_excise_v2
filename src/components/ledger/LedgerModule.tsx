"use client";

import { useRef, useState, type FormEvent } from "react";
import { createId } from "@/lib/storage";
import { Conflict, equal } from "@/lib/sync";
import {
  entrySchema,
  formatFen,
  parseFen,
  type LedgerEntry,
} from "@/lib/ledger";
import { DayField, EditActions } from "../journal/JournalControls";
import LedgerMonth, { entryDescription } from "./LedgerMonth";
import styles from "./LedgerModule.module.css";
import ui from "../journal/Journal.module.css";

type Draft = Pick<LedgerEntry, "date" | "type" | "note"> & { amount: string };
const initial: Draft = { date: "", type: "expense", amount: "", note: "" };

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
  const [draft, setDraft] = useState(initial);
  const [edit, setEdit] = useState<{
    original: LedgerEntry;
    draft: Draft;
  } | null>(null);
  const [selectedMonth, setSelectedMonth] = useState("");
  const [message, say] = useState("");
  const [busy, setBusy] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);
  const current = today.slice(0, 7);
  const form = edit?.draft ?? draft;
  const date = form.date || today;
  const stale =
    !!edit &&
    !equal(
      edit.original,
      entries.find((item) => item.id === edit.original.id),
    );

  function chooseMonth(month: string) {
    setSelectedMonth(month === current ? "" : month);
  }

  function update(patch: Partial<Draft>) {
    say("");
    // 开始输入后固定记录日期，避免午夜切日把草稿悄悄移到第二天。
    const next = { ...form, date, ...patch };
    if (edit) setEdit({ ...edit, draft: next });
    else setDraft(next);
  }

  function beginEdit(item: LedgerEntry) {
    const { date, note, type, amountFen } = item;
    say("");
    setEdit({
      original: item,
      draft: { date, note, type, amount: formatFen(amountFen, false) },
    });
    window.scrollTo({ top: 0, behavior: "instant" });
    amountRef.current?.focus();
  }

  async function commit(entries: LedgerEntry[]) {
    if (busy) return false;
    setBusy(true);
    say("");
    try {
      await onChange(entries);
      return true;
    } catch (err) {
      say(
        err instanceof Conflict
          ? "账本有变动，请核对后重试。"
          : "没能保存，请检查浏览器存储空间。",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || stale) return;
    const amountFen = parseFen(form.amount);
    if (amountFen === null) {
      say("请输入 0.01 至 99,999,999.99 元，最多两位小数。");
      amountRef.current?.focus();
      return;
    }
    if (date > today) {
      say("请选择今天或更早的日期。");
      return;
    }
    const result = entrySchema.safeParse({
      id: edit?.original.id ?? createId(),
      date,
      type: form.type,
      amountFen,
      note: form.note,
    });
    if (!result.success) {
      say("请检查日期和备注。");
      return;
    }
    const record = result.data;
    const next = edit
      ? entries.map((row) => (row.id === record.id ? record : row))
      : [record, ...entries];
    if (await commit(next)) {
      if (edit) setEdit(null);
      else setDraft(initial);
      chooseMonth(date.slice(0, 7));
    }
  }

  async function remove() {
    if (!edit || stale) return;
    if (await commit(entries.filter((row) => row.id !== edit.original.id))) {
      chooseMonth(edit.original.date.slice(0, 7));
      setEdit(null);
    }
  }

  return (
    <section
      hidden={!active}
      data-module="ledger"
      aria-label="记账模块"
      className={"app-module " + ui.page + (active ? " is-active" : "")}
    >
      <form
        className={ui.hero}
        aria-label={edit ? "修改账目" : "记一笔"}
        onSubmit={submit}
        autoComplete="off"
      >
        {edit && <h2 className={styles.editHeading}>修改这笔账</h2>}
        <div className={styles.top}>
          <div role="group" aria-label="收支类型" className={styles.switcher}>
            {(["expense", "income"] as const).map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={form.type === type}
                disabled={busy}
                onClick={() => update({ type })}
              >
                {type === "expense" ? "支出" : "收入"}
              </button>
            ))}
          </div>
          <DayField
            today={today}
            value={date}
            label="记账日期"
            onChange={(date) => update({ date })}
            disabled={busy}
          />
        </div>
        <label className={styles.amount} data-long={form.amount.length > 8}>
          <span aria-hidden="true">¥</span>
          <input
            ref={amountRef}
            type="text"
            inputMode="decimal"
            name="amount"
            aria-label="金额（元）"
            value={form.amount}
            disabled={busy}
            placeholder="0.00"
            onChange={(e) => update({ amount: e.currentTarget.value })}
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
            value={form.note}
            placeholder={
              form.type === "expense" ? "用途（选填）" : "来源（选填）"
            }
            onChange={(e) => update({ note: e.currentTarget.value })}
          />
          {!edit && (
            <button type="submit" className={ui.primary} disabled={busy}>
              记一笔
            </button>
          )}
        </div>
        {edit && (
          <EditActions
            description={"这笔" + entryDescription(edit.original)}
            disabled={busy || stale}
            onCancel={() => {
              if (!busy) {
                setEdit(null);
                say("");
              }
            }}
            onDelete={() => void remove()}
          />
        )}
        {stale && (
          <p role="alert" className={ui.error}>
            这笔账已更新，取消后可查看。
          </p>
        )}
        {message && (
          <p role="alert" className={ui.error}>
            {message}
          </p>
        )}
      </form>
      <LedgerMonth
        month={selectedMonth || current}
        today={today}
        entries={entries}
        disabled={busy || !!edit}
        onMonth={chooseMonth}
        onEdit={beginEdit}
      />
    </section>
  );
}
