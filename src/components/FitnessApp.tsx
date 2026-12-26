"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createId,
  empty,
  loadData,
  saveData,
  type Backup,
} from "@/lib/storage";
import {
  weekProgress,
  completedThisWeek,
  weeklyCount,
  getWeekdayIndex,
} from "@/lib/workout-utils";
import { recentChange } from "@/lib/sessions";
import NutritionModule from "./nutrition/NutritionModule";
import CheckinCalendar from "./CheckinCalendar";
import { trainingDone, setCheckin } from "@/lib/checkins";
import { Conflict, equal } from "@/lib/sync";
import DataTools from "./DataTools";
import ui from "./Records.module.css";
import {
  APP_VERSION,
  getNearestPlanId,
  getPlanByFrequency,
  isMediaEnabled,
  isWorkoutComplete,
  todayKey,
} from "@/lib/workout-utils";
import type {
  EquipmentKey,
  Frequency,
  GoalKey,
  ModuleKey,
  PlanWorkout,
  ProgressStore,
  TrainingNote,
} from "@/types/fitness";
import ActionDock from "./ActionDock";
import EquipmentModule from "./EquipmentModule";
import StretchModule from "./StretchModule";
import TabBar from "./TabBar";
import TrainingModule from "./TrainingModule";
import AiCoachModal from "./modals/AiCoachModal";
import BmiModal from "./modals/BmiModal";
import StretchModal from "./modals/StretchModal";
import TutorialSheet from "./modals/TutorialSheet";

export default function FitnessApp() {
  const mediaEnabled = isMediaEnabled();

  const [mounted, setMounted] = useState(false);
  const [data, setData] = useState(empty);
  const { profile, progress: progressStore, notes: trainingNotes } = data;
  const [date, setDate] = useState(() => todayKey());
  const [warning, setWarning] = useState("");
  const [revision, setRevision] = useState(0);
  const [manualDay, setManualDay] = useState(false);
  const previous = useRef(empty);
  const weekly = useMemo(
    () => weekProgress(progressStore),
    [progressStore, date],
  );
  useEffect(() => {
    if (!mounted || previous.current === data) return;
    try {
      saveData(data, previous.current);
      previous.current = data;
    } catch {
      setWarning("浏览器存储空间不足或不可用，请导出备份。");
    }
  }, [data, mounted]);
  const timerActive = useRef(false);
  const onTimerChange = useCallback((active: boolean) => {
    timerActive.current = active;
  }, []);
  const applySync = useCallback((next: Backup, manual: boolean) => {
    const current = previous.current;
    if (equal(current, next)) return;
    // 切换计划或动作会重置训练计时，计时期间留给用户手动合并。
    const today = todayKey();
    if (
      !manual &&
      timerActive.current &&
      (next.profile.goal !== current.profile.goal ||
        next.profile.trainDaysPerWeek !== current.profile.trainDaysPerWeek ||
        !equal(next.overrides[today], current.overrides[today]))
    )
      throw new Conflict();
    saveData(next, previous.current);
    previous.current = next;
    setData(next);
  }, []);
  const restore = (next: Backup) => {
    saveData(next);
    previous.current = next;
    setData(next);
    setRevision((r) => r + 1);
    setActiveExerciseIndex(0);
    setActiveDayId("");
    setManualDay(false);
    setWarning("");
    stretchPromptedWorkoutsRef.current.clear();
  };
  const [activeModule, setActiveModule] = useState<ModuleKey>("training");
  const [activeDayId, setActiveDayId] = useState<string>("");
  const [activeExerciseIndex, setActiveExerciseIndex] = useState(0);
  const [stepMotion, setStepMotion] = useState<"forward" | "back">("forward");
  const [returnScrollY, setReturnScrollY] = useState<number | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [equipmentJump, setEquipmentJump] = useState<{
    key: EquipmentKey;
    nonce: number;
  } | null>(null);
  const versionTitle = `当前版本 v${APP_VERSION}`;

  // 弹窗状态
  const [bmiModalOpen, setBmiModalOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [stretchModalState, setStretchModalState] = useState<{
    open: boolean;
    automatic: boolean;
    workout: PlanWorkout | null;
  }>({ open: false, automatic: false, workout: null });

  const stretchPromptedWorkoutsRef = useRef<Set<string>>(new Set());

  const plan = useMemo(
    () =>
      getPlanByFrequency(
        profile.trainDaysPerWeek,
        profile.goal,
        data.overrides[date],
      ),
    [profile.trainDaysPerWeek, profile.goal, data.overrides, date],
  );

  useEffect(() => {
    const loaded = loadData();
    previous.current = loaded.data;
    setData(loaded.data);
    if (loaded.warning)
      setWarning("部分本地记录暂时无法读取，请检查浏览器存储。");
    setMounted(true);
    const refresh = () => setDate(todayKey());
    // 另一标签页退出后，清掉当前页内存中仍可见的旧账户记录。
    const onStorage = (event: StorageEvent) => {
      if (
        event.key === "fitness_helper_owner_v1" &&
        event.oldValue &&
        !event.newValue
      )
        location.reload();
    };
    window.addEventListener("storage", onStorage);
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  useEffect(() => {
    setActiveDayId("");
    setActiveExerciseIndex(0);
    setManualDay(false);
  }, [date]);
  useEffect(() => {
    if (mounted && !plan.some((item) => item.id === activeDayId)) {
      setActiveDayId(getNearestPlanId(plan, progressStore));
    }
  }, [mounted, plan, activeDayId, progressStore]);

  const activeWorkout = useMemo(() => {
    return plan.find((item) => item.id === activeDayId) || plan[0] || null;
  }, [plan, activeDayId]);

  const hasOpenModal =
    bmiModalOpen || aiModalOpen || tutorialOpen || stretchModalState.open;

  // 弹窗打开时锁定 body 滚动并支持 Escape 关闭与焦点循环
  useEffect(() => {
    document.body.classList.toggle("has-modal-open", hasOpenModal);
    return () => {
      document.body.classList.remove("has-modal-open");
    };
  }, [hasOpenModal]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setBmiModalOpen(false);
        setAiModalOpen(false);
        setTutorialOpen(false);
        setStretchModalState((prev) =>
          prev.open ? { ...prev, open: false } : prev,
        );
        return;
      }
      if (event.key !== "Tab" || !hasOpenModal) return;
      const modalIds = ["stretchModal", "tutorialSheet", "aiModal", "bmiModal"];
      const modal = modalIds
        .map((id) => document.getElementById(id))
        .find((el) => el && !el.hidden && !el.classList.contains("is-closing"));
      if (!modal) return;
      const focusable = Array.from(
        modal.querySelectorAll<HTMLElement>(
          'button:not([disabled]):not([hidden]), a[href]:not([hidden]), input:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter(
        (item) => item.getClientRects().length > 0 && !item.closest("[inert]"),
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [hasOpenModal]);

  // 滚动检测“返回顶部”按钮可见性
  useEffect(() => {
    const updateScroll = () => setShowBackToTop(window.scrollY > 360);
    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    return () => window.removeEventListener("scroll", updateScroll);
  }, []);

  const promptPostWorkoutStretch = useCallback(
    (workout: PlanWorkout, wasComplete: boolean, nextStore: ProgressStore) => {
      if (wasComplete || !isWorkoutComplete(weekProgress(nextStore), workout))
        return;
      const key = `${todayKey()}:${workout.id}`;
      if (stretchPromptedWorkoutsRef.current.has(key)) return;
      stretchPromptedWorkoutsRef.current.add(key);
      setStretchModalState({ open: true, automatic: true, workout });
    },
    [],
  );

  const handleChangeGoal = useCallback((goal: GoalKey) => {
    setData((d) => ({ ...d, profile: { ...d.profile, goal } }));
    setManualDay(false);
    setActiveDayId("");
    setActiveExerciseIndex(0);
    setStepMotion("forward");
  }, []);

  const handleChangeFrequency = useCallback((frequency: Frequency) => {
    setData((d) => ({
      ...d,
      profile: { ...d.profile, trainDaysPerWeek: frequency },
    }));
    setManualDay(false);
    setActiveDayId("");
    setActiveExerciseIndex(0);
    setStepMotion("forward");
  }, []);

  const handleSelectDay = useCallback((dayId: string) => {
    setManualDay(true);
    setActiveDayId((prev) => {
      if (prev !== dayId) {
        setActiveExerciseIndex(0);
        setStepMotion("forward");
      }
      return dayId;
    });
  }, []);

  const handleSelectExercise = useCallback(
    (index: number, motion: "forward" | "back") => {
      setStepMotion(motion);
      setActiveExerciseIndex(index);
    },
    [],
  );

  const saveProgress = useCallback((progress: ProgressStore, day: string) => {
    const done = trainingDone(progress, day);
    const timestamp = new Date().toISOString();
    setData((d) => ({
      ...d,
      progress,
      checkins: setCheckin(d.checkins, day, "training", done, timestamp),
    }));
  }, []);

  const handleToggleExerciseComplete = useCallback(
    (
      workout: PlanWorkout,
      exerciseName: string,
      checked: boolean,
      exerciseIndex: number,
    ) => {
      const wasComplete = isWorkoutComplete(
        weekProgress(progressStore),
        workout,
      );
      const day = todayKey();
      const nextStore: ProgressStore = {
        ...progressStore,
        [day]: {
          ...(progressStore[day] || {}),
          [workout.id]: {
            ...((progressStore[day] || {})[workout.id] || {}),
            [exerciseName]: checked,
          },
        },
      };
      saveProgress(nextStore, day);

      const nowComplete = isWorkoutComplete(weekProgress(nextStore), workout);
      if (nowComplete) {
        promptPostWorkoutStretch(workout, wasComplete, nextStore);
        return { startRestNextIndex: null, advanceToIndex: null };
      }

      const lastIndex = workout.exercises.length - 1;
      const shouldAdvance = checked && exerciseIndex < lastIndex;
      if (shouldAdvance && profile.goal === "fatLoss") {
        return { startRestNextIndex: null, advanceToIndex: exerciseIndex + 1 };
      }
      if (shouldAdvance) {
        return { startRestNextIndex: exerciseIndex + 1, advanceToIndex: null };
      }
      return { startRestNextIndex: null, advanceToIndex: null };
    },
    [progressStore, profile.goal, promptPostWorkoutStretch, saveProgress],
  );

  const handleCompleteWorkout = useCallback(
    (workout: PlanWorkout) => {
      const wasComplete = isWorkoutComplete(
        weekProgress(progressStore),
        workout,
      );
      const day = todayKey();
      const nextWorkoutMap: Record<string, boolean> = {
        ...((progressStore[day] || {})[workout.id] || {}),
      };
      workout.exercises.forEach((exercise) => {
        nextWorkoutMap[exercise.originalName] = true;
      });
      const nextStore: ProgressStore = {
        ...progressStore,
        [day]: {
          ...(progressStore[day] || {}),
          [workout.id]: nextWorkoutMap,
        },
      };
      saveProgress(nextStore, day);
      promptPostWorkoutStretch(workout, wasComplete, nextStore);
    },
    [progressStore, promptPostWorkoutStretch, saveProgress],
  );

  const handleSelectModule = useCallback(
    (moduleName: ModuleKey, scrollToTop = true) => {
      setReturnScrollY(null);
      setActiveModule(moduleName);
      if (scrollToTop) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [],
  );

  const handleJumpToEquipment = useCallback((equipment: EquipmentKey) => {
    setReturnScrollY(window.scrollY);
    setActiveModule("equipment");
    setEquipmentJump({ key: equipment, nonce: Date.now() });
  }, []);

  const handleBackToWorkout = useCallback(() => {
    const savedTop = returnScrollY;
    setActiveModule("training");
    setReturnScrollY(null);
    window.setTimeout(() => {
      const fallbackEl = document.querySelector<HTMLElement>(".workout-panel");
      const top = savedTop ?? (fallbackEl ? fallbackEl.offsetTop - 18 : 0);
      window.scrollTo({ top, behavior: "smooth" });
    }, 60);
  }, [returnScrollY]);

  const handleAddNote = useCallback(
    (text: string) => {
      const nextNotes: TrainingNote[] = [
        { id: createId(), text, createdAt: new Date().toISOString() },
        ...trainingNotes,
      ];
      setData((d) => ({ ...d, notes: nextNotes }));
    },
    [trainingNotes],
  );

  const activeExercise = activeWorkout?.exercises[activeExerciseIndex] || null;

  const count = completedThisWeek(weekly, date);
  const change = recentChange(data.sessions);
  const todayMeals = data.nutrition.filter((r) => r.date === date);
  const trainingDay = manualDay
    ? activeWorkout?.type === "train"
    : plan.some(
        (w) =>
          w.type === "train" &&
          (getWeekdayIndex(w.day) === new Date().getDay() ||
            Object.values(progressStore[date]?.[w.id] ?? {}).some(Boolean)),
      );
  const openNutrition = () => {
    setManualDay(true);
    handleSelectModule("nutrition");
  };
  return (
    <>
      <div className="app-shell">
        <TrainingModule
          active={activeModule === "training"}
          mounted={mounted}
          profile={profile}
          plan={plan}
          activeDayId={activeDayId}
          activeWorkout={activeWorkout}
          activeExerciseIndex={activeExerciseIndex}
          stepMotion={stepMotion}
          progressStore={weekly}
          weeklyCompletedCount={count}
          key={revision}
          record={{
            date,
            sessions: data.sessions,
            onSessions: (sessions) => setData((d) => ({ ...d, sessions })),
            onSwap: (slot, id) =>
              setData((d) => {
                const changes = { ...d.overrides[date] };
                if (id) changes[slot] = id;
                else delete changes[slot];
                return { ...d, overrides: { ...d.overrides, [date]: changes } };
              }),
          }}
          onNutrition={openNutrition}
          onTimerChange={onTimerChange}
          mediaEnabled={mediaEnabled}
          versionTitle={versionTitle}
          onChangeGoal={handleChangeGoal}
          onChangeFrequency={handleChangeFrequency}
          onSelectDay={handleSelectDay}
          onSelectExercise={handleSelectExercise}
          onToggleExerciseComplete={handleToggleExerciseComplete}
          onCompleteWorkout={handleCompleteWorkout}
          onOpenTutorial={() => setTutorialOpen(true)}
          onOpenStretchModal={() =>
            activeWorkout &&
            setStretchModalState({
              open: true,
              automatic: false,
              workout: activeWorkout,
            })
          }
          onJumpToEquipment={handleJumpToEquipment}
          onUpdateProfileField={(patch) =>
            setData((d) => ({ ...d, profile: { ...d.profile, ...patch } }))
          }
        />

        {mounted && (
          <NutritionModule
            key={"food" + revision + date}
            active={activeModule === "nutrition"}
            goal={profile.goal}
            train={trainingDay}
            today={date}
            records={data.nutrition}
            checkins={data.checkins}
            onCheckin={(day, done) => {
              const timestamp = new Date().toISOString();
              setData((d) => ({
                ...d,
                checkins: setCheckin(
                  d.checkins,
                  day,
                  "nutrition",
                  done,
                  timestamp,
                ),
              }));
            }}
            onChange={(nutrition) => setData((d) => ({ ...d, nutrition }))}
          />
        )}
        <EquipmentModule
          overview={
            <section className={ui.summary}>
              <h3>本周概览</h3>
              <p>
                本周已练 {count} 次 ·{" "}
                {count ? "练了就算数" : "按自己的节奏开始"}
              </p>
              {mounted && (
                <CheckinCalendar
                  today={date}
                  checkins={data.checkins}
                  progress={progressStore}
                />
              )}
              {change && <p>{change}</p>}
            </section>
          }
          tools={
            mounted && (
              <DataTools
                data={data}
                applySync={applySync}
                restore={restore}
                warning={warning}
              />
            )
          }
          active={activeModule === "equipment"}
          goal={profile.goal}
          notes={trainingNotes}
          jumpRequest={equipmentJump}
          onAddNote={handleAddNote}
          onOpenAi={() => setAiModalOpen(true)}
          onOpenBmi={() => setBmiModalOpen(true)}
        />

        <StretchModule
          active={activeModule === "stretch"}
          workout={activeWorkout}
          mediaEnabled={mediaEnabled}
          onChangeDay={() => handleSelectModule("training")}
        />
      </div>

      <TabBar
        activeModule={activeModule}
        onSelectModule={(mod) => handleSelectModule(mod, true)}
      />

      <ActionDock
        showBackToTop={showBackToTop}
        showBackToWorkout={returnScrollY !== null}
        onBackToTop={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        onBackToWorkout={handleBackToWorkout}
      />

      <TutorialSheet
        open={tutorialOpen}
        exercise={activeExercise}
        goal={profile.goal}
        mediaEnabled={mediaEnabled}
        onClose={() => setTutorialOpen(false)}
      />

      <StretchModal
        open={stretchModalState.open}
        automatic={stretchModalState.automatic}
        onNutrition={openNutrition}
        workout={stretchModalState.workout}
        mediaEnabled={mediaEnabled}
        onClose={() =>
          setStretchModalState((prev) => ({ ...prev, open: false }))
        }
      />

      <BmiModal
        open={bmiModalOpen}
        heightCm={profile.heightCm}
        weightKg={profile.weightKg}
        onApply={(heightCm, weightKg) =>
          setData((d) => ({
            ...d,
            profile: { ...d.profile, heightCm, weightKg },
          }))
        }
        onClose={() => setBmiModalOpen(false)}
      />

      <AiCoachModal
        open={aiModalOpen}
        completed={weeklyCount(plan, weekly)}
        mealCount={todayMeals.length}
        profile={profile}
        workout={activeWorkout}
        activeExerciseIndex={activeExerciseIndex}
        onClose={() => setAiModalOpen(false)}
      />
    </>
  );
}
