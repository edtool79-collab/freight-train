import {inspect,history as past} from './terminal/agent.mjs'
import {slot} from './terminal/engine.mjs'
const $=id=>document.getElementById(id),canvas=$('card'),c=canvas.getContext('2d')
const url='https://edtool79-collab.github.io/freight-train/lab.html',money=n=>'$'+n.toFixed(3),pct=n=>(n*100).toFixed(2)+'%',clock=n=>new Date(n).toISOString().slice(11,19)
let he=new URLSearchParams(location.search).get('lang')==='he',live,rows=[],picked,topic='total',busy=false,generation=0,source='',lastSlot=0,loading=false
const t=(a,b)=>he?b:a,set=(id,s)=>$(id).textContent=s,size=()=>$('qty').valueAsNumber,valid=()=>Number.isInteger(size())&&size()>0&&size()<=200
const fresh=()=>live?.status==='review'&&live.windowStart===slot()&&live.expiresAt>Date.now()&&live.shares===size()
let frozen=null,pinned=false,waiting=false
function draw(){
 if(frozen)return
 const ok=fresh(),g=c.createLinearGradient(0,0,1200,720)
 g.addColorStop(0,'#12293a');g.addColorStop(.52,'#08101f');g.addColorStop(1,'#281827');c.fillStyle=g;c.fillRect(0,0,1200,720)
 const text=(s,x,y,n,color='#f6f9ff',align='center')=>{c.font='bold '+n+'px Arial';c.fillStyle=color;c.textAlign=align;c.fillText(s,x,y)}
 for(let x=0;x<1200;x+=24)for(let y=0;y<720;y+=24){c.fillStyle='#aecde51b';c.fillRect(x,y,2,2)}
 text('FREIGHT TRAIN   /   BTC 5M',46,61,29,'#ffcb78','left')
 text(ok?'AS OF '+new Date(live.observedAt).toISOString().slice(0,19).replace('T',' ')+' UTC':t('NO FRESH QUOTE','אין הצעה עדכנית'),1150,61,25,'#d1ddef','right')
 text(ok?t('Break-even · '+live.shares+' shares','נקודת איזון · '+live.shares+' מניות'):t('Market check','בדיקת שוק'),600,139,43)
 for(const [i,k] of ['Up','Down'].entries()){
 const x=i?887:313,y=385,color=i?'#ff799b':'#54f5c7',s=ok?live.sides[k]:null
 const glow=c.createRadialGradient(x,y,20,x,y,235);glow.addColorStop(0,color+'24');glow.addColorStop(1,color+'00');c.fillStyle=glow;c.fillRect(x-250,y-250,500,500)
 const a=Math.PI*.8,b=Math.PI*1.4
 for(let j=0;j<=60;j++){const r=a+b*j/60;c.strokeStyle=j%5?'#596278':'#a5b5c8';c.lineWidth=2;c.beginPath();c.moveTo(x+197*Math.cos(r),y+197*Math.sin(r));c.lineTo(x+(j%5?204:213)*Math.cos(r),y+(j%5?204:213)*Math.sin(r));c.stroke()}
 c.lineCap='round';c.lineWidth=18
 for(const [v,h] of [[1,'#253447'],[s?Math.min(1,s.breakEven):0,color]]){c.beginPath();c.arc(x,y,177,a,a+b*v);c.strokeStyle=h;c.stroke()}
 text(i?'↘ DOWN':'↗ UP',x,342,35,color);text(s?pct(s.breakEven):'—',x,410,65)
 text(s?money(s.total)+' '+t('total','סה״כ'):'—',x,475,34)
 text(s?t('Avg ','ממוצע ')+money(s.avg)+'   ·   '+t('Fees ','עמלות ')+money(s.venueFee+s.builderFee):'',x,559,28,'#cfdaed')
 }
 text(t('Snapshot only · Prices change · No forecast','תמונת מצב בלבד · המחירים משתנים · אין תחזית'),600,629,26,'#b9c9dd')
 text('edtool79-collab.github.io/freight-train/lab.html',600,683,29,'#ffcb78')
 canvas.setAttribute('aria-label',ok?['Up','Down'].map(k=>k+' '+pct(live.sides[k].breakEven)).join(' / '):t('Waiting','בהמתנה'))
}
function answer(){
 const ok=fresh()
 $('freeze').disabled=$('save').disabled=$('share').disabled=!ok&&!frozen
 set('freeze',frozen?t('Resume live','חזרה לשידור'):t('Freeze card','הקפאת כרטיס'))
 const sample=frozen||live
 const sum=sample?.status==='review'?pct(sample.sides.Up.breakEven+sample.sides.Down.breakEven):'—'
 set('sumNote',(frozen?t('Frozen at ','הוקפא בשעה ')+clock(frozen.observedAt)+' UTC · ':'')+t('Up + Down ','עלייה + ירידה ')+sum+t(' · Buying both sides can cost over 100% because of the spread, depth and fees. These are break-even rates, not forecasts.',' · המרווח, עומק הספר והעמלות יכולים להעלות את הסכום מעל 100%. אלה שיעורי איזון, לא תחזית.'))
 set('trace',!valid()?t('Enter 1–200 whole shares.','בחרו 1–200 מניות שלמות.'):busy?t('Requesting btc_compare…','בקשת השוואה…'):ok?source+' · '+clock(live.observedAt)+' UTC · '+t('2 books checked','שני ספרים נבדקו'):t('Waiting for two fresh books. Check size, spread and closing time.','ממתינים לשני ספרים עדכניים. בדקו כמות, מרווח וזמן סגירה.'))
 if(pinned)return
 if(waiting&&ok){waiting=false;pinned=true}
 if(topic==='unknown'){waiting=false;pinned=true}
 if(topic==='unknown')return set('answer',t('Try a question about price, fees, spread, depth, cost or break-even.','אפשר לשאול על מחיר, עמלות, מרווח, עומק, עלות או איזון.'))
 if(!ok)return set('answer',t('Estimates pause when a quote is unavailable or expired.','האומדנים מושהים כאשר הצעה חסרה או פגה.'))
 const lines=['Up','Down'].map(k=>{
 const s=live.sides[k]
 return k+'   '+({fees:money(s.venueFee+s.builderFee),price:money(s.avg),depth:s.depth.askShares3.toFixed(1),spread:money(s.ask-s.bid),even:pct(s.breakEven),total:money(s.total)})[topic]
 })
 set('answer',topics()[topic]+' · '+size()+' '+t('shares','מניות')+'\n'+lines.join('\n')+'\n'+t('As of ','נכון לשעה ')+clock(live.observedAt)+' UTC')
}
const topics=()=>({total:t('Total cost','עלות כוללת'),fees:t('Fees','עמלות'),even:t('Break-even','נקודת איזון'),depth:t('Ask depth · top 3 levels','עומק מכירה · 3 רמות'),spread:t('Spread','מרווח'),price:t('Average price','מחיר ממוצע')})
function question(){
 pinned=false;waiting=true
 document.dispatchEvent(new CustomEvent('ft:question',{detail:topic}))
 answer()
}
function ask(e){
 e.preventDefault()
 const s=$('question').value.toLowerCase().normalize('NFKC').replace(/[‐‑‒–—−]/g,'-')
 topic=Object.entries({even:/break[\s-]*even|איזון|win rate/,fees:/fees?|charges?|commissions?|עמל/,spread:/spread|מרווח/,depth:/depth|liquid|עומק|נזילות/,price:/price|average|מחיר|ממוצע/,total:/cost|total|cheaper|pay|עלות|עולה|זול/}).find(([,r])=>r.test(s))?.[0]||'unknown'
 const n=s.match(/(-?\d+(?:\.\d+)?)\s*(?:shares?|מניות)/)
 if(n&&+n[1]!==size()){$('qty').value=n[1];changeSize();document.dispatchEvent(new Event('ft:size'))}
 question()
}
async function update(manual=false){
 if(document.hidden||!valid()||busy||loading&&!manual)return
 const id=++generation,shares=size()
 loading=true;busy=manual;answer()
 try{
 let d
 if(manual){
 const r=await fetch('https://freight-train-btc.hirepulse-commerce-sandbox.workers.dev/mcp',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'btc_compare',arguments:{shares}}}),signal:AbortSignal.timeout(7500)})
 d=(await r.json()).result?.structuredContent
 }else d=await inspect({shares})
 if(id===generation){live=d;source=manual?'MCP · btc_compare':'BTC 5m'}
 }catch{if(id===generation)live=null}
 finally{if(id===generation){loading=busy=false;draw();answer()}}
}
function changeSize(){frozen=null;generation++;loading=busy=false;live=null;draw();answer();replay();update()}
const payoff=document.createElement('div')
payoff.id='payoff'
$('payout').before(payoff)
function replay(){
 payoff.replaceChildren()
 const r=rows.find(x=>x.start===picked),p=+$('price').value
 set('cents',p+'¢')
 if(!valid()||!r||!['Up','Down'].includes(r.outcome))return set('payout',t('Select a resolved window and a valid size.','בחרו חלון שהוכרע וכמות תקינה.'))
 const cost=size()*p/100,net=(r.outcome===$('side').value?size():0)-cost
 for(const win of [false,true]){
  const label=document.createElement('div'),bar=document.createElement('i')
  label.textContent=(win?t('If correct +','בפגיעה +'):t('If wrong −','בהחמצה −'))+money(win?size()-cost:cost)
  bar.style.width=(win?100-p:p)+'%'
  label.append(bar);payoff.append(label)
 }
 set('payout',new Date(r.start*1000).toISOString().slice(0,16).replace('T',' ')+' UTC · '+t('Outcome ','תוצאה ')+r.outcome+' · '+t('Cost ','עלות ')+money(cost)+' · '+t('Simulated net ','נטו מדומה ')+(net<0?'−':'+')+money(Math.abs(net)))
}
function windows(){
 $('windows').replaceChildren(...rows.map(r=>{
 const b=document.createElement('button');b.disabled=!['Up','Down'].includes(r.outcome)
 b.textContent=clock(r.start*1000).slice(0,5)+'\n'+(b.disabled?'…':r.outcome==='Up'?'↗ Up':'↘ Down')
 b.style.color=b.disabled?'#95a2bb':r.outcome==='Up'?'#54f5c7':'#ff799b'
 b.setAttribute('aria-pressed',String(picked===r.start));b.onclick=()=>{picked=r.start;windows()};return b
 }));replay()
}
async function loadPast(){
 if(document.hidden)return
 const anchor=slot()
 try{const d=await past(6);if(anchor!==slot())return;rows=d.rows;lastSlot=anchor
 if(!rows.some(r=>r.start===picked))picked=rows.find(r=>['Up','Down'].includes(r.outcome))?.start
 windows()}catch{}
}
function freeze(){
 if(!frozen&&!fresh())return
 frozen=frozen?null:live
 draw();answer()
}
$('freeze').onclick=freeze
async function share(save){
 if(!frozen&&!fresh())return
 if(!frozen)freeze()
 const stamp=frozen.observedAt
 const file=new File([await new Promise(resolve=>canvas.toBlob(resolve))],'freight-train-'+stamp+'.png',{type:'image/png'})
 if(!save&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:'Freight Train BTC 5m',text:url});return}catch(e){if(e.name==='AbortError')return}}
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click();document.dispatchEvent(new Event('ft:lab_card'));setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function timer(){
 const end=slot()+300,n=Math.max(0,end-Math.floor(Date.now()/1000))
 set('countdown',t('Window closes ','סגירת החלון ')+clock(end*1000)+' UTC  ·  '+Math.floor(n/60)+':'+String(n%60).padStart(2,'0')+t(' remaining',' נותרו'))
}
setInterval(timer,1000)
function language(){
 timer()
 document.documentElement.lang=he?'he':'en';document.documentElement.dir=he?'rtl':'ltr'
 const labels={lang:['עברית','English'],connect:['Connect MCP ↗','חיבור סוכן ↗'],tag:['01 / BTC 5M · POLYMARKET','01 / ביטקוין · פולימרקט'],title:['Live Agent Lab','מעבדת סוכנים'],qtyLabel:['Shares · live + replay','מניות · חי ושחזור'],run:['Run agent','הפעלת סוכן'],save:['Save PNG','שמירת תמונה'],share:['Share card','שיתוף כרטיס'],note:['Estimates include platform fees and the current Builder rate. Run agent sends only share size to MCP. Sharing exports a timestamped snapshot including size.','האומדן כולל עמלת פלטפורמה ותעריף Builder. ההפעלה שולחת ל־MCP רק כמות. הכרטיס כולל שעה וכמות.'],askTag:['02 / ASK THE BOT','02 / שאלו את הבוט'],askTitle:['What would you pay?','כמה זה יעלה?'],privacy:['Local keyword matching. Submit again for a new snapshot. No price predictions.','זיהוי מילות מפתח מקומי. שלחו שוב לקבלת נתונים חדשים. אין תחזיות מחיר.'],replayTag:['03 / STRATEGY REPLAY','03 / שחזור תרחיש'],replayTitle:['Replay a closed window','בחרו חלון שהסתיים'],hint:['Last six windows · UTC. Choose a side and a hypothetical price including fees. Actual outcome, simulated entry. No historical fill is assumed.','ששת החלונות האחרונים לפי UTC. בחרו צד ומחיר מדומה כולל עמלות. התוצאה אמיתית, מחיר הביצוע לא שוחזר.'],priceLabel:['All-in entry','מחיר כולל'],terminal:['Open terminal ↗','פתיחת המסוף ↗'],tools:['Agent setup ↗','חיבור סוכנים ↗']}
 for(const [id,pair] of Object.entries(labels))set(id,t(...pair))
 $('question').placeholder=t('Fees for 20 shares?','עמלות עבור 20 מניות?')
 $('question').ariaLabel=$('question').placeholder;$('send').ariaLabel=t('Ask','שאלו');$('side').ariaLabel=t('Side','צד')
 $('chips').replaceChildren(...Object.entries(topics()).map(([k,v])=>{const b=document.createElement('button');b.textContent=v;b.onclick=()=>{topic=k;question()};return b}))
 draw();answer();windows()
}
$('lang').onclick=()=>{he=!he;language()};$('ask').onsubmit=ask;$('qty').oninput=changeSize;$('price').oninput=$('side').onchange=replay
$('share').onclick=()=>share(false);$('save').onclick=()=>share(true);$('run').onclick=()=>{frozen=null;pinned=false;waiting=false;update(true)}
language();update();loadPast()
setInterval(()=>{if(!document.hidden)update()},1800)
setInterval(()=>{if(!frozen&&!fresh()&&!$('save').disabled){draw();answer()}},300)
setInterval(()=>{if(slot()!==lastSlot||rows.some(r=>!['Up','Down'].includes(r.outcome)))loadPast()},30000)
