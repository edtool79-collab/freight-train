const $=id=>document.getElementById(id),he=()=>document.documentElement.lang==='he',t=(en,iw)=>he()?iw:en
const panel=document.createElement('div')
panel.id='flash'
panel.innerHTML='<div class="beam" aria-hidden="true"></div><small>DEEPSEEK V4.1 FLASH · OLLAMA CLOUD</small><p id="consentNote"></p><button id="explain" type="button"></button><div id="explanation" role="status"></div>'
$('privacy').after(panel)
const trigger=$('explain'),input=$('question')
let revision=0,expire
function labels(){
 $('send').title=t('Local lookup','חיפוש מקומי')
 $('send').textContent=t('Local','מקומי')
 $('privacy').textContent=t('Local lookup uses keywords. AI is optional.','חיפוש מקומי לפי מילות מפתח. השימוש במודל אופציונלי.')
 $('consentNote').textContent=t('Sends your question, share count and a market snapshot to Ollama. Never enter personal details or secrets.','השאלה, הכמות ונתוני שוק יישלחו ל־Ollama. אין להזין פרטים אישיים או סודות.')
 trigger.textContent=t('Ask DeepSeek ↗','שאלו את DeepSeek ↗')
}
function reset(){revision++;clearTimeout(expire);$('explanation').textContent='';labels()}
labels()
$('lang').addEventListener('click',reset)
$('qty').addEventListener('input',reset)
input.addEventListener('input',reset)
$('chips').addEventListener('click',e=>{if(e.target.tagName==='BUTTON'){reset();input.value=he()?'הסבר את המשמעות של '+e.target.textContent:'Explain '+e.target.textContent+' for this market'}})
trigger.onclick=async()=>{
 if(!input.value.trim()){input.focus();$('explanation').textContent=t('Type a question or pick a metric above.','כתבו שאלה או בחרו מדד למעלה.');return}
 if(!$('qty').reportValidity()||!$('qty').valueAsNumber)return
 $('ask').requestSubmit()
 const shares=$('qty').valueAsNumber
 if(!$('qty').reportValidity()||!shares)return
 const id=++revision
 clearTimeout(expire)
 trigger.disabled=true;panel.classList.add('thinking')
 const out=$('explanation')
 out.textContent=t('Reading both order books…','בודק את שני ספרי הפקודות…')
 try{
 const r=await fetch('https://freight-train-btc.hirepulse-commerce-sandbox.workers.dev/explain',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:input.value.trim(),shares,lang:he()?'he':'en'}),signal:AbortSignal.timeout(23000)})
 const d=await r.json()
 if(id!==revision)return
 if(d.error==='invalid'){out.textContent=t('Use a short market question without links or personal data.','נסו שאלת שוק קצרה בלי קישורים או פרטים אישיים.');return}
 if(d.error==='wait'){out.textContent=t('No fresh two-sided quote. Try again when the book refreshes.','אין ציטוט עדכני לשני הצדדים. נסו שוב כשהספר יתעדכן.');return}
 if(!r.ok||!d.text||d.windowStart!==Math.floor(Date.now()/300000)*300||shares!==d.shares)throw Error()
 const time=new Date(d.observedAt).toISOString().slice(11,19)
 out.textContent=d.text+'\n\n'+t('AI snapshot · verify the figures above','הסבר מודל לנקודת זמן · בדקו את המספרים למעלה')+' · '+time+' UTC'
 expire=setTimeout(reset,Math.max(0,Math.min(60000,(d.windowStart+300)*1000-Date.now())))
 document.dispatchEvent(new Event('ft:lab_ai'))
 }catch{if(id===revision)out.textContent=t('AI unavailable. Local market metrics still work.','המודל אינו זמין. אפשר להמשיך עם המדדים המקומיים.')}
 finally{trigger.disabled=false;panel.classList.remove('thinking')}
}
