import {market,updateSpot,chart} from './terminal/market.mjs'
import {history as outcomes,metrics} from './terminal/agent.mjs'
import {quote,cfg,slot} from './terminal/engine.mjs'
import {builderCode} from './terminal/routing.mjs'
import {feeStatus,preview} from './terminal/builder.mjs'
const $=id=>document.getElementById(id),names=['Up','Down'],tr=(a,b)=>he?b:a
let he=new URLSearchParams(location.search).get('lang')==='he',snap=null,rate=null,until=0,windowId=slot(),chosen=null,paused=matchMedia('(prefers-reduced-motion: reduce)').matches
const put=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v}
const usd=x=>'$'+x.toFixed(4),cents=x=>+(100*x).toFixed(3)+'¢',utc=s=>new Date(s*1000).toISOString().slice(11,16)
function pair(k,v){const row=document.createElement('div'),a=document.createElement('span'),b=document.createElement('bdi');row.className='row';a.textContent=k;b.textContent=v;row.append(a,b);return row}
for(const [i,k] of names.entries()){
 const button=document.createElement('button'),f=k.toLowerCase()
 button.className='world'
 button.innerHTML='<video muted playsinline loop preload="metadata" aria-hidden="true" poster="'+f+'.jpg" src="'+f+'.mp4"></video><div class="copy"><div class="row"><strong class="name"></strong><b class="price" dir="ltr"></b></div><div class="desc"></div><div class="values"></div><div class="enter"></div></div>'
 button.id=k;button.onclick=()=>review(i);$('worlds').append(button)
 const meter=document.createElement('div');meter.className='meter';meter.innerHTML='<div></div><small></small>';button.querySelector('.enter').before(meter)
}
function motion(){
 document.querySelectorAll('video').forEach(v=>{v.muted=true;if(paused||document.hidden)v.pause();else v.play().catch(()=>{})})
 put('motion',paused?'▷':'Ⅱ');$('motion').ariaLabel=paused?tr('Play','הפעלה'):tr('Pause','השהיה')
}
function lang(){
 document.documentElement.dir=he?'rtl':'ltr';document.documentElement.lang=he?'he':'en'
 document.querySelectorAll('[data-en]').forEach(el=>el.textContent=he?el.dataset.he:el.dataset.en)
 put('lang',he?'English':'עברית');motion();render()
}
function calc(i){
 const n=Date.now(),k=names[i],qty=$('size').valueAsNumber
 if(!snap||snap.start!==slot(n)||!snap.active||rate===null||n>=until)return null
 const q=quote(snap,k,qty,{cash:100,room:100},n)
 if(q.errs.length)return null
 const fee=q.value*rate/10000,total=q.value+q.fee+fee
 if(total>100)return null
 return {...q,total,feeBuilder:fee,be:total/qty,k,rate,asset:snap.ids[k],start:snap.start}
}
function render(){
 const n=Date.now(),start=slot(n)
 if(start!==windowId){windowId=start;chosen=null;snap=null;$('review').close();$('custom').checked=false;$('prob').value=50}
 const rem=start+300-Math.floor(n/1000)
 put('time',Math.floor(rem/60)+':'+String(rem%60).padStart(2,'0'))
 put('window',utc(start)+'–'+utc(start+300)+' UTC')
 put('target',snap?.target&&snap.source==='event'?tr('Opening reference · ','מחיר פתיחה · ')+usd(snap.target):tr('5 minutes · Chainlink 60s average · Tie goes to Up','5 דקות · ממוצע Chainlink ל־60 שניות · שוויון נחשב לעלייה'))
 const items=[calc(0),calc(1)],custom=$('custom').checked,prob=Number($('prob').value)/100
 $('prob').disabled=!custom;put('percent',custom?$('prob').value+'%':'')
 const edge=items.map((q,i)=>q?((i?1-prob:prob)-q.be)*q.qty:null)
 names.forEach((k,i)=>{
 const card=$(k),q=items[i],book=snap?.books[k]
 const ask=book&&n-book.time<=cfg.maxAge&&book.time<=n+1000?book.asks[0]?.[0]:null
 const flow=ask&&book.bids.length?metrics(book):null,meter=card.querySelector('.meter')
 meter.hidden=!flow
 if(flow){
 meter.firstChild.style.setProperty('--ratio',flow.bidFraction*100+'%')
 meter.lastChild.textContent=tr('Bids · top 3 levels ','ביקוש · 3 שכבות ')+Math.round(flow.bidFraction*100)+'%'
 meter.title=tr('Resting shares, bids vs asks. No trade flow or forecast.','יחס כמויות קנייה ומכירה בספר בלבד. אין כאן תחזית או עסקאות שבוצעו.')
 }
 card.querySelector('.name').textContent=i?tr('Below','מתחת'):tr('Above','מעל')
 card.querySelector('.price').textContent=ask?cents(ask):'—'
 card.querySelector('.desc').textContent=i?tr('Down · Below opening','ירידה · מתחת לפתיחה'):tr('Up · At or above opening','עלייה · בפתיחה או מעליה')
 card.querySelector('.values').replaceChildren(pair(tr('Total cost','עלות כוללת'),q?usd(q.total):'—'),pair(tr('Break-even','איזון'),q?(100*q.be).toFixed(2)+'%':'—'),pair(tr('If correct','אם צדקת'),q?usd(q.qty-q.total):'—'),pair(tr('If wrong','אם טעית'),q?'−'+usd(q.total):'—'),...(custom?[pair(tr('Scenario EV','ערך בתרחיש'),q?usd(edge[i]):'—')]:[]))
 if(!q){
 const reason=!snap||!book||n-book.time>cfg.maxAge?tr('Waiting for a fresh book','ממתינים לספר מעודכן'):rem<=cfg.cutoff?tr('This window is closing','החלון עומד להיסגר'):!ask?tr('No sell offers','אין הצעות מכירה'):!book.bids.length?tr('No bids · one-sided market','אין ביקוש · ספר חד־צדדי'):rate===null||n>=until?tr('Checking Builder rate','בודקים עמלת Builder'):tr('Preview paused · check size or spread','התצוגה מושהית · בדקו כמות ומרווח')
 card.querySelector('.values').replaceChildren(pair(tr('Best ask size','כמות בהיצע'),ask?String(book.asks[0][1]):'—'),pair(tr('Minimum shares','מינימום מניות'),book?.min??'—'),pair(reason,''))
 }
 card.querySelector('.enter').textContent=q?tr('Review '+k+' →',i?'בדיקת ירידה':'בדיקת עלייה'):tr('Inspect market','פרטי השוק')
 })
 let verdict=tr('Set your probability to compare value after fees.','הזינו הערכת סיכוי כדי להשוות כדאיות אחרי עמלות.')
 if(!items.every(Boolean))verdict=rem<=cfg.cutoff?tr('Window closing · Preview paused','החלון נסגר · התצוגה המקדימה מושהית'):!$('size').checkValidity()||$('size').valueAsNumber<5?tr('Choose 5–200 shares','בחרו 5–200 מניות'):!snap?tr('Connecting to live books…','מתחברים לספרי הפקודות…'):tr('Comparison paused · Check depth, spread, size and fresh prices.','ההשוואה מושהית · בדקו עומק, מרווח, כמות ועדכניות.')
 else if(custom)verdict=Math.max(...edge)<=0?tr('Neither side clears break-even at your estimate.','לפי ההערכה שלך שני הצדדים אינם עוברים את נקודת האיזון.'):tr('Higher expected value at your estimate · ','ערך צפוי גבוה יותר לפי הערכתך · ')+(edge[0]>edge[1]?tr('Up','עלייה'):tr('Down','ירידה'))
 put('decision',verdict)
 plot(n)
 put('fees',n<until?'Builder · Taker '+rate/100+'%':tr('Builder rate unavailable','תעריף Builder אינו זמין'))
 if(chosen&&(n-chosen.time>cfg.maxAge||n>until)){chosen=null;put('notice',tr('Snapshot expired. The terminal will fetch a new quote.','תוקף המחירים פג. המסוף יחשב הצעה חדשה.'))}
}
async function review(i){
 const q=calc(i),k=names[i],start=slot()
 chosen=q;put('heading',tr('Review '+k,i?'בדיקת ירידה':'בדיקת עלייה')+' · '+utc(start)+' UTC')
 $('lines').replaceChildren(...(q?[pair(tr('Shares','מניות'),q.qty),pair(tr('Average fill','מחיר ממוצע'),cents(q.avg)),pair(tr('Platform','פלטפורמה'),usd(q.fee)),pair('Builder '+q.rate/100+'%',usd(q.feeBuilder)),pair(tr('Total at risk','סכום בסיכון'),usd(q.total)),pair(tr('Attribution','קוד שיוך'),builderCode.slice(0,9)+'…'+builderCode.slice(-5))]:[]))
 put('notice',q?tr('Checking eligibility and current fees…','בודקים מיקום ועמלות…'):tr('No executable quote. Check the order book.','אין הצעת מחיר זמינה. בדקו את ספר הפקודות.'))
 $('inside').hidden=false;$('inside').href='./terminal/#'+start+'-'+k+'-'+(q?.qty||10)
 put('inside',tr('Open paper ticket','פתיחת הדמיה במסוף'))
 $('outside').href='https://polymarket.com/event/btc-updown-5m-'+slot(Date.now())+'?r=Edeb'
 put('outside',tr('Trade on Polymarket ↗','למסחר בפולימרקט ↗'))
 put('handoff',tr('Referral link · We may earn rewards. Choose your side and confirm on Polymarket. No Builder fee here.','קישור שותפים שעשוי לזכות אותנו בתגמול. בחרו צד ואשרו בפולימרקט. ללא עמלת Builder כאן.'))
 $('review').showModal()
 if(!q)return
 try{
 const draft=await preview({positionID:q.asset,price:q.fills.at(-1)[0],size:q.qty,builderCode,approvedBps:q.rate})
 if(chosen===q&&draft.order.builderCode===builderCode)put('notice',tr('Builder code included in preview. Live execution disabled.','קוד Builder נכלל בתצוגה המקדימה. ביצוע אמיתי כבוי.'))
 }catch{if(chosen===q)put('notice',tr('Location, size or fee check unavailable or restricted. No submission.','בדיקת המיקום, הכמות או העמלה לא אושרה. אין שליחה.'))}
}
$('close').onclick=()=>$('review').close();$('review').onclose=()=>chosen=null
$('motion').onclick=()=>{paused=!paused;motion()};$('lang').onclick=()=>{he=!he;lang()}
for(const k of ['prob','custom','size'])$(k).oninput=render
async function poll(fn,delay){try{if(!document.hidden)await fn()}catch{}setTimeout(()=>poll(fn,delay),delay)}
document.addEventListener('visibilitychange',()=>{motion();render()})
let past=[],lastFetch=0
function plot(n){
 const {candles,spot}=chart(),cv=$('path'),w=cv.clientWidth,h=78,c=cv.getContext('2d')
 const tick=spot&&n-spot.time<10000&&n>=spot.time-1500?spot.value:null,target=snap?.source==='event'?snap.target:null
 put('spot',tick?'$'+tick.toFixed(2):'—')
 put('delta',tick&&target?(tick>=target?'+':'')+(tick-target).toFixed(2)+' USD':tr('Waiting for reference','ממתינים לייחוס'))
 cv.width=w*2;cv.height=h*2;c.scale(2,2)
 const points=candles.filter(a=>a[0]>=n/1000-900&&a[0]<=n/1000).map(a=>[a[0],a[4]])
 if(points.length>1&&tick){
 const numbers=points.map(a=>a[1]);if(target)numbers.push(target)
 const min=Math.min(...numbers)-1,max=Math.max(...numbers)+1,y=v=>h-6-(h-12)*(v-min)/(max-min)
 const x=ts=>(ts-(n/1000-900))*w/900
 const open=x(slot(n));c.fillStyle='#ffffff08';c.fillRect(open,0,w-open,h)
 if(target){c.strokeStyle='#ffbf69';c.setLineDash([5,4]);c.beginPath();c.moveTo(0,y(target));c.lineTo(w,y(target));c.stroke();c.setLineDash([])}
 c.lineWidth=2
 for(let i=1;i<points.length;i++){
 const [a,b]=points[i-1],[u,v]=points[i]
 if(u-a>65)continue
 c.strokeStyle=!target?'#99caff':v>=target?'#5ff6cb':'#ff7796'
 c.beginPath();c.moveTo(x(a),y(b));c.lineTo(x(u),y(v));c.stroke()
 }
 }
 if(!document.hidden&&n-lastFetch>30000){
 lastFetch=n;outcomes(6).then(rows=>{past=rows.rows}).catch(()=>{})
 }
 $('last').replaceChildren(...past.filter(r=>r.start<slot(n)&&r.start>=slot(n)-1800).map(r=>{
 const a=document.createElement('a');a.href='https://polymarket.com/event/btc-updown-5m-'+r.start;a.target='_blank';a.rel='noreferrer'
 const up=r.outcome==='Up',down=r.outcome==='Down'
 a.className=up?'pos':down?'neg':''
 a.textContent=utc(r.start)+' '+(up?'↗':down?'↘':'…');a.title=r.outcome;return a
 }))
}
const handoff=/^#review=(\d{10})-(Up|Down)-(\d{1,3})-(\d{13})$/.exec(location.hash)
function route(){
 if(!handoff)return
 const valid=+handoff[1]===slot()&&+handoff[3]>0&&+handoff[3]<=200
 $('referral').hidden=false
 if(!valid){put('referral',tr('Previous window closed. Choose again.','החלון הקודם נסגר. בחרו מחדש.'));return}
 const side=handoff[2]
 if(!$('referral').dataset.loaded){$('size').value=+handoff[3];$('referral').dataset.loaded='1'}
 $(side).classList.add('highlight')
 put('referral',tr('Agent review · ','בדיקת הצעת סוכן · ')+side+' × '+handoff[3]+(Date.now()>+handoff[4]?tr(' · Original quote expired. Check fresh prices below.',' · המחיר המקורי פג. בדקו את המחיר העדכני למטה.'):tr(' · Prices refresh here.',' · המחירים מתעדכנים כאן.')))
}
lang();route();setInterval(()=>{render();route();if(handoff&&+handoff[1]!==slot())$(handoff[2]).classList.remove('highlight')},1000)
poll(updateSpot,2200)
poll(async()=>{snap=await market();render()},1150)
poll(async()=>{rate=(await feeStatus(builderCode)).taker;until=Date.now()+60000;render()},25000)

function currentReferral(){
 $('pmReferral').href='https://polymarket.com/event/btc-updown-5m-'+slot(Date.now())+'?r=Edeb'
}
currentReferral();setInterval(currentReferral,1000)
$('outside').rel='sponsored noopener noreferrer'
$('outside').onclick=e=>{if(windowId!==slot(Date.now())||!$('outside').href.includes('-'+slot(Date.now())+'?')){e.preventDefault();$('outside').closest('dialog')?.close()}}
