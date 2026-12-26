import { callPilot } from "./voice.mjs";
import { validPolicy, priority } from "./policy.mjs";
import { customerPage } from "./customer.mjs";
import { ist, start, turn, finish, log, tick, isStop, deliveryResolution } from "./agent.mjs";
import { client, digest } from "./tms.mjs";
import { html } from "./ui.mjs";
const enc = new TextEncoder();
const json = (obj, status = 200) =>
  Response.json(obj, { status, headers: { "Cache-Control": "no-store" } });
const replies = (c, n = 0) =>
  c.events
    .slice(n)
    .filter((x) => x.who === "agent")
    .map(({ text }) => ({ text }));
const fail = (status = 400) => json({ error: "Request unavailable" }, status);
async function vault(secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    await crypto.subtle.digest("SHA-256", enc.encode(secret)),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  return {
    async seal(c) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const bytes = new Uint8Array(
        await crypto.subtle.encrypt(
          { name: "AES-GCM", iv },
          key,
          enc.encode(JSON.stringify(c)),
        ),
      );
      return (
        btoa(String.fromCharCode(...iv)) +
        btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""))
      );
    },
    async open(s) {
      const a = Uint8Array.from(atob(s), (v) => v.charCodeAt(0));
      return JSON.parse(
        new TextDecoder().decode(
          await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: a.slice(0, 12) },
            key,
            a.slice(12),
          ),
        ),
      );
    },
  };
}
async function route(req, env) {
  const path = new URL(req.url).pathname;
  if (path === "/" || path === "/chat")
    return new Response(path === "/chat" ? customerPage : html, {
      headers: {
        "Content-Type": "text/html;charset=UTF-8",
        "Referrer-Policy": "no-referrer",
      },
    });
  if (
    !env.VAULT ||
    req.method !== "POST" ||
    !req.headers.get("content-type")?.includes("application/json")
  )
    return fail(404);
  const raw = await req.text();
  if (raw.length > 5000) return fail(413);
  const b = JSON.parse(raw),
    db = env.DB,
    v = await vault(env.VAULT);
  const sweep = path === "/api/sweep";
  const customer = path === "/api/chat";
  const evaluation = path.startsWith("/api/eval/conversations");
  if (evaluation && env.ENABLE_EVAL !== "1") return fail(404);
  const live = b.live === true;
  let scope = evaluation
    ? "eval"
    : live
      ? await digest("pilot:" + b.key)
      : await digest("demo:" + b.session);
  if (
    !evaluation && !sweep && !customer &&
    (!/^[a-f0-9-]{36}$/.test(b.session) ||
      (live && (typeof b.key !== "string" || !b.key)))
  )
    return fail(403);
  const sql = (q, ...args) => db.prepare(q).bind(...args);
  const lookup = async id => (await sql("SELECT value FROM registry WHERE id=?",id).first())?.value;
  const put = (id,value) => sql("INSERT OR REPLACE INTO registry(id,value) VALUES(?,?)",id,value).run();
  const policyId = brand => "policy:"+scope+":"+brand;
  const rules = async brand => JSON.parse(await lookup(policyId(brand)) || "null");
  const muted = async c => c.contact && await lookup(c.contact);
  if (path === "/api/policy") {
    if (typeof b.brand !== "string" || !b.brand.trim() || b.brand.length > 100) return fail();
    if (b.policy !== undefined) {
      if (!validPolicy(b.policy)) return fail();
      const {tone,languages,actions} = b.policy;
      await put(policyId(b.brand),JSON.stringify({tone,languages,actions}));
    }
    return json({policy:await rules(b.brand)});
  }
  if (sweep) {
    // Fixed scope and bounded work. The caller cannot supply a shipment,
    // advance the clock, change a decision or read any tenant data.
    const due = await sql("SELECT id,scope FROM desk WHERE due<=? AND lease<? ORDER BY due LIMIT 12",Date.now(),Date.now()).all();
    for (const row of due.results) {
      scope=row.scope;
      await change(row.id,"tick");
    }
    return json({ok:true});
  }
  if (customer) {
    if (!/^[a-f0-9]{64}$/.test(b.id)) return fail();
    const record = await sql("SELECT scope,body FROM desk WHERE id=?",b.id).first();
    if (!record) return fail(404);
    scope=record.scope;
    if (typeof b.text === "string" && b.text.trim()) {
      const response=await change(b.id,"message");
      if(!response.ok)return response;
    }
    const latest = b.text ? await sql("SELECT body FROM desk WHERE id=?",b.id).first() : record;
    const c=await v.open(latest.body);
    const status=await muted(c)?"Muted":c.status;
    return json({brand:c.brand,status,lang:c.lang,events:c.events.filter(e=>e.who!=="system")});
  }
  async function insert(x, key, group, read = true) {
    const id = await digest(
      env.VAULT + JSON.stringify([group, key, x.ndr_id, x.awb]),
    );
    const phone=String(x.customer?.phone||"").replace(/[^0-9]/g,"").slice(-10);
    const contact=phone.length===10 ? "stop:"+group+":"+await digest(env.VAULT+group+phone) : null;
    const c = { ...start(x,await rules(x.brand)), id, key, contact };
    if(await muted(c)){
      c.status="Muted";
      c.events=c.events.filter(e=>e.who==="system");
      log(c,"system","Suppressed by prior customer opt-out");
    }
    await sql(
      "INSERT OR IGNORE INTO desk(id,scope,body,due) VALUES(?,?,?,?)",
      id,
      group,
      await v.seal(c),
      c.status==="Muted" ? null : Date.now() + 900000,
    ).run();
    if (!read) return;
    const stored=await v.open((await sql("SELECT body FROM desk WHERE id=?",id).first()).body);
    if(await muted(stored)) stored.status="Muted";
    return stored;
  }
  if (path === "/api/eval/conversations") {
    if (
      !/^[\w-]{3,80}$/.test(b.awb) ||
      typeof b.tms_api_key !== "string" ||
      !b.tms_api_key
    )
      return fail();
    scope = await digest("pilot:" + b.tms_api_key);
    const t = client(b.tms_api_key, db);
    const x = (await t.call("ndr?awb=" + encodeURIComponent(b.awb))).data.find(
      (x) => x.awb === b.awb,
    );
    if (!x) return fail(404);
    const c = await insert(x, b.tms_api_key, scope);
    return json({
      conversation_id: c.id,
      messages: c.status === "Muted" ? [] : replies(c).slice(0, 1),
    });
  }
  if (path === "/api/import" && live) {
    const { value } = await client(b.key, db)
      .pages(Number(b.page) || 1)
      .next();
    for (const x of value.data) await insert(x, b.key, scope, false);
    return json({ next: value.next_page });
  }
  if (path === "/api/demo" && !live) {
    const codes = [
      "CUSTOMER_NOT_REACHABLE",
      "ADDRESS_ISSUE",
      "COD_NOT_READY",
      "CUSTOMER_REFUSED",
      "FUTURE_DELIVERY_REQUESTED",
    ];
    const i = Number(b.index) || 0;
    if (!codes[i]) return fail();
    const c = await insert(
      {
        awb: "DEMO-" + crypto.randomUUID().slice(0, 6).toUpperCase(),
        brand: ["Wakefit", "Plum", "boAt", "Snitch", "Noise"][i],
        address: { city: "Bengaluru" },
        reason_code: codes[i],
        customer: {
          preferred_language: ["en", "hinglish", "hi", "ta", "en"][i],
        },
      },
      null,
      scope,
    );
    // The fault exercise can only create a new synthetic shipment.
    if (b.exercise === true && i === 0) {
      const now = Date.now();
      const offset = new Date(ist(now, 1)).getUTCDay() === 0 ? 2 : 1;
      const day = ist(now, offset);
      for (const input of [day + " morning", "Subah nahi, shaam ko", "Haan sahi hai"]) {
        const response = await change(c.id, "message", input);
        if (!response.ok) return response;
      }
    }
    return json({ id: c.id });
  }
  async function change(id, action, input = b.text) {
    const lease = Date.now() + 240000;
    const row = await sql(
      "UPDATE desk SET lease=? WHERE id=? AND scope=? AND lease<? RETURNING body",
      lease,
      id,
      scope,
      Date.now(),
    ).first();
    if (!row) return fail(409);
    const c = await v.open(row.body),
      n = c.events.length;
    async function save(release) {
      const due =
        c.status === "Waiting"
          ? c.created + (c.reminded ? 3600000 : 900000)
          : c.write
            ? Date.now() + 60000
            : null;
      const r = await sql(
        "UPDATE desk SET body=?,lease=?,due=? WHERE id=? AND lease=?",
        await v.seal(c),
        release ? 0 : lease,
        due,
        id,
        lease,
      ).run();
      if (!r.meta.changes) throw Error("Lock");
    }
    const t = client(c.key, db, (msg) => log(c, "system", msg));
    if (action==="verify") {
      const resolution=deliveryResolution(c);
      if(!c.key || c.write || !resolution || resolution.action==="rto") {
        await save(true);
        return fail(409);
      }
      if(c.checkedAt && Date.now()-c.checkedAt<60000) {
        await save(true);
        return json({verified:c.deliveredAt!=null});
      }
      c.checkedAt=Date.now();
      try {
        const snapshot=await client(c.key,db).call("shipments/"+encodeURIComponent(c.awb));
        if(snapshot.awb!==c.awb || typeof snapshot.status!=="string") throw Error("Mismatch");
        if(snapshot.status==="DELIVERED" && !c.deliveredAt) {
          c.deliveredAt=Date.now();
          log(c,"system","TMS verified delivery");
        }
        await save(true);
        return json({verified:!!c.deliveredAt});
      } catch {
        await save(true);
        return fail(502);
      }
    }
    try {
      const text = typeof input === "string" ? input.trim() : "";
      if (action==="message" && isStop(text) && c.contact) await put(c.contact,"1");
      if (await muted(c) && !(action==="message" && isStop(text)) && c.write?.action!=="opt_out") {
        c.status="Muted";
        delete c.pending;
        if(c.write) {
          log(c,"system","Suppressed pending action after opt-out · reconcile manually");
          delete c.write;
        }
        await save(true);
        return action==="operator"||action==="take"?fail(409):json({messages:[]});
      }
      if (action === "tick" && !c.write) {
        if (c.created + (c.reminded ? 3600000 : 900000) <= Date.now()) {
          tick(c);
          if (c.outcome==="no_reply" && c.key && c.key===env.VOICE_TENANT_KEY &&
              env.VOICE_CONSENT==="approved" && c.awb===env.VOICE_TEST_AWB && !c.voiceAttempted) {
            c.voiceAttempted=true;
            await save(false);
            const result=await muted(c)?"suppressed":await callPilot(env,c.key,c.lang);
            log(c,"system","Test voice call · "+result);
          }
        }
      } else if (["take", "operator", "release", "resume"].includes(action)) {
        // Check ownership under the shipment lease, including stale browser tabs.
        const active = c.ownerUntil > Date.now();
        const mine = active && c.owner === b.session;
        const allowed = action === "take"
          ? !active && ["Waiting", "Active", "Desk", "Review"].includes(c.status)
          : mine && c.status === "Desk";
        if (!allowed || c.write) {
          await save(true);
          return fail(409);
        }
        if (action === "release") {
          delete c.owner;
          delete c.ownerUntil;
          log(c, "system", "Returned to operator queue · agent paused");
        } else if (action === "resume") {
          c.status = "Active";
          c.draft = {};
          delete c.owner;
          delete c.ownerUntil;
          log(c, "system", "Automation resumed · fresh instructions required");
        } else {
          if (action === "operator") {
            if (!text || /refund|discount|free|cashback|छूट|मुफ्त|தள்ளுபடி/i.test(text)) {
              await save(true);
              return fail(422);
            }
            log(c, "operator", text);
          } else {
            c.status = "Desk";
            delete c.pending;
            c.draft = {};
            log(c, "system", "Operator took over");
          }
          c.owner = b.session;
          c.ownerUntil = Date.now() + 600000;
        }
      } else if (action === "message" && text && (!c.write || isStop(text))) {
        const p = await turn(
          c,
          text,
          async (pin) =>
            (
              await client(c.key || env.TMS_KEY, db, (msg) =>
                log(c, "system", msg),
              ).call("pincodes/" + pin)
            ).serviceable,
          Date.now(), await rules(c.brand),
        );
        if (p) {
          c.write = { ...p, id: await digest(c.id + JSON.stringify(p)) };
          log(
            c,
            "system",
            "Prepared · " + p.path + " · " + c.write.id.slice(0, 10),
          );
          await save(false);
        }
      }
      if (c.write) {
        const p = c.write;
        if (c.key) await t.write(c.awb, p);
        else {
          const accepted = new Set();
          let first = true;
          const simulation = client(
            "demo",
            null,
            (msg) => log(c, "system", "Simulation · " + msg),
            async (_, opts) => {
              accepted.add(opts.headers["Idempotency-Key"]);
              if (first) {
                first = false;
                throw Error("drop acknowledgement");
              }
              return Response.json({ ok: true });
            },
          );
          await simulation.call(p.path, p);
          log(
            c,
            "system",
            "Simulation · " + accepted.size + " distinct write key",
          );
        }
        finish(c, p);
        delete c.write;
      }
    } catch (e) {
      if (c.status !== "Muted") c.status = "Review";
      log(c, "system", "Unverified · needs review");
      if (e.message.startsWith("Rejected") && c.status !== "Muted")
        delete c.write;
    }
    await save(true);
    return json({ messages: replies(c, n) }, c.write ? 503 : 200);
  }
  if (path === "/api/list") {
    let stage = "due";
    try {
      const due = await sql(
        "SELECT id FROM desk WHERE scope=? AND due<=? LIMIT 5",
        scope, Date.now(),
      ).all();
      for (const x of due.results) await change(x.id, "tick");
      stage = "queue";
      const rows = await sql(
        "SELECT id,body FROM desk WHERE scope=? ORDER BY rowid DESC LIMIT 2000",
        scope,
      ).all();
      stage = "decode";
      const cases = await Promise.all(rows.results.map(row => v.open(row.body)));
      // Query only contacts represented on this desk. Demo and legacy
      // cases without a contact never need a suppression query.
      stage = "consent";
      const stops = new Set();
      const contacts = [...new Set(cases.map(c => c.contact).filter(Boolean))];
      for (let i=0; i<contacts.length; i+=80) {
        const batch=contacts.slice(i,i+80);
        const found=await sql("SELECT id FROM registry WHERE id IN ("+
          batch.map(()=>"?").join(",")+")", ...batch).all();
        for(const r of found.results) stops.add(r.id);
      }
      stage = "projection";
      return json(cases.map(({key, write, owner, ownerUntil, contact, ...c}) => {
        if (stops.has(contact)) {
          c.status="Muted";
          delete c.pending;
        }
        const assigned = c.status === "Desk" && ownerUntil > Date.now();
        const projected = {
          ...c, resolution: deliveryResolution(c), retry: !!write,
          assigned, mine: assigned && owner === b.session,
          needsOperator: ["Desk", "Review"].includes(c.status) && !assigned && !write,
        };
        return {...projected,priority:priority(projected)};
      }));
    } catch {
      return json({error:"Desk unavailable",stage},502);
    }
  }
  const m = path.match(
    /^\/api\/eval\/conversations\/([a-f0-9]{64})\/messages$/,
  );
  if (m) {
    const row = await sql("SELECT scope FROM desk WHERE id=?", m[1]).first();
    if (!row) return fail(404);
    scope = row.scope;
    return change(m[1], "message");
  }
  if (
    path === "/api/action" &&
    ["message", "operator", "take", "release", "resume", "retry", "verify"].includes(b.action)
  )
    return change(b.id, b.action);
  return fail(404);
}
export default {
  async scheduled(_event,env) {
    return route(new Request("https://local/api/sweep",{method:"POST",headers:{"content-type":"application/json"},body:"{}"}),env);
  },
  async fetch(req, env) {
    try {
      return await route(req, env);
    } catch {
      return fail(502);
    }
  },
};
