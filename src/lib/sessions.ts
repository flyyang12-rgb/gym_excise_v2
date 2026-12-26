import type { Backup, Session } from "./storage";
import { ids } from "@/data/exercise-swaps";
import { weekDates } from "./workout-utils";
function recordedWeight(s: Session) {
  return s.weight ?? s.sets.at(-1)?.weight ?? null;
}
export function lastWeight(sessions: Backup["sessions"], exerciseId: string, date: string) {
  const previous = Object.values(sessions)
    .filter((s) => s.date < date && s.exerciseId === exerciseId && recordedWeight(s) !== null)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  return previous ? recordedWeight(previous) : null;
}
export function recentChange(sessions: Backup["sessions"]) {
  const dates = weekDates();
  for (const s of Object.values(sessions)
    .filter((s) => dates.includes(s.date))
    .sort((a, b) => b.date.localeCompare(a.date))) {
    const weight = recordedWeight(s);
    const previous = lastWeight(sessions, s.exerciseId, s.date);
    if (weight !== null && previous !== null && weight > previous) {
      const name = Object.keys(ids).find((n) => ids[n] === s.exerciseId);
      return name + " · " + previous + " → " + weight + " kg";
    }
  }
  return "";
}
