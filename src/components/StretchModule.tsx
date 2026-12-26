"use client";

import { useMemo } from "react";
import { getWorkoutStretches, getWorkoutWarmups } from "@/data/stretch-guide";
import { getStretchSummary } from "@/lib/workout-utils";
import type { PlanWorkout } from "@/types/fitness";
import StretchCardCarousel from "./StretchCardCarousel";

interface StretchModuleProps {
  active: boolean;
  workout: PlanWorkout | null;
  mediaEnabled: boolean;
  onChangeDay: () => void;
}

export default function StretchModule({
  active,
  workout,
  mediaEnabled,
  onChangeDay,
}: StretchModuleProps) {
  const isRecovery = workout?.type === "recovery";
  const warmups = useMemo(
    () => (workout ? getWorkoutWarmups(workout, { mediaEnabled }) : []),
    [workout, mediaEnabled],
  );
  const stretches = useMemo(
    () => (workout ? getWorkoutStretches(workout, { mediaEnabled }) : []),
    [workout, mediaEnabled],
  );
  const resetKey = workout ? `${workout.goal || ""}:${workout.id}` : "none";

  return (
    <section
      className={`app-module app-module-page${active ? " is-active" : ""}`}
      data-module="stretch"
      aria-label="拉伸模块"
      hidden={!active}
    >
      <section className="stretch-page secondary-section" aria-labelledby="stretchPageTitle">
        <header className="section-head module-page-head stretch-page-head">
          <div>
            <h2 id="stretchPageTitle">热身与拉伸</h2>
          </div>
          <button id="stretchChangeDay" className="soft-button" type="button" onClick={onChangeDay}>
            换训练日
          </button>
        </header>

        <div className="stretch-page-plan">
          <strong id="stretchPageContext">
            {workout ? `${workout.day} · ${workout.title}` : ""}
          </strong>
        </div>

        <section
          id="warmupSection"
          className="warmup-section stretch-stage stretch-stage-warmup"
          aria-labelledby="warmupTitle"
          hidden={isRecovery}
        >
          <div className="stretch-section-head">
            <h3 id="warmupTitle">练前热身</h3>
            <span id="warmupSummary" className="stretch-summary">
              {warmups.length ? `${warmups.length} 项 · 动态活动` : ""}
            </span>
          </div>
          <p className="stretch-safety">
            先让身体热起来，再动态活动当天部位。全程站姿、不触地；每项慢速重复，不练到累。
          </p>
          <ol className="warmup-flow" aria-label="热身顺序">
            <li>
              <strong>5–10 分钟</strong>
              <span>轻松走或慢踩</span>
            </li>
            <li>
              <strong>2–3 项</strong>
              <span>当天部位动态活动</span>
            </li>
            <li>
              <strong>首项轻松试做</strong>
              <span>负重动作先用轻重量</span>
            </li>
          </ol>
          <StretchCardCarousel
            id="warmupList"
            items={warmups}
            warmup
            ariaLabel="练前热身，可左右切换"
            prevLabel="上一热身动作"
            nextLabel="下一热身动作"
            resetKey={resetKey}
            visible={active && !isRecovery}
          />
        </section>

        <hr id="stretchDayDivider" className="stretch-day-divider" hidden={isRecovery} />

        <section
          className="post-workout-stretch stretch-stage stretch-stage-post"
          aria-labelledby="postWorkoutStretchTitle"
        >
          <div id="postWorkoutStretchHead" className="stretch-section-head" hidden={isRecovery}>
            <h3 id="postWorkoutStretchTitle">练后拉伸</h3>
            <span id="stretchPageSummary" className="stretch-summary" role="status" hidden={isRecovery}>
              {isRecovery ? "" : getStretchSummary(stretches)}
            </span>
          </div>
          <p id="stretchPageSafety" className="stretch-safety" hidden={isRecovery}>
            先慢走或慢踩几分钟，再保持每个拉伸姿势约 30 秒，不跟着动图反复做。站姿或坐稳凳子即可，无需瑜伽垫；疼痛或麻木就停。有氧训练已含降速段，无需重复。
          </p>

          {isRecovery ? (
            <div id="stretchPageList" className="stretch-list guide-carousel">
              <p className="stretch-rest-message">休息是为了更好的下一次全神贯注</p>
            </div>
          ) : (
            <StretchCardCarousel
              id="stretchPageList"
              items={stretches}
              ariaLabel="练后拉伸，可左右切换"
              prevLabel="上一拉伸动作"
              nextLabel="下一拉伸动作"
              resetKey={resetKey}
              visible={active && !isRecovery}
            />
          )}
        </section>
      </section>
    </section>
  );
}
