import { z } from "zod";
import type { PlanWorkout, UserProfileState } from "@/types/fitness";
export const foodSignal =
  /吃|饮食|营养|蛋白|饭|热量|餐|碳水|脂肪|蔬菜|水果|牛奶|豆浆|补水|喝|外卖|食堂|主食|便利店|饥饿/;
export const trainingSignal =
  /练|动作|组|重量|次数|恢复|拉伸|热身|深蹲|卷腹|卧推|硬拉|划船|推举|跑步|慢走|单车|有氧|核心|减脂|增肌|腿|膝|腰|背|肩|腕|肘|酸|疼|痛|麻|肿|抽筋|呼吸/;
export const urgentSignal = /胸(?:口)?(?:痛|疼|闷)|呼吸(?:困难|异常|急促)|喘不上气|晕厥|昏厥/;
export const cautionSignal = /刺痛|肿胀|麻木|无法承重|放射痛|剧痛|拉伤|扭伤/;
export function isUsefulAiQuestion(question: string) {
  const text = question.replace(/\s+/g, "");
  return (
    text.length >= 3 &&
    question.trim().length <= 800 &&
    (foodSignal.test(text) || trainingSignal.test(text) || urgentSignal.test(text) || cautionSignal.test(text))
  );
}
const brief = z.string().transform((s) => s.trim().slice(0, 80));
export const contextSchema = z.object({
  version: z.literal(2),
  profile: z.object({
    goal: z.enum(["muscleGain", "fatLoss"]),
    trainDaysPerWeek: z.literal([3, 4, 5]),
    body: z.object({ heightCm: z.number().min(100).max(250), weightKg: z.number().min(30).max(200) }).optional(),
  }),
  todayWorkout: z
    .object({
      title: brief,
      focus: brief,
      currentExercise: brief,
      exercises: z.array(z.object({ name: brief, sets: brief })).transform((v) => v.slice(0, 6)),
    })
    .nullable(),
  plan: z.object({ completed: z.int().min(0).max(5) }).optional(),
  nutrition: z.object({ mealCount: z.int().nonnegative() }).optional(),
});
export type CoachContextV2 = z.infer<typeof contextSchema>;
export function buildContext(
  profile: UserProfileState,
  w: PlanWorkout | null,
  index: number,
  completed: number,
  mealCount: number,
): CoachContextV2 {
  const { heightCm, weightKg, goal, trainDaysPerWeek } = profile;
  return contextSchema.parse({
    version: 2,
    profile: { goal, trainDaysPerWeek, ...(heightCm && weightKg ? { body: { heightCm, weightKg } } : {}) },
    todayWorkout: w
      ? { title: w.title, focus: w.focus, currentExercise: w.exercises[index]?.name ?? "", exercises: w.exercises }
      : null,
    plan: { completed },
    ...(mealCount ? { nutrition: { mealCount } } : {}),
  });
}
