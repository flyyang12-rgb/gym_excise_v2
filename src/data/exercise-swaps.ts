import { createFatLossCardio, workoutLibrary, fatLossWorkouts } from "./plan-data";
import type { ExerciseItem, PlannedExercise } from "@/types/fitness";

// 与显示名分开，教学文案变化时沿用原 ID。
export const ids: Record<string, string> = {
  平板卧推: "bench-press",
  哑铃卧推: "db-press",
  哑铃飞鸟: "db-fly",
  绳索下压: "pushdown",
  器械支撑举膝: "knee-raise",
  高位下拉: "pulldown",
  绳索直臂下压: "straight-pulldown",
  单臂哑铃划船: "db-row",
  哑铃弯举: "curl",
  史密斯深蹲: "smith-squat",
  罗马尼亚硬拉: "rdl",
  箭步蹲: "lunge",
  哑铃推肩: "shoulder-press",
  侧平举: "lateral-raise",
  单臂扶凳反向飞鸟: "rear-fly",
  哑铃杯式深蹲: "goblet-squat",
  坐姿器械推胸: "chest-press",
  单车冲刺: "sprint",
  跑步机快走: "walk",
  单车: "bike",
  全身拉伸: "stretch",
  徒手浅蹲: "squat",
  站姿提踵: "calf-raise",
  坐姿高位下拉: "seated-pulldown",
  坐姿器械伸腿: "leg-extension",
  站姿屈膝: "leg-curl",
  站姿侧屈: "side-bend",
  扶稳踝绕环: "ankle",
  动感单车匀速骑行: "cycling",
  跑步机慢跑: "jog",
};
const alternatives: Record<string, string[]> = {
  平板卧推: ["坐姿器械推胸"],
  哑铃卧推: ["坐姿器械推胸"],
  哑铃飞鸟: ["坐姿器械推胸"],
  坐姿器械推胸: ["哑铃卧推"],
  高位下拉: ["单臂哑铃划船"],
  单臂哑铃划船: ["高位下拉"],
  罗马尼亚硬拉: ["站姿屈膝"],
  绳索直臂下压: ["高位下拉"],
  史密斯深蹲: ["哑铃杯式深蹲", "徒手浅蹲"],
  箭步蹲: ["徒手浅蹲", "哑铃杯式深蹲"],
  哑铃杯式深蹲: ["徒手浅蹲"],
  哑铃推肩: ["侧平举"],
  侧平举: ["哑铃推肩"],
  单臂扶凳反向飞鸟: ["单臂哑铃划船"],
  坐姿器械伸腿: ["徒手浅蹲"],
  徒手浅蹲: ["坐姿器械伸腿"],
};
const strengthExercises = Object.values(workoutLibrary).flatMap((w) => w.exercises);
const lightExercises = Object.values(fatLossWorkouts).flatMap((w) => w.exercises);
export function swapsFor(item: ExerciseItem, light: boolean): ExerciseItem[] {
  if (item.timerSegments && item.durationSeconds) {
    return [
      createFatLossCardio(
        item.equipment === "bike" ? "treadmill" : "bike",
        item.durationSeconds / 60 - 10,
        true,
        true,
      ),
    ];
  }
  if (light && item.name === "坐姿器械推胸") return [];
  const library = light ? lightExercises : [...strengthExercises, ...lightExercises];
  return (alternatives[item.name] ?? []).map((name) => library.find((e) => e.name === name)!);
}
export function planExercise(
  item: ExerciseItem,
  key: string,
  light: boolean,
  overrides: Record<string, string>,
): PlannedExercise {
  const slotId = key + "." + ids[item.name];
  const chosen = swapsFor(item, light).find((option) => ids[option.name] === overrides[slotId]) ?? item;
  return {
    ...chosen,
    originalName: item.name,
    slotId,
    exerciseId: ids[chosen.name],
    phase: chosen.phase ?? (light ? "warmup" : "strength"),
  };
}
export function optionsFor(exercise: PlannedExercise, light: boolean) {
  const original = (light ? fatLossWorkouts : workoutLibrary)[exercise.slotId.split(".")[0]].exercises.find(
    (e) => e.name === exercise.originalName,
  )!;
  return swapsFor(original, light);
}
