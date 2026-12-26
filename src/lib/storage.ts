import { z } from "zod";
import { defaultState } from "./workout-utils";

export const keys = {
  progress: "fitness_helper_progress_v2",
  notes: "fitness_helper_training_notes_v1",
  profile: "fitness_helper_profile_v1",
  nutrition: "fitness_helper_nutrition_v1",
  overrides: "fitness_helper_plan_overrides_v1",
  sessions: "fitness_helper_workout_sessions_v1",
  checkins: "fitness_helper_checkins_v1",
} as const;

export const corruptBackupKey = "fitness_helper_corrupt_backup_v1";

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

const meal = z.strictObject({
  id,
  date,
  meal: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  food: z.string().trim().min(1).max(120),
  portion: z.string().trim().max(60),
  calories: qty,
  protein: qty,
  carbs: qty,
  fat: qty,
});

const checkin = z.strictObject({
  training: z.boolean().optional(),
  nutrition: z.boolean().optional(),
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
  nutrition: z.array(meal).refine(unique),
  overrides: z.record(date, z.record(slotIdSchema, id)),
  sessions: z
    .record(z.string(), session)
    .refine((map) =>
      Object.entries(map).every(([k, v]) => sessionKey(v) === k),
    ),
};

export const backupSchema = z.strictObject({
  version: z.literal(2),
  ...schemas,
  checkins: schemas.checkins.default({}),
});
export type Backup = z.infer<typeof backupSchema>;
export type Meal = z.infer<typeof meal>;
export type Session = z.infer<typeof session>;

export const empty: Backup = {
  version: 2,
  profile: defaultState,
  progress: {},
  notes: [],
  nutrition: [],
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
  return backupSchema.parse(input);
}

function stashCorruptRaw(field: keyof typeof keys, raw: string) {
  try {
    const existingRaw = localStorage.getItem(corruptBackupKey);
    const existing = existingRaw
      ? (JSON.parse(existingRaw) as Record<string, string>)
      : {};
    existing[keys[field]] = raw;
    localStorage.setItem(corruptBackupKey, JSON.stringify(existing));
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
  if (key === "notes" && Array.isArray(parsed)) {
    const seen = new Set<string>();
    const kept = [];
    for (const item of parsed) {
      const ok = noteItem.safeParse(item);
      if (ok.success && !seen.has(ok.data.id)) {
        seen.add(ok.data.id);
        kept.push(ok.data);
      }
    }
    return { value: kept as Backup[K], hadInvalid };
  }

  if (key === "nutrition" && Array.isArray(parsed)) {
    const seen = new Set<string>();
    const kept = [];
    for (const item of parsed) {
      const ok = meal.safeParse(item);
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

export function loadData() {
  const data = { ...empty };
  let warning = false;
  for (const key of fields) {
    const raw = localStorage.getItem(keys[key]);
    if (raw === null) continue;
    try {
      const parsed = JSON.parse(raw);
      const recovered = recoverField(key, parsed);
      Object.assign(data, { [key]: recovered.value });
      if (recovered.hadInvalid) {
        stashCorruptRaw(key, raw);
        warning = true;
      }
    } catch {
      stashCorruptRaw(key, raw);
      warning = true;
    }
  }
  return { data, warning };
}

export function saveData(next: Backup, previous?: Backup) {
  const rollback = new Map<string, string | null>();
  try {
    for (const k of fields) {
      if (previous && previous[k] === next[k]) continue;
      rollback.set(keys[k], localStorage.getItem(keys[k]));
      localStorage.setItem(keys[k], JSON.stringify(next[k]));
    }
  } catch (error) {
    for (const [key, value] of rollback) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
    throw error;
  }
}
