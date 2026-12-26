export const customerPage = String.raw`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Relay · Delivery chat</title>
<style>
*{box-sizing:border-box}body{background:#dae6dd;margin:0;color:#163c34;font:16px/1.45 system-ui,sans-serif}main{margin:auto;max-width:540px;height:100dvh;display:flex;flex-direction:column;background:#eff4ec;box-shadow:0 0 60px #17372c22}
header{padding:20px;background:#124137;color:white;display:flex;gap:12px;align-items:center}strong{font-size:20px}header span{flex:1}small{display:block;font-size:13px;opacity:.8}section{flex:1;overflow:auto;padding:18px;background-image:radial-gradient(#153b3015 1px,transparent 1px);background-size:16px 16px}p{width:fit-content;max-width:85%;padding:12px 16px;background:white;box-shadow:0 1px 3px #153b3022;border-radius:3px 16px 16px;overflow-wrap:anywhere}.customer{background:#d2f7ac;margin-left:auto;border-radius:16px 3px 16px 16px}form,nav{display:flex;gap:8px;padding:12px;background:white}input,button{font:inherit;padding:11px;border:1px solid #cedbd4;border-radius:12px;color:inherit;background:white;cursor:pointer}input{min-width:0;flex:1;cursor:text}form button{background:#125042;color:white}header button{background:#22594d;border:0}aside{padding:10px;text-align:center;font-size:13px}button:disabled{opacity:.45}nav{padding-bottom:0;flex-wrap:wrap}nav button{font-size:14px;padding:6px 12px}
</style>
<main><header><span><strong id="brand">Relay</strong><small id="status">Delivery assistance</small></span><button id="listen">Listen</button></header>
<section aria-live="polite" id="history"></section><aside id="notice">Keep this link private. Never share an OTP or card details.</aside>
<nav id="quick"><button>Yes</button><button>No</button><button>Human</button><button>STOP</button></nav>
<form id="form"><input id="text" maxlength="750" required placeholder="Type a message…" aria-label="Message"><button>Send</button></form></main>
<script>
const $=id=>document.getElementById(id),id=location.hash.slice(1)
let pending=false,last='',data
async function refresh(text){
 if(pending)return
 pending=true
 const buttons=document.querySelectorAll('nav button,form button')
 buttons.forEach(b=>b.disabled=true)
 try{
 const response=await fetch('/api/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,text})})
 if(!response.ok)throw Error(response.status===503?'Update pending verification.':'Chat unavailable. Check the link or try again.')
 data=await response.json()
 $('brand').textContent=data.brand
 $('status').textContent=data.status==='Desk'?'With support':data.status==='Muted'?'Opted out':'Delivery assistance · '+data.status
 if(text)$('text').value=''
 const version=JSON.stringify(data.events)
 if(version!==last){
 $('history').replaceChildren()
 for(const e of data.events){
 const p=document.createElement('p'),label=document.createElement('small')
 p.className=e.who
 label.textContent=(e.who==='customer'?'You':e.who==='operator'?'Support':'Relay')+' · '+new Date(e.at).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'})
 p.append(label,document.createTextNode(e.text));$('history').append(p)
 }
 last=version;$('history').scrollTop=$('history').scrollHeight
 }
 $('notice').textContent=data.status==='Muted'?'You have opted out.':'Keep this link private. Never share an OTP or card details.'
 }catch(e){$('notice').textContent=e.message}
 finally{pending=false;buttons.forEach(b=>b.disabled=!data||data.status==='Muted');$('text').disabled=data?.status==='Muted'}
}
$('listen').onclick=()=>{
 const e=data?.events.findLast(e=>e.who!=='customer')
 const lang=({ta:'ta',hi:'hi',en:'en',hinglish:'en'})[data?.lang]||'en'
 const voice=window.speechSynthesis?.getVoices().find(v=>v.localService&&v.lang.startsWith(lang))
 if(!voice||!e){$('notice').textContent='No matching offline voice on this device.';return}
 const u=new SpeechSynthesisUtterance(e.text);u.voice=voice;speechSynthesis.cancel();speechSynthesis.speak(u)
}
$('form').onsubmit=e=>{e.preventDefault();refresh($('text').value.trim())}
$('quick').onclick=e=>{if(e.target.tagName==='BUTTON')refresh(e.target.textContent)}
refresh();setInterval(()=>{if(!document.hidden)refresh()},4500)
</script></html>`;
