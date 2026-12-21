import {builderCode} from './routing.mjs'
import {preview,feeStatus} from './builder.mjs'
import {quote,funds,slot} from './engine.mjs'
export async function verifyTicket({provider,state,side,qty,lang,changed}){
 const {recoverMessageAddress,stringToHex}=await import('./verify.js')
 async function account(){
  const [a]=await provider.request({method:'eth_accounts'})
  if(!/^0x[0-9a-f]{40}$/i.test(a)||Number(await provider.request({method:'eth_chainId'}))!==137||changed())throw Error('account')
  return a.toLowerCase()
 }
 const address=await account()
 const {taker}=await feeStatus(builderCode)
 const {snapshot:s,rows,paused}=state()
 if(!s||paused||!['Up','Down'].includes(side))throw Error('market')
 const q=quote(s,side,qty,funds(rows,Date.now()),Date.now())
 if(q.errs.length)throw Error('quote')
 const positionID=s.ids[side],price=q.fills.at(-1)[0]
 await preview({positionID,price,size:qty,builderCode,approvedBps:taker})
 const fee=q.value*taker/10000
 const message=['Freight Train | Signature test only | No order or authorization',location.origin,address,
 'BTC 5m '+new Date(s.start*1000).toISOString()+' '+side+' x '+qty,'Token '+positionID,
 'Estimated total $'+(q.value+q.fee+fee).toFixed(6)+' including platform $'+q.fee.toFixed(6),
 'Builder '+builderCode,'Builder fee '+taker/100+'% ($'+fee.toFixed(6)+')',crypto.randomUUID()].join('\n')
 if(!confirm((lang?'בדיקה מקומית בלבד. אין אישור מסחר או העברת כספים.':'Local signature check only. No trade or transfer.')+'\n\n'+message))throw Error('declined')
 if(await account()!==address||state().paused||slot()!==s.start||quote(s,side,qty,funds(rows,Date.now()),Date.now()).errs.length)throw Error('expired')
 const signature=await provider.request({method:'personal_sign',params:[stringToHex(message),address]})
 if((await recoverMessageAddress({message,signature})).toLowerCase()!==address||await account()!==address)throw Error('signature')
 return lang?'חתימת הבדיקה אומתה מקומית בלבד. לא נשלחה פקודה ולא נצברה עמלה.':'Test signature verified locally. No order sent or fee earned.'
}
