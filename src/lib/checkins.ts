import type { Backup } from "./storage";
import { completedThisWeek, weekProgress, todayKey } from "./workout-utils";

export function hasExercise(progress: Backup["progress"], day: string) {
  return Object.values(progress[day] ?? {}).some((checks) =>
    Object.values(checks).some(Boolean),
  );
}

// 跨日续练按本周进度判断，只统计当天操作过的训练。
export function trainingDone(progress: Backup["progress"], day: string) {
  const weekly = weekProgress(progress, new Date(day + "T12:00:00"))[day];
  const today = Object.fromEntries(
    Object.keys(progress[day] ?? {}).map((id) => [id, weekly[id]]),
  );
  return completedThisWeek({ [day]: today }, day) > 0;
}

export function setCheckin(
  checkins: Backup["checkins"],
  day: string,
  kind: "training" | "nutrition",
  done: boolean,
  updatedAt: string,
) {
  if (checkins[day]?.[kind] === done) return checkins;
  return {
    ...checkins,
    [day]: { ...checkins[day], [kind]: done, updatedAt },
  };
}

export function recentCheckins(
  today: string,
  checkins: Backup["checkins"],
  progress: Backup["progress"],
) {
  const days = Array.from({ length: 28 }, (_, index) => {
    const local = new Date(today + "T12:00:00");
    local.setDate(local.getDate() + index - 27);
    const day = todayKey(local);
    const training = checkins[day]?.training ?? hasExercise(progress, day);
    const nutrition = !!checkins[day]?.nutrition;
    return { day, training, nutrition };
  });
  return {
    days,
    trainingDays: days.filter((d) => d.training).length,
    nutritionDays: days.filter((d) => d.nutrition).length,
  };
}
