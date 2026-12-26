// Node 24. Only --live contacts the hosted demo. Never supply a tenant key.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { customerPage } from "./customer.mjs";
import { html } from "./ui.mjs";
import { Script } from "node:vm";

const args = process.argv.slice(2);
const live = args.includes("--live");
const files = args.filter(x => x !== "--live");
assert.ok(files.length <= 1 && !files[0]?.startsWith("--"), "Usage: node release-check.mjs [sample_conversations.jsonl] [--live]");
const env = { ...process.env };
delete env.TEST_TMS_KEY;
delete env.TEST_AWB;
function run(...args) {
  const result = spawnSync(process.execPath, args, { env, stdio: "inherit" });
  assert.equal(result.status, 0, args[0] + " failed");
}
new Script(customerPage.split("<script>")[1].split("</script>")[0]);
new Script(html.split("<script>")[1].split("</script>")[0]);
run("--test", "test.mjs");
run("integration.mjs");
if (files.length) run("eval.mjs", files[0], "--strict");
else console.log("SKIP supplied replay (no file)");

if (live) {
  const root = "https://relay-ndr-desk.skippingmanatee2.chatgpt.site";
  async function check(path, body, status = 200) {
    const response = await fetch(root + path, {
      redirect: "error",
      signal: AbortSignal.timeout(30000),
      ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    assert.equal(response.status, status, path);
    return body ? response.json() : response.text();
  }
  const page = await check("/");
  assert.ok(page.includes("Run retry demo") && page.includes("Return to queue"));
  // Invalid inputs verify both endpoint registrations without a sandbox write.
  await check("/api/eval/conversations", {}, 400);
  await check("/api/eval/conversations/" + "0".repeat(64) + "/messages", { text: "test" }, 404);
  const session = crypto.randomUUID();
  const { id } = await check("/api/demo", { session, index: 0, exercise: true });
  assert.match(id, /^[a-f0-9]{64}$/);
  const rows = await check("/api/list", { session });
  assert.equal(rows.length, 1);
  const [row] = rows;
  assert.equal(row.id, id);
  assert.equal(row.status, "Synced");
  assert.equal(row.resolution.action, "reattempt");
  assert.ok(!("key" in row || "write" in row || "owner" in row));
  const trace = row.events.filter(x => x.who === "system").map(x => x.text);
  let last = -1;
  for (const marker of ["Consent · reattempt", "Prepared · reattempt", "Lost response", "HTTP 200 · try 2", "1 distinct write key", "TMS accepted · reattempt"]) {
    const index = trace.findIndex(x => x.includes(marker));
    assert.ok(index > last, marker);
    last = index;
  }
  assert.equal(trace.filter(x => x === "TMS accepted · reattempt").length, 1);
  const other = crypto.randomUUID();
  await check("/api/action", { session: other, id, action: "take" }, 409);
  assert.equal((await check("/api/list", { session: other })).length, 0);
  assert.ok((await check("/chat")).includes("Delivery chat"));
  const view=await check("/api/chat",{id});
  assert.equal(view.status,"Synced");
  assert.ok(view.events.every(e=>e.who!=="system"));
  assert.ok(!("key" in view || "draft" in view || "owner" in view));
  const policy={tone:"warm",actions:[],languages:["en"]};
  await check("/api/policy",{session,brand:"boAt",policy});
  const fresh=await check("/api/demo",{session,index:2});
  const handoff=await check("/api/chat",{id:fresh.id,text:"Pay online"});
  assert.equal(handoff.status,"Desk");
  assert.equal((await check("/api/chat",{id:fresh.id,text:"STOP"})).status,"Muted");
  console.log("PASS customer chat, brand restrictions and STOP");
  console.log("PASS public demo, input rejection, ordered retry receipt and session isolation");
} else console.log("SKIP public demo (use --live)");
