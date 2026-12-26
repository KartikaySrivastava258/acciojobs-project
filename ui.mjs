export const html = String.raw`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Relay · Recovery desk</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f5f0;color:#192e2a;font:14px/1.5 system-ui,sans-serif}header,section,.row,form{display:flex;align-items:center;gap:12px}header{background:#113932;color:white;padding:15px 4%}header b{font-size:23px;letter-spacing:-1px}header svg{color:#caf875}header small{color:#d1e2db}main{max-width:1530px;margin:auto;padding:24px 4%}h1,h2,p{margin:0}h1{font-size:29px;letter-spacing:-1px}h2{font-size:16px}small,.muted,time{color:#62736e;font-size:12px}.push{margin-left:auto}button,input,select{border:1px solid #d9e2dc;background:white;border-radius:9px;padding:10px 12px;color:inherit;font:inherit;min-width:0}button,select{cursor:pointer}button:hover{border-color:#629d81;background:#eff7ef;color:#173c32}button:disabled{opacity:.5;cursor:default}.go{background:#174f42;color:white;border-color:transparent}header button{background:#c9f77b;color:#17382c;font-weight:650}#stats,.grid{display:grid;gap:14px;margin-top:19px}#stats{grid-template-columns:repeat(6,1fr)}article,.metric{background:white;border:1px solid #e0e4dd;border-radius:15px;overflow:hidden}.metric{padding:14px 19px}.metric b{display:block;font-size:26px;letter-spacing:-1px}.metric:nth-child(3){background:#e3f3c9}.grid{grid-template-columns:29fr 43fr 28fr}article{min-width:0;display:flex;flex-direction:column;height:clamp(510px,65vh,790px)}.pad{padding:17px;border-bottom:1px solid #e6ebe6}.scroll{overflow:auto;flex:1}#queue button{width:100%;border:0;border-bottom:1px solid #edf0eb;text-align:left;border-radius:0;padding:16px}#queue .on{box-shadow:inset 4px 0 #18755b;background:#eaf5ed}.badge{padding:3px 8px;border-radius:7px;background:#f7efd9;color:#805f16;font-size:11px}.Synced,.Active{background:#d8f6e8;color:#205f4d}.Muted,.Closed,.Review{background:#f4e3df;color:#8c4231}#chat{background-color:#eef2ea;background-image:radial-gradient(#d9e2d7 .8px,transparent .8px);background-size:15px 15px;padding:18px}.bubble{max-width:85%;width:fit-content;overflow-wrap:anywhere;border-radius:4px 14px 14px 14px;margin-bottom:15px;background:white;padding:11px 14px;box-shadow:0 1px 2px #1231}.customer{margin-left:auto;background:#d3f6b7;border-radius:14px 4px 14px 14px}.bubble small{display:block;font-size:11px;margin-bottom:3px}#events{padding:18px}.step{border-left:1px solid #d6dfda;padding:0 0 20px 16px;position:relative;overflow-wrap:anywhere}.step:before{content:"";width:9px;height:9px;background:#348362;position:absolute;left:-5px;top:5px;border-radius:50%}.step time{display:block;font:11px monospace;margin-bottom:5px}#hint{padding:10px 15px;background:#fcf8ea;font-size:12px}#notice{color:#993f23}input{flex:1;width:100%}#quick{display:flex;gap:5px;flex-wrap:wrap;padding:8px 12px}#quick button{font-size:12px;padding:6px 9px}form{padding:12px;gap:6px}form select{width:105px}.row{flex-wrap:wrap}dialog{border:0;border-radius:16px;padding:24px;max-width:94%;color:inherit}dialog button{display:block;width:100%;margin-top:9px}dialog::backdrop{background:#102d2866}footer{margin:17px 0}.metric small{display:block}
@media(max-width:900px){.grid{grid-template-columns:1fr 1.6fr}article:last-child{grid-column:1/-1;height:320px}#stats{grid-template-columns:repeat(3,1fr)}}
@media(max-width:620px){.grid{display:block}article{margin-bottom:12px}article:first-child{height:265px}#stats{gap:6px}.metric{padding:10px}.metric b{font-size:21px}header small{display:none}main{padding:16px 3%}h1{font-size:22px}button,select{padding:8px}.pad{padding:12px}}
#lab{margin-top:18px;background:#133f37;color:white;padding:16px 20px;border-radius:14px;display:flex;align-items:center;gap:15px;flex-wrap:wrap}#lab[hidden]{display:none}#lab p{color:#c5dfd6;font-size:13px;margin-top:3px}#lab button{margin-left:auto;background:#caf875;color:#133f37;font-weight:650}#lab button:disabled{cursor:wait}#hint.verified{background:#d9f5de;color:#145c40;font-weight:600}
#insights{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-top:15px;color:#315c50;font-size:13px}#insights a{background:#174f42;color:white;text-decoration:none;border-radius:9px;padding:10px 12px}#settings{width:420px}#settings label{display:block;padding:6px}#settings input{width:auto}fieldset{border:1px solid #e0e4dd;border-radius:12px;margin-top:12px}#insights [hidden]{display:none}#why{font-size:12px;color:#608377}#settings legend{font-weight:600}
</style>
<header><svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="4"><path d="M3 10h19l-6-6M29 22H10l6 6"/></svg><b>Relay</b><small> / &nbsp; Last-mile operations</small><span class="push" id="mode">Demo</span><button id="new">＋ New case</button></header>
<main><section><div><h1>Recovery desk</h1><p class="muted" id="subtitle">Simulated shipments · Try a customer reply below</p></div><button id="connect" class="push">Connect TMS</button></section>
<div id="lab"><div><b>What if the courier system loses its reply?</b><p>Simulate a morning-to-evening correction and a dropped acknowledgement. Follow the retry in Decision trail.</p></div><button id="exercise">▶ Run retry demo</button></div>
<p id="notice" role="status"></p><div id="stats"></div>
<div id="insights"><span id="impact"></span><span id="why"></span><button class="push" id="sort">Prioritize cases</button><button id="configure">Brand rules</button><a id="customer" target="_blank" rel="noopener noreferrer">Open customer chat ↗</a></div>
<dialog id="settings"><h2 id="policyTitle">Brand rules</h2><p class="muted">Changes apply to this brand in this workspace. STOP always applies.</p>
<label>Opening tone <select id="tone"><option value="direct">Direct</option><option value="warm">Warm greeting</option></select></label>
<fieldset id="allowed"><legend>Automated decisions</legend></fieldset>
<fieldset id="languages"><legend>Supported languages</legend></fieldset>
<p id="ruleError" role="status"></p>
<button class="go" id="savePolicy">Save rules</button><button onclick="this.closest('dialog').close()">Cancel</button></dialog>
<div class="grid"><article><div class="pad"><div class="row"><h2>Shipments</h2><select class="push" id="filter"><option value="">All states</option><option>Needs operator</option><option>Waiting</option><option>Active</option><option>Desk</option><option>Review</option><option>Synced</option><option>Closed</option><option>Muted</option></select></div><input id="search" placeholder="Find AWB, brand or reason" style="margin-top:12px" aria-label="Find shipment"></div><div id="queue" class="scroll"></div></article>
<article><div class="pad row"><div id="who"></div><button class="push" id="take">Take over</button><button id="release" hidden>Return to queue</button></div><div id="chat" class="scroll"></div><div id="quick"></div><form id="send"><select id="role" aria-label="Send as"><option value="message">Customer</option><option value="operator">Operator</option></select><input id="msg" required maxlength="750" placeholder="Type a reply…" aria-label="Reply"><button class="go">Send</button></form></article>
<article><div class="pad"><h2>Decision trail</h2><small>Consent and delivery events · IST</small></div><div id="hint"></div><div class="scroll" id="events"></div></article></div>
<footer class="muted">Rescued = accepted corrective writes / shipments. Verified deliveries require a separate TMS DELIVERED status. Median uses chat creation to accepted delivery decision. STOP preserves earlier decisions. &nbsp; <label>Spend ₹ <input id="cost" type="number" min="0" placeholder="Total" style="width:90px"></label> <span id="unit"></span></footer></main>
<dialog id="dlg"><h2>Simulate a failed delivery</h2><div id="options"></div><button onclick="this.closest('dialog').close()">Close</button></dialog>
<script>
const $=id=>document.getElementById(id),esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const session=localStorage.relayId ||= crypto.randomUUID()
let rows=[],id,key='',busy=false,page=1,last='',rescued=0
const reasons=['Unreachable','Address issue','Cash unavailable','Refused','Later delivery']
const title=c=>({CUSTOMER_NOT_REACHABLE:reasons[0],ADDRESS_ISSUE:reasons[1],COD_NOT_READY:reasons[2],CUSTOMER_REFUSED:reasons[3],FUTURE_DELIVERY_REQUESTED:reasons[4]})[c.reason]||c.reason
async function api(path,body={}){
const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({session,live:!!key,key,...body})})
if(r.status===409)throw Error('Case changed or busy. Refresh before replying.')
if(r.status===422)throw Error('Message blocked. Check for prohibited offers.')
if(!r.ok)throw Error(r.status===503?'Write unverified. Review the receipt.':'Request failed ('+r.status+'). Check the connection and try again.')
return r.json()
}
let ranked=false,editing
const actions={reattempt:'Reschedule',address_update:'Correct address',rto:'Return to sender',prepaid:'Switch to prepaid'}
const languages={en:'English',hinglish:'Hinglish',hi:'हिन्दी',ta:'தமிழ்'}
function choices(group,map,selected){
 const box=$(group)
 box.querySelectorAll('label').forEach(x=>x.remove())
 for(const [value,name] of Object.entries(map)){
  const label=document.createElement('label'),input=document.createElement('input')
  input.type='checkbox';input.value=value;input.checked=!selected||selected.includes(value)
  label.append(input,document.createTextNode(' '+name));box.append(label)
 }
}
$('configure').onclick=async()=>{
 const row=rows.find(x=>x.id===id)
 if(!row)return
 editing=row.brand
 try{
 const {policy}=await api('policy',{brand:editing})
 $('policyTitle').textContent=editing+' · Brand rules'
 $('tone').value=policy?.tone||'direct'
 choices('allowed',actions,policy?.actions);choices('languages',languages,policy?.languages)
 $('ruleError').textContent='';$('settings').showModal()
 }catch(e){$('notice').textContent=e.message}
}
$('savePolicy').onclick=async()=>{
 const selected=k=>Array.from($(k).querySelectorAll('input:checked'),i=>i.value)
 const policy={tone:$('tone').value,actions:selected('allowed'),languages:selected('languages')}
 if(!policy.languages.length){$('ruleError').textContent='Choose at least one language.';return}
 try{await api('policy',{brand:editing,policy});$('settings').close();$('notice').textContent='Rules saved for '+editing}
 catch(e){$('ruleError').textContent=e.message}
}
$('sort').onclick=()=>{ranked=!ranked;$('sort').textContent=ranked?'Newest first':'Prioritize cases';render()}
function render(){
const c=rows.find(x=>x.id===id)
const done=rows.filter(x=>x.resolution),dur=done.map(x=>x.resolution.at-x.created).sort((a,b)=>a-b)
rescued=done.filter(x=>['reattempt','address_update','prepaid'].includes(x.resolution.action)).length
$('stats').innerHTML=[['Opened',rows.length],['Needs operator',rows.filter(x=>x.needsOperator).length],['Contacted',rows.filter(x=>x.contacted).length],['Rescued',Math.round(100*rescued/(rows.length||1))+'%'],['Resolved',done.length],['Median time',dur.length?Math.round((dur[Math.floor(dur.length/2)]+dur[Math.floor((dur.length-1)/2)])/2000)+'s':'—']].map(([k,v])=>'<div class="metric"><small>'+k+'</small><b>'+v+'</b></div>').join('')
$('cost').oninput()
$('customer').hidden=!c
if(c)$('customer').href='/chat#'+c.id
$('configure').disabled=!c
$('impact').textContent=rescued+' provisional rescues · ₹'+(150*rescued).toLocaleString('en-IN')+'–'+(200*rescued).toLocaleString('en-IN')+' potential freight if all prevent returns'
$('why').textContent=rows.filter(x=>x.retry).length+' unverified writes · '+done.filter(x=>x.resolution.action==='rto').length+' returns · '+done.filter(x=>x.deliveredAt).length+' verified deliveries'
const shown=rows.filter(x=>(!$('filter').value||x.status===$('filter').value||$('filter').value==='Needs operator'&&x.needsOperator)&&[x.awb,x.brand,title(x)].join(' ').toLowerCase().includes($('search').value.toLowerCase()))
if(ranked)shown.sort((a,b)=>b.priority.score-a.priority.score||a.created-b.created)
$('queue').innerHTML=shown.map(x=>'<button data-id="'+x.id+'" class="'+(id===x.id?'on':'')+'"><div class="row"><b>'+esc(x.brand)+'</b><span class="badge push '+x.status+'">'+x.status+'</span></div>'+esc(title(x))+'<br><small>'+esc(x.awb)+' · '+esc(x.lang)+' · '+esc(x.priority.reason)+'</small></button>').join('')||'<p class="pad">No matching cases</p>'
$('release').hidden=!c?.mine
$('take').disabled=!c||c.retry||(c.assigned&&!c.mine)||!['Waiting','Active','Desk','Review'].includes(c.status)
$('take').textContent=c?.mine?'Resume agent':c?.assigned?'In use':'Take over'
$('role').options[1].disabled=!c?.mine
if(!c?.mine&&$('role').value==='operator'){$('role').value='message';$('msg').value=''}
$('msg').disabled=!c||['Muted','Closed','Synced'].includes(c.status)
if(!c){last='';for(const k of ['who','chat','quick','hint','events'])$(k).innerHTML='';return}
$('who').innerHTML='<h2>'+esc(c.brand)+'</h2><small>'+esc(c.awb)+' · '+esc(c.lang)+'</small>'
const time=at=>new Date(at).toLocaleTimeString('en-GB',{timeZone:'Asia/Kolkata'})
const html=c.events.filter(x=>x.who!=='system').map(x=>'<div class="bubble '+x.who+'"><small>'+esc(x.who)+' · '+time(x.at)+'</small>'+esc(x.text)+'</div>').join('')
if(html!==last){$('chat').innerHTML=last=html;$('chat').scrollTop=999999}
$('events').innerHTML=c.events.map(x=>'<div class="step"><time>'+time(x.at)+'</time>'+esc(x.who==='system'?x.text:x.who+' message')+'</div>').join('')
$('hint').textContent=c.mine?'You control this chat · agent paused':c.assigned?'Another operator controls this chat':c.retry?'Pending verification':c.status==='Synced'?'Accepted · '+c.outcome:c.pending?'Waiting for explicit confirmation':c.status==='Waiting'?'One reminder at 15 min · desk at 60 min':c.status
const proof=!key&&c.events.some(x=>x.text==='Simulation · 1 distinct write key'&&x.who==='system')
$('hint').classList.toggle('verified',proof&&c.status==='Synced')
if(proof&&c.status==='Synced')$('hint').textContent='Simulation passed · 2 attempts · 1 write key · '+(c.resolution?.action||'accepted')
const saturday=new Date(Date.now()+19800000).getUTCDay()===6
const suggestions=c.retry?['Retry write']:c.pending?['Yes','No']:['Waiting','Active'].includes(c.status)?[({'Address issue':'Flat 12, Lake Road, near Metro, PIN 560038','Cash unavailable':'UPI link bhej do','Refused':'திருப்பி அனுப்புங்கள்'})[title(c)]||(saturday?'Day after tomorrow morning':'Tomorrow morning'),saturday?'Parso shaam':'Kal shaam','STOP']:[]
$('quick').innerHTML=suggestions.map(x=>'<button>'+x+'</button>').join('')
}
$('cost').oninput=()=>{$('unit').textContent=rescued&&$('cost').value?'₹'+(Number($('cost').value)/rescued).toFixed(2)+' per provisional rescue':'— per rescue'}
async function run(fn){
if(busy){if(fn)$('notice').textContent='Still syncing. Please retry when ready.';return}
busy=true;$('exercise').disabled=true;if(fn)$('notice').textContent=''
try{if(fn)await fn();rows=await api('list');id=rows.some(x=>x.id===id)?id:rows[0]?.id;render()}catch(e){$('notice').textContent=e.message}finally{busy=false;$('exercise').disabled=false}
}
$('search').oninput=$('filter').onchange=render
$('queue').onclick=e=>{const b=e.target.closest('button');if(b){$('msg').value='';id=b.dataset.id;$('role').value='message';render()}}
const add=async index=>{id=(await api('demo',{index})).id}
$('options').innerHTML=reasons.map((v,i)=>'<button data-i="'+i+'">'+v+'</button>').join('')
$('options').onclick=e=>{if(e.target.tagName==='BUTTON'){$('dlg').close();run(()=>add(e.target.dataset.i))}}
$('new').onclick=()=>key?run(async()=>{page=(await api('import',{page})).next||1}):$('dlg').showModal()
$('exercise').onclick=()=>run(async()=>{
  if(key)return
  $('exercise').textContent='Running simulation…'
  try{
    id=(await api('demo',{index:0,exercise:true})).id
    $('filter').value='';$('search').value='';$('msg').value='';$('role').value='message'
  }finally{$('exercise').textContent='▶ Run retry demo'}
})
$('connect').onclick=()=>{if(busy)return;if(key)return location.reload();key=prompt('Your sandbox tenant API key. Only use a test tenant. Import opens real sandbox conversations.')||'';if(key){$('lab').hidden=true;rows=[];render();$('mode').textContent='Sandbox';$('subtitle').textContent='TMS sandbox · confirmed changes write to this tenant';$('connect').textContent='Exit';$('new').textContent='Poll next page';$('new').click()}}
const act=(action,text)=>run(async()=>{const target=id;await api('action',{action,id:target,text});if(id===target){$('msg').value='';if(action==='take')$('role').value='operator'}})
$('release').onclick=()=>act('release')
$('take').onclick=()=>act(rows.find(x=>x.id===id)?.mine?'resume':'take')
$('quick').onclick=e=>{if(e.target.tagName==='BUTTON')act(e.target.textContent==='Retry write'?'retry':'message',e.target.textContent)}
$('send').onsubmit=e=>{e.preventDefault();act($('role').value,$('msg').value)}
run(async()=>{
 if(!(await api('list')).length){
   const created=await Promise.all([0,1,2,3,4].map(index=>api('demo',{index})))
   id=created[0].id
 }
})
setInterval(()=>{if(!document.hidden)run()},7000)
setInterval(()=>{if(key&&!document.hidden&&!busy)$('new').click()},30000)
// One status read per interval, oldest check first. Never count an
// accepted correction as proof that the courier delivered it.
setInterval(async()=>{
 if(!key||document.hidden||busy)return
 const next=rows.filter(x=>x.resolution&&x.resolution.action!=='rto'&&!x.deliveredAt&&!x.retry&&Date.now()-(x.checkedAt||0)>60000)
   .sort((a,b)=>(a.checkedAt||0)-(b.checkedAt||0))[0]
 if(!next)return
 try{await api('action',{id:next.id,action:'verify'})}
 catch{$('notice').textContent='Delivery check pending. Will retry automatically.'}
},20000)
</script></html>`;
