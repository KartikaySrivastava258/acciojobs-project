const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export async function digest(s) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
    (v) => v.toString(16).padStart(2, "0"),
  ).join("");
}
export function client(
  key,
  db,
  trace = () => {},
  transport = fetch,
  wait = sleep,
) {
  async function call(path, op) {
    const scope = await digest(key);
    for (let n = 0; n < 5; n++) {
      if (db) {
        const now = Date.now();
        const { at } = await db
          .prepare(
            "INSERT INTO pace(id,at) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET at=max(at+2100,excluded.at) RETURNING at",
          )
          .bind(scope, now)
          .first();
        if (at - now > 45000) throw Error("busy");
        await wait(Math.max(0, at - Date.now()));
      }
      let r;
      try {
        r = await transport(
          "https://d2fx6o52qv8n2b.cloudfront.net/v1/" + path,
          {
            method: op ? "POST" : "GET",
            redirect: "error",
            signal: AbortSignal.timeout(9000),
            headers: {
              Authorization: "Bearer " + key,
              "Content-Type": "application/json",
              ...(op ? { "Idempotency-Key": op.id } : {}),
            },
            body: op ? JSON.stringify(op.body) : undefined,
          },
        );
        trace(
          (op ? op.path : "Read") + " · HTTP " + r.status + " · try " + (n + 1),
        );
        if (r.ok) return r.status === 204 ? {} : await r.json();
      } catch {
        trace("Lost response · try " + (n + 1));
        r = null;
      }
      if (r && r.status < 500 && r.status !== 429)
        throw Error("Rejected " + r.status);
      if (n < 4)
        await wait(
          Math.max(
            350 * 2 ** n + Math.random() * 200,
            Number(r?.headers.get("Retry-After") || 0) * 1000,
          ),
        );
    }
    throw Error("Unverified");
  }
  return {
    call,
    async write(awb, op) {
      const shipment = "shipments/" + encodeURIComponent(awb);
      try {
        await call(shipment + "/" + op.path, op);
      } catch (error) {
        if (error.message !== "Unverified" || op.path !== "reattempt")
          throw error;

        // A failed GET says nothing about whether the POST was accepted.
        // Preserve the original error so the desk retains the pending write.
        const snapshot = await call(shipment).catch(() => null);
        const next = snapshot?.next_attempt;
        if (
          snapshot?.awb !== awb ||
          snapshot.status !== "REATTEMPT_SCHEDULED" ||
          !next ||
          next.date !== op.body.date ||
          next.slot !== op.body.slot
        ) {
          trace("Read-back inconclusive · retain original operation");
          throw error;
        }
        trace("Verified by shipment read-back · date and slot match");
      }
    },
    async *pages(page = 1) {
      while (page) {
        const r = await call("ndr?status=open&per_page=50&page=" + page);
        yield r;
        page = r.next_page;
      }
    },
  };
}
