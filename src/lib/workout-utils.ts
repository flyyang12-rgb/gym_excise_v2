import { planExercise } from "@/data/exercise-swaps";
import {
  fatLossPlanTemplates,
  fatLossWorkouts,
  goalConfig,
  planTemplates,
  workoutLibrary,
} from "@/data/plan-data";
import { getHoldSeconds } from "@/data/stretch-guide";
import type {
  BmiInfo,
  ExerciseItem,
  Frequency,
  GoalKey,
  PlanWorkout,
  ProgressStore,
  StretchItem,
  UserProfileState,
} from "@/types/fitness";

export const APP_VERSION = "2.0.0";
export const DEFAULT_TRAIN_DAYS_PER_WEEK: Frequency = 4;

export const defaultState: UserProfileState = {
  heightCm: null,
  weightKg: null,
  workStartTime: "08:30",
  workEndTime: "17:30",
  goal: "muscleGain",
  trainDaysPerWeek: DEFAULT_TRAIN_DAYS_PER_WEEK,
};

export function isMediaEnabled(): boolean {
  return process.env.NEXT_PUBLIC_EXERCISE_MEDIA_ENABLED !== "false";
}

export function todayKey(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const date = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${date}`;
}

export function getBmiInfo(heightCm: number | null, weightKg: number | null): BmiInfo {
  if (!heightCm || !weightKg) {
    return { bmi: "--", label: "请补全身高和体重", status: "信息不足" };
  }

  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  let label = "正常范围";
  let status = "标准体重";

  if (bmi < 18.5) {
    label = "偏轻";
    status = "标准偏轻";
  } else if (bmi >= 24 && bmi < 28) {
    label = "超重";
    status = "体重偏高";
  } else if (bmi >= 28) {
    label = "肥胖";
    status = "建议先控脂";
  }

  return { bmi: bmi.toFixed(1), label, status };
}

export function getGoalSummary(goal: GoalKey): string {
  if (goal === "muscleGain") {
    return "先稳住频率，再逐步加重量";
  }
  return "每天两个不同的简单动作 → 跑步机 / 单车定时有氧";
}

export function getOverviewHint(goal: GoalKey, bmiInfo: BmiInfo): string {
  if (bmiInfo.label === "偏轻" && goal === "muscleGain") {
    return "你现在更适合走稳一点的增肌路线：先把一周节奏固定，再把吃饭和睡眠跟上。";
  }
  if (goal === "fatLoss") {
    return "每天两个不同的简单动作，徒手或用轻配重，不练到疲劳；最后以跑步或单车有氧为主。跑不动就快走，按能坚持的时间完成。";
  }
  return "你现在更适合先把训练节奏固定下来，再慢慢加重量和动作熟练度。";
}

export function getStartWindow(workEndTime: string): string {
  if (!workEndTime) return "18:30-20:00";
  const [hour, minute] = workEndTime.split(":").map(Number);
  const startMinutes = hour * 60 + minute + 60;
  const endMinutes = startMinutes + 90;
  const pad = (value: number) => String(value).padStart(2, "0");
  const start = `${pad(Math.floor(startMinutes / 60) % 24)}:${pad(startMinutes % 60)}`;
  const end = `${pad(Math.floor(endMinutes / 60) % 24)}:${pad(endMinutes % 60)}`;
  return `${start}-${end}`;
}

export function getPlanByFrequency(
  frequency: Frequency,
  goal: GoalKey,
  overrides: Record<string, string> = {},
): PlanWorkout[] {
  const sourceTemplates = goal === "fatLoss" ? fatLossPlanTemplates : planTemplates;
  return sourceTemplates[frequency].map((item, index) => {
    const source = goal === "fatLoss" ? fatLossWorkouts[item.key] : workoutLibrary[item.key];
    return {
      ...source,
      tags: [...source.tags],
      exercises: source.exercises.map((exercise) =>
        planExercise(exercise, item.key, goal === "fatLoss", overrides),
      ),
      goal,
      id: `${item.day}-${item.key}-${index}`,
      day: item.day,
      type: item.type,
      key: item.key,
    };
  });
}

export function getWeekdayIndex(dayLabel: string): number {
  const weekdayMap: Record<string, number> = {
    周日: 0,
    周一: 1,
    周二: 2,
    周三: 3,
    周四: 4,
    周五: 5,
    周六: 6,
  };
  return weekdayMap[dayLabel] ?? 0;
}

export function weekDates(now = new Date()) {
  const date = new Date(now);
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - ((date.getDay() || 7) - 1));
  return Array.from({ length: now.getDay() || 7 }, (_, i) => {
    if (i) date.setDate(date.getDate() + 1);
    return todayKey(date);
  });
}

export function weekProgress(store: ProgressStore, now = new Date()): ProgressStore {
  const merged: ProgressStore[string] = {};
  for (const date of weekDates(now)) {
    for (const [id, checks] of Object.entries(store[date] ?? {})) {
      merged[id] = { ...merged[id], ...checks };
    }
  }
  return { [todayKey(now)]: merged };
}

export function getNearestPlanId(plan: PlanWorkout[], store: ProgressStore = {}, now = new Date()): string {
  const weekly = weekProgress(store, now);
  return (
    (
      plan.find((w) => w.type === "train" && !isWorkoutComplete(weekly, w, todayKey(now))) ??
      plan.find((w) => w.type === "recovery") ??
      plan[0]
    )?.id ?? ""
  );
}

export function weeklyCount(plan: PlanWorkout[], weekly: ProgressStore) {
  return plan.filter((w) => w.type === "train" && isWorkoutComplete(weekly, w)).length;
}

// 周概览保留中途切换目标或频率之前的打卡，重复的计划 ID 只算一次。
const allPlans = new Map<string, PlanWorkout>();
for (const goal of ["muscleGain", "fatLoss"] as const) {
  for (const frequency of [3, 4, 5] as const) {
    for (const item of getPlanByFrequency(frequency, goal)) allPlans.set(item.id, item);
  }
}
export function completedThisWeek(weekly: ProgressStore, day = todayKey()) {
  return Object.keys(weekly[day] ?? {}).filter((id) => {
    const item = allPlans.get(id);
    return item?.type === "train" && isWorkoutComplete(weekly, item, day);
  }).length;
}

export function getPlanDate(item: Pick<PlanWorkout, "day">): Date {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  const todayIndex = date.getDay() || 7;
  const targetIndex = getWeekdayIndex(item.day) || 7;
  date.setDate(date.getDate() - todayIndex + targetIndex);
  return date;
}

export function formatPlanDate(item: Pick<PlanWorkout, "day">): string {
  const date = getPlanDate(item);
  return `${date.getMonth() + 1}月${date.getDate()}日 · ${item.day}`;
}

export function formatNoteDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "今天";
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${month}/${day}`;
}

export function getExerciseProgressMap(
  progressStore: ProgressStore,
  workout: PlanWorkout,
  dayKey = todayKey(),
): Record<string, boolean> {
  const dayStore = progressStore[dayKey] || {};
  const saved = dayStore[workout.id] || {};
  const progress: Record<string, boolean> = { ...saved };

  if (saved["哑铃飞鸟"] === undefined && saved["夹胸 / 飞鸟"] !== undefined) {
    progress["哑铃飞鸟"] = saved["夹胸 / 飞鸟"];
  }
  const previousReverseFly = saved["坐姿哑铃反向飞鸟"] ?? saved["俯身飞鸟"];
  if (saved["单臂扶凳反向飞鸟"] === undefined && previousReverseFly !== undefined) {
    progress["单臂扶凳反向飞鸟"] = previousReverseFly;
  }
  const previousCore = saved["坐姿器械卷腹"] ?? saved["核心收尾"] ?? saved["卷腹 / 平板支撑"];
  if (saved["器械支撑举膝"] === undefined && previousCore !== undefined) {
    progress["器械支撑举膝"] = previousCore;
  }
  if (saved["坐姿器械推胸"] === undefined && saved["俯卧撑或器械推胸"] !== undefined) {
    progress["坐姿器械推胸"] = saved["俯卧撑或器械推胸"];
  }
  if (saved["哑铃弯举"] === undefined && saved["二头或三头补强"] !== undefined) {
    progress["哑铃弯举"] = saved["二头或三头补强"];
  }
  if (saved["单车"] === undefined && saved["椭圆机或单车"] !== undefined) {
    progress["单车"] = saved["椭圆机或单车"];
  }
  return progress;
}

export function countCompletedExercises(
  progressStore: ProgressStore,
  workout: PlanWorkout,
  dayKey = todayKey(),
): { completed: number; total: number } {
  const progress = getExerciseProgressMap(progressStore, workout, dayKey);
  const total = workout.exercises.length;
  const completed = workout.exercises.filter((exercise) => progress[exercise.originalName]).length;
  return { completed, total };
}

export function isWorkoutComplete(
  progressStore: ProgressStore,
  workout: PlanWorkout,
  dayKey = todayKey(),
): boolean {
  const { completed, total } = countCompletedExercises(progressStore, workout, dayKey);
  return total > 0 && completed === total;
}

export function formatExerciseTime(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export interface CardioStageInfo {
  index: number;
  title: string;
  label: string;
  phase: "warmup" | "cardio" | "cooldown" | "complete";
  remaining: number;
}

export function getExerciseTimerStageInfo(exercise: ExerciseItem, remaining: number): CardioStageInfo {
  const segments = exercise.timerSegments || [];
  const totalSeconds = exercise.durationSeconds || 0;
  if (remaining <= 0) {
    return { index: segments.length, title: "本次有氧结束", label: "已结束", phase: "complete", remaining: 0 };
  }
  let elapsed = totalSeconds - Math.min(remaining, totalSeconds);
  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    if (elapsed < segment.durationSeconds) {
      const phase = index === 0 ? "warmup" : index === segments.length - 1 ? "cooldown" : "cardio";
      const title = { warmup: "热身", cardio: "正式有氧", cooldown: "放松" }[phase];
      return { index, title, label: segment.label, phase, remaining: segment.durationSeconds - elapsed };
    }
    elapsed -= segment.durationSeconds;
  }
  return { index: 0, title: "有氧", label: "有氧", phase: "cardio", remaining };
}

export function getStretchSummary(items: StretchItem[]): string {
  const seconds = getHoldSeconds(items);
  const minutes = Math.floor(seconds / 60);
  const duration = minutes ? `${minutes} 分${seconds % 60 ? ` ${seconds % 60} 秒` : "钟"}` : `${seconds} 秒`;
  return items.length ? `${items.length} 项 · 保持约 ${duration}` : "暂未匹配到拉伸，请按今天练到的部位选择。";
}

export function getAiContextText(state: UserProfileState, workout?: PlanWorkout | null): string {
  const bmiInfo = getBmiInfo(state.heightCm, state.weightKg);
  const goalLabel = goalConfig[state.goal]?.label || "训练";
  const workoutText = workout ? `今天是「${workout.title}」` : "今天还没选训练日";
  return `${goalLabel}${state.heightCm && state.weightKg ? ` · BMI ${bmiInfo.bmi}（${bmiInfo.label}）` : ""} · ${workoutText}`;
}
