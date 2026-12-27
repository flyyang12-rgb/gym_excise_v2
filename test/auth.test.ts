import assert from "node:assert/strict";
import test from "node:test";
import { empty } from "../src/lib/storage";

test("账号名在服务端转换，凭据不回显，读写与改密都验证当前身份", async (t) => {
  const env = process.env;
  process.env = {
    ...env,
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "test",
  };
  const jar = new Map<string, string>();
  const cookies: Array<{ httpOnly: boolean; sameSite: string }> = [];
  t.mock.method(require("next/headers"), "cookies", async () => ({
    getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
    set: (name: string, value: string, opts: (typeof cookies)[number]) => {
      cookies.push(opts);
      if (value) jar.set(name, value);
      else jar.delete(name);
    },
  }));

  const user = {
    id: "00000000-0000-4000-8000-000000000001",
    email: "example@dujiao.vercel.app",
  };
  const other = "00000000-0000-4000-8000-000000000002";
  const current = "test-example-1";
  const password = "test-example-2";
  const attempts: string[] = [];
  const updates: Record<string, string>[] = [];
  const writes: Array<{ snapshot: unknown }> = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (input: RequestInfo | URL, init: RequestInit) => {
      const url = new URL(String(input));
      const body = init.body ? JSON.parse(String(init.body)) : null;
      if (url.pathname.endsWith("/token")) {
        attempts.push(body.email);
        if (body.password !== current)
          return Response.json(
            { code: "invalid_credentials", message: "invalid" },
            { status: 400 },
          );
        return Response.json({
          user,
          access_token: "unit-test-access",
          refresh_token: "unit-test-refresh",
          expires_in: 3600,
          token_type: "bearer",
        });
      }
      if (url.pathname.endsWith("/user")) {
        if (init.method === "PUT") updates.push(body);
        return Response.json(user);
      }
      if (url.pathname.endsWith("/rpc/fitness_sync")) {
        writes.push(body);
        return Response.json({ revision: 2 });
      }
      throw new Error("Unexpected endpoint");
    },
  );

  try {
    const { POST } =
      require("../src/app/api/sync/route") as typeof import("../src/app/api/sync/route");
    const call = (action: string, params: Record<string, unknown> = {}) =>
      POST(
        new Request("https://local.test/api/sync", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            origin: "https://local.test",
            "x-real-ip": "192.0.2.49",
          },
          body: JSON.stringify({ action, ...params }),
        }),
      );

    assert.deepEqual(await (await call("status")).json(), { owner: null });
    assert.equal((await call("read", { owner: user.id })).status, 401);
    assert.equal(
      (await call("login", { email: "not a name", password })).status,
      400,
    );
    assert.equal(
      (await call("login", { email: "example", password })).status,
      401,
    );
    assert.equal(jar.size, 0);
    const result = await call("login", { email: "Example", password: current });
    assert.equal(result.status, 200);
    assert.equal(result.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(await result.json(), { owner: user.id, name: "example" });
    assert.ok(
      cookies.length &&
        cookies.every((c) => c.httpOnly && c.sameSite === "lax"),
    );
    assert.deepEqual(attempts, [user.email, user.email]);
    assert.deepEqual(await (await call("status")).json(), {
      owner: user.id,
      name: "example",
    });
    assert.equal((await call("read", { owner: other })).status, 401);
    const payload = { owner: user.id, revision: 1, data: empty };
    assert.equal(
      (await call("write", { ...payload, owner: other })).status,
      401,
    );
    assert.equal(
      (
        await call("write", {
          ...payload,
          data: { ...empty, ledger: [{ amountFen: 0 }] },
        })
      ).status,
      400,
    );
    assert.equal(writes.length, 0);
    const { ledger, ...withoutLedger } = empty;
    assert.equal(
      (await call("write", { ...payload, data: withoutLedger })).status,
      200,
    );
    assert.deepEqual(writes[0].snapshot, withoutLedger);
    assert.equal(
      (await call("password", { owner: other, current, password })).status,
      401,
    );
    assert.equal(
      (await call("password", { owner: user.id, current: "wrong", password }))
        .status,
      403,
    );
    assert.equal(
      (await call("password", { owner: user.id, current, password: current }))
        .status,
      400,
    );
    assert.equal(updates.length, 0);
    assert.equal(
      (await call("password", { owner: user.id, current, password })).status,
      200,
    );
    assert.equal(updates[0].password, password);
    assert.equal(updates[0].current_password, current);
  } finally {
    process.env = env;
  }
});
