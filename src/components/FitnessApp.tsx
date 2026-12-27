"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createId,
  empty,
  fields,
  keys,
  scoped,
  loadData,
  saveData,
  type Backup,
} from "@/lib/storage";
import { weekProgress, completedThisWeek } from "@/lib/workout-utils";
import { changeMeals } from "@/lib/meals";
import { recentChange } from "@/lib/sessions";
import NutritionModule from "./nutrition/NutritionModule";
import LedgerModule from "./ledger/LedgerModule";
import CheckinCalendar from "./CheckinCalendar";
import { trainingDone, setCheckin } from "@/lib/checkins";
import { commitJournal, Conflict, equal, type Account } from "@/lib/sync";
import DataTools from "./DataTools";
import ui from "./Records.module.css";
import journalUi from "./journal/Journal.module.css";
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
  EquipmentView,
  Frequency,
  GoalKey,
  ModuleKey,
  PlanWorkout,
  ProgressStore,
  TabKey,
  TrainingNote,
} from "@/types/fitness";
import ActionDock from "./ActionDock";
import EquipmentModule from "./EquipmentModule";
import StretchModule from "./StretchModule";
import TabBar from "./TabBar";
import TrainingModule from "./TrainingModule";
import BmiModal from "./modals/BmiModal";
import StretchModal from "./modals/StretchModal";
import TutorialSheet from "./modals/TutorialSheet";

function changesPlan(current: Backup, next: Backup) {
  const today = todayKey();
  return (
    next.profile.goal !== current.profile.goal ||
    next.profile.trainDaysPerWeek !== current.profile.trainDaysPerWeek ||
    !equal(next.overrides[today], current.overrides[today])
  );
}

interface Props {
  account?: Account;
  onSignedOut?: () => void;
}

export default function FitnessApp({ account, onSignedOut }: Props) {
  const owner = account?.owner;
  const mediaEnabled = isMediaEnabled();

  const [mounted, setMounted] = useState(false);
  const [data, setData] = useState(empty);
  const { profile, progress: progressStore, notes: trainingNotes } = data;
  const [date, setDate] = useState(() => todayKey());
  const [warning, setWarning] = useState("");
  const [syncIssue, setSyncIssue] = useState("");
  const [revision, setRevision] = useState(0);
  const previous = useRef(empty);
  const accountPanel = useRef<HTMLDetailsElement>(null);
  const weekly = useMemo(
    () => weekProgress(progressStore),
    [progressStore, date],
  );
  useEffect(() => {
    if (!mounted || previous.current === data) return;
    try {
      saveData(data, previous.current, owner);
      previous.current = data;
    } catch {
      setWarning("浏览器存储空间不足或不可用，请导出备份。");
    }
  }, [data, mounted, owner]);
  const timerActive = useRef(false);
  const [deferPlan, setDeferPlan] = useState(false);
  const onTimerChange = useCallback(
    (active: boolean) => {
      timerActive.current = active;
      if (!active && deferPlan) {
        const fresh = loadData(owner);
        if (!fresh.warning) {
          previous.current = fresh.data;
          setData(fresh.data);
        }
        setDeferPlan(false);
      }
    },
    [deferPlan, owner],
  );
  const applySync = useCallback(
    (next: Backup, manual: boolean) => {
      const current = previous.current;
      if (equal(current, next)) return;
      // 切换计划或动作会重置训练计时，计时期间留给用户手动合并。
      if (!manual && timerActive.current && changesPlan(current, next))
        throw new Conflict();
      commitJournal(current, next, owner);
      previous.current = next;
      setData(next);
    },
    [owner],
  );

  const saveJournal = async (next: Backup) => {
    const write = () => {
      if (previous.current !== data) throw new Conflict();
      commitJournal(data, next, owner);
      previous.current = next;
      setData(next);
    };
    // 锁只包住本机的检查和写入，弱网请求不会挡住用户继续记录。
    const locks = window.navigator.locks;
    if (locks) await locks.request(scoped("fitness-journal", owner), write);
    else write();
  };

  const restore = (next: Backup) => {
    saveData(next, undefined, owner);
    previous.current = next;
    setData(next);
    setRevision((r) => r + 1);
    setActiveExerciseIndex(0);
    setActiveDayId("");
    setWarning("");
    stretchPromptedWorkoutsRef.current.clear();
  };

  const [activeModule, setActiveModule] = useState<ModuleKey>("training");
  const [lastJournal, setLastJournal] = useState<"nutrition" | "ledger">(
    "nutrition",
  );
  const [equipmentView, setEquipmentView] = useState<EquipmentView>("guide");
  const [wideJournal, setWideJournal] = useState(false);
  const [activeDayId, setActiveDayId] = useState<string>("");
  const [activeExerciseIndex, setActiveExerciseIndex] = useState(0);
  const [stepMotion, setStepMotion] = useState<"forward" | "back">("forward");
  const [returnScrollY, setReturnScrollY] = useState<number | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [equipmentJump, setEquipmentJump] = useState<{
    key: EquipmentKey;
    nonce: number;
  } | null>(null);
  const jumpNonceRef = useRef(0);
  const versionTitle = `当前版本 v${APP_VERSION}`;

  const activeTab: TabKey =
    activeModule === "nutrition" || activeModule === "ledger"
      ? "journal"
      : activeModule;

  // 弹窗状态
  const [bmiModalOpen, setBmiModalOpen] = useState(false);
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
    const query = window.matchMedia?.("(min-width: 960px)");
    if (!query) return;
    const sync = () => setWideJournal(query.matches);
    sync();
    query.addEventListener?.("change", sync);
    return () => query.removeEventListener?.("change", sync);
  }, []);

  useEffect(() => {
    const loaded = loadData(owner);
    previous.current = loaded.data;
    setData(loaded.data);
    if (loaded.warning)
      setWarning("部分本地记录暂时无法读取，请检查浏览器存储。");
    setMounted(true);
    const refresh = () => setDate(todayKey());
    const watch = new Set(fields.map((key) => scoped(keys[key], owner)));
    const onStorage = (event: StorageEvent) => {
      if (!event.key || !watch.has(event.key)) return;
      const fresh = loadData(owner);
      if (fresh.warning) {
        setWarning("部分本地记录暂时无法读取，请检查浏览器存储。");
        return;
      }
      const current = previous.current;
      if (equal(fresh.data, current)) return;
      // 同浏览器的所有记录共用一个合并基线，不能用旧页面反向覆盖其他标签的改动。
      const next = fresh.data;
      if (timerActive.current && changesPlan(current, next)) {
        next.profile = current.profile;
        next.overrides = current.overrides;
        setDeferPlan(true);
      }
      previous.current = next;
      setData(next);
    };
    window.addEventListener("storage", onStorage);
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [owner]);

  useEffect(() => {
    setActiveDayId("");
    setActiveExerciseIndex(0);
  }, [date]);

  useEffect(() => {
    if (mounted && !plan.some((item) => item.id === activeDayId)) {
      setActiveDayId(getNearestPlanId(plan, progressStore));
    }
  }, [mounted, plan, activeDayId, progressStore]);

  const activeWorkout = useMemo(() => {
    return plan.find((item) => item.id === activeDayId) || plan[0] || null;
  }, [plan, activeDayId]);

  const hasOpenModal = bmiModalOpen || tutorialOpen || stretchModalState.open;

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
        setTutorialOpen(false);
        setStretchModalState((prev) =>
          prev.open ? { ...prev, open: false } : prev,
        );
        return;
      }
      if (event.key !== "Tab" || !hasOpenModal) return;
      const modalIds = ["stretchModal", "tutorialSheet", "bmiModal"];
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
    setActiveDayId("");
    setActiveExerciseIndex(0);
    setStepMotion("forward");
  }, []);

  const handleChangeFrequency = useCallback((frequency: Frequency) => {
    setData((d) => ({
      ...d,
      profile: { ...d.profile, trainDaysPerWeek: frequency },
    }));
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
      if (moduleName === "nutrition" || moduleName === "ledger") {
        setLastJournal(moduleName);
      }
      if (scrollToTop) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [],
  );

  const handleSelectTab = useCallback(
    (tab: TabKey) => {
      if (tab === "journal") handleSelectModule(lastJournal, true);
      else handleSelectModule(tab, true);
    },
    [handleSelectModule, lastJournal],
  );

  const handleSelectJournalMode = useCallback((mode: "nutrition" | "ledger") => {
    setLastJournal(mode);
    setActiveModule(mode);
  }, []);

  const handleJumpToEquipment = useCallback((equipment: EquipmentKey) => {
    setReturnScrollY(window.scrollY);
    setEquipmentView("guide");
    setActiveModule("equipment");
    jumpNonceRef.current += 1;
    setEquipmentJump({ key: equipment, nonce: jumpNonceRef.current });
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

  const openNutrition = () => {
    setLastJournal("nutrition");
    handleSelectModule("nutrition", true);
  };

  const openAccount = () => {
    setEquipmentView("account");
    handleSelectModule("equipment", false);
    window.requestAnimationFrame(() => {
      const panel = accountPanel.current;
      if (!panel) return;
      panel.open = true;
      panel.querySelector("summary")?.focus({ preventScroll: true });
      panel.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
  };

  return (
    <>
      <div className="app-shell">
        <TrainingModule
          active={activeModule === "training"}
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
          onOpenAccount={account ? openAccount : undefined}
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
        />

        <section
          className={journalUi.shell}
          data-module="journal"
          aria-label="记录模块"
          hidden={activeTab !== "journal"}
        >
          {(warning || syncIssue) && activeTab === "journal" && (
            <p role="status" className={ui.syncIssue}>
              {warning || syncIssue}
            </p>
          )}
          <div
            className={journalUi.modeBar}
            role="group"
            aria-label="记录分类"
          >
            <button
              type="button"
              data-journal-target="nutrition"
              aria-pressed={activeModule === "nutrition"}
              onClick={() => handleSelectJournalMode("nutrition")}
            >
              饮食
            </button>
            <button
              type="button"
              data-journal-target="ledger"
              aria-pressed={activeModule === "ledger"}
              onClick={() => handleSelectJournalMode("ledger")}
            >
              记账
            </button>
          </div>
          <div className={journalUi.split}>
            <div
              onClickCapture={() => {
                if (activeTab === "journal")
                  handleSelectJournalMode("nutrition");
              }}
              onFocusCapture={() => {
                if (activeTab === "journal")
                  handleSelectJournalMode("nutrition");
              }}
              onPointerDownCapture={() => {
                if (activeTab === "journal")
                  handleSelectJournalMode("nutrition");
              }}
            >
              {mounted && (
                <NutritionModule
                  key={"food" + revision}
                  active={
                    activeTab === "journal" &&
                    (wideJournal || activeModule === "nutrition")
                  }
                  today={date}
                  records={data.nutrition}
                  checkins={data.checkins}
                  onChange={(item, action) =>
                    saveJournal(
                      changeMeals(data, item, action, new Date().toISOString()),
                    )
                  }
                />
              )}
            </div>
            <div
              onClickCapture={() => {
                if (activeTab === "journal") handleSelectJournalMode("ledger");
              }}
              onFocusCapture={() => {
                if (activeTab === "journal") handleSelectJournalMode("ledger");
              }}
              onPointerDownCapture={() => {
                if (activeTab === "journal") handleSelectJournalMode("ledger");
              }}
            >
              {mounted && (
                <LedgerModule
                  key={"ledger" + revision}
                  active={
                    activeTab === "journal" &&
                    (wideJournal || activeModule === "ledger")
                  }
                  today={date}
                  entries={data.ledger}
                  onChange={(ledger) => saveJournal({ ...data, ledger })}
                />
              )}
            </div>
          </div>
        </section>

        <EquipmentModule
          overview={
            <section className={ui.summary}>
              <h3>本周概览</h3>
              <p>本周已练 {count} 次</p>
              {mounted && (
                <CheckinCalendar
                  today={date}
                  checkins={data.checkins}
                  progress={progressStore}
                  nutrition={data.nutrition}
                />
              )}
              {change && <p>{change}</p>}
            </section>
          }
          tools={
            mounted && (
              <DataTools
                account={account}
                panel={accountPanel}
                onSignedOut={onSignedOut}
                reportIssue={setSyncIssue}
                data={data}
                applySync={applySync}
                restore={restore}
                warning={
                  warning || (deferPlan ? "计时结束后更新训练计划。" : "")
                }
              />
            )
          }
          active={activeModule === "equipment"}
          view={equipmentView}
          onViewChange={setEquipmentView}
          goal={profile.goal}
          notes={trainingNotes}
          jumpRequest={equipmentJump}
          onAddNote={handleAddNote}
          onOpenBmi={() => setBmiModalOpen(true)}
        />

        <StretchModule
          active={activeModule === "stretch"}
          plan={plan}
          workout={activeWorkout}
          mediaEnabled={mediaEnabled}
        />
      </div>

      <TabBar activeTab={activeTab} onSelectTab={handleSelectTab} />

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
    </>
  );
}
