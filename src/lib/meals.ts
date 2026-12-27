import { mealSchema, type Backup, type Meal } from "./storage";

// 一次修改同时带上当日打卡。旧版的手动打卡独立于食物，删掉最后一条也保留。
export function changeMeals(
  data: Backup,
  item: Meal,
  action: "add" | "edit" | "delete",
  updatedAt: string,
): Backup {
  const index = data.nutrition.findIndex((row) => row.id === item.id);
  if ((action === "add") !== index < 0) throw new Error("stale");
  const nutrition = [...data.nutrition];
  if (action === "add") nutrition.unshift(mealSchema.parse(item));
  else if (action === "edit")
    nutrition[index] = mealSchema.parse({
      ...nutrition[index],
      food: item.food,
    });
  else nutrition.splice(index, 1);

  const day = index < 0 ? item.date : data.nutrition[index].date;
  const old = data.checkins[day];
  const hasFood = nutrition.some((row) => row.date === day);
  if (old?.nutrition === hasFood || (old?.nutrition && !old.nutritionFromFood))
    return { ...data, nutrition };
  return {
    ...data,
    nutrition,
    checkins: {
      ...data.checkins,
      [day]: { ...old, nutrition: hasFood, nutritionFromFood: true, updatedAt },
    },
  };
}
