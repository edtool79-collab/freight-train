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
