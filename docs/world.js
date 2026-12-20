import {market} from './terminal/market.mjs'
import {quote,cfg,slot} from './terminal/engine.mjs'
import {builderCode} from './terminal/routing.mjs'
import {feeStatus,preview} from './terminal/builder.mjs'
const $=id=>document.getElementById(id),names=['Up','Down'],tr=(a,b)=>he?b:a
let he=navigator.language.startsWith('he'),snap=null,rate=null,until=0,windowId=slot(),chosen=null,paused=matchMedia('(prefers-reduced-motion: reduce)').matches
const put=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v}
const usd=x=>'$'+x.toFixed(4),cents=x=>+(100*x).toFixed(3)+'¢',utc=s=>new Date(s*1000).toISOString().slice(11,16)
function pair(k,v){const row=document.createElement('div'),a=document.createElement('span'),b=document.createElement('bdi');row.className='row';a.textContent=k;b.textContent=v;row.append(a,b);return row}
for(const [i,k] of names.entries()){
 const button=document.createElement('button'),f=k.toLowerCase()
 button.className='world'
 button.innerHTML='<video muted playsinline loop preload="metadata" aria-hidden="true" poster="'+f+'.jpg" src="'+f+'.mp4"></video><div class="copy"><div class="row"><strong class="name"></strong><b class="price" dir="ltr"></b></div><div class="desc"></div><div class="values"></div><div class="enter"></div></div>'
 button.id=k;button.onclick=()=>review(i);$('worlds').append(button)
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
 $('outside').href='https://polymarket.com/event/btc-updown-5m-'+start
 put('outside',tr('View event on Polymarket ↗','צפייה בשוק בפולימרקט ↗'))
 put('handoff',tr('External trades do not use this Builder code. No selection is sent.','מסחר באתר החיצוני אינו משויך לקוד הזה. הבחירה לא תישלח.'))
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
lang();setInterval(render,1000)
poll(async()=>{snap=await market();render()},1150)
poll(async()=>{rate=(await feeStatus(builderCode)).taker;until=Date.now()+60000;render()},25000)
