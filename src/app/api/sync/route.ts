import { z } from "zod";
import { serverClient } from "@/lib/supabase/server";
import { backupSchema } from "@/lib/storage";
import { limitedJson, admit } from "@/lib/http";
const schema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("login"),
    email: z.email().max(254),
    password: z.string().min(1).max(512),
  }),
  z.strictObject({
    action: z.literal("signup"),
    email: z.email().max(254),
    password: z.string().min(6).max(512),
  }),
  z.strictObject({ action: z.literal("status") }),
  z.strictObject({ action: z.literal("logout") }),
  z.strictObject({ action: z.literal("read"), owner: z.uuid() }),
  z.strictObject({
    action: z.literal("write"),
    owner: z.uuid(),
    revision: z.int().nonnegative(),
    data: backupSchema,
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
    if (action.action === "login" || action.action === "signup") {
      if (!admit("auth:" + (req.headers.get("x-real-ip") || "local")))
        return reply({}, 429);
      if (action.action === "signup") {
        const { email, password } = action;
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
      if (error || !data.user) return reply({}, 401);
      return reply({ owner: data.user.id, email: data.user.email });
    }
    if (action.action === "logout") {
      const { error } = await client.auth.signOut({ scope: "local" });
      return reply({}, error ? 503 : 200);
    }
    const {
      data: { user },
    } = await client.auth.getUser();
    if (action.action === "status")
      return reply({ owner: user?.id ?? null, email: user?.email });
    if (!user || user.id !== action.owner) return reply({}, 401);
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
