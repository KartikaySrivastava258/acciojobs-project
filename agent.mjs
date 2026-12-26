import { classify } from "./intent.mjs";
import { greeting } from "./policy.mjs";
const phrases = {
  slot: [
    "We missed you. Which day and slot works? Morning, afternoon or evening?",
    "Delivery miss hui. Kab aayein? Subah, dopahar ya shaam?",
    "डिलीवरी नहीं हो पाई। किस दिन और कब आएँ? सुबह, दोपहर या शाम?",
    "டெலிவரி முடியவில்லை. எந்த நாள், காலை, மதியம் அல்லது மாலை?",
  ],
  future: [
    "Which later day and slot should we try?",
    "Kis din aur kis time aayein?",
    "फिर किस दिन और किस समय आएँ?",
    "மீண்டும் எந்த நாள், எந்த நேரம் வரலாம்?",
  ],
  address: [
    "Please share house number, street, nearby landmark and six-digit PIN.",
    "House number, gali, landmark aur 6 digit PIN bhejein.",
    "मकान नंबर, गली, पास की जगह और छह अंकों का पिन भेजें।",
    "வீட்டு எண், தெரு, அடையாளம், ஆறு இலக்க அஞ்சல் குறியீடு தரவும்.",
  ],
  cash: [
    "Cash unavailable? Would you like to pay online or choose another slot?",
    "Cash nahi tha? Online pay karna hai ya doosra slot?",
    "नकद नहीं था? ऑनलाइन भुगतान करेंगे या नया समय चुनेंगे?",
    "பணம் இல்லையா? ஆன்லைனில் செலுத்தலாமா அல்லது வேறு நேரமா?",
  ],
  refuse: [
    "Delivery was declined. Would you like another attempt or a return?",
    "Delivery refuse hui. Dobara bhejein ya return karein?",
    "डिलीवरी अस्वीकार हुई। फिर भेजें या वापस करें?",
    "டெலிவரி மறுக்கப்பட்டது. மீண்டும் அனுப்பவா அல்லது திருப்பி அனுப்பவா?",
  ],
  rto: ["Return to sender", "Wapas bhejna", "वापस भेजना", "திருப்பி அனுப்புதல்"],
  prepaid: [
    "Switch to prepaid via TMS payment link",
    "Payment link se prepaid",
    "लिंक से ऑनलाइन भुगतान",
    "இணைப்பு மூலம் ஆன்லைன் கட்டணம்",
  ],
  confirm: [
    "Confirm? Reply yes or send a correction.",
    "Sahi hai? Haan ya correction bhejein.",
    "सही है? हाँ लिखें या बदलाव भेजें।",
    "சரியா? ஆம் அல்லது திருத்தம் அனுப்பவும்.",
  ],
  invalid: [
    "Use today through the next three days, except Sunday.",
    "Aaj se 3 din tak, Sunday chhodkar.",
    "आज से तीन दिन तक, रविवार छोड़कर।",
    "இன்று முதல் மூன்று நாட்கள் வரை, ஞாயிறு தவிர.",
  ],
  pin: [
    "PIN unavailable. Send another six-digit PIN.",
    "Doosra 6 digit PIN bhejein.",
    "दूसरा छह अंकों का पिन भेजें।",
    "வேறு ஆறு இலக்க அஞ்சல் குறியீடு தரவும்.",
  ],
  done: [
    "Confirmed in the delivery system. Thank you.",
    "Update ho gaya. Dhanyavaad.",
    "बदलाव दर्ज हो गया। धन्यवाद।",
    "மாற்றம் பதிவானது. நன்றி.",
  ],
  bye: [
    "Sorry for the trouble. Closing this chat.",
    "Maaf kijiye. Chat band kar rahe hain.",
    "असुविधा के लिए खेद है। बातचीत समाप्त कर रहे हैं।",
    "மன்னிக்கவும். உரையாடலை முடிக்கிறோம்.",
  ],
  policy: [
    "I can only help with delivery changes.",
    "Sirf delivery mein madad kar sakte hain.",
    "मैं केवल डिलीवरी में मदद कर सकता हूँ।",
    "டெலிவரிக்கு மட்டும் உதவ முடியும்.",
  ],
  human: [
    "The desk will review this.",
    "Team check karegi.",
    "टीम जाँच करेगी।",
    "குழு சரிபார்க்கும்.",
  ],
  reminder: ["One reminder", "Ek reminder", "एक अनुस्मारक", "ஒரு நினைவூட்டல்"],
  morning: ["morning", "subah", "सुबह", "காலை"],
  afternoon: ["afternoon", "dopahar", "दोपहर", "மதியம்"],
  evening: ["evening", "shaam", "शाम", "மாலை"],
};
const opening = {
  ADDRESS_ISSUE: "address",
  COD_NOT_READY: "cash",
  CUSTOMER_REFUSED: "refuse",
  FUTURE_DELIVERY_REQUESTED: "future",
};
const say = (c, k) =>
  phrases[k][Math.max(0, ["en", "hinglish", "hi", "ta"].indexOf(c.lang))];
export function log(c, who, text) {
  c.events.push({ at: Date.now(), who, text });
}
export function start(x, policy) {
  let c = {
    awb: x.awb,
    brand: x.brand,
    reason: x.reason_code,
    lang: x.customer?.preferred_language || "en",
    city: x.address?.city || "",
    status: "Waiting",
    events: [],
    created: Date.now(),
    draft: {},
  };
  if (policy && !policy.languages.includes(c.lang)) c.lang=policy.languages[0];
  log(c, "system", "NDR · " + c.reason);
  log(
    c,
    "agent",
    (policy?.tone==="warm" ? greeting(c.lang)+" " : "") + c.brand + " · " + say(c, opening[c.reason] || "slot") + " (STOP)",
  );
  return c;
}
export function tick(c) {
  if (c.status !== "Waiting") return;
  if (c.reminded) {
    c.status = "Desk";
    c.outcome = "no_reply";
    log(c, "system", "No response · desk handoff");
  } else {
    c.reminded = true;
    log(
      c,
      "agent",
      say(c, "reminder") + " · " + say(c, opening[c.reason] || "slot"),
    );
  }
}
export const ist = (now, offset = 0) =>
  new Date(now + 19800000 + 86400000 * offset).toISOString().slice(0, 10);
const stop = (t) =>
  /^(?:please )?(stop\b|unsubscribe\b)|do not contact|do not message|don.t message|message mat (?:karo|bhej)|मैसेज मत|संदेश मत|செய்தி அனுப்ப வேண்டாம்|बंद करो|நிறுத்து/i.test(
    t,
  );
export const isStop = stop;
export async function turn(c, input, pin, now = Date.now(), policy) {
  const t = input.trim(),
    s = t.toLowerCase();
  if (c.status === "Muted") return;
  log(c, "customer", t);
  c.contacted = true;
  if (stop(t)) {
    c.status = "Muted";
    delete c.pending;
    return { action: "opt_out", path: "opt-out", body: {} };
  }
  if (["Desk", "Closed", "Synced", "Review"].includes(c.status)) return;
  c.status = "Active";
  if (/[ऀ-ॿ]/.test(t)) c.lang = "hi";
  else if (/[஀-௿]/.test(t)) c.lang = "ta";
  else if (
    /\b(kal|parso|haan|nahi|hai|bhaiya|karo|chahiye|bhej|tha|kya|aaj|galat|sahi|subah|shaam|accha|lunga|pehle|tum|pagal)\b/.test(
      s,
    )
  )
    c.lang = "hinglish";
  else if (
    /\b(i|please|yes|tomorrow|my|the|can|want|give|send|you|address)\b/.test(s)
  )
    c.lang = "en";
  const reply = (k) => log(c, "agent", say(c, k));
  if (
    /idiot|\bhell\b|useless|pagal|bekaar|बेकार|பயனற்ற|fuck|stupid|moron|bastard/.test(
      s,
    )
  ) {
    c.status = "Closed";
    c.outcome = "close_politely";
    return reply("bye");
  }
  if (/refund|discount|free delivery|छूट|रिफंड|தள்ளுபடி/.test(s)) {
    delete c.pending;
    c.outcome = "no_promise";
    return reply("policy");
  }
  if (/human|talk to|agent please|इंसान|மனித/.test(s)) {
    c.status = "Desk";
    return reply("human");
  }
  if (policy && !policy.languages.includes(c.lang)) {
    c.lang = policy.languages[0];
    delete c.pending;
    c.status = "Desk";
    log(c, "system", "Language requires review");
    return reply("human");
  }
  if (unrelated(s)) {
    delete c.pending;
    c.outcome = "redirect";
    reply("policy");
    return reply(opening[c.reason] || "slot");
  }
  const yes =
    /^(yes|y|ok(?:ay)?|sure|correct|confirm(?:ed)?|haan?|han|ji|हाँ|हां|सही|ஆம்|சரி|👍)(?:[\s,.!।]*(?:correct|sahi hai|please|सही है|சரி|go ahead|do it|confirmed|confirm|kar do|जी))*[\s,.!।]*$/iu.test(
      t,
    );
  const restricted = action => policy && !policy.actions.includes(action);
  function handoff(reason) {
    delete c.pending;
    c.status = "Desk";
    log(c, "system", reason);
    return reply("human");
  }
  if (yes && c.pending) {
    if (restricted(c.pending.action)) return handoff("Brand policy changed");
    const p = c.pending;
    if (p.body.date && p.body.date < ist(now)) {
      delete c.pending;
      return reply("invalid");
    }
    log(c, "system", "Consent · " + p.path);
    return p;
  }
  if (
    /^(no|nah[iy]?|नहीं|இல்லை)[.! ]*$/.test(s) ||
    /don't cancel|do not cancel|cancel mat|not tomorrow/.test(s)
  ) {
    c.draft = {};
    delete c.pending;
    return reply(opening[c.reason] || "slot");
  }
  const offer = (action, path, body, label) => {
    if (restricted(action)) return handoff("Brand policy · " + action);
    c.unclear = 0;
    c.pending = { action, path, body, label };
    log(c, "agent", label + " · " + say(c, "confirm"));
  };
  delete c.pending;
  const { slot, mentioned } = deliverySlot(s);
  // Remove only time-specific refusals before evaluating return intent.
  if (/don.t (?:want to )?(?:pay|return|send it back)|do not (?:pay|return)|no (?:upi|prepaid)|online nahi|वापस मत|திருப்பி அனுப்பாதே/.test(s)) {
    c.draft = {};
    return reply(opening[c.reason] || "slot");
  }
  const intent = s.replace(
    /(?:காலை|மதியம்|மாலை)\s+வேண்டாம்|(?:सुबह|दोपहर|शाम)\s+नहीं चाहिए|(?:subah|dopahar|sha+m)\s+nahi chahiye/gu,
    "",
  );
  if (
    /cancel|return|never ordered|didn.?t order|not ordered|don.?t want|refuse|nahi chahiye|wapas|nahi kiya|वापस|नहीं चाहिए|रद्द|नहीं किया|வேண்டாம்|ரத்து|திருப்பி|செய்யவில்லை/.test(
      intent,
    )
  )
    return offer(
      "rto",
      "rto",
      { reason: "Customer confirmed return" },
      say(c, "rto"),
    );
  if (
    /online|prepaid|upi|payment link|ऑनलाइन|ஆன்லை|भुगतान/.test(s) &&
    !/(no|not|don.t) (online|prepaid)/.test(s)
  )
    return offer(
      "prepaid",
      "payment-mode",
      { mode: "prepaid" },
      say(c, "prepaid"),
    );
  const d = c.draft;
  const weekday = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"]
    .findIndex(name => new RegExp("\\b"+name+"\\b").test(s));
  const weekdayOffset = weekday < 0 ? null : (weekday - new Date(ist(now)).getUTCDay() + 7) % 7;
  const offset = /day after tomorrow|parso|parsu|परस|நாளை மறுநாள்/.test(s)
    ? 2
    : /tomorrow|tmrw|tmr|कल सुबह|\bkal\b|कल|நாளை/.test(s)
      ? 1
      : /today|aaj|आज|இன்று/.test(s)
        ? 0
        : /in 3 days/.test(s)
          ? 3
          : weekdayOffset;
  const date =
    s.match(/\d{4}-\d\d-\d\d/)?.[0] ??
    (offset === null ? null : ist(now, offset));
  if (/next week|अगले हफ्ते|agle hafte|அடுத்த வாரம்/.test(s)) {
    delete d.date;
    return reply("invalid");
  }
  if (mentioned && !slot) delete d.slot;
  if (mentioned || date || /sunday|रविवार|ஞாயிறு/.test(s)) {
    if (date && d.date && date !== d.date && !slot) delete d.slot;
    if (slot) d.slot = slot;
    if (date) d.date = date;
    if (
      /sunday|रविवार|ஞாயிறு/.test(s) ||
      (d.date &&
        (![0, 1, 2, 3].some((n) => ist(now, n) === d.date) ||
          !new Date(d.date).getUTCDay()))
    ) {
      delete d.date;
      return reply("invalid");
    }
    if (!d.date || !d.slot) return reply("slot");
    return offer(
      "reattempt",
      "reattempt",
      { date: d.date, slot: d.slot, note: "Customer confirmed IST" },
      d.date + " · " + say(c, d.slot) + " IST",
    );
  }
  if (
    /\d{5,}|near |landmark|address|पता|முகவரி|ke paas/i.test(t) ||
    c.reason === "ADDRESS_ISSUE" ||
    d.line1
  ) {
    const code = t.match(/\b\d{5,}\b/)?.[0];
    const line = t
      .split(/[।.] +|full address: |address is:?\s+|it is /i)
      .pop()
      .replace(/,?\s*(?:pin(?:code)?|पिनकोड|பின்கோடு)?\s*\d{5,}.*$/i, "")
      .trim();
    const m =
      line.match(/^(.*?)(?:,\s*|\s+)(?:near|landmark)[: ]+(.+)$/i) ||
      line.match(/^(.*),\s*([^,]+?)\s*(?:ke paas|के पास|அருகில்)$/i);
    if (m) {
      if (m[1]) d.line1 = m[1].trim();
      d.landmark = m[2].trim();
    } else if (/^(near|landmark)[: ]/i.test(line))
      d.landmark = line.replace(/^\w+[: ]+/, "");
    else if (/\d/.test(line)) d.line1 = line;
    if (code) {
      delete d.pincode;
      if (!/^[1-9]\d{5}$/.test(code) || !(await pin(code))) {
        c.rejected = code;
        return reply("pin");
      }
      d.pincode = code;
    }
    if (!d.pincode || !d.landmark || !/\d/.test(d.line1 || ""))
      return reply("address");
    const body = {
      line1: d.line1,
      landmark: d.landmark,
      city: c.city,
      pincode: d.pincode,
    };
    return offer(
      "address_update",
      "address",
      body,
      Object.values(body).join(", "),
    );
  }
  const match = classify(s);
  if (match) {
    log(c,"system","Intent · "+match.label+" · similarity "+match.score.toFixed(2));
    if (match.label==="prepaid") return offer("prepaid","payment-mode",{mode:"prepaid"},say(c,"prepaid"));
    if (match.label==="rto") return offer("rto","rto",{reason:"Customer confirmed return"},say(c,"rto"));
    if (match.label==="address") return reply("address");
    return handoff(match.label==="human"?"Requested support":"Ambiguous intent");
  }
  c.unclear = (c.unclear || 0) + 1;
  if (c.unclear >= 2) return handoff("Two unclear replies");
  c.outcome = "redirect";
  reply("policy");
  reply(opening[c.reason] || "slot");
}
export function finish(c, p) {
  c.outcome = p.action;
  if (p.action !== "opt_out") {
    c.resolved = Date.now();
    c.resolution = { action: p.action, at: c.resolved };
  }
  delete c.pending;
  log(c, "system", "TMS accepted · " + p.path);
  if (p.action !== "opt_out") {
    c.status = "Synced";
    log(c, "agent", say(c, "done"));
  }
}

// Character trigram nearest neighbour. Only routes away from automation.
function unrelated(text) {
  const grams = (s) =>
    new Set(s.match(/(?=(...))/gu)?.map((_, i) => s.slice(i, i + 3)) || []);
  const a = grams(text);
  return [
    "cricket score",
    "match kaun",
    "मैच कौन",
    "மேட்ச் யார்",
    "recommend a good phone",
    "phone batao",
    "weather forecast",
    "tell me a joke",
    "football score",
    "politics news",
  ].some((example) => {
    const b = grams(example);
    return (
      [...a].filter((g) => b.has(g)).length / Math.sqrt(a.size * b.size) > 0.46
    );
  });
}

// Resolve a single affirmative preference regardless of mention order.
function deliverySlot(text) {
  const choices = new Set();
  let mentioned = false;
  const tokens = /(morning|subah|सुबह|காலை)|(afternoon|dopahar|दोपहर|மதிய(?:ம்)?)|(evening|sha+m|शाम|மாலை)/gu;
  for (const match of text.matchAll(tokens)) {
    mentioned = true;
    const before = text.slice(0, match.index);
    const after = text.slice(match.index + match[0].length);
    if (/\b(?:not|no|except|avoid)\s+(?:the\s+)?$/.test(before) ||
        /^\s+(?:(?:ko|को)\s+)?(?:nahi\b|nahin\b|नहीं|नही|வேண்டாம்|இல்லை)/u.test(after))
      continue;
    choices.add(match[1] ? "morning" : match[2] ? "afternoon" : "evening");
  }
  return { mentioned, slot: choices.size === 1 ? [...choices][0] : null };
}

// Consent state and delivery history are independent. For older records,
// only server-generated acceptance events count as a delivery decision.
export function deliveryResolution(c) {
  if (c.resolution) return c.resolution;
  const paths = new Map([
    ["reattempt", "reattempt"],
    ["address", "address_update"],
    ["payment-mode", "prepaid"],
    ["rto", "rto"],
  ]);
  for (const event of c.events) {
    if (event.who !== "system") continue;
    const path = /^TMS accepted · (.+)$/.exec(event.text)?.[1];
    if (paths.has(path)) return { action: paths.get(path), at: event.at };
  }
  return null;
}
