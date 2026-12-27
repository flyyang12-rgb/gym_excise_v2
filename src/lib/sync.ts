import {
  backupSchema,
  empty,
  fields,
  keys,
  loadData,
  saveData,
  scoped,
  type Backup,
} from "./storage";
export class Conflict extends Error {}
type PickSide = "local" | "cloud" | undefined;
type MapData = Record<string, unknown>;
// JSONB 返回的对象键顺序可能不同，数组顺序（尤其按组记录）仍有意义。
export function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (
    !a ||
    !b ||
    typeof a !== "object" ||
    typeof b !== "object" ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every(
      (k) => Object.hasOwn(b, k) && equal((a as MapData)[k], (b as MapData)[k]),
    )
  );
}

// 仅相同记录的双向修改需要选择。与上次快照比较，区分未修改和已删除。
function combine(
  base: MapData,
  local: MapData,
  cloud: MapData,
  depth: number,
  pick: PickSide,
): MapData {
  const result: MapData = Object.create(null);
  for (const key of new Set([
    ...Object.keys(local),
    ...Object.keys(cloud),
    ...Object.keys(base),
  ])) {
    const b = Object.hasOwn(base, key) ? base[key] : undefined,
      l = Object.hasOwn(local, key) ? local[key] : undefined,
      c = Object.hasOwn(cloud, key) ? cloud[key] : undefined;
    let value;
    if (equal(l, c) || equal(c, b)) value = l;
    else if (equal(l, b)) value = c;
    else if (depth > 1)
      value = combine(
        (b ?? {}) as MapData,
        (l ?? {}) as MapData,
        (c ?? {}) as MapData,
        depth - 1,
        pick,
      );
    else if (pick) value = pick === "local" ? l : c;
    else throw new Conflict();
    if (value !== undefined) result[key] = value;
  }
  return result;
}
function byId(items: { id: string }[]) {
  return Object.fromEntries(items.map((i) => [i.id, i]));
}
// 同一天的训练和饮食可以分别来自两台设备，时间戳只用于记录更新时间。
function mergeCheckins(
  base: Backup,
  local: Backup,
  cloud: Backup,
  pick: PickSide,
  meals: Backup["nutrition"],
) {
  const result: Backup["checkins"] = {};
  const mealDays = new Set(meals.map((item) => item.date));
  for (const day of new Set([
    ...Object.keys(local.checkins),
    ...Object.keys(cloud.checkins),
  ])) {
    const b = base.checkins[day],
      l = local.checkins[day],
      c = cloud.checkins[day];
    if (!l || !c) {
      const merged = combine({ [day]: b }, { [day]: l }, { [day]: c }, 1, pick);
      if (!merged[day]) continue;
      result[day] = { ...(merged[day] as Backup["checkins"][string]) };
    } else {
      // 自动打卡的值由合并后的食物决定，不能把两个设备上的布尔值直接合并。
      const flags = (item: typeof l | undefined) => ({
        training: item?.training,
        nutrition: item?.nutritionFromFood ? "food" : item?.nutrition,
      });
      const merged = combine(flags(b), flags(l), flags(c), 1, pick);
      if (merged.nutrition === "food") {
        delete merged.nutrition;
        merged.nutritionFromFood = true;
      }
      result[day] = {
        ...merged,
        updatedAt:
          Date.parse(l.updatedAt) >= Date.parse(c.updatedAt)
            ? l.updatedAt
            : c.updatedAt,
      };
    }
    if (result[day].nutritionFromFood)
      result[day].nutrition = mealDays.has(day);
  }
  return result;
}

export function merge(
  base: Backup,
  local: Backup,
  cloud: Backup,
  pick?: PickSide,
): Backup {
  const list = (key: "notes" | "nutrition" | "ledger") => {
    const left = byId(local[key]);
    const right = byId(cloud[key]);
    const merged = combine(byId(base[key]), left, right, 1, pick);
    // 新增的本机条目放前面，既有条目沿用云端顺序，防止两端反复互换顺序。
    const order =
      pick === "local"
        ? [
            ...cloud[key].filter((item) => !Object.hasOwn(left, item.id)),
            ...local[key],
          ]
        : [
            ...local[key].filter((item) => !Object.hasOwn(right, item.id)),
            ...cloud[key],
          ];
    return order.map((item) => merged[item.id]).filter(Boolean);
  };
  const map = (
    key: "profile" | "progress" | "overrides" | "sessions",
    depth: number,
  ) => combine(base[key], local[key], cloud[key], depth, pick);
  const nutrition = list("nutrition") as Backup["nutrition"];
  const data = backupSchema.parse({
    version: 2,
    checkins: mergeCheckins(base, local, cloud, pick, nutrition),
    profile: map("profile", 1),
    progress: map("progress", 3),
    overrides: map("overrides", 2),
    sessions: map("sessions", 1),
    notes: list("notes"),
    ledger: list("ledger"),
    nutrition,
  });
  data.notes.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  data.nutrition.sort((a, b) => b.date.localeCompare(a.date));
  return data;
}
export async function request(
  action: string,
  params: Record<string, unknown> = {},
) {
  const body = JSON.stringify({ action, ...params });
  const res = await fetch("/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    // 小快照在页面退到后台后仍可发完。大请求沿用普通传输。
    keepalive:
      action === "write" && new TextEncoder().encode(body).length <= 60 * 1024,
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}
export type Account = { owner: string; name: string };
export const activeAccountKey = "fitness_helper_active_account_v2";
export const baseKey = "fitness_helper_baseline_v1";
const migratedKey = "fitness_helper_migrated_v2";

function legacyOwner() {
  return (
    localStorage.getItem("fitness_helper_owner_v1") ??
    localStorage.getItem("fitness_helper_last_owner_v1")
  );
}

export function hasUnclaimedData() {
  try {
    return (
      !legacyOwner() &&
      !localStorage.getItem(migratedKey) &&
      !equal(loadData().data, empty)
    );
  } catch {
    return false;
  }
}

// 老站缓存有归属时只能回到原账号。未登录的旧记录需本人勾选才会跟随账号同步。
export function prepareAccount(owner: string, importLocal = false) {
  const former = legacyOwner();
  if (
    !localStorage.getItem(migratedKey) &&
    (former === owner || (!former && importLocal))
  ) {
    const legacy = loadData();
    const scopedData = loadData(owner);
    const started = fields.some(
      (key) => localStorage.getItem(scoped(keys[key], owner)) !== null,
    );
    const oldBase =
      !started &&
      !legacy.warning &&
      former === owner &&
      localStorage.getItem(baseKey);
    if (oldBase) localStorage.setItem(scoped(baseKey, owner), oldBase);
    if (!scopedData.warning && (!started || importLocal)) {
      const next = started
        ? merge(empty, scopedData.data, legacy.data, "local")
        : legacy.data;
      saveData(next, undefined, owner);
      localStorage.setItem(migratedKey, owner);
    }
  }
  localStorage.setItem(activeAccountKey, owner);
}

export function commitJournal(start: Backup, next: Backup, owner?: string) {
  const stored = loadData(owner);
  if (stored.warning) throw new Error("storage");
  for (const key of fields) {
    if (start[key] !== next[key] && !equal(start[key], stored.data[key]))
      throw new Conflict();
  }
  saveData(next, start, owner);
}

export type Confirmed = { data: Backup; revision: number };

export async function sync(
  owner: string,
  local: Backup,
  stillCurrent: () => boolean,
  interactive = false,
  confirmed?: Confirmed,
): Promise<Confirmed | null> {
  const raw = localStorage.getItem(scoped(baseKey, owner));
  const base = raw ? backupSchema.parse(JSON.parse(raw)) : empty;
  if (
    confirmed &&
    Number.isSafeInteger(confirmed.revision) &&
    equal(confirmed.data, base) &&
    !equal(local, base) &&
    stillCurrent()
  ) {
    // 离开页面前可直接提交，版本已更新时仍会由事务拒绝过期写入。
    const written = await request("write", {
      owner,
      data: local,
      revision: confirmed.revision,
    });
    return { data: local, revision: written.revision };
  }
  const remote = await request("read", { owner });
  if (!stillCurrent() || localStorage.getItem(scoped(baseKey, owner)) !== raw)
    return null;
  if (remote.data && !Object.hasOwn(remote.data, "ledger"))
    throw new Error("upgrade");
  const cloud = remote.data === null ? empty : backupSchema.parse(remote.data);
  let next;
  try {
    next = merge(base, local, cloud);
  } catch (e) {
    if (!interactive || !(e instanceof Conflict)) throw e;
    if (
      window.confirm(
        "两端都改了同一条记录。点“确定”保留这台设备的版本，点“取消”可改用云端版本。",
      )
    )
      next = merge(base, local, cloud, "local");
    else if (window.confirm("改用云端版本？点“取消”会先暂停同步，原记录不动。"))
      next = merge(base, local, cloud, "cloud");
    else throw new Conflict();
  }
  const saved = equal(next, cloud)
    ? remote
    : await request("write", { owner, data: next, revision: remote.revision });
  // 写入期间的新编辑由调用方在已确认的快照上重放。
  return { data: next, revision: saved.revision };
}
