import type { GoalKey } from "@/types/fitness";
const meals = {
  muscleGain: {
    train: [
      ["便利店 · 香蕉、牛奶和全麦面包", "食堂 · 茶叶蛋配小红薯"],
      ["外卖 · 鸡腿饭加一份时蔬", "食堂 · 番茄炒蛋、牛肉和米饭", "便利店 · 金枪鱼饭团、豆浆和沙拉"],
    ],
    rest: [
      ["便利店 · 原味酸奶配燕麦", "食堂 · 豆浆和玉米"],
      ["食堂 · 豆腐烧鱼、青菜和米饭", "外卖 · 牛肉杂粮饭配西兰花"],
    ],
  },
  fatLoss: {
    train: [
      ["便利店 · 香蕉配无糖豆浆", "食堂 · 小玉米配水煮蛋"],
      ["外卖 · 清汤牛肉面加青菜", "食堂 · 清蒸鱼、杂粮饭和双拼蔬菜", "便利店 · 鸡胸肉沙拉和饭团"],
    ],
    rest: [
      ["便利店 · 苹果配原味酸奶", "食堂 · 茶叶蛋和小番茄"],
      ["食堂 · 菌菇豆腐、青菜和小碗米饭", "外卖 · 虾仁蔬菜荞麦面"],
    ],
  },
};
export function mealGuide(goal: GoalKey, train: boolean) {
  const [snack, dinner] = meals[goal][train ? "train" : "rest"];
  return [
    { time: "16:00–18:00", title: train ? "练前加餐" : "下午饿了再加餐", options: snack },
    { time: train ? "21:00 后" : "按平常饭点", title: train ? "练后晚餐" : "休息日晚餐", options: dinner },
  ];
}
