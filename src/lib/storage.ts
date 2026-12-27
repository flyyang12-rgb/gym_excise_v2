import { z } from "zod";
import { entriesSchema, entrySchema } from "./ledger";
import { defaultState } from "./workout-utils";

export const keys = {
  progress: "fitness_helper_progress_v2",
  notes: "fitness_helper_training_notes_v1",
  profile: "fitness_helper_profile_v1",
  nutrition: "fitness_helper_nutrition_v1",
  ledger: "fitness_helper_ledger_v1",
  overrides: "fitness_helper_plan_overrides_v1",
  sessions: "fitness_helper_workout_sessions_v1",
  checkins: "fitness_helper_checkins_v1",
} as const;

export const corruptBackupKey = "fitness_helper_corrupt_backup_v1";

export function scoped(key: string, owner?: string) {
  return owner ? key + ":" + owner : key;
}

export function createId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const slotIdSchema = z.string().regex(/^[a-zA-Z0-9._-]{1,100}$/);
const label = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .refine((s) => !Object.hasOwn(Object.prototype, s));
const date = z.iso.date();
const workoutIdSchema = z
  .string()
  .regex(/^周[一二三四五六日]-[a-zA-Z0-9_-]+-\d+$/);
const qty = z.number().min(0).max(10000).nullable();
const kg = z.number().min(0).max(999).nullable();
const unique = (items: { id: string }[]) =>
  new Set(items.map((i) => i.id)).size === items.length;

const foodLog = z.strictObject({
  id,
  date,
  food: z.string().trim().min(1).max(120),
});

// 旧餐次必须整体通过校验。新记录不虚构餐次，编辑旧记录也不剥掉旧字段。
const legacyMeal = foodLog.extend({
  meal: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  portion: z.string().trim().max(60),
  calories: qty,
  protein: qty,
  carbs: qty,
  fat: qty,
});
export const mealSchema = z.union([foodLog, legacyMeal]);

const checkin = z.strictObject({
  training: z.boolean().optional(),
  nutrition: z.boolean().optional(),
  nutritionFromFood: z.literal(true).optional(),
  updatedAt: z.iso.datetime({ offset: true }),
});

const noteItem = z.strictObject({
  id,
  text: z.string().trim().min(1).max(120),
  createdAt: z.iso.datetime({ offset: true }),
});

// 存储层只校验结构与数值边界，不绑定实时动作/替换表，避免以后改动作名时误丢历史记录。
const session = z.strictObject({
  date,
  slotId: slotIdSchema,
  exerciseId: id,
  weight: kg,
  sets: z
    .array(
      z.strictObject({ weight: kg.unwrap(), reps: z.int().min(1).max(999) }),
    )
    .max(100),
});

export function sessionKey(s: Pick<Session, "date" | "slotId" | "exerciseId">) {
  return [s.date, s.slotId, s.exerciseId].join("/");
}

export const schemas = {
  checkins: z.record(date, checkin),
  progress: z.record(
    date,
    z.record(workoutIdSchema, z.record(label, z.boolean())),
  ),
  notes: z.array(noteItem).refine(unique),
  profile: z.strictObject({
    goal: z.enum(["muscleGain", "fatLoss"]),
    trainDaysPerWeek: z.literal([3, 4, 5]),
    heightCm: z.number().min(100).max(250).nullable(),
    weightKg: z.number().min(30).max(200).nullable(),
    workStartTime: z.iso.time({ precision: -1 }),
    workEndTime: z.iso.time({ precision: -1 }),
  }),
  nutrition: z.array(mealSchema).refine(unique),
  ledger: entriesSchema,
  overrides: z.record(date, z.record(slotIdSchema, id)),
  sessions: z
    .record(z.string(), session)
    .refine((map) =>
      Object.entries(map).every(([k, v]) => sessionKey(v) === k),
    ),
};

// 保留旧请求的缺省字段，交给 RPC 保护既有账本和打卡。
export const syncWriteSchema = z.strictObject({
  version: z.literal(2),
  ...schemas,
  checkins: schemas.checkins.optional(),
  ledger: schemas.ledger.optional(),
});

export const backupSchema = syncWriteSchema.extend({
  checkins: schemas.checkins.default({}),
  ledger: schemas.ledger.default([]),
});
export type Backup = z.infer<typeof backupSchema>;
export type Meal = z.infer<typeof mealSchema>;
export type Session = z.infer<typeof session>;

export const empty: Backup = {
  version: 2,
  profile: defaultState,
  progress: {},
  notes: [],
  nutrition: [],
  ledger: [],
  overrides: {},
  sessions: {},
  checkins: {},
};

export const fields = Object.keys(keys) as (keyof typeof keys)[];

export function parseBackup(input: unknown, current = empty): Backup {
  const old = z
    .strictObject({
      progress: schemas.progress,
      notes: schemas.notes,
      version: z.literal(1).optional(),
    })
    .safeParse(input);
  if (old.success)
    return { ...current, progress: old.data.progress, notes: old.data.notes };
  const raw = z
    .strictObject({
      [keys.progress]: schemas.progress,
      [keys.notes]: schemas.notes,
    })
    .safeParse(input);
  if (raw.success)
    return {
      ...current,
      progress: raw.data[keys.progress],
      notes: raw.data[keys.notes],
    };
  const parsed = syncWriteSchema.parse(input);
  return {
    ...parsed,
    checkins: parsed.checkins ?? {},
    ledger: parsed.ledger ?? current.ledger,
  };
}

function stashCorruptRaw(
  field: keyof typeof keys,
  raw: string,
  owner?: string,
) {
  const key = scoped(corruptBackupKey, owner);
  try {
    const existingRaw = localStorage.getItem(key);
    const existing = existingRaw
      ? (JSON.parse(existingRaw) as Record<string, string>)
      : {};
    existing[keys[field]] = raw;
    localStorage.setItem(key, JSON.stringify(existing));
  } catch {
    // 备份空间不足时仍继续读取其他记录
  }
}

function recoverField<K extends keyof typeof keys>(
  key: K,
  parsed: unknown,
): { value: Backup[K]; hadInvalid: boolean } {
  const exact = schemas[key].safeParse(parsed);
  if (exact.success)
    return { value: exact.data as Backup[K], hadInvalid: false };

  const hadInvalid = true;
  if (
    key === "checkins" &&
    parsed &&
    typeof parsed === "object" &&
    !Array.isArray(parsed)
  ) {
    const kept: Backup["checkins"] = {};
    for (const [day, item] of Object.entries(parsed)) {
      const valid = checkin.safeParse(item);
      if (date.safeParse(day).success && valid.success) kept[day] = valid.data;
    }
    return { value: kept as Backup[K], hadInvalid };
  }
  if (
    (key === "notes" || key === "nutrition" || key === "ledger") &&
    Array.isArray(parsed)
  ) {
    const schema =
      key === "notes"
        ? noteItem
        : key === "nutrition"
          ? mealSchema
          : entrySchema;
    const seen = new Set<string>();
    const kept = [];
    for (const item of parsed) {
      const ok = schema.safeParse(item);
      if (ok.success && !seen.has(ok.data.id)) {
        seen.add(ok.data.id);
        kept.push(ok.data);
      }
    }
    return { value: kept as Backup[K], hadInvalid };
  }

  if (
    key === "sessions" &&
    parsed &&
    typeof parsed === "object" &&
    !Array.isArray(parsed)
  ) {
    const kept: Backup["sessions"] = {};
    for (const [k, v] of Object.entries(parsed)) {
      const ok = session.safeParse(v);
      if (ok.success && sessionKey(ok.data) === k) kept[k] = ok.data;
    }
    return { value: kept as Backup[K], hadInvalid };
  }

  if (
    key === "overrides" &&
    parsed &&
    typeof parsed === "object" &&
    !Array.isArray(parsed)
  ) {
    const kept: Backup["overrides"] = {};
    for (const [d, slots] of Object.entries(parsed)) {
      if (
        !date.safeParse(d).success ||
        !slots ||
        typeof slots !== "object" ||
        Array.isArray(slots)
      )
        continue;
      const validSlots: Record<string, string> = {};
      for (const [slot, exId] of Object.entries(slots)) {
        if (
          slotIdSchema.safeParse(slot).success &&
          id.safeParse(exId).success
        ) {
          validSlots[slot] = exId as string;
        }
      }
      if (Object.keys(validSlots).length) kept[d] = validSlots;
    }
    return { value: kept as Backup[K], hadInvalid };
  }

  if (
    key === "progress" &&
    parsed &&
    typeof parsed === "object" &&
    !Array.isArray(parsed)
  ) {
    const kept: Backup["progress"] = {};
    for (const [d, workouts] of Object.entries(parsed)) {
      if (
        !date.safeParse(d).success ||
        !workouts ||
        typeof workouts !== "object" ||
        Array.isArray(workouts)
      )
        continue;
      const validWorkouts: Record<string, Record<string, boolean>> = {};
      for (const [wid, exercises] of Object.entries(workouts)) {
        if (
          !workoutIdSchema.safeParse(wid).success ||
          !exercises ||
          typeof exercises !== "object"
        )
          continue;
        const validExercises: Record<string, boolean> = {};
        for (const [name, done] of Object.entries(exercises)) {
          if (label.safeParse(name).success && typeof done === "boolean")
            validExercises[name] = done;
        }
        if (Object.keys(validExercises).length)
          validWorkouts[wid] = validExercises;
      }
      if (Object.keys(validWorkouts).length) kept[d] = validWorkouts;
    }
    return { value: kept as Backup[K], hadInvalid };
  }

  return { value: empty[key], hadInvalid };
}

export function loadData(owner?: string) {
  const data = { ...empty };
  let warning = false;
  for (const key of fields) {
    let raw: string | null;
    try {
      raw = localStorage.getItem(scoped(keys[key], owner));
    } catch {
      warning = true;
      continue;
    }
    if (raw === null) continue;
    try {
      const parsed = JSON.parse(raw);
      const recovered = recoverField(key, parsed);
      Object.assign(data, { [key]: recovered.value });
      if (recovered.hadInvalid) {
        stashCorruptRaw(key, raw, owner);
        warning = true;
      }
    } catch {
      stashCorruptRaw(key, raw, owner);
      warning = true;
    }
  }
  return { data, warning };
}

export function saveData(next: Backup, previous?: Backup, owner?: string) {
  const rollback = new Map<string, string | null>();
  try {
    for (const k of fields) {
      if (previous && previous[k] === next[k]) continue;
      const key = scoped(keys[k], owner);
      const old = localStorage.getItem(key);
      const value = JSON.stringify(next[k]);
      if (old === value) continue;
      localStorage.setItem(key, value);
      rollback.set(key, old);
    }
  } catch (error) {
    for (const [key, value] of rollback) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
    throw error;
  }
}
