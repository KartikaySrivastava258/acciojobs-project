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

const booking = {
  path: "reattempt",
  id: "synthetic-operation",
  body: { date: "2026-12-24", slot: "evening" },
};
const scheduled = {
  awb: "TEST01",
  status: "REATTEMPT_SCHEDULED",
  next_attempt: booking.body,
};

function lostReplies(snapshot) {
  const attempts = [], reads = [], trace = [];
  const t = client("test", null, (event) => trace.push(event), async (url, opts) => {
    if (opts.method === "POST") {
      attempts.push([opts.headers["Idempotency-Key"], opts.body]);
      throw Error("ack lost");
    }
    reads.push(url);
    return Response.json(snapshot);
  }, async () => {});
  return { t, attempts, reads, trace };
}

test("lost acknowledgements reconcile one exact shipment booking", async () => {
  const { t, attempts, reads, trace } = lostReplies(scheduled);
  await t.write("TEST01", booking);
  assert.equal(attempts.length, 5);
  for (const attempt of attempts)
    assert.deepEqual(attempt, [booking.id, JSON.stringify(booking.body)]);
  assert.equal(reads.length, 1);
  assert.ok(reads[0].endsWith("/shipments/TEST01"));
  assert.match(trace.at(-1), /Verified/);
});

test("a mismatched shipment, status, day or slot stays unverified", async () => {
  for (const diff of [
    { awb: "OTHER" },
    { status: "NDR" },
    { next_attempt: null },
    { next_attempt: { ...booking.body, date: "2026-12-25" } },
    { next_attempt: { ...booking.body, slot: "morning" } },
  ]) {
    const { t } = lostReplies({ ...scheduled, ...diff });
    await assert.rejects(t.write("TEST01", booking), /Unverified/);
  }
});

test("failed read-back cannot discard an ambiguous write as rejected", async () => {
  const t = client("test", null, () => {}, async (_, opts) =>
    new Response(null, { status: opts.method === "POST" ? 500 : 404 }),
    async () => {});
  await assert.rejects(t.write("TEST01", booking), /Unverified/);
});

test("explicit write rejection skips recovery and retries", async () => {
  let calls = 0;
  const t = client("test", null, () => {}, async () => {
    calls++;
    return new Response(null, { status: 422 });
  });
  await assert.rejects(t.write("TEST01", booking), /Rejected 422/);
  assert.equal(calls, 1);
});

for (const [lang, correction, consent] of [
  ["en", "Not morning, evening please", "yes"],
  ["hinglish", "Subah nahi, shaam ko", "haan"],
  ["hi", "सुबह नहीं, शाम को", "हाँ"],
  ["ta", "காலை வேண்டாம், மாலை", "ஆம்"],
]) {
  test(lang + " replaces a rejected slot without authorizing a write", async () => {
    const c = create();
    await speak(c, "tomorrow morning");
    assert.equal(await speak(c, correction), undefined);
    assert.equal(c.lang, lang);
    assert.equal(c.pending?.body.slot, "evening");
    const p = await speak(c, consent);
    assert.equal(p.action, "reattempt");
    assert.equal(p.body.date, "2026-12-23");
    assert.equal(p.body.slot, "evening");
  });
}

test("ambiguous or rejected slots invalidate stale consent", async () => {
  for (const text of ["morning or evening", "subah nahi", "शाम नहीं", "காலை வேண்டாம்", "not morning"]) {
    const c = create();
    await speak(c, "tomorrow morning");
    await speak(c, text);
    assert.equal(c.pending, undefined, text);
    assert.equal(await speak(c, "yes"), undefined, text);
  }
});

test("a greeting is not abuse", async () => {
  const c = create();
  await speak(c, "Hello, tomorrow afternoon please");
  assert.equal(c.pending?.body.slot, "afternoon");
});

test("a new day survives a rejected slot without inheriting the old time", async () => {
  const c = create();
  await speak(c, "today afternoon");
  await speak(c, "कल सुबह नहीं चाहिए");
  assert.equal(c.pending, undefined);
  await speak(c, "शाम");
  const p = await speak(c, "हाँ");
  assert.equal(p.body.date, "2026-12-23");
  assert.equal(p.body.slot, "evening");
});

import { deliveryResolution } from "./agent.mjs";

test("STOP preserves the accepted decision and resolution timestamp", async () => {
  const c = create();
  await speak(c, "tomorrow morning");
  finish(c, await speak(c, "yes"));
  const before = { ...deliveryResolution(c) };
  finish(c, await speak(c, "STOP"));
  assert.equal(c.status, "Muted");
  assert.equal(before.action, "reattempt");
  assert.deepEqual(deliveryResolution(c), before);
});

test("legacy receipts exclude customer text and opt-out writes", () => {
  const events = [
    { who: "customer", text: "TMS accepted · address", at: 1 },
    { who: "system", text: "TMS accepted · opt-out", at: 2 },
  ];
  assert.equal(deliveryResolution({ events }), null);
  events.unshift({ who: "system", text: "TMS accepted · rto", at: 0 });
  assert.deepEqual(deliveryResolution({ events }), { action: "rto", at: 0 });
});

import {priority,validPolicy} from "./policy.mjs";
test("review unresolved writes first and always honor STOP",async()=>{
  assert.ok(priority({retry:true}).score>priority({needsOperator:true,created:0}).score);
  assert.equal(validPolicy({tone:"warm",actions:["refund"],languages:["en"]}),false);
  const c=create();
  await speak(c,"Monday evening");
  assert.equal(c.pending,undefined);
  await speak(c,"Thursday morning");
  assert.equal(c.pending.body.date,"2026-12-24");
  const rules={actions:[],languages:["en"],tone:"direct"};
  await turn(c,"yes",async()=>true,Date.parse("2026-12-22T08:00Z"),rules);
  assert.equal(c.status,"Desk");
  assert.equal((await speak(c,"STOP")).action,"opt_out");
});
test("repeated confusion routes to a person",async()=>{
 const c=create();
 await speak(c,"hmm");
 await speak(c,"??");
 assert.equal(c.status,"Desk");
});

test("intent similarity can propose but cannot authorize a correction",async()=>{
  const c=create();
  assert.equal(await speak(c,"can i use gpay?"),undefined);
  assert.equal(c.pending.action,"prepaid");
  await speak(c,"don't want to pay");
  assert.equal(c.pending,undefined);
  await speak(c,"send it bak");
  assert.equal(c.pending.action,"rto");
  await speak(c,"don't send it back");
  assert.equal(c.pending,undefined);
  await speak(c,"connect me to support");
  assert.equal(c.status,"Desk");
});

import { callPilot } from "./voice.mjs";
test("voice is isolated to the approved test tenant and never retries on ambiguity",async()=>{
 let attempts=0;
 const fake=async()=>{attempts++;throw Error("timeout")};
 const config={VOICE_TENANT_KEY:"synthetic",TWILIO_ACCOUNT_SID:"AC"+"0".repeat(32),
  TWILIO_AUTH_TOKEN:"mock",VOICE_TEST_TO:"+12025550125",TWILIO_FROM:"+12025550126"};
 assert.equal(await callPilot(config,"synthetic","en",fake),"disabled");
 config.VOICE_CONSENT="approved";
 assert.equal(await callPilot(config,"other","en",fake),"disabled");
 assert.equal(await callPilot(config,"synthetic","hi",fake),"unverified");
 assert.equal(attempts,1);
});
