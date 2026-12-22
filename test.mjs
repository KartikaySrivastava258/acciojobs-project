import test from "node:test";
import assert from "node:assert/strict";
import { start, turn, tick, finish } from "./agent.mjs";
import { client } from "./tms.mjs";
const create = () =>
  start({ brand: "Test", reason_code: "CUSTOMER_NOT_REACHABLE" });
const speak = (c, s) =>
  turn(c, s, async () => true, Date.parse("2026-12-22T08:00Z"));
test("changed slot needs fresh confirmation and STOP is silent", async () => {
  const c = create();
  assert.equal(await speak(c, "Tomorrow morning"), undefined);
  await speak(c, "evening");
  const p = await speak(c, "yes");
  assert.equal(p.body.slot, "evening");
  finish(c, p);
  assert.equal((await speak(c, "STOP")).path, "opt-out");
  const n = c.events.length;
  await speak(c, "yes");
  tick(c);
  assert.equal(c.events.length, n);
});
test("Sunday and stale consent are blocked", async () => {
  const c = create();
  await speak(c, "tomorrow morning");
  await speak(c, "Sunday evening");
  assert.equal(await speak(c, "yes"), undefined);
});
test("one reminder and desk takeover", () => {
  const c = create();
  tick(c);
  tick(c);
  tick(c);
  assert.equal(c.status, "Desk");
  assert.equal(c.events.filter((x) => x.who === "agent").length, 2);
});
test("lost acknowledgement, rate limit and 500 preserve one operation", async () => {
  const seen = new Set();
  let count = 0;
  const t = client(
    "test",
    null,
    () => {},
    async (_, o) => {
      seen.add(o.headers["Idempotency-Key"]);
      count++;
      if (count === 1) throw Error();
      return Response.json(
        {},
        { status: count === 2 ? 429 : count === 3 ? 500 : 200 },
      );
    },
    async () => {},
  );
  await t.call("shipments/A/reattempt", { body: {}, id: "one" });
  assert.equal(count, 4);
  assert.deepEqual([...seen], ["one"]);
});
