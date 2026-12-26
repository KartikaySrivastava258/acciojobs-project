// A test tenant may call one pre-approved handset only. Never dial a
// number from a shipment, a customer turn or a public request.
export async function callPilot(env,tenant,lang,transport=fetch) {
  if (!tenant || tenant!==env.VOICE_TENANT_KEY || env.VOICE_CONSENT!=="approved" ||
      !/^AC[a-f0-9]{32}$/i.test(env.TWILIO_ACCOUNT_SID||"") || !env.TWILIO_AUTH_TOKEN ||
      ![env.VOICE_TEST_TO,env.TWILIO_FROM].every(n=>/^\+[1-9]\d{7,14}$/.test(n||"")))
    return "disabled";
  const [language,line]=({
    hi:["hi-IN","कृपया डिलीवरी के लिए अपना चैट संदेश देखें।"],
    hinglish:["hi-IN","डिलीवरी के लिए अपना चैट मैसेज देखें।"],
    ta:["ta-IN","டெலிவரிக்கு உங்கள் செய்தியைப் பார்க்கவும்."]
  })[lang] || ["en-IN","Please check your delivery chat to choose a delivery time."];
  const sid=env.TWILIO_ACCOUNT_SID;
  try {
    const response=await transport("https://api.twilio.com/2010-04-01/Accounts/"+sid+"/Calls.json",{
      method:"POST",redirect:"error",signal:AbortSignal.timeout(8000),
      headers:{Authorization:"Basic "+btoa(sid+":"+env.TWILIO_AUTH_TOKEN)},
      body:new URLSearchParams({To:env.VOICE_TEST_TO,From:env.TWILIO_FROM,
        Twiml:'<Response><Say language="'+language+'">'+line+'</Say></Response>'})
    });
    return response.ok?"requested":"rejected";
  } catch {return "unverified"}
}
