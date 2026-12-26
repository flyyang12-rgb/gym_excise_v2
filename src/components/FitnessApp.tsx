"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { localFitnessStorage } from "@/lib/storage";
import {
  APP_VERSION,
  defaultState,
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
  UserProfileState,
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
  const [profile, setProfile] = useState<UserProfileState>(defaultState);
  const [activeModule, setActiveModule] = useState<ModuleKey>("training");
  const [activeDayId, setActiveDayId] = useState<string>("");
  const [activeExerciseIndex, setActiveExerciseIndex] = useState(0);
  const [stepMotion, setStepMotion] = useState<"forward" | "back">("forward");
  const [progressStore, setProgressStore] = useState<ProgressStore>({});
  const [trainingNotes, setTrainingNotes] = useState<TrainingNote[]>([]);
  const [returnScrollY, setReturnScrollY] = useState<number | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [equipmentJump, setEquipmentJump] = useState<{ key: EquipmentKey; nonce: number } | null>(null);
  const [versionTitle, setVersionTitle] = useState(`当前版本 v${APP_VERSION}`);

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
    () => getPlanByFrequency(profile.trainDaysPerWeek, profile.goal),
    [profile.trainDaysPerWeek, profile.goal],
  );

  // 客户端挂载后读取 localStorage 并自动选中最近训练日
  useEffect(() => {
    setProgressStore(localFitnessStorage.loadProgress());
    setTrainingNotes(localFitnessStorage.loadNotes());
    setActiveDayId(getNearestPlanId(getPlanByFrequency(defaultState.trainDaysPerWeek, defaultState.goal)));
    setMounted(true);
  }, []);

  // 目标或频率变化导致当前 dayId 不在新计划中时，自动切到最近训练日
  useEffect(() => {
    if (!mounted) return;
    if (!plan.some((item) => item.id === activeDayId)) {
      setActiveDayId(getNearestPlanId(plan));
    }
  }, [mounted, plan, activeDayId]);

  const activeWorkout = useMemo(() => {
    return plan.find((item) => item.id === activeDayId) || plan[0] || null;
  }, [plan, activeDayId]);

  const hasOpenModal = bmiModalOpen || aiModalOpen || tutorialOpen || stretchModalState.open;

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
        setStretchModalState((prev) => (prev.open ? { ...prev, open: false } : prev));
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
      ).filter((item) => item.getClientRects().length > 0 && !item.closest("[inert]"));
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

  // 拉取最新提交时间用于版本徽章 tooltip（失败时静默保持默认版本）
  useEffect(() => {
    let cancelled = false;
    fetch("https://api.github.com/repos/flyyang12-rgb/gym_excise_plus/commits/main", {
      headers: { Accept: "application/vnd.github+json" },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (cancelled || !payload?.commit?.committer?.date) return;
        const parts = new Intl.DateTimeFormat("zh-CN", {
          timeZone: "Asia/Shanghai",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).formatToParts(new Date(payload.commit.committer.date));
        const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
        const commitTime = `${map.year}.${map.month}.${map.day} ${map.hour}:${map.minute}`;
        const commitSha = payload.sha?.slice(0, 7) || "";
        setVersionTitle(`当前版本 v${APP_VERSION} · 最后提交 ${commitTime} ${commitSha}`.trim());
      })
      .catch(() => {
        // GitHub 不可用时保留默认版本文案
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const promptPostWorkoutStretch = useCallback((workout: PlanWorkout, wasComplete: boolean, nextStore: ProgressStore) => {
    if (wasComplete || !isWorkoutComplete(nextStore, workout)) return;
    const key = `${todayKey()}:${workout.id}`;
    if (stretchPromptedWorkoutsRef.current.has(key)) return;
    stretchPromptedWorkoutsRef.current.add(key);
    setStretchModalState({ open: true, automatic: true, workout });
  }, []);

  const handleChangeGoal = useCallback((goal: GoalKey) => {
    setProfile((prev) => ({ ...prev, goal }));
    setActiveDayId("");
    setActiveExerciseIndex(0);
    setStepMotion("forward");
  }, []);

  const handleChangeFrequency = useCallback((frequency: Frequency) => {
    setProfile((prev) => ({ ...prev, trainDaysPerWeek: frequency }));
    setActiveDayId("");
    setActiveExerciseIndex(0);
    setStepMotion("forward");
  }, []);

  const handleSelectDay = useCallback((dayId: string) => {
    setActiveDayId((prev) => {
      if (prev !== dayId) {
        setActiveExerciseIndex(0);
        setStepMotion("forward");
      }
      return dayId;
    });
  }, []);

  const handleSelectExercise = useCallback((index: number, motion: "forward" | "back") => {
    setStepMotion(motion);
    setActiveExerciseIndex(index);
  }, []);

  const handleToggleExerciseComplete = useCallback(
    (workout: PlanWorkout, exerciseName: string, checked: boolean, exerciseIndex: number) => {
      const wasComplete = isWorkoutComplete(progressStore, workout);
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
      setProgressStore(nextStore);
      localFitnessStorage.saveProgress(nextStore);

      const nowComplete = isWorkoutComplete(nextStore, workout);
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
    [progressStore, profile.goal, promptPostWorkoutStretch],
  );

  const handleCompleteWorkout = useCallback(
    (workout: PlanWorkout) => {
      const wasComplete = isWorkoutComplete(progressStore, workout);
      const day = todayKey();
      const nextWorkoutMap: Record<string, boolean> = {
        ...((progressStore[day] || {})[workout.id] || {}),
      };
      workout.exercises.forEach((exercise) => {
        nextWorkoutMap[exercise.name] = true;
      });
      const nextStore: ProgressStore = {
        ...progressStore,
        [day]: {
          ...(progressStore[day] || {}),
          [workout.id]: nextWorkoutMap,
        },
      };
      setProgressStore(nextStore);
      localFitnessStorage.saveProgress(nextStore);
      promptPostWorkoutStretch(workout, wasComplete, nextStore);
    },
    [progressStore, promptPostWorkoutStretch],
  );

  const handleSelectModule = useCallback((moduleName: ModuleKey, scrollToTop = true) => {
    setReturnScrollY(null);
    setActiveModule(moduleName);
    if (scrollToTop) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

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
        { id: String(Date.now()), text, createdAt: new Date().toISOString() },
        ...trainingNotes,
      ].slice(0, 20);
      setTrainingNotes(nextNotes);
      localFitnessStorage.saveNotes(nextNotes);
    },
    [trainingNotes],
  );

  const activeExercise = activeWorkout?.exercises[activeExerciseIndex] || null;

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
          progressStore={progressStore}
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
            activeWorkout && setStretchModalState({ open: true, automatic: false, workout: activeWorkout })
          }
          onJumpToEquipment={handleJumpToEquipment}
          onUpdateProfileField={(patch) => setProfile((prev) => ({ ...prev, ...patch }))}
        />

        <EquipmentModule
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

      <TabBar activeModule={activeModule} onSelectModule={(mod) => handleSelectModule(mod, true)} />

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
        workout={stretchModalState.workout}
        mediaEnabled={mediaEnabled}
        onClose={() => setStretchModalState((prev) => ({ ...prev, open: false }))}
      />

      <BmiModal
        open={bmiModalOpen}
        heightCm={profile.heightCm}
        weightKg={profile.weightKg}
        onApply={(heightCm, weightKg) => setProfile((prev) => ({ ...prev, heightCm, weightKg }))}
        onClose={() => setBmiModalOpen(false)}
      />

      <AiCoachModal
        open={aiModalOpen}
        profile={profile}
        workout={activeWorkout}
        activeExerciseIndex={activeExerciseIndex}
        onClose={() => setAiModalOpen(false)}
      />
    </>
  );
}
