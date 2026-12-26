import type { AiCoachAnswer, PlanWorkout } from "@/types/fitness";

const TRAINING_SIGNAL_REGEX =
  /练|训练|动作|组|重量|次数|恢复|拉伸|热身|深蹲|卷腹|卧推|硬拉|划船|推举|跑步|慢走|核心|饮食|蛋白|减脂|增肌|腿|膝|腰|背|肩|腕|肘|酸|疼|痛|麻|肿|抽筋/;

export function isUsefulAiQuestion(question: string): boolean {
  const text = question.replace(/\s+/g, "");
  if (text.length < 3) return false;
  if (!/[\u4e00-\u9fa5a-zA-Z0-9]/.test(text)) return false;
  return TRAINING_SIGNAL_REGEX.test(text);
}

export function buildAiCoachAnswer(
  question: string,
  workout?: PlanWorkout | null,
  activeExerciseIndex = 0,
): AiCoachAnswer {
  const text = question.trim();
  const workoutTitle = workout ? workout.title : "今天的训练";
  const currentExercise = workout?.exercises?.[activeExerciseIndex]?.name;
  const hasLegSignal = /腿|膝|髋|脚|踝|小腿|大腿|臀|深蹲|箭步|硬拉|单车/.test(text);
  const hasKneeSignal = /膝|膝盖|深蹲|箭步/.test(text);
  const hasBackSignal = /腰|背痛|下背|硬拉/.test(text);
  const hasShoulderSignal = /肩|手腕|腕|肘|胳膊|手臂/.test(text);
  const hasSorenessSignal = /酸|酸痛|疲劳|累|恢复|抽筋/.test(text);
  const hasPainSignal = /疼|痛|不舒服|刺|麻|肿|扭|拉伤/.test(text);
  const hasTrainingSignal = TRAINING_SIGNAL_REGEX.test(text);

  if (!hasTrainingSignal) {
    return {
      title: "说具体点",
      lead: "说清楚位置、动作和感觉，比如卷腹腰酸，我才能给你更准确的调整。",
      steps: [],
      warning: "说清问题练得更准",
    };
  }

  if (hasLegSignal || hasKneeSignal) {
    return {
      title: hasKneeSignal ? "可以降级" : "腿部降级",
      lead: `今天可以练，先避开「${currentExercise || workoutTitle}」，改慢走、上肢或核心，让腿部舒服一点。`,
      steps: [],
      warning: "稳住节奏继续变强",
    };
  }

  if (hasBackSignal) {
    return {
      title: "可以换练",
      lead: `今天可以练，先避开「${currentExercise || workoutTitle}」这类受力动作，改轻走和温和活动。`,
      steps: [],
      warning: "稳住节奏继续变强",
    };
  }

  if (hasShoulderSignal) {
    return {
      title: "上肢降级",
      lead: "今天可以练，推举卧推先降级，改轻重量活动，让关节先保持舒服。",
      steps: [],
      warning: "稳住节奏继续变强",
    };
  }

  if (hasSorenessSignal || hasPainSignal) {
    return {
      title: "可以轻练",
      lead: "普通酸就轻活动，刺痛肿麻就绕开疼点，先把安全放在前面。",
      steps: [],
      warning: "稳住节奏继续变强",
    };
  }

  if (/吃|饮食|蛋白|饭|热量|减脂|增肌/.test(text)) {
    return {
      title: "先补基础",
      lead: "训练后补蛋白和主食，减脂也要吃稳一点，身体才有力气恢复。",
      steps: [],
      warning: "吃练睡稳继续变强",
    };
  }

  return {
    title: "可以降级",
    lead: "今天可以练，降重量、减次数或改恢复日，让训练更稳也更容易坚持。",
    steps: [],
    warning: "稳住节奏继续变强",
  };
}

export function cleanAnswerText(value?: string): string {
  return String(value || "").replace(/\s+/g, " ").trim();
}

export function normalizeTrainingPrinciple(value?: string): string {
  const text = String(value || "").replace(/[^\u4e00-\u9fa5]/g, "");
  if (text.length >= 8 && !/[不停疼痛伤病医麻肿]/.test(text)) return text.slice(0, 8);
  return "稳住节奏继续变强";
}

export function compactAiAnswer(content: AiCoachAnswer): {
  title: string;
  lead: string;
  warning: string;
} {
  const firstStep = Array.isArray(content.steps) ? content.steps.find(Boolean) : "";
  const leadSource = content.lead || firstStep;

  return {
    title: cleanAnswerText(content.title),
    lead: cleanAnswerText(leadSource),
    warning: normalizeTrainingPrinciple(content.warning),
  };
}

export function normalizeAiAnswer(
  value: unknown,
  fallbackQuestion: string,
  workout?: PlanWorkout | null,
  activeExerciseIndex = 0,
): AiCoachAnswer {
  const fallback = buildAiCoachAnswer(fallbackQuestion, workout, activeExerciseIndex);
  if (!value || typeof value !== "object") return fallback;
  const record = value as Record<string, unknown>;

  return {
    title: typeof record.title === "string" && record.title.trim() ? record.title.trim() : fallback.title,
    lead: typeof record.lead === "string" && record.lead.trim() ? record.lead.trim() : fallback.lead,
    steps:
      Array.isArray(record.steps) && record.steps.length
        ? record.steps
            .slice(0, 1)
            .map((step) => String(step).trim())
            .filter(Boolean)
        : fallback.steps,
    warning:
      typeof record.warning === "string" && record.warning.trim() ? record.warning.trim() : fallback.warning,
  };
}
