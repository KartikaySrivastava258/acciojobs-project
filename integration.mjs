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

if (mock) {
  const api = "https://local/api/eval/conversations";
  const request = (path, body, config = env) => worker.fetch(new Request(api + path, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }), config);
  const disabled = { ...env, ENABLE_EVAL: "0" };
  assert.equal((await request("", {}, disabled)).status, 404);
  assert.equal((await request("/" + "0".repeat(64) + "/messages", {text:"yes"}, disabled)).status, 404);
  const attempts = [];
  globalThis.fetch = async (url, opts) => {
    if (opts.method === "GET") return Response.json({
      data: [{ awb: "TEST03", ndr_id: "N3", brand: "Example", reason_code: "CUSTOMER_NOT_REACHABLE" }],
    });
    attempts.push({ url, key: opts.headers["Idempotency-Key"], payload: JSON.parse(opts.body) });
    if (attempts.length === 1) throw Error("lost after acceptance");
    return Response.json({ ok: true });
  };
  const realClock = Date.now;
  let now = Date.parse("2026-12-26T05:00:00Z");
  try {
    Date.now = () => (now += 3000);
    const start = await post("", { awb: "TEST03", tms_api_key: "mock-release" });
    const path = "/" + start.conversation_id + "/messages";
    const send = text => post(path, { text });
    assert.equal(typeof start.messages[0].text, "string");
    await send("tomorrow evening");
    await send("yes");
    await send("day after tomorrow morning");
    await send("Subah nahi, shaam ko");
    assert.equal(attempts.length, 0);
    assert.ok((await send("Haan sahi hai")).messages.length);
    assert.deepEqual(await send("yes"), { messages: [] });
    assert.equal(attempts.length, 2);
    assert.ok(attempts[0].key);
    assert.deepEqual(attempts[0], attempts[1]);
    assert.ok(attempts[0].url.endsWith("/shipments/TEST03/reattempt"));
    assert.equal(attempts[0].payload.date, "2026-12-28");
    assert.equal(attempts[0].payload.slot, "evening");
    console.log("Passed eval flag and cross-language booking with a lost acknowledgement");
  } finally {
    Date.now = realClock;
  }
}

if (mock) {
  const session = crypto.randomUUID();
  async function api(path, data = {}, status = 200) {
    const response = await worker.fetch(new Request("https://local/api/" + path, {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({session,...data}),
    }),env);
    assert.equal(response.status,status,path);
    return response.json();
  }
  const policy={tone:"warm",languages:["en","hinglish"],actions:["reattempt"]};
  await api("policy",{brand:"boAt",policy});
  const {id}=await api("demo",{index:2});
  const chat = text => api("chat",{id,text});
  const opened=await chat();
  assert.match(opened.events[0].text,/Hello/);
  assert.deepEqual(Object.keys(opened).sort(),["brand","events","lang","status"]);
  const blocked=await chat("pay online");
  assert.equal(blocked.status,"Desk");
  assert.ok(blocked.events.every(e=>e.who!=="system"));
  await api("action",{id,action:"take"});
  await api("action",{id,action:"operator",text:"How can I help?"});
  assert.equal((await chat()).events.at(-1).who,"operator");
  const silent=await api("demo",{index:0});
  const clock=Date.now, start=clock();
  try {
    Date.now=()=>start+16*60000;
    await worker.scheduled({},env);
    await worker.scheduled({},env);
    assert.equal((await api("chat",silent)).events.length,2);
    Date.now=()=>start+61*60000;
    await worker.scheduled({},env);
    assert.equal((await api("chat",silent)).status,"Desk");
  } finally {Date.now=clock}
  globalThis.fetch=async (url,opts)=>{
    if(opts.method==="POST")return Response.json({ok:true});
    const awb=new URL(url).searchParams.get("awb");
    return Response.json({data:[{awb,ndr_id:awb,brand:"Synthetic",reason_code:"CUSTOMER_NOT_REACHABLE",customer:{phone:"0000000000"}}]});
  };
  const open=async awb=>(await post("",{awb,tms_api_key:"mock-consent"})).conversation_id;
  const one=await open("TESTA"), two=await open("TESTB");
  assert.equal((await api("chat",{id:one,text:"STOP"})).status,"Muted");
  assert.equal((await api("chat",{id:two,text:"Monday evening"})).status,"Muted");
  const three=await open("TESTC");
  assert.deepEqual((await api("chat",{id:three})).events,[]);
  const list=await api("list",{live:true,key:"mock-consent"});
  assert.ok(list.every(row=>row.status==="Muted"&&!row.contact));
  console.log("Passed customer view, policy, unattended reminder and cross-shipment STOP");
}

if(mock){
  const session=crypto.randomUUID();
  const realTime=Date.now;
  let now=realTime()+1000000;
  try {
    Date.now=()=>now+=3000;
    let state="REATTEMPT_SCHEDULED", awb="TEST01";
    globalThis.fetch=async(url,init)=>{
      assert.equal(init.method,"GET");
      assert.ok(url.endsWith("/shipments/TEST01"));
      return Response.json({awb,status:state});
    };
    const verify=()=>worker.fetch(new Request("https://local/api/action",{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({session,key:"mock",live:true,id:c.conversation_id,action:"verify"}),
    }),env);
    assert.deepEqual(await (await verify()).json(),{verified:false});
    now+=61000;
    state="DELIVERED";awb="OTHER";
    assert.equal((await verify()).status,502);
    now+=61000;awb="TEST01";
    assert.deepEqual(await (await verify()).json(),{verified:true});
    console.log("Passed delivery reconciliation and mismatched shipment rejection");
  }finally{Date.now=realTime}
}
