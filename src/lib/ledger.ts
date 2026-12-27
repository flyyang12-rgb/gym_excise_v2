import { z } from "zod";

export const maxFen = 9_999_999_999;

export const entrySchema = z.strictObject({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/),
  date: z.iso
    .date()
    .min(10)
    .refine((day) => day >= "0001-01-01"),
  type: z.enum(["expense", "income"]),
  amountFen: z.int().positive().max(maxFen),
  note: z.string().trim().max(60),
});

export type LedgerEntry = z.infer<typeof entrySchema>;

// 即便每笔都达到上限，十万笔合计也不会超出 JS 的安全整数范围。
export const entriesSchema = z
  .array(entrySchema)
  .max(100_000)
  .refine(
    (entries) => new Set(entries.map((row) => row.id)).size === entries.length,
  );

// 按十进制文本拆分，避免先转换为浮点元再乘 100，也不静默舍去多余小数位。
export function parseFen(value: string): number | null {
  const normalized = value
    .trim()
    .replace(/[０-９]/g, (digit) => String(digit.charCodeAt(0) - 0xff10))
    .replace(/．/g, ".");
  if (!/^(?:\d{1,8}(?:\.\d{1,2})?|\.\d{1,2})$/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.split(".");
  const amount = Number(whole + fraction.padEnd(2, "0"));
  return amount > 0 && amount <= maxFen ? amount : null;
}

export function formatFen(value: number, group = true) {
  const digits = Math.abs(value).toString().padStart(3, "0");
  const yuan = digits.slice(0, -2);
  const shown = group ? yuan.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : yuan;
  return (value < 0 ? "−" : "") + shown + "." + digits.slice(-2);
}

export function shiftMonth(month: string, step: -1 | 1) {
  const [year, number] = month.split("-").map(Number);
  const index = year * 12 + number - 1 + step;
  const nextYear = Math.floor(index / 12);
  if (nextYear < 1 || nextYear > 9999) return month;
  return (
    String(nextYear).padStart(4, "0") +
    "-" +
    String((index % 12) + 1).padStart(2, "0")
  );
}

export function monthSummary(entries: LedgerEntry[], month: string) {
  const byDay = new Map<string, LedgerEntry[]>();
  let income = 0;
  let expense = 0;
  for (const item of entries) {
    if (item.date.slice(0, 7) !== month) continue;
    if (item.type === "income") income += item.amountFen;
    else expense += item.amountFen;
    const group = byDay.get(item.date);
    if (group) group.push(item);
    else byDay.set(item.date, [item]);
  }
  const days = Array.from(byDay, ([day, rows]) => ({ day, rows })).sort(
    (a, b) => b.day.localeCompare(a.day),
  );
  return { income, expense, balance: income - expense, days };
}
