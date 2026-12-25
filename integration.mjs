import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import worker from "./server.mjs";
const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync("schema.sql", "utf8"));
const DB = {
  prepare(q) {
    const stmt = sql.prepare(q);
    return {
      bind(...a) {
        return {
          first: () => stmt.get(...a),
          run: () => ({ meta: stmt.run(...a) }),
          all: () => ({ results: stmt.all(...a) }),
        };
      },
    };
  },
};
const env = { DB, VAULT: crypto.randomUUID(), ENABLE_EVAL: "1" };
const mock = !process.env.TEST_TMS_KEY;
let writes = [];
if (mock)
  globalThis.fetch = async (url, o) => {
    if (o.method === "POST") {
      writes.push(JSON.parse(o.body));
      return Response.json({ ok: true });
    }
    return Response.json({
      data: [{ awb: "TEST01", brand: "Test", reason_code: "COD_NOT_READY" }],
    });
  };
async function post(path, b) {
  const r = await worker.fetch(
    new Request("https://local/api/eval/conversations" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(b),
    }),
    env,
  );
  assert.equal(r.status, 200);
  return r.json();
}
const c = await post("", {
  awb: process.env.TEST_AWB || "TEST01",
  tms_api_key: process.env.TEST_TMS_KEY || "mock",
});
assert(c.messages.length);
const send = (text) => post("/" + c.conversation_id + "/messages", { text });
assert((await send("UPI link bhej do")).messages.length);
assert.equal(writes.length, 0);
assert((await send("Haan sahi hai")).messages.length);
assert.deepEqual((await send("yes")).messages, []);
if (mock) assert.deepEqual(writes, [{ mode: "prepaid" }]);
console.log("Passed both hooks, confirmed prepaid and suppressed repeated yes");

if (mock) {
  const first = crypto.randomUUID(), second = crypto.randomUUID();
  const tenant = { live: true, key: "mock" };
  async function desk(session, action, text, expected = 200) {
    const response = await worker.fetch(
      new Request("https://local/api/" + (action ? "action" : "list"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...tenant, session, action, text, id: item.conversation_id }),
      }), env);
    assert.equal(response.status, expected, action);
    return response.json();
  }
  globalThis.fetch = async (_, opts) => {
    if (opts.method === "POST") {
      writes.push(JSON.parse(opts.body));
      return Response.json({ ok: true });
    }
    return Response.json({ data: [{ awb: "TEST02", brand: "Test", reason_code: "COD_NOT_READY" }] });
  };
  const item = await post("", { awb: "TEST02", tms_api_key: tenant.key });
  const customer = text => post("/" + item.conversation_id + "/messages", { text });
  await customer("pay online");
  await desk(first, "take");
  await desk(second, "take", "", 409);
  await desk(second, "operator", "hello", 409);
  await desk(second, "resume", "", 409);
  await desk(first, "operator", "discount", 422);
  await desk(first, "operator", "How can I help?");
  const queue = await desk(second);
  const row = queue.find(x => x.id === item.conversation_id);
  assert.ok(row.assigned && !row.mine && !row.pending);
  assert.ok(!JSON.stringify(queue).includes(first));
  assert.deepEqual((await customer("yes")).messages, []);
  await desk(second, "release", "", 409);
  await desk(first, "release");
  const current = async () => (await desk(second)).find(x => x.id === item.conversation_id);
  assert.equal((await current()).needsOperator, true);
  await desk(first, "operator", "stale", 409);
  assert.deepEqual((await customer("yes")).messages, []);
  await desk(second, "take");
  assert.equal((await current()).needsOperator, false);
  const clock = Date.now;
  try {
    Date.now = () => clock() + 600001;
    assert.equal((await current()).needsOperator, true);
    await desk(second, "resume", "", 409);
    await desk(first, "take");
  } finally {
    Date.now = clock;
  }
  await desk(first, "resume");
  await customer("yes");
  assert.equal(writes.length, 1);
  await desk(second, "take");
  assert.deepEqual((await customer("STOP")).messages, []);
  await desk(second, "operator", "hello", 409);
  assert.equal((await current()).resolution, null);
  assert.equal((await current()).needsOperator, false);
  assert.deepEqual(writes, [{ mode: "prepaid" }, {}]);
  console.log("Passed exclusive takeover, policy rejection, fresh consent and STOP");
}

if (mock) {
  const session = crypto.randomUUID();
  const request = (route, body) => worker.fetch(new Request("https://local/api/" + route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session, ...body }),
  }), env);
  const clock = Date.now;
  const before = writes.length;
  try {
    Date.now = () => Date.parse("2026-12-26T08:00:00Z");
    const trial = { index: 0, exercise: true };
    assert.equal((await request("demo", { ...trial, live: true, key: "mock" })).status, 404);
    const response = await request("demo", trial);
    assert.equal(response.status, 200);
    const [row] = await (await request("list", {})).json();
    assert.equal(row.status, "Synced");
    assert.equal(row.resolution.action, "reattempt");
    assert.ok(row.events.some(e => e.text.includes("2026-12-28") && e.text.includes("shaam")));
    assert.ok(row.events.some(e => e.text.includes("Lost response")));
    assert.ok(row.events.some(e => e.text.includes("1 distinct write key")));
    assert.equal(writes.length, before);
    console.log("Passed Saturday demo, corrected Monday slot and sandbox isolation");
  } finally {
    Date.now = clock;
  }
}
