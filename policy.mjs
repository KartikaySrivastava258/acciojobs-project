export const actions = ["reattempt", "address_update", "prepaid", "rto"];
export const languages = ["en", "hinglish", "hi", "ta"];
export function validPolicy(x) {
  return x && ["direct","warm"].includes(x.tone) &&
    Array.isArray(x.languages) && x.languages.length > 0 &&
    x.languages.every(k => languages.includes(k)) &&
    Array.isArray(x.actions) && x.actions.every(k => actions.includes(k));
}
export function greeting(lang) {
  return { en:"Hello!", hi:"नमस्ते!", hinglish:"Namaste!", ta:"வணக்கம்!" }[lang] || "Hello!";
}
export function priority(c, now = Date.now()) {
  if (c.retry) return {score:100, reason:"Verify write"};
  if (["Closed","Muted","Synced"].includes(c.status)) return {score:0, reason:"Finished"};
  const minutes = Math.max(0, Math.floor((now-c.created)/60000));
  if (c.needsOperator) return {score:80+Math.min(19,Math.floor(minutes/5)),reason:"Unclaimed"};
  if (c.assigned) return {score:10,reason:"Claimed"};
  if (minutes>=120) return {score:75,reason:"Over 2 hours"};
  if (c.pending) return {score:55,reason:"Awaiting consent"};
  if (c.contacted) return {score:45,reason:"In conversation"};
  return {score:20+Math.min(20,Math.floor(minutes/3)),reason:"Awaiting reply"};
}
