export async function limitedJson(request: Request, limit: number): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > limit) throw new RangeError();
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError();
  const decoder = new TextDecoder("utf8", { fatal: true });
  let result = "",
    length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) {
      void reader.cancel().catch(() => {});
      throw new RangeError();
    }
    result += decoder.decode(value, { stream: true });
  }
  return JSON.parse(result + decoder.decode());
}

// 单实例滑动窗口。多实例部署可将此函数替换为共享 Redis/KV 原子限流。
const visits = new Map<string, number[]>();
export function admit(key: string, now = Date.now()) {
  const recent = (visits.get(key) ?? []).filter((t) => t > now - 60000);
  if (recent.length >= 10) return false;
  if (visits.size >= 10000 && !visits.has(key)) {
    for (const [id, times] of visits) if ((times.at(-1) ?? 0) <= now - 60000) visits.delete(id);
    if (visits.size >= 10000) return false;
  }
  visits.set(key, [...recent, now]);
  return true;
}
