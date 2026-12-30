// components/Kitchen/mealPlan.js — food needed for one meal, students and staff
import { num } from "./parts";

// shared food is one pot; "own" means a second dish for staff
export function mealFood(meal, students, staff) {
  const plates = (meal?.staffMode === "own"
    ? [[meal.dish, students], [meal.staffDish, staff]]
    : [[meal?.dish, students + staff]]
  ).filter(([, people]) => people > 0);

  const total = new Map();
  for (const [dish, people] of plates)
    for (const { item, qty } of dish?.per100 || []) {
      if (!item) continue;
      const row = total.get(item._id) || { item, qty: 0 };
      row.qty += (qty * people) / 100;
      total.set(item._id, row);
    }

  return {
    // every group that is eating has a dish
    ready: plates.length > 0 && plates.every(([dish]) => dish?.per100?.some((l) => l.item)),
    lines: [...total.values()].map((r) => ({ item: r.item, qty: num(r.qty) })).filter((l) => l.qty > 0),
  };
}
