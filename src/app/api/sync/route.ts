import { z } from "zod";
import { serverClient } from "@/lib/supabase/server";
import { syncWriteSchema } from "@/lib/storage";
import { limitedJson, admit } from "@/lib/http";
// 账号名只在服务端转换。旧版用户仍可用完整邮箱登录。
const aliasDomain = "@dujiao.vercel.app";
const identifier = z.union([
  z.email().max(254),
  z
    .string()
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,62}$/)
    .transform((name) => name.toLowerCase() + aliasDomain),
]);
function identity(user: { id: string; email?: string }) {
  const email = user.email ?? "";
  return {
    owner: user.id,
    name: email.endsWith(aliasDomain)
      ? email.slice(0, -aliasDomain.length)
      : email,
  };
}

const schema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("login"),
    email: identifier,
    password: z.string().min(1).max(512),
  }),
  z.strictObject({
    action: z.literal("signup"),
    email: z.email().max(254),
    password: z.string().min(6).max(512),
  }),
  z.strictObject({
    action: z.literal("password"),
    owner: z.uuid(),
    current: z.string().min(1).max(512),
    password: z.string().min(8).max(128),
  }),
  z.strictObject({ action: z.literal("status") }),
  z.strictObject({ action: z.literal("logout") }),
  z.strictObject({ action: z.literal("read"), owner: z.uuid() }),
  z.strictObject({
    action: z.literal("write"),
    owner: z.uuid(),
    revision: z.int().nonnegative(),
    data: syncWriteSchema,
  }),
]);
function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function POST(req: Request) {
  if (
    req.headers.get("origin") !== new URL(req.url).origin ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return reply({}, 403);
  try {
    const client = await serverClient();
    if (!client) return reply({}, 503);
    const payload = schema.safeParse(await limitedJson(req, 4 * 1024 * 1024));
    if (!payload.success) return reply({}, 400);
    const action = payload.data;
    if (
      ["login", "signup", "password"].includes(action.action) &&
      !admit("auth:" + (req.headers.get("x-real-ip") || "local"))
    )
      return reply({}, 429);
    if (action.action === "login" || action.action === "signup") {
      if (action.action === "signup") {
        const { email, password } = action;
        if (email.toLowerCase().endsWith(aliasDomain)) return reply({}, 400);
        const { data, error } = await client.auth.signUp({ email, password });
        if (error) return reply({}, error.status === 429 ? 429 : 400);
        return reply({
          owner: data.session ? (data.user?.id ?? null) : null,
          email,
          needsConfirmation: !data.session,
        });
      }
      const { data, error } = await client.auth.signInWithPassword({
        email: action.email,
        password: action.password,
      });
      if (error || !data.user || !data.session)
        return reply(
          {},
          error?.status === 429 ? 429 : (error?.status ?? 0) >= 500 ? 503 : 401,
        );
      return reply(identity(data.user));
    }
    if (action.action === "logout") {
      const { error } = await client.auth.signOut({ scope: "local" });
      return reply({}, error ? 503 : 200);
    }
    const {
      data: { user },
      error: authError,
    } = await client.auth.getUser();
    if (
      authError &&
      (authError.status === 429 ||
        (authError.status ?? 0) >= 500 ||
        authError.name === "AuthRetryableFetchError")
    )
      return reply({}, 503);
    if (action.action === "status")
      return reply(user ? identity(user) : { owner: null });
    if (!user || user.id !== action.owner) return reply({}, 401);
    if (action.action === "password") {
      if (!user.email || action.current === action.password)
        return reply({}, 400);
      const verified = await client.auth.signInWithPassword({
        email: user.email,
        password: action.current,
      });
      if (verified.error || verified.data.user?.id !== user.id)
        return reply({}, verified.error?.status === 429 ? 429 : 403);
      const changed = await client.auth.updateUser({
        password: action.password,
        current_password: action.current,
      });
      if (changed.error)
        return reply({}, changed.error.status === 429 ? 429 : 400);
      return reply({});
    }
    const { data, error } = await client.rpc(
      "fitness_sync",
      action.action === "read"
        ? {}
        : { expected: action.revision, snapshot: action.data },
    );
    if (error || !data) return reply({}, 503);
    if (data.conflict) return reply({}, 409);
    return reply(data);
  } catch (e) {
    return reply(
      {},
      e instanceof RangeError ? 413 : e instanceof SyntaxError ? 400 : 503,
    );
  }
}
