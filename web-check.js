let checked=null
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
