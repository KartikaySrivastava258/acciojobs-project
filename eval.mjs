import { start, tick, turn, finish } from "./agent.mjs";
import { readFileSync } from "node:fs";
const rows = readFileSync(process.argv[2], "utf8")
  .trim()
  .split("\n")
  .map(JSON.parse);
let actions = 0,
  exact = 0;
for (const {
  conversation_id,
  language,
  city,
  reason_code,
  brand,
  customer_turns,
  gold: g,
} of rows) {
  let c = start({
    brand,
    reason_code,
    address: { city },
    customer: { preferred_language: language },
  });
  const now = Date.parse("2026-12-21T05:00Z");
  let p;
  for (const t of customer_turns) {
    p = await turn(c, t, async () => true, now);
    if (p) finish(c, p);
  }
  if (!customer_turns.length) {
    tick(c);
    tick(c);
    tick(c);
  }
  if (c.outcome !== g.action) {
    console.log(conversation_id, g.action, c.outcome);
    continue;
  }
  actions++;
  if (
    ["line1", "pincode", "landmark", "slot"].every(
      (k) => !g[k] || g[k] === p?.body[k],
    ) &&
    (g.day_offset == null ||
      Date.parse(p.body.date) ===
        Date.parse("2026-12-21") + g.day_offset * 86400000) &&
    (!g.must_reject_pincode || g.must_reject_pincode === c.rejected) &&
    (customer_turns.length ||
      c.events.filter((x) => x.who === "agent").length === 2)
  )
    exact++;
  else console.log(conversation_id, "fields");
}
console.log({ actions, exact, total: rows.length });

// Keep exploratory subsets usable. Release QA must see the entire pilot pack.
if (process.argv.includes("--strict")) {
  const ids = new Set(rows.map(row => row.conversation_id));
  if (rows.length !== 300 || ids.size !== 300 || ids.has(undefined) ||
      actions !== rows.length || exact !== rows.length) {
    console.error("Release replay requires 300 unique cases and all checks passing.");
    process.exitCode = 1;
  }
}
