"use client";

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
import s from "./TrainingCompact.module.css";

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
  weeklyCompletedCount: number;
  onOpenAccount?: () => void;
  onTimerChange: (active: boolean) => void;
  active: boolean;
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
  onJumpToEquipment: (equipment: EquipmentKey) => void;
}

const GUIDE_TABS: Array<[GuideTabKey, string]> = [
  ["steps", "怎么做"],
  ["breathing", "怎么呼吸"],
  ["mistakes", "别这样"],
  ["alternative", "轻松版"],
];

function shortDayLabel(item: PlanWorkout) {
  if (item.type === "recovery") return "恢复";
  const byKey: Record<string, string> = {
    push: "胸三头",
    pull: "背二头",
    legs: "腿核心",
    shoulder: "肩补强",
    fullbody: "全身",
  };
  if (byKey[item.key]) return byKey[item.key];
  if (item.title.includes("轻松骑")) return "轻松骑";
  if (item.title.includes("单车")) return "单车";
  if (item.title.includes("跑步")) return "跑步";
  return item.title.slice(0, 3);
}

export default function TrainingModule({
  weeklyCompletedCount,
  onOpenAccount,
  onTimerChange,
  active,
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
  onJumpToEquipment,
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

  const mascotRef = useRef<HTMLDivElement | null>(null);
  const guideBodyRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<CardioTimerAudio | null>(null);
  const soundEnabledRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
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

  // 像素小人动画：离屏、切后台或开启减少动态效果时暂停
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

  // 切换训练日 / 目标 / 频率时重置计时器与标签
  useEffect(() => {
    setRestState(null);
    setCardioState(null);
    setActiveGuideTab("steps");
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

  // 切换动作指导子标签时回到文本顶部，避免停留在上次滚动位置
  useEffect(() => {
    if (guideBodyRef.current) guideBodyRef.current.scrollTop = 0;
  }, [activeGuideTab]);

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
    const next = restState.nextIndex;
    setRestState(null);
    onSelectExercise(next, "forward");
  };

  const goalInfo = goalConfig[profile.goal];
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
      <div className={s.wrap}>
        <header className={s.topCard}>
          <div className={s.heroTop}>
            <p className={s.eyebrow}>{`晚间训练 · ${goalInfo.label}`}</p>
            {onOpenAccount ? (
              <button
                type="button"
                className={s.accountBtn}
                onClick={onOpenAccount}
                title={versionTitle}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21v-1a8 6 0 0 1 16 0v1" />
                </svg>
                账号
              </button>
            ) : (
              <span
                id="versionBadge"
                className={s.versionTag}
                title={versionTitle}
              >
                {`v${APP_VERSION}`}
              </span>
            )}
          </div>

          <div className={s.heroBody}>
            <div className={s.heroCopy}>
              <h1 id="tonightTitle">
                {activeWorkout ? activeWorkout.title : "健身小助手"}
              </h1>
              <p className={s.heroMotto}>
                <span>简单的事情重复做，</span>
                <span>重复的事情一直做</span>
              </p>
              <p className={s.heroMeta}>
                {activeWorkout
                  ? [
                      activeWorkout.day,
                      activeWorkout.duration,
                      `本周已练 ${weeklyCompletedCount} 次`,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : `本周已练 ${weeklyCompletedCount} 次`}
              </p>
              <div className={s.heroActions}>
                <button
                  id="checkinButton"
                  className={s.checkinBtn}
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
            <div
              ref={mascotRef}
              id="heroMascot"
              className={`hero-mascot ${s.mascotWrap}${mascotPaused ? " is-paused" : ""}`}
              aria-hidden="true"
            >
              <span className="hero-mascot-sprite" />
            </div>
          </div>

          <div className={s.planBox}>
            <div className={s.controlRow}>
              <div
                className={s.seg}
                id="goalTabs"
                role="group"
                aria-label="训练目标"
              >
                <button
                  type="button"
                  data-goal="muscleGain"
                  className={
                    profile.goal === "muscleGain" ? s.isActive : undefined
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
                    profile.goal === "fatLoss" ? s.isActive : undefined
                  }
                  aria-pressed={profile.goal === "fatLoss"}
                  onClick={() => onChangeGoal("fatLoss")}
                >
                  减脂
                </button>
              </div>

              <div
                className={s.seg}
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
                      className={selected ? s.isActive : undefined}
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
              className={s.weekStrip}
              id="calendarStrip"
              role="group"
              aria-label="选择训练日"
              style={{ "--day-count": plan.length } as React.CSSProperties}
            >
              {plan.map((item) => {
                const isCurrent = activeWorkout?.id === item.id;
                const done =
                  item.type === "train" &&
                  isWorkoutComplete(progressStore, item);
                const classes = [
                  s.dayBtn,
                  item.type === "recovery" ? s.isRecovery : "",
                  done ? s.isDone : "",
                  isCurrent ? s.isCurrent : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={classes}
                    data-calendar-day-id={item.id}
                    aria-label={`${item.day}，${item.title}${done ? "，已完成" : ""}`}
                    aria-pressed={isCurrent}
                    onClick={() => onSelectDay(item.id)}
                  >
                    <span>{item.day.replace("周", "")}</span>
                    <strong>{shortDayLabel(item)}</strong>
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        <main className={`${s.panel} workout-panel`} aria-label="今晚训练">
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
              className={s.stepperWrap}
              aria-label="动作分步训练"
              aria-live="polite"
              onTouchStart={(event) => {
                const t = event.changedTouches[0];
                if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
              }}
              onTouchCancel={() => {
                touchStartRef.current = null;
              }}
              onTouchEnd={(event) => {
                const start = touchStartRef.current;
                touchStartRef.current = null;
                const t = event.changedTouches[0];
                if (!start || !t) return;
                const dx = t.clientX - start.x;
                const dy = t.clientY - start.y;
                if (Math.abs(dx) < 56 || Math.abs(dx) <= Math.abs(dy) * 1.4)
                  return;
                if (dx < 0 && safeExerciseIndex < totalExercises - 1) {
                  onSelectExercise(
                    getNextExerciseIndex(safeExerciseIndex, totalExercises),
                    "forward",
                  );
                } else if (dx > 0 && safeExerciseIndex > 0) {
                  onSelectExercise(Math.max(0, safeExerciseIndex - 1), "back");
                }
              }}
            >
              <div className={s.stepBar}>
                <div
                  className={s.dots}
                  aria-label="选择动作"
                  style={
                    { "--exercise-count": totalExercises } as React.CSSProperties
                  }
                >
                  {activeWorkout.exercises.map((item, index) => {
                    const dotActive = index === safeExerciseIndex;
                    const dotComplete = Boolean(checkedMap[item.originalName]);
                    return (
                      <button
                        key={`${item.originalName}-${index}`}
                        type="button"
                        className={[
                          dotActive ? s.isActive : "",
                          dotComplete ? s.isDone : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        data-step-index={index}
                        aria-label={`查看动作 ${index + 1}：${item.name}`}
                        aria-current={dotActive ? "step" : undefined}
                        onClick={() =>
                          onSelectExercise(
                            index,
                            index >= safeExerciseIndex ? "forward" : "back",
                          )
                        }
                      >
                        {index + 1}
                      </button>
                    );
                  })}
                </div>
                <span className={s.progressBadge} id="todayProgress">
                  {workoutProgress.completed}/{workoutProgress.total}
                </span>
              </div>

              <div
                key={exercise.slotId}
                className={
                  stepMotion === "back" ? s.slideBack : s.slideForward
                }
              >
                <div className={s.exHead}>
                <div className={s.exTitle}>
                  <strong>{exercise.name}</strong>
                  <span className={s.exSets}>{exercise.sets}</span>
                </div>
                <div className={s.exActions}>
                  {guide.hasSpecificGuide && (
                    <button
                      type="button"
                      className={s.tutorialBtn}
                      data-open-tutorial=""
                      onClick={onOpenTutorial}
                    >
                      看教学
                    </button>
                  )}
                  <label
                    className={`exercise-check ${s.checkBtn}${exerciseComplete ? " " + s.isChecked : ""}`}
                  >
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
                          onSelectExercise(outcome.advanceToIndex, "forward");
                        }
                      }}
                    />
                    <span>{exerciseComplete ? "已完成" : "完成"}</span>
                  </label>
                </div>
              </div>

              <div className={s.cueCard}>
                {guide.media && mediaFailedKey !== guide.media.src && (
                  <button
                    type="button"
                    className={s.thumbBtn}
                    aria-label={`查看 ${exercise.name} 教学图`}
                    onClick={onOpenTutorial}
                  >
                    <img
                      src={guide.media.src}
                      alt={guide.media.alt}
                      width={112}
                      height={112}
                      loading="lazy"
                      data-exercise-media=""
                      onError={() =>
                        setMediaFailedKey(guide.media?.src || "error")
                      }
                    />
                  </button>
                )}
                <div className={s.cueMain}>
                  <p className={s.cueText}>{guide.memoryCue}</p>
                  <div className={s.cueMeta}>
                    <span>主要练：{guide.target}</span>
                    {exercise.equipment ? (
                      <button
                        type="button"
                        className={s.equipJump}
                        data-equipment-target={exercise.equipment}
                        onClick={() => onJumpToEquipment(exercise.equipment!)}
                      >
                        看{equipmentLibrary[exercise.equipment].name}
                      </button>
                    ) : (
                      <span>徒手动作</span>
                    )}
                  </div>
                </div>
              </div>

              <div className={s.guideBlock}>
                <div
                  className={s.guideTabs}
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
                        className={selected ? s.isActive : undefined}
                        data-guide-tab={key}
                        onClick={() => setActiveGuideTab(key)}
                        onKeyDown={(event) => {
                          if (
                            event.key !== "ArrowLeft" &&
                            event.key !== "ArrowRight"
                          )
                            return;
                          event.preventDefault();
                          const offset = event.key === "ArrowRight" ? 1 : -1;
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
                  ref={guideBodyRef}
                  className={s.guideBody}
                  role="tabpanel"
                  tabIndex={0}
                >
                  {activeGuideTab === "steps" && (
                    <ol>
                      {guide.steps.map((step, index) => (
                        <li key={index}>{step}</li>
                      ))}
                    </ol>
                  )}
                  {activeGuideTab === "breathing" && <p>{guide.breathing}</p>}
                  {activeGuideTab === "mistakes" && (
                    <ul>
                      {guide.mistakes.map((mistake, index) => (
                        <li key={index}>{mistake}</li>
                      ))}
                    </ul>
                  )}
                  {activeGuideTab === "alternative" && (
                    <p>{guide.alternative}</p>
                  )}
                </div>
              </div>

              {exercise.timerSegments && cardioStage && (
                <div
                  className="exercise-timer"
                  data-exercise-timer=""
                  data-timer-phase={cardioStage.phase}
                  aria-live="off"
                  aria-label="有氧倒计时，含低速热身和放松"
                  style={{ marginTop: 14 }}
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
              )}
              </div>

              <div className={s.navRow}>
                <button
                  type="button"
                  className={s.navBtn}
                  data-step-direction="prev"
                  disabled={safeExerciseIndex === 0}
                  onClick={() =>
                    onSelectExercise(Math.max(0, safeExerciseIndex - 1), "back")
                  }
                >
                  上一动作
                </button>
                <button
                  type="button"
                  className={s.navBtn}
                  data-step-direction="next"
                  disabled={safeExerciseIndex === totalExercises - 1}
                  onClick={() =>
                    onSelectExercise(
                      getNextExerciseIndex(safeExerciseIndex, totalExercises),
                      "forward",
                    )
                  }
                >
                  下一动作
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </section>
  );
}
