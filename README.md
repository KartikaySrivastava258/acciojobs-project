# Relay — last-mile recovery desk

[Open the pilot](https://relay-ndr-desk.skippingmanatee2.chatgpt.site) · [Walkthrough](docs/walkthrough.md) · [Architecture](ARCHITECTURE.md) · [Discovery](docs/discovery.md)

Start with **Run retry demo** for the guided example. For a manual test, open a fresh unreachable case and try **the suggested morning slot**, then **evening**, then **Yes**. Watch the proposed slot change before authorization. The demo transport records a write, drops its acknowledgement, then deduplicates the retry by key. Compare the two attempts in Decision trail. Start a new case for STOP or human takeover. In takeover, switch the composer between Customer and Operator.

## Access and deployment

No demo login. A random browser identifier isolates synthetic cases. Use Connect TMS with your own disposable sandbox tenant key for real reads and writes. No shared credentials. Only enter synthetic data. Sandbox documentation and key issuance are at https://d2fx6o52qv8n2b.cloudfront.net/ (POST /v1/sandbox/tenants with a JSON name). Poll next page advances manually, or keep the tab visible for automatic polling every 30 seconds. Confirmed changes affect that tenant. Exit reloads the demo.

The public source is a standalone Worker with the same application entry point as the hosted build. Node 24, npm and Wrangler 4 are sufficient.

~~~sh
cp .env.example .dev.vars
# Fill VAULT with a fresh random secret and TMS_KEY with a sandbox key for demo PIN checks.
npx wrangler@4 d1 execute relay --local --file schema.sql
npx wrangler@4 dev
~~~

Open http://localhost:8787. For a separate Cloudflare deployment create a D1 database named relay, set database_id in wrangler.toml, execute schema.sql once with --remote instead of --local, use wrangler secret put for VAULT, TMS_KEY and ENABLE_EVAL, then wrangler deploy. Keep VAULT stable. Rotating it requires re-encryption. ENABLE_EVAL must equal 1 for grading. GitHub commits do not automatically deploy the hosted site.

## Evaluator

POST JSON to /api/eval/conversations with awb and tms_api_key. The response contains conversation_id and messages (objects with text). POST text to /api/eval/conversations/{id}/messages and receive messages after processing. Treat IDs as bearer capabilities. STOP returns an empty array. Retry a 409 after the active turn finishes. A 503 means the write is unverified. The desk can replay the stored operation with its original key.

~~~sh
node --test test.mjs
node integration.mjs
node eval.mjs /path/to/sample_conversations.jsonl
~~~

The integration test uses in-memory SQLite and a fake TMS by default. Setting both TEST_TMS_KEY and TEST_AWB deliberately switches a disposable shipment to prepaid. The pilot pack stays outside version control. On Dec 22 the replay scored 300/300 actions and 300/300 checked fields/behaviors on the supplied development set. Monday Dec 21 is the fixed reference date. Six-digit PIN serviceability is stubbed true, malformed PINs still fail. These examples informed the rules. This is not a blind test or a delivery-success estimate. A separate sandbox experiment discarded the first successful reschedule response and verified one scheduled event in shipment history after retry.

## Status and limits

- Implemented five reason-specific openings, four language modes, slot correction, address plus landmark and PIN lookup, prepaid, refusal, human takeover, opt-out, desk filters, provisional rescue metrics and manual spend input.
- The web chat simulates both roles in one console. No real WhatsApp or voice transport. Reminders and retries run on desk reads. Keep the desk visible. No independent scheduled worker. A connected tenant polls one page per cycle. Large tenants need indexed pagination and a background queue.
- Local language rules and trigram similarity can miss paraphrases. Operator text has a limited prohibited-terms filter. No production identity, brand overrides, cross-shipment customer suppression, or automated delivery reconciliation. Sandbox only.

## AI usage log

Dec 22 — OpenAI Codex read the brief and call, proposed the consent workflow, authored the application, tests and documentation, debugged off-topic detection on supplied examples, tested sandbox failure handling and published the pilot. The runtime sends no prompts to an external model. Review the implementation and competition disclosure rules before signing any authorship declaration.

Dec 23 — OpenAI Codex added shipment reconciliation and synthetic failure tests. After five unacknowledged reattempt calls, Relay reads the shipment through the same rate limiter. Only a matching AWB, scheduled status, date and slot confirm the desired state. A mismatch or unavailable read keeps the original operation pending for review. Matching state does not prove which actor scheduled it. Other actions still require a direct acknowledgement.

Dec 24 — OpenAI Codex added multilingual slot correction tests, cleared ambiguous time choices before confirmation and fixed the greeting “hello” being classified as abuse. Local tests use synthetic turns. The supplied 300-case replay still uses a fixed date and simulated serviceability.

Dec 24 (ops follow-up) — OpenAI Codex added exclusive browser-session takeover, a Needs operator count and filter, explicit rejection of blocked messages and mock two-session integration checks. Take over pauses the agent and clears earlier proposals. Each operator send renews a ten-minute claim. After expiry the chat stays paused and can be reclaimed. Resume agent requires fresh instructions. STOP still overrides takeover. Tabs sharing browser storage represent the same operator. Session ownership is a pilot safeguard and does not authenticate staff.

Dec 25 — OpenAI Codex separated delivery metrics from opt-out status and added Return to queue. An operator can release a case immediately while automation stays paused. A released or expired claim returns to Needs operator until reclaimed. Tests cover ownership expiry, stale replies, muted cases and historical acceptance events. The dashboard counts accepted returns as resolved, excludes them from provisional rescues, and retains the original decision time after STOP. Opt-out alone adds no resolution.

Dec 25 (demo follow-up) — OpenAI Codex added Run retry demo and a Saturday regression test. The button creates a synthetic case and submits three simulated customer turns through the ordinary case handler. It skips Sunday, replaces the morning proposal with evening in Hinglish, confirms and drops the first acknowledgement. Inspect Decision trail for two attempts sharing one key. This exercise never writes to a real tenant. It contributes to the current browser's demo metrics only.

Dec 26 — OpenAI Codex added a release check, a mock evaluator regression covering a rejected Sunday and a lost acknowledgement, and an interview walkthrough. Run `node release-check.mjs` for offline checks. Pass the supplied JSONL path for strict replay and add `--live` for an isolated public demo exercise. The release script ignores TEST_TMS_KEY and TEST_AWB. Running integration.mjs directly still supports the explicit sandbox mode described above.
