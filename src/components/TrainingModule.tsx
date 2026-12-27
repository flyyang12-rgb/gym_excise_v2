"use client";

import ExerciseRecord, { type RecordProps } from "./ExerciseRecord";
import ui from "./Records.module.css";
import { weeklyCount } from "@/lib/workout-utils";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  adjustRestDuration,
  getExerciseGuide,
  getNextExerciseIndex,
  getRemainingRestSeconds,
} from "@/data/exercise-guides";
import { equipmentLibrary, goalConfig } from "@/data/plan-data";
import { CardioTimerAudio } from "@/lib/audio";
import {
  APP_VERSION,
  countCompletedExercises,
  formatExerciseTime,
  formatPlanDate,
  getBmiInfo,
  getExerciseProgressMap,
  getExerciseTimerStageInfo,
  isWorkoutComplete,
} from "@/lib/workout-utils";
import type {
  EquipmentKey,
  Frequency,
  GoalKey,
  GuideTabKey,
  PlanWorkout,
  ProgressStore,
  UserProfileState,
} from "@/types/fitness";

interface RestTimerState {
  duration: number;
  remaining: number;
  endAt: number;
  nextIndex: number;
}

interface CardioTimerState {
  remaining: number;
  endAt: number | null;
  stageIndex: number;
}

interface TrainingModuleProps {
  record: RecordProps;
  weeklyCompletedCount: number;
  onNutrition: () => void;
  onOpenAccount?: () => void;
  onTimerChange: (active: boolean) => void;
  active: boolean;
  mounted: boolean;
  profile: UserProfileState;
  plan: PlanWorkout[];
  activeDayId: string;
  activeWorkout: PlanWorkout | null;
  activeExerciseIndex: number;
  stepMotion: "forward" | "back";
  progressStore: ProgressStore;
  mediaEnabled: boolean;
  versionTitle: string;
  onChangeGoal: (goal: GoalKey) => void;
  onChangeFrequency: (frequency: Frequency) => void;
  onSelectDay: (dayId: string) => void;
  onSelectExercise: (index: number, motion: "forward" | "back") => void;
  onToggleExerciseComplete: (
    workout: PlanWorkout,
    exerciseName: string,
    checked: boolean,
    exerciseIndex: number,
  ) => { startRestNextIndex: number | null; advanceToIndex: number | null };
  onCompleteWorkout: (workout: PlanWorkout) => void;
  onOpenTutorial: () => void;
  onOpenStretchModal: () => void;
  onJumpToEquipment: (equipment: EquipmentKey) => void;
  onUpdateProfileField: (patch: Partial<UserProfileState>) => void;
}

const GUIDE_TABS: Array<[GuideTabKey, string]> = [
  ["steps", "怎么做"],
  ["breathing", "怎么呼吸"],
  ["mistakes", "别这样"],
  ["alternative", "轻松版"],
];

const BODYWEIGHT_EXERCISES = new Set([
  "器械支撑举膝",
  "标准俯卧撑",
  "跪姿俯卧撑",
  "仰卧卷腹",
  "平板支撑",
  "死虫",
  "俄罗斯转体",
  "臀桥",
  "全身拉伸",
]);

export default function TrainingModule({
  record,
  weeklyCompletedCount,
  onNutrition,
  onOpenAccount,
  onTimerChange,
  active,
  mounted,
  profile,
  plan,
  activeDayId,
  activeWorkout,
  activeExerciseIndex,
  stepMotion,
  progressStore,
  mediaEnabled,
  versionTitle,
  onChangeGoal,
  onChangeFrequency,
  onSelectDay,
  onSelectExercise,
  onToggleExerciseComplete,
  onCompleteWorkout,
  onOpenTutorial,
  onOpenStretchModal,
  onJumpToEquipment,
  onUpdateProfileField,
}: TrainingModuleProps) {
  const [activeGuideTab, setActiveGuideTab] = useState<GuideTabKey>("steps");
  const [restState, setRestState] = useState<RestTimerState | null>(null);
  const [cardioState, setCardioState] = useState<CardioTimerState | null>(null);
  const timerActive = !!restState || (cardioState?.remaining ?? 0) > 0;
  useEffect(() => {
    onTimerChange(timerActive);
  }, [onTimerChange, timerActive]);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundMessage, setSoundMessage] = useState("");
  const [mediaFailedKey, setMediaFailedKey] = useState<string>("");
  const [mascotPaused, setMascotPaused] = useState(false);
  const [previewPlanIndex, setPreviewPlanIndex] = useState<number | null>(null);

  const mascotRef = useRef<HTMLDivElement | null>(null);
  const weeklyPlanRef = useRef<HTMLDivElement | null>(null);
  const workoutPanelRef = useRef<HTMLElement | null>(null);
  const exerciseStageRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<CardioTimerAudio | null>(null);
  const soundEnabledRef = useRef(false);
  const scrollTimerRef = useRef<number | null>(null);
  const scrollFrameRef = useRef<number | null>(null);
  const guideTabRefs = useRef<Record<GuideTabKey, HTMLButtonElement | null>>({
    steps: null,
    breathing: null,
    mistakes: null,
    alternative: null,
  });

  soundEnabledRef.current = soundEnabled;

  const getAudio = useCallback(() => {
    if (!audioRef.current) audioRef.current = new CardioTimerAudio();
    return audioRef.current;
  }, []);

  // 切换训练日 / 目标 / 频率时重置计时器与标签
  useEffect(() => {
    setRestState(null);
    setCardioState(null);
    setActiveGuideTab("steps");
    setPreviewPlanIndex(null);
  }, [activeDayId, profile.goal, profile.trainDaysPerWeek]);

  // 切换动作时取消有氧计时并重置教学标签
  useEffect(() => {
    setCardioState(null);
    setActiveGuideTab("steps");
    setMediaFailedKey("");
    setRestState(null);
  }, [
    activeExerciseIndex,
    activeWorkout?.exercises[activeExerciseIndex]?.exerciseId,
  ]);

  // 首页小人动画：离屏、切后台或开启减少动态效果时暂停
  useEffect(() => {
    const mascot = mascotRef.current;
    if (!mascot) return;
    const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let inView = true;

    const sync = () => {
      setMascotPaused(
        Boolean(motionQuery?.matches) || !inView || document.hidden,
      );
    };

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver === "function") {
      observer = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        sync();
      });
      observer.observe(mascot);
    }

    motionQuery?.addEventListener?.("change", sync);
    document.addEventListener("visibilitychange", sync);
    sync();

    return () => {
      observer?.disconnect();
      motionQuery?.removeEventListener?.("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  // 倒计时跟随绝对截止时间，切换模块不重启。
  const restEnd = restState?.endAt;
  const nextIndex = restState?.nextIndex;
  useEffect(() => {
    if (restEnd === undefined || nextIndex === undefined) return;
    const interval = window.setInterval(() => {
      const remaining = getRemainingRestSeconds(restEnd);
      if (remaining <= 0) {
        window.clearInterval(interval);
        setRestState(null);
        onSelectExercise(nextIndex, "forward");
      } else {
        setRestState((prev) =>
          !prev || remaining === prev.remaining ? prev : { ...prev, remaining },
        );
      }
    }, 250);
    return () => window.clearInterval(interval);
  }, [restEnd, nextIndex, onSelectExercise]);

  const currentExercise = activeWorkout?.exercises[activeExerciseIndex] || null;

  // 有氧三段倒计时
  useEffect(() => {
    if (
      !cardioState ||
      cardioState.endAt === null ||
      !currentExercise?.timerSegments
    )
      return;
    const interval = window.setInterval(() => {
      setCardioState((prev) => {
        if (!prev || prev.endAt === null) return prev;
        const remaining = getRemainingRestSeconds(prev.endAt);
        const stage = getExerciseTimerStageInfo(currentExercise, remaining);

        if (prev.stageIndex !== stage.index) {
          if (soundEnabledRef.current) {
            const ok = getAudio().play(remaining === 0);
            if (!ok) {
              setSoundEnabled(false);
              setSoundMessage("声音暂不可用，仍可看阶段提示。");
            }
          }
        }

        if (remaining <= 0) {
          return { remaining: 0, endAt: null, stageIndex: stage.index };
        }
        if (remaining === prev.remaining && stage.index === prev.stageIndex)
          return prev;
        return { ...prev, remaining, stageIndex: stage.index };
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [cardioState?.endAt, currentExercise, getAudio]);

  // 选中训练日卡片居中滚动
  const scrollPlanCardIntoView = useCallback(
    (index: number, behavior: ScrollBehavior = "smooth") => {
      const rail = weeklyPlanRef.current;
      if (!rail) return;
      const cards = rail.querySelectorAll<HTMLElement>("[data-day-id]");
      const card = cards[index];
      if (!card) return;
      const reduceMotion = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)",
      )?.matches;
      rail.scrollTo({
        left: card.offsetLeft - (rail.clientWidth - card.offsetWidth) / 2,
        behavior: reduceMotion ? "auto" : behavior,
      });
    },
    [],
  );

  useEffect(() => {
    const activeIndex = Math.max(
      0,
      plan.findIndex((item) => item.id === activeDayId),
    );
    const rafId = requestAnimationFrame(() =>
      scrollPlanCardIntoView(activeIndex, "auto"),
    );
    return () => cancelAnimationFrame(rafId);
  }, [plan, activeDayId, active, scrollPlanCardIntoView]);

  const scrollActiveExerciseIntoView = () => {
    requestAnimationFrame(() => {
      const stage = exerciseStageRef.current;
      if (!stage || window.innerWidth > 480) return;
      const reduceMotion = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)",
      )?.matches;
      stage.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      });
    });
  };

  const getNearestPlanCardIndex = () => {
    const rail = weeklyPlanRef.current;
    if (!rail) return -1;
    const cards = Array.from(
      rail.querySelectorAll<HTMLElement>("[data-day-id]"),
    );
    if (!cards.length) return -1;
    const railRect = rail.getBoundingClientRect();
    const railCenter = railRect.left + railRect.width / 2;
    return cards.reduce(
      (nearest, card, index) => {
        const rect = card.getBoundingClientRect();
        const distance = Math.abs(rect.left + rect.width / 2 - railCenter);
        return distance < nearest.distance ? { index, distance } : nearest;
      },
      { index: 0, distance: Number.POSITIVE_INFINITY },
    ).index;
  };

  useEffect(
    () => () => {
      if (scrollTimerRef.current !== null)
        window.clearTimeout(scrollTimerRef.current);
      if (scrollFrameRef.current !== null)
        cancelAnimationFrame(scrollFrameRef.current);
      scrollFrameRef.current = null;
    },
    [active, activeDayId, plan],
  );

  const handleWeeklyPlanScroll = () => {
    if (!active || !weeklyPlanRef.current?.clientWidth) return;
    if (scrollFrameRef.current === null) {
      scrollFrameRef.current = window.requestAnimationFrame(() => {
        scrollFrameRef.current = null;
        const nearest = getNearestPlanCardIndex();
        if (nearest >= 0) setPreviewPlanIndex(nearest);
      });
    }
    if (scrollTimerRef.current !== null)
      window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      const nearestIndex = getNearestPlanCardIndex();
      const nearestItem = plan[nearestIndex];
      setPreviewPlanIndex(null);
      if (nearestItem && nearestItem.id !== activeDayId) {
        onSelectDay(nearestItem.id);
      }
    }, 110);
  };

  const handlePlanKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const currentIndex = Math.max(
      0,
      plan.findIndex((item) => item.id === activeDayId),
    );
    const offset = event.key === "ArrowLeft" ? -1 : 1;
    const nextIndex = Math.min(
      plan.length - 1,
      Math.max(0, currentIndex + offset),
    );
    if (nextIndex === currentIndex) return;
    onSelectDay(plan[nextIndex].id);
    scrollPlanCardIntoView(nextIndex, "smooth");
    requestAnimationFrame(() => {
      weeklyPlanRef.current
        ?.querySelector<HTMLButtonElement>(
          `[data-day-id="${plan[nextIndex].id}"]`,
        )
        ?.focus({ preventScroll: true });
    });
  };

  const handleToggleCardioTimer = () => {
    if (!currentExercise?.timerSegments) return;
    const totalSeconds = currentExercise.durationSeconds || 0;
    const currentRemaining = cardioState
      ? cardioState.endAt === null
        ? cardioState.remaining
        : getRemainingRestSeconds(cardioState.endAt)
      : totalSeconds;

    if (cardioState?.endAt != null) {
      if (currentRemaining === 0) {
        setCardioState({
          remaining: 0,
          endAt: null,
          stageIndex: getExerciseTimerStageInfo(currentExercise, 0).index,
        });
        return;
      }
      setCardioState({
        ...cardioState,
        remaining: currentRemaining,
        endAt: null,
      });
    } else {
      const restartRemaining = currentRemaining || totalSeconds;
      setCardioState({
        remaining: restartRemaining,
        endAt: Date.now() + restartRemaining * 1000,
        stageIndex: getExerciseTimerStageInfo(currentExercise, restartRemaining)
          .index,
      });
      if (soundEnabled) {
        void getAudio()
          .prepare()
          .then((res) => {
            if (!res.ok) {
              setSoundEnabled(false);
              setSoundMessage(res.errorMessage);
            }
          });
      }
    }
  };

  const handleToggleCardioSound = async () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setSoundMessage("");
    if (next) {
      const res = await getAudio().prepare();
      if (res.ok) {
        getAudio().play(false);
      } else {
        setSoundEnabled(false);
        setSoundMessage(res.errorMessage);
      }
    }
  };

  const handleAdjustRest = (delta: number) => {
    setRestState((prev) => {
      if (!prev) return null;
      const remaining = getRemainingRestSeconds(prev.endAt);
      const adjusted = adjustRestDuration(remaining, delta);
      return {
        ...prev,
        duration: adjusted,
        remaining: adjusted,
        endAt: Date.now() + adjusted * 1000,
      };
    });
  };

  const handleSkipRest = () => {
    if (!restState) return;
    const nextIndex = restState.nextIndex;
    setRestState(null);
    onSelectExercise(nextIndex, "forward");
  };

  const goalInfo = goalConfig[profile.goal];
  const bmiInfo = getBmiInfo(profile.heightCm, profile.weightKg);
  const selectedPlanIndex = Math.max(
    0,
    plan.findIndex((item) => item.id === activeDayId),
  );
  const visualPlanIndex = previewPlanIndex ?? selectedPlanIndex;

  const workoutProgress = activeWorkout
    ? countCompletedExercises(progressStore, activeWorkout)
    : { completed: 0, total: 0 };
  const workoutComplete = activeWorkout
    ? isWorkoutComplete(progressStore, activeWorkout)
    : false;
  const checkedMap = activeWorkout
    ? getExerciseProgressMap(progressStore, activeWorkout)
    : {};
  const totalExercises = activeWorkout?.exercises.length || 0;
  const safeExerciseIndex = Math.min(
    Math.max(activeExerciseIndex, 0),
    Math.max(totalExercises - 1, 0),
  );
  const exercise = activeWorkout?.exercises[safeExerciseIndex] || null;
  const guide = exercise ? getExerciseGuide(exercise, { mediaEnabled }) : null;
  const exerciseComplete = exercise
    ? Boolean(checkedMap[exercise.originalName])
    : false;

  const equipmentNames = exercise
    ? [exercise.equipment, exercise.extraEquipment]
        .filter((key): key is EquipmentKey => Boolean(key))
        .map((key) => equipmentLibrary[key]?.name)
        .filter(Boolean)
    : [];
  const equipmentLabel = equipmentNames.length
    ? equipmentNames.join(" / ")
    : "徒手";
  const nextExercise = activeWorkout?.exercises[safeExerciseIndex + 1] || null;
  const stepPercent = totalExercises
    ? Math.round(((safeExerciseIndex + 1) / totalExercises) * 100)
    : 0;
  const completionPercent = workoutProgress.total
    ? Math.round((workoutProgress.completed / workoutProgress.total) * 100)
    : 0;

  const cardioRemaining = exercise?.timerSegments
    ? cardioState
      ? cardioState.endAt === null
        ? cardioState.remaining
        : getRemainingRestSeconds(cardioState.endAt)
      : exercise.durationSeconds || 0
    : 0;
  const cardioStage = exercise?.timerSegments
    ? getExerciseTimerStageInfo(exercise, cardioRemaining)
    : null;
  const cardioRunning = cardioState?.endAt != null;
  const cardioSoundNote =
    soundMessage ||
    (soundEnabled
      ? "阶段切换和结束时短响；锁屏后提醒可能延迟。"
      : "开启时会试听，阶段切换和结束时提醒。");

  return (
    <section
      className={`app-module app-module-training${active ? " is-active" : ""}`}
      data-module="training"
      aria-label="训练模块"
      hidden={!active}
    >
      <header className="hero">
        {!onOpenAccount && (
          <span id="versionBadge" className="version-badge" title={versionTitle}>
            {`v${APP_VERSION}`}
          </span>
        )}
        <div className={"hero-main " + ui.heroMain}>
          {onOpenAccount && (
            <button type="button" className={ui.account} onClick={onOpenAccount} title={versionTitle}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21v-1a8 6 0 0 1 16 0v1" />
              </svg>
              账号
            </button>
          )}
          <div className="hero-copy">
            <p className="eyebrow" id="heroGoalLabel">
              {`晚间训练 · ${goalInfo.label}`}
            </p>
            <h1>健身小助手</h1>
            <p className="hero-motto">
              <span>本周已练 {weeklyCompletedCount} 次</span>
              {activeWorkout?.type === "train" && workoutComplete
                ? <span> · 本次已完成</span>
                : exercise && <span> · {exercise.name}</span>}
            </p>
            <div className="hero-current" aria-label="选中的训练计划">
              <strong id="heroWorkoutTitle">
                {activeWorkout?.title || "正在载入计划"}
              </strong>
              <span id="heroWorkoutDuration">
                {activeWorkout && [activeWorkout.day, activeWorkout.duration].filter(Boolean).join(" · ")}
              </span>
            </div>
          </div>
          <div
            ref={mascotRef}
            id="heroMascot"
            className={`hero-mascot${mascotPaused ? " is-paused" : ""}`}
            aria-hidden="true"
          >
            <span className="hero-mascot-sprite" />
          </div>
          <button
            className="primary-button hero-start"
            type="button"
            data-scroll-target=".workout-panel"
            onClick={() => {
              const reduceMotion = window.matchMedia?.(
                "(prefers-reduced-motion: reduce)",
              )?.matches;
              workoutPanelRef.current?.scrollIntoView({
                behavior: reduceMotion ? "auto" : "smooth",
                block: "start",
              });
            }}
          >
            开始本次训练 <span aria-hidden="true">→</span>
          </button>
        </div>

        <aside className="hero-side" aria-label="当前训练概览">
          <div className="hero-overview">
            <aside
              className="profile-calendar profile-calendar-hero"
              aria-label="训练周历"
            >
              <div className="profile-calendar-head">
                <div>
                  <h3>目标与周历</h3>
                </div>
                <span className="profile-calendar-badge">
                  <small>每周</small>
                  <strong id="calendarFrequency">{`${profile.trainDaysPerWeek}练`}</strong>
                </span>
              </div>
              <div
                className="goal-tabs"
                id="goalTabs"
                role="group"
                aria-label="训练目标"
              >
                <button
                  type="button"
                  data-goal="muscleGain"
                  className={
                    profile.goal === "muscleGain" ? "is-active" : undefined
                  }
                  aria-pressed={profile.goal === "muscleGain"}
                  onClick={() => onChangeGoal("muscleGain")}
                >
                  增肌
                </button>
                <button
                  type="button"
                  data-goal="fatLoss"
                  className={
                    profile.goal === "fatLoss" ? "is-active" : undefined
                  }
                  aria-pressed={profile.goal === "fatLoss"}
                  onClick={() => onChangeGoal("fatLoss")}
                >
                  减脂
                </button>
              </div>
              <div className="calendar-strip" id="calendarStrip">
                {plan.map((item, index) => {
                  const isCurrent = activeWorkout?.id === item.id;
                  const classes = [
                    "calendar-day",
                    item.type === "recovery" ? "is-recovery" : "is-train",
                    isCurrent ? "is-current" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={classes}
                      data-calendar-day-id={item.id}
                      aria-label={`${item.day}，${item.title}`}
                      aria-pressed={isCurrent}
                      onClick={() => {
                        onSelectDay(item.id);
                        scrollPlanCardIntoView(index, "smooth");
                      }}
                    >
                      <span className="calendar-day-label">
                        {item.day.replace("周", "")}
                      </span>
                      <span className="calendar-day-dot">{index + 1}</span>
                    </button>
                  );
                })}
              </div>
            </aside>
          </div>

          <div className="profile-controls-hidden" hidden aria-hidden="true">
            <div className="profile-bmi">
              <span>BMI</span>
              <strong id="bmiValue">{bmiInfo.bmi}</strong>
              <small id="bmiLabel">{bmiInfo.label}</small>
            </div>
            <div className="profile-grid">
              <label>
                <span>身高（cm）</span>
                <input
                  id="heightCm"
                  type="number"
                  min={100}
                  max={250}
                  step={1}
                  value={profile.heightCm ?? ""}
                  onChange={(e) =>
                    onUpdateProfileField({
                      heightCm: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </label>
              <label>
                <span>体重（kg）</span>
                <input
                  id="weightKg"
                  type="number"
                  min={30}
                  max={200}
                  step={0.1}
                  value={profile.weightKg ?? ""}
                  onChange={(e) =>
                    onUpdateProfileField({
                      weightKg: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </label>
              <label>
                <span>训练目标</span>
                <select
                  id="goal"
                  value={profile.goal}
                  onChange={(e) => onChangeGoal(e.target.value as GoalKey)}
                >
                  <option value="muscleGain">增肌</option>
                  <option value="fatLoss">减脂</option>
                </select>
              </label>
              <label>
                <span>上班时间</span>
                <input
                  id="workStartTime"
                  type="time"
                  value={profile.workStartTime}
                  onChange={(e) =>
                    onUpdateProfileField({ workStartTime: e.target.value })
                  }
                />
              </label>
              <label>
                <span>下班时间</span>
                <input
                  id="workEndTime"
                  type="time"
                  value={profile.workEndTime}
                  onChange={(e) =>
                    onUpdateProfileField({ workEndTime: e.target.value })
                  }
                />
              </label>
            </div>
          </div>
        </aside>
      </header>

      <main className="dashboard-layout">
        <section className="plan-panel" aria-label="本周安排">
          <div className="section-head section-head-split">
            <div>
              <p className="panel-tag">本周安排</p>
              <h2>选择训练日</h2>
              <p className="section-description">左右滑动，或点击周历切换</p>
            </div>
            <div
              className="frequency-tabs"
              id="frequencyTabs"
              role="group"
              aria-label="每周训练次数"
            >
              {([3, 4, 5] as Frequency[]).map((freq) => {
                const selected = profile.trainDaysPerWeek === freq;
                return (
                  <button
                    key={freq}
                    type="button"
                    data-frequency={freq}
                    className={selected ? "is-active" : undefined}
                    aria-pressed={selected}
                    onClick={() => onChangeFrequency(freq)}
                  >
                    {`${freq} 练`}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            ref={weeklyPlanRef}
            id="weeklyPlan"
            className="weekly-plan"
            role="region"
            aria-label="本周训练卡片，左右滑动切换"
            tabIndex={0}
            onScroll={handleWeeklyPlanScroll}
            onKeyDown={handlePlanKeyDown}
          >
            {plan.map((item, index) => {
              const isVisualActive = index === visualPlanIndex;
              const complete = isWorkoutComplete(progressStore, item);
              const count = countCompletedExercises(progressStore, item);
              const dateLabel = mounted ? formatPlanDate(item) : item.day;
              const classes = [
                "day-card",
                isVisualActive ? "is-active" : "",
                index < visualPlanIndex ? "is-before" : "",
                index > visualPlanIndex ? "is-after" : "",
                Math.abs(index - visualPlanIndex) === 1 ? "is-near" : "",
                complete ? "is-complete" : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <button
                  key={item.id}
                  type="button"
                  className={classes}
                  data-day-id={item.id}
                  aria-label={`${dateLabel}，${item.title}`}
                  aria-current={isVisualActive ? "true" : "false"}
                  onClick={() => {
                    onSelectDay(item.id);
                    scrollPlanCardIntoView(index, "smooth");
                  }}
                >
                  <div className="day-card-shell">
                    <div className="day-card-date-row">
                      <span>{dateLabel}</span>
                      <small>{String(index + 1).padStart(2, "0")}</small>
                    </div>
                    <div className="day-top">
                      <div>
                        <strong>{`${item.day} · ${item.title}`}</strong>
                        <p>{`${item.focus} · ${item.duration}`}</p>
                      </div>
                      <span className={`pill${complete ? " done" : ""}`}>
                        {complete
                          ? "已练完"
                          : `${count.completed}/${count.total}`}
                      </span>
                    </div>
                    <div className="pill-row">
                      {item.tags.map((tag) => (
                        <span key={tag} className="pill">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section
          ref={workoutPanelRef}
          className="workout-panel"
          aria-label="今晚训练"
        >
          <div className="section-head section-head-split">
            <div>
              <p className="panel-tag">今晚训练</p>
              <h2 id="tonightTitle">
                {activeWorkout
                  ? `${activeWorkout.day} · ${activeWorkout.title}`
                  : "先点上面的训练日"}
              </h2>
            </div>
            <div className="checkin-box">
              <span id="todayProgress">{`本次完成 ${workoutProgress.completed}/${workoutProgress.total}`}</span>
              <button
                id="checkinButton"
                className="primary-button"
                type="button"
                disabled={workoutComplete}
                onClick={() => {
                  if (!activeWorkout) return;
                  setRestState(null);
                  setCardioState(null);
                  onCompleteWorkout(activeWorkout);
                }}
              >
                {workoutComplete ? "本次已打卡" : "今日完成打卡"}
              </button>
            </div>
          </div>

          <div className="tonight-meta" id="tonightMeta">
            {activeWorkout ? (
              <>
                <span className="pill">{`目标：${goalInfo.label}`}</span>
                <span className="pill">{`部位：${activeWorkout.focus}`}</span>
                <span className="pill">{activeWorkout.duration}</span>
              </>
            ) : null}
          </div>

          <div id="exerciseList" className="exercise-list">
            {!activeWorkout || !exercise || !guide ? (
              <p className="empty-text">先选择一个训练日。</p>
            ) : restState ? (
              <section
                className="rest-player"
                aria-live="polite"
                aria-label="组间休息"
              >
                <div className="rest-copy">
                  <span className="stepper-kicker">动作完成 · 休息一下</span>
                  <h3>{`下一项：${activeWorkout.exercises[restState.nextIndex]?.name || ""}`}</h3>
                  <p>喝一小口水，放松刚才发力的部位。呼吸稳下来后再继续。</p>
                </div>
                <div
                  className="rest-ring"
                  data-rest-ring=""
                  style={
                    {
                      "--rest-progress": `${(restState.remaining / restState.duration) * 360}deg`,
                    } as React.CSSProperties
                  }
                >
                  <div>
                    <strong data-rest-seconds="">{restState.remaining}</strong>
                    <span>秒</span>
                  </div>
                </div>
                <div className="rest-controls">
                  <button
                    type="button"
                    data-rest-adjust="-15"
                    onClick={() => handleAdjustRest(-15)}
                  >
                    -15 秒
                  </button>
                  <button
                    type="button"
                    className="step-nav-button step-nav-button-primary"
                    data-rest-skip=""
                    onClick={handleSkipRest}
                  >
                    跳过休息
                  </button>
                  <button
                    type="button"
                    data-rest-adjust="15"
                    onClick={() => handleAdjustRest(15)}
                  >
                    +15 秒
                  </button>
                </div>
              </section>
            ) : (
              <div
                className={`exercise-stepper is-${stepMotion}`}
                aria-label="动作分步训练"
                aria-live="polite"
              >
                <div className="stepper-head">
                  <div>
                    <span className="stepper-kicker">{`动作 ${safeExerciseIndex + 1}/${totalExercises}`}</span>
                    <strong>{exercise.name}</strong>
                    <p>{`${exercise.sets} · ${equipmentLabel}`}</p>
                  </div>
                  <div className="stepper-count">
                    <span>完成度</span>
                    <strong>{`${completionPercent}%`}</strong>
                    <small>{`${workoutProgress.completed}/${workoutProgress.total}`}</small>
                  </div>
                </div>

                <div className="stepper-progress-row">
                  <span>当前进度</span>
                  <div className="stepper-track" aria-hidden="true">
                    <span style={{ width: `${stepPercent}%` }} />
                  </div>
                </div>

                <div
                  className="stepper-dots"
                  aria-label="选择动作"
                  style={
                    {
                      "--exercise-count": totalExercises,
                    } as React.CSSProperties
                  }
                >
                  {activeWorkout.exercises.map((item, index) => {
                    const dotActive = index === safeExerciseIndex;
                    const dotComplete = Boolean(checkedMap[item.originalName]);
                    return (
                      <button
                        key={`${item.name}-${index}`}
                        type="button"
                        className={`${dotActive ? "is-active" : ""} ${dotComplete ? "is-complete" : ""}`.trim()}
                        data-step-index={index}
                        aria-label={`查看动作 ${index + 1}：${item.name}`}
                        aria-current={dotActive ? "step" : undefined}
                        onClick={() => {
                          onSelectExercise(
                            index,
                            index >= safeExerciseIndex ? "forward" : "back",
                          );
                          scrollActiveExerciseIntoView();
                        }}
                      >
                        {index + 1}
                      </button>
                    );
                  })}
                </div>

                <article
                  className={`exercise-card exercise-card-focus${exerciseComplete ? " is-complete" : ""}`}
                >
                  <div ref={exerciseStageRef} className="exercise-stage">
                    <div className="exercise-stage-number">
                      <span>
                        {String(safeExerciseIndex + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <div className="exercise-stage-main">
                      <div className="exercise-head">
                        <div className="exercise-title">
                          <span>
                            {exerciseComplete ? "已完成" : "当前动作"}
                          </span>
                          <strong>{exercise.name}</strong>
                          <small className="exercise-prescription">
                            {exercise.sets}
                          </small>
                        </div>
                        <div className="exercise-head-actions">
                          {guide.hasSpecificGuide ? (
                            <button
                              type="button"
                              className="tutorial-link"
                              data-open-tutorial=""
                              onClick={onOpenTutorial}
                            >
                              看教学
                            </button>
                          ) : null}
                          <label className="exercise-check exercise-check-card">
                            <input
                              type="checkbox"
                              data-workout-id={activeWorkout.id}
                              data-exercise-name={exercise.name}
                              checked={exerciseComplete}
                              onChange={(event) => {
                                const checked = event.target.checked;
                                setCardioState(null);
                                const outcome = onToggleExerciseComplete(
                                  activeWorkout,
                                  exercise.originalName,
                                  checked,
                                  safeExerciseIndex,
                                );
                                if (outcome.startRestNextIndex !== null) {
                                  const duration = 60;
                                  setRestState({
                                    duration,
                                    remaining: duration,
                                    endAt: Date.now() + duration * 1000,
                                    nextIndex: outcome.startRestNextIndex,
                                  });
                                } else if (outcome.advanceToIndex !== null) {
                                  onSelectExercise(
                                    outcome.advanceToIndex,
                                    "forward",
                                  );
                                }
                              }}
                            />
                            <span>{exerciseComplete ? "已完成" : "完成"}</span>
                          </label>
                        </div>
                      </div>
                      <p className="exercise-note">{exercise.note || ""}</p>
                    </div>
                  </div>

                  <div className="exercise-player-body">
                    <div
                      className={`exercise-demo ${guide.media && mediaFailedKey !== guide.media.src ? "has-media" : "is-text-only"}`}
                      data-exercise-demo=""
                    >
                      {guide.media && mediaFailedKey !== guide.media.src ? (
                        <>
                          <img
                            src={guide.media.src}
                            alt={guide.media.alt}
                            width={180}
                            height={180}
                            loading="lazy"
                            data-exercise-media=""
                            onError={() =>
                              setMediaFailedKey(guide.media?.src || "error")
                            }
                          />
                          {guide.media.attributionUrl ? (
                            <a
                              href={guide.media.attributionUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {guide.media.attribution}
                            </a>
                          ) : (
                            <span className="exercise-media-credit">
                              {guide.media.attribution}
                            </span>
                          )}
                          {guide.media.approximate ? (
                            <span className="exercise-media-kind">
                              相似动作示范
                            </span>
                          ) : null}
                        </>
                      ) : mediaFailedKey ? (
                        <div className="exercise-demo-placeholder">
                          <strong>示范暂不可用</strong>
                          <small>请继续按文字步骤完成动作</small>
                        </div>
                      ) : (
                        <div
                          className="exercise-demo-placeholder"
                          aria-label="当前为文字指导模式"
                        >
                          <span>
                            {String(safeExerciseIndex + 1).padStart(2, "0")}
                          </span>
                          <strong>{guide.name}</strong>
                          <small>跟随文字提示练习</small>
                        </div>
                      )}
                      <div className="exercise-demo-meta">
                        {exercise.equipment ? (
                          <>
                            <span>{`优先器械：${equipmentLabel}`}</span>
                            <button
                              type="button"
                              className="tutorial-link tutorial-jump"
                              data-equipment-target={exercise.equipment}
                              onClick={() =>
                                onJumpToEquipment(exercise.equipment!)
                              }
                            >
                              {`看${equipmentLibrary[exercise.equipment].name}`}
                            </button>
                          </>
                        ) : (
                          <span>徒手动作</span>
                        )}
                      </div>
                    </div>

                    <div className="exercise-guide-panel">
                      <div className="muscle-summary">
                        <div>
                          <span>主要练这里</span>
                          <strong>{guide.target}</strong>
                        </div>
                        <div>
                          <span>顺便练到</span>
                          <strong>
                            {guide.secondary.map((muscle, idx) => (
                              <span key={muscle}>
                                {idx > 0 ? " · " : ""}
                                <span className="muscle-term">{muscle}</span>
                              </span>
                            ))}
                          </strong>
                        </div>
                      </div>

                      <div className="exercise-memory-cue">
                        <span>{guide.media ? "看图记" : "动作要点"}</span>
                        <strong>{guide.memoryCue}</strong>
                      </div>

                      <div
                        className="guide-tabs"
                        role="tablist"
                        aria-label="动作指导分类"
                      >
                        {GUIDE_TABS.map(([key, label], tabIndex) => {
                          const selected = activeGuideTab === key;
                          return (
                            <button
                              key={key}
                              ref={(el) => {
                                guideTabRefs.current[key] = el;
                              }}
                              type="button"
                              role="tab"
                              aria-selected={selected}
                              tabIndex={selected ? 0 : -1}
                              className={selected ? "is-active" : undefined}
                              data-guide-tab={key}
                              onClick={() => setActiveGuideTab(key)}
                              onKeyDown={(event) => {
                                if (
                                  event.key !== "ArrowLeft" &&
                                  event.key !== "ArrowRight"
                                )
                                  return;
                                event.preventDefault();
                                const offset =
                                  event.key === "ArrowRight" ? 1 : -1;
                                const nextKey =
                                  GUIDE_TABS[
                                    (tabIndex + offset + GUIDE_TABS.length) %
                                      GUIDE_TABS.length
                                  ][0];
                                setActiveGuideTab(nextKey);
                                requestAnimationFrame(() =>
                                  guideTabRefs.current[nextKey]?.focus(),
                                );
                              }}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>

                      <div
                        className="guide-tab-content"
                        role="tabpanel"
                        tabIndex={0}
                      >
                        {activeGuideTab === "steps" ? (
                          <ol>
                            {guide.steps.map((step, index) => (
                              <li key={index}>{step}</li>
                            ))}
                          </ol>
                        ) : null}
                        {activeGuideTab === "breathing" ? (
                          <div className="guide-callout">
                            <span>跟着节奏来</span>
                            <strong>{guide.breathing}</strong>
                          </div>
                        ) : null}
                        {activeGuideTab === "mistakes" ? (
                          <ul>
                            {guide.mistakes.map((mistake, index) => (
                              <li key={index}>{mistake}</li>
                            ))}
                          </ul>
                        ) : null}
                        {activeGuideTab === "alternative" ? (
                          <div className="guide-callout guide-callout-soft">
                            <span>今天轻松一点</span>
                            <strong>{guide.alternative}</strong>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <ExerciseRecord
                    key={record.date + exercise.slotId + exercise.exerciseId}
                    {...record}
                    exercise={exercise}
                    light={profile.goal === "fatLoss"}
                    strength={
                      profile.goal === "muscleGain" &&
                      activeWorkout.type === "train" &&
                      exercise.phase === "strength" &&
                      !BODYWEIGHT_EXERCISES.has(exercise.name)
                    }
                  />

                  {exercise.timerSegments && cardioStage ? (
                    <div
                      className="exercise-timer"
                      data-exercise-timer=""
                      data-timer-phase={cardioStage.phase}
                      aria-live="off"
                      aria-label="有氧倒计时，含低速热身和放松"
                    >
                      <div className="exercise-timer-summary">
                        <div className="exercise-timer-phase">
                          <div className="exercise-timer-heading">
                            <strong data-exercise-timer-phase="">
                              {cardioStage.title}
                            </strong>
                            <span data-exercise-timer-state="">
                              {cardioRemaining === 0
                                ? "已结束"
                                : cardioRunning
                                  ? "进行中"
                                  : cardioState
                                    ? "已暂停"
                                    : "未开始"}
                            </span>
                          </div>
                          <p data-exercise-stage-remaining="">
                            {cardioRemaining === 0
                              ? "放慢速度，准备收尾；完成后勾选。"
                              : `${cardioStage.label} · 本阶段剩余 ${formatExerciseTime(cardioStage.remaining)}`}
                          </p>
                        </div>
                        <div className="exercise-timer-time">
                          <span>总剩余</span>
                          <strong data-exercise-seconds="">
                            {formatExerciseTime(cardioRemaining)}
                          </strong>
                        </div>
                      </div>

                      <ol
                        className="exercise-timer-stages"
                        aria-label="有氧三个阶段"
                      >
                        {exercise.timerSegments.map((segment, index) => {
                          const isStageActive = index === cardioStage.index;
                          const isStageDone = index < cardioStage.index;
                          return (
                            <li
                              key={`${segment.label}-${index}`}
                              data-exercise-stage={index}
                              className={`${isStageActive ? "is-active" : ""} ${isStageDone ? "is-done" : ""}`.trim()}
                              aria-current={isStageActive ? "step" : undefined}
                            >
                              <span>{["热身", "正式有氧", "放松"][index]}</span>
                              <small>{`${segment.durationSeconds / 60} 分钟`}</small>
                            </li>
                          );
                        })}
                      </ol>

                      <div className="exercise-timer-controls">
                        <button
                          type="button"
                          className="step-nav-button step-nav-button-primary"
                          data-exercise-timer-toggle=""
                          onClick={handleToggleCardioTimer}
                        >
                          {cardioRunning
                            ? "暂停"
                            : cardioRemaining === 0
                              ? "重来"
                              : cardioState
                                ? "继续"
                                : "开始"}
                        </button>
                        <button
                          type="button"
                          className="step-nav-button"
                          data-exercise-timer-reset=""
                          onClick={() => setCardioState(null)}
                        >
                          重置
                        </button>
                        <button
                          type="button"
                          className="exercise-timer-sound"
                          data-exercise-timer-sound=""
                          aria-pressed={soundEnabled}
                          onClick={() => void handleToggleCardioSound()}
                        >
                          {`声音提醒：${soundEnabled ? "开" : "关"}`}
                        </button>
                      </div>

                      <p
                        className="exercise-timer-sound-note"
                        data-exercise-timer-sound-note=""
                        role="status"
                      >
                        {cardioSoundNote}
                      </p>
                      <span
                        className="exercise-timer-announcement"
                        data-exercise-timer-status=""
                        role="status"
                        aria-live="polite"
                        aria-atomic="true"
                      >
                        {cardioRemaining === 0
                          ? "时间到，勾选完成"
                          : `${cardioRunning ? "正在" : cardioState ? "已暂停：" : "准备"}${cardioStage.title} · ${cardioStage.label}`}
                      </span>
                    </div>
                  ) : null}
                </article>

                <div className="stepper-footer">
                  <button
                    type="button"
                    className="step-nav-button"
                    data-step-direction="prev"
                    disabled={safeExerciseIndex === 0}
                    onClick={() => {
                      onSelectExercise(
                        Math.max(0, safeExerciseIndex - 1),
                        "back",
                      );
                      scrollActiveExerciseIntoView();
                    }}
                  >
                    上一动作
                  </button>
                  <span>
                    {nextExercise
                      ? `接下来 · ${nextExercise.name}`
                      : "已到最后一项，完成后勾选打卡"}
                  </span>
                  <button
                    type="button"
                    className="step-nav-button step-nav-button-primary"
                    data-step-direction="next"
                    disabled={safeExerciseIndex === totalExercises - 1}
                    onClick={() => {
                      onSelectExercise(
                        getNextExerciseIndex(safeExerciseIndex, totalExercises),
                        "forward",
                      );
                      scrollActiveExerciseIntoView();
                    }}
                  >
                    下一动作
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="workout-stretch-entry">
            <span>练完后，放松今天练到的部位。</span>
            <button
              id="stretchOpenButton"
              className="soft-button"
              type="button"
              onClick={onOpenStretchModal}
            >
              查看拉伸安排
            </button>
          </div>
        </section>
        <button className={ui.link} type="button" onClick={onNutrition}>
          记录吃了什么 →
        </button>
      </main>
    </section>
  );
}
