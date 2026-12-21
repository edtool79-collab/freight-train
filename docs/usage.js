const endpoint='https://freight-train-btc.hirepulse-commerce-sandbox.workers.dev/events'
const pref='ft.usage.v1'
const read=k=>{try{return localStorage.getItem(k)}catch{return null}}
let enabled=read(pref)==='yes'
function track(event){
 if(!enabled||navigator.globalPrivacyControl===true||navigator.doNotTrack==='1')return
 fetch(endpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({event,consent:true})}).catch(()=>{})
}
function visit(){
 if(!enabled)return
 if(location.pathname.includes('/terminal/'))return track('terminal')
 if(location.pathname.endsWith('agents.html')||location.pathname.endsWith('lab.html')){
  track(location.pathname.endsWith('lab.html')?'visit':'guide')
  const src=new URLSearchParams(location.search).get('src')
  if(['x','reddit','discord','gateway','github'].includes(src))track('source_'+src)
  return
 }
 track('visit')
 if(location.hash.startsWith('#review='))track('agent_review')
 const today=new Date().toISOString().slice(0,10)
 const previous=read(pref+'.day')
 if(previous&&previous!==today)track('return')
 try{localStorage.setItem(pref+'.day',today)}catch{}
}
const label=document.createElement('label'),box=document.createElement('input'),copy=document.createElement('span')
label.style.cssText='display:flex;max-width:920px;margin:16px auto;padding:12px;gap:10px;font:13px/1.5 system-ui;color:#adbacd;align-items:center;text-align:start'
box.type='checkbox';box.checked=enabled;box.style.cssText='width:17px;height:17px;flex:none'
const language=()=>copy.textContent=document.documentElement.lang==='he'?'שיתוף אירועי שימוש דרך Cloudflare ו־PostHog, כולל חזרה ביום אחר ופעולות במסוף. ללא כתובת ארנק, סכומים או מזהה קבוע. ניתן לכבות בכל עת.':'Share usage events via Cloudflare and PostHog, including return visits and terminal actions. No wallet address, amounts or persistent ID. Turn off anytime.'
language()
new MutationObserver(language).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
label.append(box,copy)
if(navigator.globalPrivacyControl!==true&&navigator.doNotTrack!=='1')document.body.append(label)
box.onchange=()=>{
 enabled=box.checked
 try{localStorage.setItem(pref,enabled?'yes':'no');if(!enabled)localStorage.removeItem(pref+'.day')}catch{}
 if(enabled)visit()
}
document.addEventListener('click',e=>{if(e.target.closest('#worlds .world'))track('review')})
for(const event of ['paper_fill','wallet_view'])document.addEventListener('ft:'+event,()=>track(event))
visit()
document.addEventListener('click',e=>{if(e.target.closest('#dualConfig'))track('config_click')})

for(const event of ['lab_ai','lab_card'])document.addEventListener('ft:'+event,()=>track(event))
document.getElementById('run')?.addEventListener('click',()=>track('lab_run'))
document.getElementById('windows')?.addEventListener('click',e=>{if(e.target.closest('button'))track('lab_replay')})

const fill=location.hostname==='filltrace.citedcart.com'
const url=fill?'/api/metrics':'https://freight-train-btc.hirepulse-commerce-sandbox.workers.dev/metrics'
const page=location.pathname.replace(/^\/freight-train\//,'/').split('/')[1].replace(/\.html$/,'')||'home'
const raw=new URLSearchParams(location.search).get('src')?.toLowerCase()
const src=['x','reddit','github','discord','gateway','community','agent','share'].includes(raw)?raw:'direct'
let viewed=false
function metric(event,category='-'){
 if(!enabled||navigator.globalPrivacyControl===true||navigator.doNotTrack==='1')return
 if(event==='pageview'){if(viewed)return;viewed=true}
 fetch(url,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({event,category,page,src,consent:true})}).catch(()=>{})
}
box.addEventListener('change',()=>metric('pageview'))
metric('pageview')
document.addEventListener('click',e=>{
 const a=e.target.closest('a,button')
 if(!a)return
 if(a.id==='run')metric('run_agent_click')
 if(a.id==='dualConfig'||a.pathname?.endsWith('/mcp-servers.json'))metric('mcp_config_download')
 if(a.closest('#windows'))metric('replay_run')
 if(a.matches('#pmReferral,#market,#outside,#tradeExternal,[data-partner]')&&!e.defaultPrevented){
  const he=document.documentElement.lang==='he'
  if(!confirm(he?'קישור שותפים. ייתכן שנקבל עמלה אם תירשמו. איננו קשורים לפולימרקט. אין כאן ייעוץ מסחר. לבגירים זכאים בלבד, לא במדינות חסומות. להמשיך?':'Referral link. We may earn a commission if you sign up. Not affiliated with Polymarket. Not trading advice. Eligible adults only. Unavailable in restricted countries. Continue?')){e.preventDefault();return}
  if(!fill)track('referral_click')
  metric('referral_click')
 }
})
document.addEventListener('change',e=>{
 if(['qty','size'].includes(e.target.id)&&e.target.validity.valid)metric('shares_changed')
 if(['price','side'].includes(e.target.id)&&document.getElementById('windows'))metric('replay_run')
})
document.addEventListener('ft:question',e=>metric('ask_bot_question',e.detail))
document.addEventListener('ft:lab_card',()=>metric('share_card_download'))

document.addEventListener('ft:size',()=>metric('shares_changed'))

if(src!=='direct'){
 for(const link of document.querySelectorAll('a[href]')){
  const u=new URL(link.href)
  if(u.origin===location.origin&&u.pathname.startsWith('/freight-train/')&&(/\/$|\.html$/.test(u.pathname))&&!u.searchParams.has('src')&&!link.getAttribute('href').startsWith('#')){
   u.searchParams.set('src',src);link.href=u.href
  }
 }
}
