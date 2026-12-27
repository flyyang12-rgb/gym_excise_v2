"use client";

import { useState } from "react";
import { recentCheckins } from "@/lib/checkins";
import type { Backup } from "@/lib/storage";
import styles from "./CheckinCalendar.module.css";

type Props = Pick<Backup, "checkins" | "progress" | "nutrition"> & {
  today: string;
};

function detail({
  day,
  training,
  nutrition,
}: ReturnType<typeof recentCheckins>["days"][number]) {
  const status = [training && "训练 ✓", nutrition && "饮食 ✓"]
    .filter(Boolean)
    .join(" · ");
  return day.slice(5).replace("-", "/") + " · " + (status || "休息");
}

export default function CheckinCalendar({
  today,
  checkins,
  progress,
  nutrition,
}: Props) {
  const [selected, select] = useState("");
  const { days, trainingDays, nutritionDays } = recentCheckins(
    today,
    checkins,
    progress,
    nutrition,
  );
  const current = days.find((d) => d.day === selected);
  return (
    <section className={styles.calendar} aria-label="近 28 天打卡">
      <strong>
        近 28 天 · 训练 {trainingDays} 天 · 饮食 {nutritionDays} 天
      </strong>
      <div className={styles.grid}>
        {days.map((d) => (
          <button
            type="button"
            key={d.day}
            aria-label={detail(d)}
            aria-current={d.day === today ? "date" : undefined}
            aria-pressed={selected === d.day}
            data-training={d.training}
            data-nutrition={d.nutrition}
            onClick={() => select(d.day)}
            onFocus={() => select(d.day)}
          />
        ))}
      </div>
      {current && <div role="status">{detail(current)}</div>}
    </section>
  );
}
