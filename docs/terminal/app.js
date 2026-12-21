import {state,action,readiness} from './browser.mjs'
import {words} from './lang.js'
import {liquidityMap} from './liquidity.mjs'
const prefs={getItem(k){try{return window.localStorage.getItem(k)}catch{return null}},setItem(k,v){try{window.localStorage.setItem(k,v)}catch{}}}
import {cfg,quote,slot,funds,compare,byBudget} from './engine.mjs'
const $=s=>document.getElementById(s),all=s=>[...document.querySelectorAll(s)]
let lang=new URLSearchParams(location.search).get('lang')==='he'?1:0,side='Up',period=30,tab='desk',data={rows:[]},sync=0,stamp=0,draft=null,inflight=false,mouse=null,lookup=null,lastRows='',message='',lastWindow=null
const t=k=>words[k]?.[lang]||words.invalid[lang],now=()=>sync+performance.now()-stamp
const fmt=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—'
const money=v=>Number.isFinite(v)?(v<0?'−':'')+'$'+fmt(Math.abs(v),Math.abs(v)<1&&v!==0?4:2):'—'
const cents=v=>Number.isFinite(v)?Number((100*v).toFixed(3))+'¢':'—'
const time=(ms,sec=false)=>new Date(ms).toISOString().slice(11,sec?19:16)
const text=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s}
const node=(kind,content,cls='')=>{const e=document.createElement(kind);e.textContent=content;e.className=cls;return e}
const show=(id,status)=>$(id).hidden=!status
function line(name,value,cls=''){const e=node('div','','line '+cls);e.append(node('span',name),node('b',value));return e}
function stats(q){
 return [line(t('avg'),cents(q.avg)),line(t('notional'),money(q.value)),line(t('impact'),money(q.impact)),line(t('platform'),money(q.fee)),line(t('builder'),money(q.builder)),line(t('risk'),money(q.total)),line(t('breakeven'),Number.isFinite(q.breakeven)?fmt(100*q.breakeven,3)+'%':'—'),line(t('total'),money(q.total),'total')]
}
function setLanguage(){
 document.documentElement.lang=lang?'he':'en';document.documentElement.dir=lang?'rtl':'ltr'
 prefs.setItem('lang',lang?'he':'en')
 text('language',lang?'English':'עברית')
 for(const e of all('[data-t]'))e.textContent=t(e.dataset.t)
 $('address').ariaLabel=t('input')
 lastRows='';render();draw();walletView();lab()
}
let report
function lab(){
 const root=$('report')
 if(!report){text('report',t('missing'));return}
 const r=report.runs.find(x=>x.rule===$('rule').value&&x.mode===$('mode').value)[$('slice').value]
 const grid=node('div','','metrics')
 for(const [k,v] of [['windows',r.windows],['trades',r.n],['winPct',fmt(r.winPct)+'%'],['breakeven',fmt(r.breakEven)+'%'],['gross',money(r.gross)],['platform',money(r.fees)],['builder',money(r.builder)],['net',money(r.net)],['drawdown',money(r.drawdown)],['elapsed',r.avgMs+' ms']]){
 const e=node('div','');e.append(node('small',t(k)),node('strong',v,k==='net'?r.net<0?'red':'green':''));grid.append(e)
 }
 let sum=0
 const days=r.daily.map(([day,n])=>[day,sum+=n])
 const max=Math.max(1,...days.map(d=>Math.abs(d[1])))
 const bars=node('div','','bars');bars.dir='ltr'
 for(const [d,n] of days){
 const row=node('div',''),bar=node('div',''),mark=node('i','')
 mark.style.width=50*Math.abs(n)/max+'%';mark.style[n<0?'right':'left']='50%';mark.style.background=n<0?'var(--down)':'var(--up)'
 bar.append(mark);row.append(node('span',d),bar,node('b',money(n)));bars.append(row)
 }
 root.replaceChildren(grid,node('h3',t('cumulative')),bars)
}
for(const k of ['rule','mode','slice'])$(k).onchange=lab
fetch('./report.json').then(r=>r.json()).then(r=>{report=r;lab()}).catch(()=>{})
function switchTab(name){
 tab=name;for(const e of all('[data-tab]')){const on=e.dataset.tab===name;e.classList.toggle('on',on);show(e.dataset.tab,on)}
 if(name==='desk')requestAnimationFrame(draw)
 if(name!=='wallet'){$('address').value='';lookup=null;walletView()}
}
function snapshot(){
 return sync&&data.snapshot?.start===slot(now())&&performance.now()-stamp<cfg.maxAge?data.snapshot:null
}
function ticket(){
 return quote({...snapshot(),paused:data.paused},side,$('qty').valueAsNumber,funds(data.rows,now()),now())
}
let ai=false,analysis=null,fetching=false,retry=0,failed=false
function radar(){
 const n=now(),s=snapshot(),manual=$('manual').checked,p=manual?Number($('prob').value)/100:null
 const keys=['Up','Down'],qs=keys.map(k=>quote({...s,paused:data.paused},k,$('qty').valueAsNumber,funds(data.rows,n),n))
 const {winner,reason,scores}=compare(...qs,p)
 $('prob').disabled=!manual
 text('probability',manual?$('prob').value+'%':'')
 text('signal',t(reason)+(winner?' · '+t(winner):''))
 $('signal').style.color=winner?(manual?'var(--up)':'#94c6ff'):'var(--hot)'
 text('why',reason==='blocked'?[...new Set(qs.flatMap(q=>q.errs))].map(t).join(' · '):t(manual?'scenarioRule':'compareRule'))
 text('updated',s?time(Math.min(...keys.map(k=>s.books[k].time)),true)+' UTC':'—')
 keys.forEach((k,i)=>{
 const el=$('rank'+k),q=qs[i],v=scores[i]
 el.className=winner===k?manual?'positive':'cheaper':manual&&v<=0?'negative':''
 el.setAttribute('aria-pressed',side===k)
 el.style.setProperty('--bar',Math.min(100,Math.abs(v||0)*(manual?100:2000))+'%')
 const price=node('b',cents(q.avg)),score=node('b',(manual&&v>0?'+':'')+cents(v))
 price.dir=score.dir='ltr'
 el.replaceChildren(node('strong',(k==='Up'?'↗ ':'↘ ')+t(k)),price,node('span',t(manual?'edgeLabel':'friction')),score,node('span',t('breakeven')),node('span',scores.length?fmt(q.breakeven*100,2)+'%':'—'))
 })
 const l=lang?'he':'en',eligible=s&&!data.paused&&s.active&&s.start+300-n/1000>cfg.cutoff&&keys.every(k=>n-s.books[k].time<cfg.maxAge)
 const fresh=eligible&&analysis?.start===s.start&&analysis.lang===l&&n-analysis.at<24000
 text('ai','DeepSeek V4.1 Flash '+(ai?'Ⅱ':'▷'));$('ai').setAttribute('aria-pressed',ai)
 $('ai').title=t(ai?'cloud':'aiOff')
 text('comment',!ai?t('aiOff'):fresh?analysis.text:!eligible?t('awaiting'):fetching?t('thinking'):failed?t('modelError'):t('awaiting'))
 text('since',ai?(fresh?Math.max(0,Math.floor((n-analysis.at)/1000))+' '+t('ago')+' · ':'')+t('cloud'):'')
 if(ai&&eligible&&tab==='desk'&&!document.hidden&&!fetching&&n>=retry){
 fetching=true;retry=n+20000
 post('insight',{lang:l},14500).then(a=>{analysis=a;failed=false;retry=a.at+20050}).catch(e=>{failed=e.message!=='busy';if(!failed)retry=now()+3000}).finally(()=>{fetching=false;radar()})
 }
}
for(const k of ['Up','Down'])$('rank'+k).onclick=()=>$(k).click()
$('manual').onchange=$('prob').oninput=radar
$('ai').onclick=()=>{ai=!ai;prefs.setItem('agentOff',ai?'0':'1');radar()}
function plans(){
 const n=now(),s={...snapshot(),paused:data.paused},m=funds(data.rows,n)
 return ['Up','Down'].map(k=>byBudget(s,k,$('budget').valueAsNumber,m,n))
}
const scene=liquidityMap($('liquidity'),$('probe'),t)
$('retry').onclick=()=>location.reload()
for(const mode of [2,3])$('mode'+mode).onclick=()=>{
 show('scene',mode===3);show('flat',mode===2)
 for(const i of [2,3])$('mode'+i).classList.toggle('on',mode===i)
 studio()
}
function studio(){
 const list=plans(),s=snapshot(),keys=['Up','Down'],n=now()
 text('budgetOut','$'+$('budget').value)
 text('depthTime',sync?time(n,true)+' UTC  ·  '+$('clock').textContent:'—')
 keys.forEach((k,i)=>{
 const q=list[i],el=$('pick'+k),ok=!q.errs.length
 el.setAttribute('aria-pressed',k===side)
 const title=node('strong',(i?'↘ ':'↗ ')+t(k),i?'red':'green')
 const heading=node('div','','ctop');heading.append(title,node('b',ok?q.qty+' '+t('units'):'—'))
 text('p'+k,t(k)+'  '+(ok?cents(q.breakeven):'—'))
 el.replaceChildren(heading,...(ok?[line(t('total'),money(q.total)),line(t('winNet'),money(q.qty-q.total)),line(t('loseNet'),money(-q.total))]:[node('small',q.errs.map(t).join(' · '))]))
 })
 const chosen=list[keys.indexOf(side)]
 $('planReview').disabled=!!chosen.errs.length||inflight||!!data.busy
 text('planReview',t('plan')+' · '+t(side)+' · ≤ $'+$('budget').value)
 if(!$('scene').hidden){scene(s,n);return}
 const c=$('depthPlot'),w=c.clientWidth,h=c.clientHeight
 if(!w||!h)return
 const scale=Math.min(devicePixelRatio,2)
 c.width=w*scale;c.height=h*scale
 const ctx=c.getContext('2d');ctx.scale(scale,scale)
 const x=i=>9+(w-60)*i/200,y=p=>10+(h-38)*(1-p/1.05)
 ctx.font='11px monospace';ctx.fillStyle='#a4adbc'
 for(const p of [0,.25,.5,.75,1]){
 ctx.strokeStyle='#2c343f';ctx.beginPath();ctx.moveTo(9,y(p));ctx.lineTo(w-51,y(p));ctx.stroke()
 ctx.fillText(p*100+'¢',w-44,y(p)+4)
 }
 for(const i of [0,50,100,150,200])ctx.fillText(String(i),x(i)-5,h-8)
 if(!s||!s.active)return
 keys.forEach((k,j)=>{
 const b=s.books[k],color=j?'#ff7483':'#45deb3'
 if(!b||!(n-b.time<=cfg.maxAge&&n-b.time>=-1000)||!Number.isFinite(s.rate))return
 ctx.strokeStyle=color;ctx.lineWidth=2.4;ctx.beginPath()
 let first=true,last=0
 for(let i=Math.max(1,Math.ceil(b.min));i<=200;i++){
 const p=quote(s,k,i,{cash:Infinity,room:Infinity},n).breakeven
 if(!Number.isFinite(p))break
 if(first)ctx.moveTo(x(i),y(p));else ctx.lineTo(x(i),y(p))
 first=false;last=i
 }
 ctx.stroke()
 if(last){
 const q=list[j]
 if(q.qty){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x(q.qty),y(q.breakeven),5,0,Math.PI*2);ctx.fill()}
 }
 })
 if(cursor!==null){
 const px=x(cursor)
 ctx.strokeStyle='#ffb14d';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(px,0);ctx.lineTo(px,h-23);ctx.stroke()
 const label=cursor+' '+t('units')+' · '+keys.map(k=>cents(quote(s,k,cursor,funds(data.rows,n),n).breakeven)).join(' / ')
 const len=ctx.measureText(label).width,tx=Math.max(5,Math.min(px+6,w-len-5))
 ctx.fillStyle='#101318';ctx.fillRect(tx-4,0,len+8,18)
 ctx.fillStyle='#ffb14d';ctx.fillText(label,tx,13)
 }
}
let cursor=null
const plot=$('depthPlot')
plot.onpointerdown=e=>{plot.setPointerCapture(e.pointerId);plot.onpointermove(e)}
plot.onpointermove=e=>{cursor=Math.max(1,Math.min(200,Math.round((e.offsetX-9)*200/(plot.clientWidth-60))));if(e.buttons===1){
 const q=quote({...snapshot(),paused:data.paused},side,cursor,funds(data.rows,now()),now())
 if(!q.errs.length)$('budget').value=Math.ceil(q.total)
 }studio()}
plot.onpointerleave=plot.onpointercancel=()=>{cursor=null;studio()}
new ResizeObserver(studio).observe(plot)
$('budget').oninput=studio
for(const k of ['Up','Down'])$('pick'+k).onclick=()=>$(k).click()
$('planReview').onclick=()=>{
 const q=plans()[side==='Up'?0:1]
 if(q.errs.length)return studio()
 $('qty').value=q.qty;message='';render()
 if(ticket().total<=Number($('budget').value))$('place').click()
}
function render(){
 show('memoryWarning',document.documentElement.dataset.volatile==='true')
 show('feedWarning',!snapshot()||now()-snapshot().books.Up.time>cfg.maxAge||now()-snapshot().books.Down.time>cfg.maxAge)
 studio()
 radar()
 const s=snapshot(),b=s?.books[side],n=now(),m=funds(data.rows,n)
 if(sync&&lastWindow!==slot(n)){
 if(draft)closeModal()
 if(lastWindow!==null){$('manual').checked=false;$('prob').value='50';radar()}
 lastWindow=slot(n)
 }
 text('balance',money(m.cash));text('reserved',money(m.reserved));text('pnl',money(m.net));$('pnl').className=m.net<0?'red':m.net>0?'green':''
 text('halt',data.paused?t('resume'):t('halt'));$('halt').disabled=!sync
 const start=slot(n)
 text('range',sync?time(start*1000)+' – '+time((start+300)*1000)+' UTC':'—')
 $('market').href='https://polymarket.com/event/btc-updown-5m-'+slot(Date.now())+'?r=Edeb'
 const tick=data.spot,spotFresh=tick&&n-tick.time<10000&&tick.time<=n+1500
 text('spot',money(spotFresh?tick.value:null));text('feed',spotFresh?time(tick.time,true)+' UTC':t('unavailable'))
 text('target',money(s?.target));text('source',s?.source?t(s.source):t('officialPending'))
 for(const k of ['Up','Down']){
 const book=s?.books[k],good=book&&n-book.time<cfg.maxAge,ask=good?book.asks[0]:null
 const id=k.toLowerCase()
 text(id,cents(ask?.[0]));text(id+'Depth',ask?fmt(ask[1],1)+' '+t('top'):'—')
 text(k,(k==='Up'?'↗ ':'↘ ')+t(k)+'  '+cents(ask?.[0]))
 $(k).classList.toggle('on',k===side);$(k).setAttribute('aria-pressed',k===side)
 }
 text('bookSide',t(side));$('bookSide').className=side
 const ok=b&&n-b.time<cfg.maxAge
 const sides=['asks','bids'].map(name=>{
 let sum=0
 return (ok?b[name]:[]).slice(0,6).map(([p,x])=>[p,x,sum+=x])
 })
 const max=Math.max(1,...sides.map(r=>r.at(-1)?.[2]||0))
 for(const [i,name] of ['asks','bids'].entries()){
 const rows=Array.from({length:6},(_,idx)=>{
 const [p,x,c]=sides[i][idx]||[]
 const r=node('div','','bookRow')
 r.style.setProperty('--w',(c||0)/max*100+'%');r.style.setProperty('--bgRow',i?'var(--up)':'var(--down)')
 for(const [j,z] of [cents(p),fmt(x,1),fmt(c,1)].entries()){const e=node('span',z,j?'':i?'green':'red');e.dir='ltr';r.append(e)}
 return r})
 $(name).replaceChildren(...(i?rows:rows.reverse()))
 }
 text('spread',ok?cents(b.asks[0]?.[0]-b.bids[0]?.[0]):'—')
 text('age',b?fmt(Math.max(0,n-b.time)/1000,1)+'s':'—')
 text('limits',t('min')+' '+(b?.min??'—')+' · '+t('room')+' '+money(m.room)+'\n'+t('limitText'))
 const q=ticket()
 $('quote').replaceChildren(...stats(q))
 text('warning',message?t(message):q.errs.map(t).join(' · '))
 $('place').disabled=!!q.errs.length||inflight||!!data.busy
 text('place',inflight?t('wait'):t('review')+' · '+t(side))
 text('connection',ok?t('live'):t('offline'));$('connection').className=ok?'green':'red'
 const key=JSON.stringify(data.rows.map(r=>[r.id,r.net]))+lang
 if(key!==lastRows){lastRows=key;table($('mini'),data.rows.slice(0,3));table($('rows'),data.rows)}
}
function table(container,rows){
 if(!rows.length)return container.replaceChildren(node('div',t('nothing'),'empty'))
 const wrap=node('div','','scroll'),table=node('table',''),head=table.createTHead().insertRow(),body=table.createTBody()
 for(const key of ['time','side','shares','expect','actual','net','replay'])head.append(node('th',t(key)))
 for(const row of rows){
 const tr=body.insertRow()
 for(const [i,v] of [time(row.at,true),t(row.side),row.qty,cents(row.expected.avg),cents(row.actual.avg),row.net===null?t('pending'):money(row.net)].entries()){
 const cell=tr.insertCell();cell.textContent=v
 if(i!==1)cell.dir='ltr'
 if(i===1)cell.className=row.side
 if(i===5&&row.net!==null)cell.className=row.net>=0?'green':'red'
 }
 const btn=node('button',t('replay')+' ↗');btn.onclick=()=>replay(row);tr.insertCell().append(btn)
 }
 wrap.append(table);container.replaceChildren(wrap)
}
function showModal(title,content,yes=false){
 text('dialogTitle',title);$('body').replaceChildren(...content);show('confirm',yes);text('confirm',t('confirm'));$('modal').showModal()
}
function closeModal(){draft=null;$('modal').close()}
function replay(r){
 const levels=q=>q.fills.map(([p,v])=>cents(p)+' × '+Number(v.toFixed(5))).join('   ·   ')
 showModal(t('replay')+' · '+t(r.side),[line(t('window'),new Date(r.start*1000).toISOString().slice(0,16)+' UTC'),line(t('elapsed'),r.ms+' ms'),line(t('costdelta'),money(r.actual.total-r.expected.total)),...stats(r.actual),line(t('net'),r.net===null?t('pending'):money(r.net)),node('h3',t('levels')),node('small',t('expect')+' · '+time(r.expected.time,true)),node('p',levels(r.expected)),node('small',t('actual')+' · '+time(r.actual.time,true)),node('p',levels(r.actual))])
}
const post=action
function notice(err){
 message=words[err]?err:'unknown';clearTimeout(notice.id);notice.id=setTimeout(()=>{message='';render()},5200);render()
}
$('place').onclick=()=>{
 const q=ticket()
 if(q.errs.length||inflight)return
 draft={key:crypto.randomUUID(),side,qty:q.qty,cap:q.total,bookTime:q.time,seen:now(),start:snapshot().start}
 showModal(t('review')+' · '+t(side)+' × '+q.qty,[node('p',t('expires')),...stats(q)],true)
}
$('confirm').onclick=async()=>{
 if(inflight||!draft)return
 const a=draft;inflight=true;closeModal();render()
 try{const r=await post('paper',a);notice('summary');replay(r)}catch(e){notice(e.message)}
 finally{inflight=false;render()}
}
$('modal').oncancel=()=>{draft=null};$('close').onclick=closeModal
$('halt').onclick=async()=>{try{const d=await post('stop',{paused:!data.paused});data.paused=d.paused;message='';render()}catch{notice('offline')}}
for(const k of ['Up','Down'])$(k).onclick=()=>{side=k;message='';render()}
for(const e of all('[data-n]'))e.onclick=()=>{$('qty').value=e.dataset.n;message='';render()}
$('qty').oninput=()=>{message='';render()}
for(const e of all('[data-tab]'))e.onclick=()=>switchTab(e.dataset.tab)
$('all').onclick=()=>switchTab('journal')
$('language').onclick=()=>{lang=1-lang;setLanguage()}
$('export').onclick=()=>{
 const rows=[['window_utc','time_utc','outcome','shares','expected_avg','sim_avg','venue_fee','builder_fee','cost','latency_ms','result','net_pusd'],...data.rows.map(r=>[new Date(r.start*1000).toISOString(),new Date(r.at).toISOString(),r.side,r.qty,r.expected.avg,r.actual.avg,r.actual.fee,r.actual.builder,r.total,r.ms,r.winner||'',r.net??''])]
 const a=node('a','');a.href=URL.createObjectURL(new Blob([rows.map(r=>r.join(',')).join('\n')],{type:'text/csv'}));a.download='freight-train-paper.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function walletView(){
 const d=lookup
 if(!d)return $('analytics').replaceChildren()
 if(typeof d==='string')return text('analytics',t(d))
 const rows=[line(t('scanned'),d.scanned),line(t('positions'),d.positions),line(t('realized'),money(d.realized)),line(t('open'),money(d.open)),line(t('entryfees'),money(d.fees)),line(t('win'),d.positive+' / '+d.closed),node('p',t('sample'))]
 for(const x of d.recent)rows.push(line(new Date(x.start*1000).toISOString().slice(0,16)+' UTC · '+t(x.side),money(x.real+x.open)))
 $('analytics').replaceChildren(...rows)
}
$('lookup').onsubmit=async e=>{
 e.preventDefault();const address=$('address').value.trim()
 if(!/^0x[a-f0-9]{40}$/i.test(address)){lookup='address';return walletView()}
 $('address').value='';lookup='busy';walletView()
 try{lookup=await post('wallet',{address},18000)}catch{lookup='offline'}
 if(tab!=='wallet')lookup=null
 walletView()
}
function draw(){
 if(tab!=='desk')return
 const cv=$('canvas'),w=cv.clientWidth,h=cv.clientHeight
 if(!w||!h)return
 const dpr=devicePixelRatio||1;cv.width=w*dpr;cv.height=h*dpr
 const c=cv.getContext('2d');c.scale(dpr,dpr)
 const list=(data.candles||[]).slice(-period)
 c.font='11px Consolas, monospace';c.fillStyle='#a5afbd'
 if(list.length<2){c.fillText(t('offline'),20,40);return}
 const last=list.at(-1),hi=Math.max(...list.map(r=>r[2])),lo=Math.min(...list.map(r=>r[1]))
 const max=hi+(hi-lo)*.13+1,min=lo-(hi-lo)*.13-1,W=w-84,H=h-41,step=(W-14)/list.length
 const y=p=>14+H*(max-p)/(max-min),x=i=>12+(i+.5)*step
 function path(a,b,u,v,color){c.strokeStyle=color;c.beginPath();c.moveTo(a,b);c.lineTo(u,v);c.stroke()}
 const mark=list.findIndex(r=>r[0]===slot(now()))
 if(mark>=0){const a=x(mark)-step/2;c.fillStyle='#ffae460a';c.fillRect(a,0,W-a,h-25);c.setLineDash([3,4]);path(a,4,a,h-25,'#9a713e');c.setLineDash([])}
 for(let i=0;i<=5;i++){
 const p=min+(max-min)*i/5,Y=y(p)
 path(0,Y,W,Y,'#262c33');c.fillStyle='#939eac';c.fillText(fmt(p,1),W+9,Y+4)
 }
 list.forEach(([ts,l,h,o,v],i)=>{
 const a=x(i),col=v>=o?'#42d9ae':'#fb7183'
 if(i%Math.ceil(list.length/Math.max(2,Math.floor(W/78)))===0){path(a,10,a,H+14,'#22272e');c.fillStyle='#929caa';c.fillText(time(ts*1000),Math.max(3,a-15),H+33)}
 path(a,y(h),a,y(l),col);c.fillStyle=col;c.fillRect(a-step*.31,Math.min(y(o),y(v)),step*.62,Math.max(1.5,Math.abs(y(o)-y(v))))
 })
 const yLast=y(last[4]),col=last[4]>=last[3]?'#42d9ae':'#fb7183'
 c.setLineDash([3,3]);path(0,yLast,W,yLast,col);c.setLineDash([]);c.fillStyle=col;c.fillRect(W,yLast-10,81,20);c.fillStyle='#121419';c.fillText(fmt(last[4]),W+6,yLast+4)
 text('ohlc',last[0]>=slot(now())?time(last[0]*1000)+' UTC':t('stale'))
 if(mouse!==null){
 const i=Math.max(0,Math.min(list.length-1,Math.floor((mouse-12)/step))),r=list[i]
 path(x(i),4,x(i),H+15,'#909ba4');text('tip',time(r[0]*1000)+' UTC  O '+fmt(r[3])+'  H '+fmt(r[2])+'  L '+fmt(r[1])+'  C '+fmt(r[4]))
 }
}
for(const b of all('[data-period]'))b.onclick=()=>{period=+b.dataset.period;for(const a of all('[data-period]'))a.classList.toggle('on',a===b);draw()}
$('canvas').onpointermove=e=>{mouse=e.offsetX;show('tip',true);draw()}
$('canvas').onpointerleave=()=>{mouse=null;show('tip',false);draw()}
new ResizeObserver(draw).observe($('plot'))
async function refresh(){
 try{
 const began=performance.now()
 const next=state();stamp=performance.now();sync=next.now+(stamp-began)/2;data=next
 render();draw()
 }catch{data.snapshot=null;render()}
 setTimeout(refresh,800)
}
function clock(){
 const n=now(),sec=300-Math.floor(n/1000)%300
 text('clock',sync?'0'+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'):'—')
 text('utc',sync?time(n,true)+' UTC':'—')
 $('ring').style.setProperty('--left',sec/3+'%')
 if(draft&&(draft.start!==slot(n)||n-draft.seen>12000||!snapshot())){closeModal();notice('stale')}
 if(!snapshot()||ticket().errs.length&&!$('place').disabled)render()
}
setLanguage();clock();refresh();setInterval(clock,250);setInterval(radar,1000)
let checked=null
const requested=/^#(\d{10})-(Up|Down)-(\d{1,3})$/.exec(location.hash)
if(requested&&Number(requested[1])===slot()&&Number(requested[3])>=1&&Number(requested[3])<=200){
 $('qty').value=requested[3]
 $('qty').dispatchEvent(new Event('input'))
 $(requested[2]).click()
 window.history.replaceState(null,'',location.pathname+location.search)
 document.querySelector('.ticket').scrollIntoView({block:'center'})
}
let connectedProvider=null,connectionRevision=0
function detach(){
 document.getElementById('proofResult')?.replaceChildren()
 connectionRevision++
 for(const event of ['accountsChanged','chainChanged','disconnect'])connectedProvider?.removeListener?.(event,detach)
 connectedProvider=null
 text('connect',t('connect'));text('status',t('session'))
}
$('connect').onclick=async()=>{
 if(connectedProvider)return detach()
 const provider=window.ethereum
 if(typeof provider?.request!=='function')return text('status',t('noProvider'))
 const rev=++connectionRevision
 $('connect').disabled=true
 try{
 const accounts=await provider.request({method:'eth_requestAccounts'})
 if(!/^0x[a-f0-9]{40}$/i.test(accounts?.[0]))throw Error()
 if(Number(await provider.request({method:'eth_chainId'}))!==137)return text('status',t('polygon'))
 if(rev!==connectionRevision)return
 connectedProvider=provider;document.dispatchEvent(new Event('ft:wallet_view'))
 for(const event of ['accountsChanged','chainChanged','disconnect'])provider.on?.(event,detach)
 text('connect',t('disconnect'));text('status',t('connected')+' · '+accounts[0].slice(0,6)+'…'+accounts[0].slice(-4))
 }catch{detach();text('status',t('walletError'))}
 finally{$('connect').disabled=false}
}
$('language').addEventListener('click',()=>text('connect',t(connectedProvider?'disconnect':'connect')))
function paintRate(){
 const panel=$('activeRate')
 if(!checked){panel.hidden=true;return}
 if(Date.now()-checked.time>=60000){
 checked=null;panel.hidden=true;text('status',t('checkAgain'));return
 }
 const q=ticket()
 panel.hidden=!!q.errs.length
 if(panel.hidden)return
 const fee=q.value*checked.taker/10000
 const usd=value=>'$'+fmt(value,5)
 panel.replaceChildren(line(t('activeFee')+' · '+checked.taker/100+'%',usd(fee)),line(t('liveEstimate'),usd(q.value+q.fee+fee)),line(t('paperCompare'),usd(q.total)),node('small',t('locked')+' · '+time(checked.time,true)+' UTC'))
}
$('check').onclick=async()=>{
 checked=null;paintRate();$('check').disabled=true;text('status',t('wait'))
 try{
 const d=await readiness()
 checked={...d,time:Date.now()}
 text('status',t(d.wallet?'detected':'absent')+' · Taker '+d.taker/100+'% · Maker '+d.maker/100+'% · '+t('locked'))
 }catch{text('status',t('noGeo'))}
 finally{$('check').disabled=false;paintRate()}
}
new MutationObserver(paintRate).observe($('quote'),{childList:true})
import {verifyTicket} from './proof.mjs'
const proofButton=node('button',''),proofResult=node('small','')
import {liveEnabled as ordersOpen} from './builder.mjs'
const orderButton=node('button','')
orderButton.id='manualOrder'
orderButton.disabled=!ordersOpen
orderButton.type='button'
function orderLabel(){
 orderButton.textContent=ordersOpen?(lang?'סקירת רכישה אמיתית':'Review real purchase'):(lang?'מסחר אמיתי כבוי · הדמיה בלבד':'Live orders off · paper only')
}
orderLabel()
$('language').addEventListener('click',orderLabel)
orderButton.onclick=async()=>{
 if(!ordersOpen||!connectedProvider||!snapshot()||data.paused)return
 const revision=connectionRevision,start=snapshot().start,qty=$('qty').valueAsNumber,choice=side
 orderButton.disabled=true
 try{
 const {manualOrder}=await import('./manual.js')
 const result=await manualOrder({provider:connectedProvider,qty,side:choice,start,lang,
 changed:()=>revision!==connectionRevision||state().paused||document.hidden||choice!==side||qty!==$('qty').valueAsNumber||snapshot()?.start!==start})
 const labels={submitted:['Submitted · settlement unconfirmed','נשלח · הסליקה טרם אומתה'],rejected:['Rejected','נדחה'],unknown:['Unknown · do not retry','סטטוס לא ידוע · אין לשלוח שוב']}
 proofResult.textContent=labels[result.status][lang]+' '+(result.orderId||'')
 if(result.status!=='rejected')return
 }catch{
 proofResult.textContent=lang?'הפעולה נעצרה. בדוק את מצב ההזמנות ב־Polymarket לפני ניסיון נוסף.':'Stopped. Check order status on Polymarket before trying again.'
 }
 orderButton.disabled=!ordersOpen
}
proofButton.id='proofButton';proofResult.id='proofResult'
proofResult.setAttribute('role','status')
$('quote').after(proofButton,orderButton,proofResult)
function proofLabel(){
 proofButton.textContent=lang?'בדיקת חתימה בלבד · ללא עסקה':'Test wallet signature · no trade'
 proofResult.textContent=''
}
proofLabel()
$('language').addEventListener('click',proofLabel)
proofButton.onclick=async()=>{
 if(!connectedProvider)return proofResult.textContent=lang?'חבר ארנק Polygon תחילה':'Connect a Polygon wallet first'
 proofButton.disabled=true
 const revision=connectionRevision
 proofResult.textContent=lang?'בודק נתונים…':'Checking market…'
 try{
 const result=await verifyTicket({provider:connectedProvider,state,side,qty:$('qty').valueAsNumber,lang,changed:()=>revision!==connectionRevision||document.hidden})
 proofResult.textContent=result
 }catch{
 proofResult.textContent=lang?'הבדיקה לא הושלמה. בדוק רשת, זכאות, כמות וטריות הנתונים. לא נשלחה פקודה.':'Verification incomplete. Check network, eligibility, size and quote freshness. No order sent.'
 }finally{proofButton.disabled=false}
}
$('language').addEventListener('click',()=>{checked=null;paintRate()})
$('share').onclick=async()=>{
 const s=snapshot(),n=now()
 if(!s?.active||['Up','Down'].some(k=>{const b=s.books[k];return !b?.asks?.length||!(b.time>=n-cfg.maxAge&&b.time<=n+1000)})){
 text('share',t('noShare'));setTimeout(()=>text('share',t('share')),2200);return
 }
 const url='https://edtool79-collab.github.io/freight-train/terminal/'
 const msg=['Freight Train · BTC 5m',t('publicQuote')+' · '+new Date(Math.min(s.books.Up.time,s.books.Down.time)).toISOString(),...['Up','Down'].map(k=>t(k)+' '+cents(s.books[k].asks[0][0]))].join('\n')
 try{
 if(navigator.share)await navigator.share({title:'Freight Train',text:msg,url})
 else{await navigator.clipboard.writeText(msg+'\n'+url);text('share',t('copied'));setTimeout(()=>text('share',t('share')),2500)}
 }catch(e){if(e.name!=='AbortError'&&!$('modal').open)showModal(t('share'),[node('p',msg),node('p',url)])}
}

const external=document.createElement('a'),rewardNote=node('small','')
external.id='tradeExternal';external.target='_blank';external.rel='sponsored noopener noreferrer'
external.style.cssText='display:block;text-align:center;background:#a7f3d0;color:#09211b;padding:12px;border-radius:8px;font-weight:700;margin:10px 0'
orderButton.after(external,rewardNote)
function updateExternal(){
 external.href='https://polymarket.com/event/btc-updown-5m-'+slot(Date.now())+'?r=Edeb'
 external.textContent=lang?'למסחר בפולימרקט ↗':'Trade on Polymarket ↗'
 rewardNote.textContent=lang?'קישור שותפים. ייתכן שנקבל תגמול. בחרו צד ואשרו באתר החיצוני.':'Referral link · We may earn rewards. Choose a side and confirm on Polymarket.'
}
updateExternal();setInterval(updateExternal,1000)
$('language').addEventListener('click',updateExternal)
