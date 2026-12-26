import { backupSchema, empty, type Backup } from "./storage";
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
export function merge(
  base: Backup,
  local: Backup,
  cloud: Backup,
  pick?: PickSide,
): Backup {
  const list = (key: "notes" | "nutrition") =>
    Object.values(
      combine(byId(base[key]), byId(local[key]), byId(cloud[key]), 1, pick),
    );
  const map = (
    key: "profile" | "progress" | "overrides" | "sessions",
    depth: number,
  ) => combine(base[key], local[key], cloud[key], depth, pick);
  const data = backupSchema.parse({
    version: 2,
    profile: map("profile", 1),
    progress: map("progress", 3),
    overrides: map("overrides", 2),
    sessions: map("sessions", 1),
    notes: list("notes"),
    nutrition: list("nutrition"),
  });
  data.notes.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  data.nutrition.sort((a, b) => b.date.localeCompare(a.date));
  return data;
}
export async function request(
  action: string,
  params: Record<string, unknown> = {},
) {
  const res = await fetch("/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...params }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}
export const ownerKey = "fitness_helper_owner_v1";
export const baseKey = "fitness_helper_baseline_v1";
export async function sync(
  owner: string,
  local: Backup,
  stillCurrent: () => boolean,
) {
  const previous = localStorage.getItem(ownerKey);
  if (previous && previous !== owner) throw new Error("owner");
  const raw = previous && localStorage.getItem(baseKey);
  const base = raw ? backupSchema.parse(JSON.parse(raw)) : empty;
  const remote = await request("read", { owner });
  const cloud = remote.data === null ? empty : backupSchema.parse(remote.data);
  let next;
  try {
    next = merge(base, local, cloud);
  } catch (e) {
    if (!(e instanceof Conflict)) throw e;
    if (
      confirm(
        "两端都改了同一条记录。点“确定”保留这台设备的版本，点“取消”可改用云端版本。",
      )
    )
      next = merge(base, local, cloud, "local");
    else if (confirm("改用云端版本？点“取消”会先暂停同步，原记录不动。"))
      next = merge(base, local, cloud, "cloud");
    else throw new Conflict();
  }
  if (!stillCurrent()) throw new Conflict();
  if (!equal(next, cloud))
    await request("write", { owner, data: next, revision: remote.revision });
  if (!stillCurrent()) throw new Conflict();
  localStorage.setItem(ownerKey, owner);
  return next;
}
