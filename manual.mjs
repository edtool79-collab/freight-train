import {liveEnabled,feeStatus} from './builder.mjs'
import {walletTransport,createRehearsal} from './execution.mjs'
import {market} from './market.mjs'
import {builderCode} from './routing.mjs'
import {slot} from './engine.mjs'

export async function manualOrder({provider,qty,side,lang,changed,start}){
 if(!liveEnabled)throw Error('disabled')
 if(!navigator.locks||!provider||changed())throw Error('unavailable')
 return navigator.locks.request('ft.manual.v1',{ifAvailable:true},async lock=>{
  if(!lock||slot()!==start||changed())throw Error('blocked')
  const storage=localStorage
  const pending=JSON.parse(storage.getItem('freight-train.pending.v1')||'[]')
  if(pending.some(([,x])=>['submitted','unknown'].includes(x.status)))throw Error('unresolved')
  const {taker}=await feeStatus(builderCode)
  if(taker!==10)throw Error('rate')
  const [account]=await provider.request({method:'eth_accounts'})
  const wallet=prompt(lang?'כתובת ארנק המסחר הקיים בלבד. אין להזין מפתח פרטי.':'Existing trading wallet address only. Never enter a private key.',account)
  if(!/^0x[a-f0-9]{40}$/i.test(wallet)||changed())throw Error('wallet')
  if(!confirm(lang?'לאמת את הארנק מול Polymarket לשימוש בחשבון קיים? אישור ההזמנה יגיע בנפרד.':'Authenticate this existing wallet with Polymarket? Order confirmation follows separately.'))throw Error('declined')
  const transport=await walletTransport(provider,wallet)
  const session=createRehearsal({read:fetch,book:()=>market(true),paused:changed,storage,
   ledger:()=>JSON.parse(storage.getItem('freight-train.pending.v1')||'[]')
    .filter(([,x])=>['submitted','unknown'].includes(x.status))
    .map(([,x])=>({net:null,total:x.total??100})),transport,confirm:({fee,platform,bps,request:r})=>!changed()&&confirm([
    lang?'קנייה אמיתית בכסף · ביצוע מלא או ביטול':'REAL BUY · Fill or kill',
    wallet,'BTC 5m · '+new Date(start*1000).toISOString(),side+' × '+qty,
    (lang?'מחיר מרבי למניה ':'Max price per share ')+r.maxPrice,
    (lang?'עמלת פלטפורמה משוערת ':'Estimated platform fee ')+platform.toFixed(6),
    'Builder '+bps/100+'% · '+fee.toFixed(6)+' pUSD',builderCode,
    (lang?'עלות מרבית והפסד אפשרי ':'Max spend and potential loss ')+r.maxSpend+' pUSD',
    lang?'להמשיך לחתימה בארנק ולשליחה?':'Continue to wallet signature and submission?'
   ].join('\n'))})
  return session.once({key:crypto.randomUUID(),side,start,qty,approvedBps:taker})
 })
}
