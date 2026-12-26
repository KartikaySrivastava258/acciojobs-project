# Relay walkthrough

## Three-minute demo

Open [the public recovery desk](https://relay-ndr-desk.skippingmanatee2.chatgpt.site) in a fresh browser profile. Stay in Demo. All examples below are synthetic.

**0:00–0:45 · Start with the courier.** “A timeout can mean the booking succeeded. If I submit a second booking, the courier can get the same stop twice.” Select **Run retry demo**. Point out the morning proposal, the change to evening in Hinglish and the explicit confirmation. On Saturday, the proposed day skips Sunday. Scroll down Decision trail to the lost reply, second attempt and one distinct key. The demo models a deduplicating transport. A production audit also needs the courier timeline.

**0:45–1:30 · Make the agent wait.** Open a new unreachable case. Choose the suggested morning slot and type “morning or evening”. A bare “yes” must not authorize either. Send “shaam” and review the revised day and slot. Only after confirmation should the desk count a rescue.

**1:30–2:15 · Hand the chat to the desk.** On a fresh case choose **Take over**, send an operator reply, then **Return to queue**. Show **Needs operator**. Automation stays paused. Claim it again and use **Resume agent**. The old proposal cannot authorize a delivery. As Customer, type STOP. Show Muted, no outbound reply and no further takeover.

**2:15–3:00 · Explain the numbers.** An accepted return is resolved but never rescued. An accepted reschedule, address change or prepaid switch is provisional until delivery. STOP changes contact permission without erasing an earlier booking. Enter ₹30 of illustrative spend. With three provisional rescues that would be ₹10 each. A control group is needed to estimate how many deliveries the intervention actually added.

## If Ritu reports a wrong reschedule

“First I’ll ask dispatch to hold the incorrect stop and pause the affected flow. I’ll compare the latest confirmed date and slot in IST against the request body, operation key and shipment history. If the customer changed their mind, we’ll request fresh consent through a permitted channel. We won’t contact anyone who opted out. I’ll report the affected shipment count and next update time today.”

Then distinguish a duplicate from a single wrong booking. A stable key prevents replay duplication but cannot fix a wrongly extracted time. Reproduce the transcript with a fixed IST clock, verify the revised proposal and check the resulting courier timeline before reopening.

## What to measure in week one

- Compare with the call desk using randomized eligible shipments within brand, language and failure reason. Include silent customers and report immature cohorts separately.
- Measure failure-to-first-outreach within 30 minutes, reply rate, time waiting for a human and median failure-to-resolution. The pilot dashboard currently times resolution from chat creation.
- Audit wrong slots, duplicate assignments, opt-out breaches and unverified writes daily. Pause the affected flow for a consent breach or duplicate booking.
- After delivery outcomes mature, compare RTO per eligible shipment and delivered reattempts per completed reattempt. Divide full operating cost by incremental deliveries against control. Report the ratio as undefined if lift is zero or negative.

## Scope and evidence

The agent uses local language rules and character similarity. No model receives customer messages. The supplied conversations informed development. Replay accuracy measures known examples with fixed time and simulated PIN serviceability. It cannot establish hidden-case accuracy or commercial lift.

Browser sessions coordinate desk ownership. They do not authenticate staff. Open a separate customer tab with **Open customer chat**. Disable prepaid in **Brand rules**, ask to pay online and watch the case move to the desk. Restore prepaid afterwards. A sweep can process reminders independently. Polling for new shipments requires the connected desk. Production priorities include authenticated operators, durable queue capacity, complete consent identity and high-volume delivery reconciliation.

## Reproduce the checks

From the repository root with Node 24, run `node release-check.mjs /path/to/sample_conversations.jsonl --live`. Keep the pack outside the repository. The command strips live test credentials from child processes. The public portion creates two isolated demo cases, checks invalid evaluator requests and validates the retry timeline and session separation. It never submits a real tenant key. The successful evaluator flow runs locally against a mock transport. A 404 for a nonexistent conversation alone cannot prove a valid deployed write.
