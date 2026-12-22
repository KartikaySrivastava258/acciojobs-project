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
