"use client";

import { useEffect, useRef, useState } from "react";
import { goalConfig } from "@/data/plan-data";
import {
  buildAiCoachAnswer,
  compactAiAnswer,
  isUsefulAiQuestion,
  normalizeAiAnswer,
} from "@/lib/ai-coach-fallback";
import { getAiContextText, getBmiInfo } from "@/lib/workout-utils";
import type { AiChatEntry, AiCoachContext, PlanWorkout, UserProfileState } from "@/types/fitness";

const AI_REQUEST_TIMEOUT_MS = 10000;

interface AiCoachModalProps {
  open: boolean;
  profile: UserProfileState;
  workout: PlanWorkout | null;
  activeExerciseIndex: number;
  onClose: () => void;
}

const WELCOME_ENTRY: AiChatEntry = {
  id: "welcome",
  role: "assistant",
  answer: {
    title: "直接说问题",
    lead: "说位置和感觉，比如膝盖疼、腿酸、腰紧，我会按你的情况给建议。",
    steps: [],
    warning: "稳住节奏继续变强",
  },
};

const QUICK_PROMPTS = [
  { label: "腿不舒服", prompt: "腿不舒服了，今天还要练吗？" },
  { label: "膝盖疼", prompt: "膝盖有点疼，深蹲要不要继续？" },
  { label: "练完很酸", prompt: "练完特别酸，明天怎么恢复？" },
];

export default function AiCoachModal({
  open,
  profile,
  workout,
  activeExerciseIndex,
  onClose,
}: AiCoachModalProps) {
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const [messages, setMessages] = useState<AiChatEntry[]>([WELCOME_ENTRY]);
  const [questionInput, setQuestionInput] = useState("");
  const [busy, setBusy] = useState(false);

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const chatLogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
      setMessages([WELCOME_ENTRY]);
      setQuestionInput("");
      setBusy(false);
      const timer = window.setTimeout(() => inputRef.current?.focus(), 80);
      return () => window.clearTimeout(timer);
    }
    if (rendered) {
      setClosing(true);
      const timer = window.setTimeout(() => {
        setRendered(false);
        setClosing(false);
      }, 180);
      return () => window.clearTimeout(timer);
    }
  }, [open, rendered]);

  useEffect(() => {
    if (chatLogRef.current) {
      chatLogRef.current.scrollTop = chatLogRef.current.scrollHeight;
    }
  }, [messages]);

  if (!rendered) return null;

  const contextText = `${getAiContextText(profile, workout)}。优先给安全、适合新手的建议。`;

  const buildContextPayload = (): AiCoachContext => {
    const bmiInfo = getBmiInfo(profile.heightCm, profile.weightKg);
    return {
      summary: getAiContextText(profile, workout),
      profile: {
        heightCm: profile.heightCm,
        weightKg: profile.weightKg,
        bmi: bmiInfo.bmi,
        bmiLabel: bmiInfo.label,
        goal: goalConfig[profile.goal]?.label || profile.goal,
        trainDaysPerWeek: profile.trainDaysPerWeek,
      },
      todayWorkout: workout
        ? {
            title: workout.title,
            focus: workout.focus,
            duration: workout.duration,
            currentExercise: workout.exercises?.[activeExerciseIndex]?.name || "",
            exercises: workout.exercises.map((exercise) => ({
              name: exercise.name,
              sets: exercise.sets,
              note: exercise.note,
            })),
          }
        : null,
    };
  };

  const askAiCoach = async (rawQuestion: string) => {
    const cleanQuestion = rawQuestion.trim();
    if (!cleanQuestion) {
      inputRef.current?.focus();
      return;
    }

    const userId = `u-${Date.now()}`;
    if (!isUsefulAiQuestion(cleanQuestion)) {
      const localAnswer = buildAiCoachAnswer(cleanQuestion, workout, activeExerciseIndex);
      setMessages((prev) => [
        ...prev,
        { id: userId, role: "user", text: cleanQuestion },
        { id: `a-${Date.now()}`, role: "assistant", answer: localAnswer },
      ]);
      setQuestionInput("");
      inputRef.current?.focus();
      return;
    }

    const pendingId = `a-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: userId, role: "user", text: cleanQuestion },
      {
        id: pendingId,
        role: "assistant",
        answer: {
          title: "思考中",
          lead: "我先看一下你的训练状态，再给你更稳妥的建议。",
          steps: [],
          warning: "稳住节奏继续变强",
        },
      },
    ]);
    setQuestionInput("");
    setBusy(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), AI_REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch("/api/ai-coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        signal: controller.signal,
        body: JSON.stringify({
          question: cleanQuestion,
          context: buildContextPayload(),
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as { answer?: unknown };
      const normalized = normalizeAiAnswer(data.answer, cleanQuestion, workout, activeExerciseIndex);
      setMessages((prev) =>
        prev.map((item) => (item.id === pendingId ? { ...item, answer: normalized } : item)),
      );
    } catch {
      const fallback = buildAiCoachAnswer(cleanQuestion, workout, activeExerciseIndex);
      setMessages((prev) =>
        prev.map((item) =>
          item.id === pendingId
            ? { ...item, answer: { ...fallback, warning: "稳住节奏继续变强" } }
            : item,
        ),
      );
    } finally {
      window.clearTimeout(timeoutId);
      setBusy(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void askAiCoach(questionInput);
  };

  return (
    <div id="aiModal" className={`bmi-modal ai-modal${closing ? " is-closing" : ""}`} aria-hidden={!open}>
      <div id="aiModalBackdrop" className="bmi-modal-backdrop" onClick={onClose} />
      <section className="bmi-modal-panel" role="dialog" aria-modal="true" aria-labelledby="aiModalTitle">
        <div className="bmi-modal-head">
          <div>
            <p className="panel-tag">AI 问答</p>
            <h2 id="aiModalTitle">AI 训练顾问</h2>
          </div>
          <button id="aiModalClose" className="bmi-modal-close" type="button" aria-label="关闭" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="ai-context-card" id="aiContextCard">
          {contextText}
        </div>

        <div ref={chatLogRef} id="aiChatLog" className="ai-chat-log" aria-live="polite">
          {messages.map((item) => {
            if (item.role === "user") {
              return (
                <article key={item.id} className="ai-message is-user">
                  <p>{item.text}</p>
                </article>
              );
            }
            const answer = item.answer ? compactAiAnswer(item.answer) : null;
            return (
              <article key={item.id} className="ai-message is-assistant">
                {answer ? (
                  <>
                    <span>{answer.title}</span>
                    <p>{answer.lead}</p>
                    <strong>训练原则：{answer.warning}</strong>
                  </>
                ) : null}
              </article>
            );
          })}
        </div>

        <div className="ai-quick-prompts" aria-label="常见问题">
          {QUICK_PROMPTS.map((item) => (
            <button
              key={item.label}
              type="button"
              data-ai-prompt={item.prompt}
              disabled={busy}
              onClick={() => void askAiCoach(item.prompt)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form id="aiQuestionForm" className="ai-question-form" onSubmit={handleSubmit}>
          <label htmlFor="aiQuestionInput">你的问题</label>
          <textarea
            ref={inputRef}
            id="aiQuestionInput"
            rows={3}
            placeholder="比如：腿不舒服了，今天还要练腿吗？"
            value={questionInput}
            disabled={busy}
            onChange={(event) => setQuestionInput(event.target.value)}
          />
          <button id="aiAskButton" className="primary-button" type="submit" disabled={busy}>
            {busy ? "思考中..." : "问 AI"}
          </button>
        </form>

        <p className="ai-safety-note">
          这个助手只做训练建议，不替代医生。出现刺痛、肿胀、麻木、无法承重时，先停止训练并就医。
        </p>
      </section>
    </div>
  );
}
