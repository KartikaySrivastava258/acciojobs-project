# Relay architecture

~~~mermaid
flowchart TD
 T[TMS open NDR pages] --> I[Poll or eval lookup]
 I --> D[(Encrypted case in D1)]
 D --> C[Web chat and ops desk]
 C --> L[Lease and language router]
 L --> P{Decision}
 P -->|Unclear| C
 P -->|STOP| M[Mute immediately]
 P -->|Address| V[Check PIN serviceability]
 V --> A[Read back proposal]
 P -->|Slot, prepaid or return| A
 A -->|Explicit yes| W[Persist operation and key]
 M --> W
 W --> R[Rate limited TMS client]
 R -->|Lost response| W
 R -->|Accepted| D
~~~

## Invariants and data

- A tenant and NDR identity yield one opaque case id shared by sandbox desk and evaluator. The desk table stores id, scope, encrypted JSON body, lease expiry and next due time. Body holds the tenant key, minimum shipment context, draft, proposed decision, outstanding operation, transcript and event timestamps. AES-GCM uses a fresh IV on each save. The server never returns the tenant key in lists. No raw request logs, phone import or external AI prompts. Authorized desk users see the address for correction.
- A conditional lease serializes turns. A proposal alone has no side effects. The write body and deterministic operation id are saved before dispatch. All retries carry that Idempotency-Key. After a crash a later retry can use the same body. The sandbox owns deduplication. A timeout alone cannot prove failure. STOP suppresses further chat immediately and triggers opt-out.
- Pace stores the next reserved request time per key digest. Atomic reservations spaced 2.1 seconds apart include retries. Exponential backoff with jitter handles transient failures and respects numeric Retry-After. Polling repeatedly traverses open pages since changing results can shift page boundaries.
- No generative model in the write path. Character-trigram nearest-neighbor similarity identifies likely diversions. Script and vocabulary route responses. Explicit extraction and IST validation enforce actionable fields. All money movement stays in the TMS.

## Operational trade-offs

A single encrypted document keeps state and timeline consistent for short chats but rewrites history on each turn. It is not a tamper-proof audit ledger. Add append-only receipts, authenticated operator roles, per-tenant retention and background reconciliation before real customer use. A 15-minute reminder and 60-minute handoff are checked on reads. A scheduled sweep also processes due cases. New shipment polling uses the connected console. Reporting uses confirmed corrective writes as a leading indicator. See discovery for the controlled rollout and real cost denominator.


## Customer and operator boundaries

A chat link carries one opaque case ID in the URL fragment. The customer page submits it in the JSON body. The server returns an allowlist of conversation fields. Operator sessions still require the correct tenant scope. The registry stores per-brand policies and secret-derived suppression identifiers. Before messaging or processing a due entry the worker checks the contact against that tenant’s suppression set. The scheduled sweep accepts no case selection or clock override. Each due case still acquires the ordinary lease. The voice adapter requires explicit test configuration and checks consent before requesting a call.

Rule extraction handles structured slots and addresses first. The fallback ranks authored intent examples by character-trigram Dice similarity. Weak or conflicting evidence hands off or asks for clarification. Similarity scores describe text overlap, not calibrated confidence. The classifier cannot authorize a write. Urgency ranking is deterministic and does not predict customer behavior.
