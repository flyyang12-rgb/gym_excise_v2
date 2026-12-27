"use client";

import { useEffect, useMemo, useState } from "react";
import { getWorkoutStretches, getWorkoutWarmups } from "@/data/stretch-guide";
import type { PlanWorkout } from "@/types/fitness";
import StretchCardCarousel from "./StretchCardCarousel";
import sub from "./SubView.module.css";

interface StretchModuleProps {
  active: boolean;
  plan: PlanWorkout[];
  workout: PlanWorkout | null;
  mediaEnabled: boolean;
}

export default function StretchModule({
  active,
  plan,
  workout,
  mediaEnabled,
}: StretchModuleProps) {
  const [stage, setStage] = useState<"warmup" | "post">("warmup");
  // 独立浏览训练日，默认跟随训练页；在拉伸页切日查看不会清空训练中的倒计时。
  const [browseDayId, setBrowseDayId] = useState("");

  useEffect(() => {
    setBrowseDayId("");
  }, [workout?.id, plan]);

  const displayWorkout =
    (browseDayId && plan.find((item) => item.id === browseDayId)) || workout;
  const isRecovery = displayWorkout?.type === "recovery";
  const warmups = useMemo(
    () =>
      displayWorkout ? getWorkoutWarmups(displayWorkout, { mediaEnabled }) : [],
    [displayWorkout, mediaEnabled],
  );
  const stretches = useMemo(
    () =>
      displayWorkout
        ? getWorkoutStretches(displayWorkout, { mediaEnabled })
        : [],
    [displayWorkout, mediaEnabled],
  );
  const resetKey = displayWorkout
    ? `${displayWorkout.goal || ""}:${displayWorkout.id}`
    : "none";

  return (
    <section
      className={`app-module app-module-page${active ? " is-active" : ""}`}
      data-module="stretch"
      aria-label="拉伸模块"
      hidden={!active}
    >
      <div className={sub.topBar}>
        {!isRecovery && (
          <div className={sub.seg} role="group" aria-label="热身与拉伸切换">
            <button
              type="button"
              data-stretch-stage="warmup"
              aria-pressed={stage === "warmup"}
              onClick={() => setStage("warmup")}
            >
              练前热身
            </button>
            <button
              type="button"
              data-stretch-stage="post"
              aria-pressed={stage === "post"}
              onClick={() => setStage("post")}
            >
              练后拉伸
            </button>
          </div>
        )}
        {plan.length > 0 && displayWorkout && (
          <label className={sub.daySelect}>
            <span>{`${displayWorkout.day} · ${displayWorkout.title}`}</span>
            <select
              id="stretchDaySelect"
              aria-label="切换训练日"
              value={displayWorkout.id}
              onChange={(e) => setBrowseDayId(e.target.value)}
            >
              {plan.map((item) => (
                <option key={item.id} value={item.id}>
                  {`${item.day} · ${item.title}`}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <section
        className={`stretch-page ${sub.compactCard}`}
        aria-label="热身与拉伸内容"
      >
        {isRecovery ? (
          <div id="stretchPageList" className="stretch-list guide-carousel">
            <p className="stretch-rest-message">
              休息是为了更好的下一次全神贯注
            </p>
          </div>
        ) : (
          <>
            <section
              id="warmupSection"
              aria-label="练前热身"
              hidden={stage !== "warmup"}
            >
              <StretchCardCarousel
                id="warmupList"
                items={warmups}
                warmup
                ariaLabel="练前热身，可左右切换"
                prevLabel="上一热身动作"
                nextLabel="下一热身动作"
                resetKey={resetKey}
                visible={active && !isRecovery && stage === "warmup"}
              />
            </section>

            <section
              id="postStretchSection"
              aria-label="练后拉伸"
              hidden={stage !== "post"}
            >
              <StretchCardCarousel
                id="stretchPageList"
                items={stretches}
                ariaLabel="练后拉伸，可左右切换"
                prevLabel="上一拉伸动作"
                nextLabel="下一拉伸动作"
                resetKey={resetKey}
                visible={active && !isRecovery && stage === "post"}
              />
            </section>
          </>
        )}
      </section>
    </section>
  );
}
