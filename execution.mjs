import {liveEnabled,preview} from './builder.mjs'
import {cfg,slot,quote,funds} from './engine.mjs'
import {builderCode} from './routing.mjs'

// Independent of the browser bundle. Never create an account, derive credentials
// or request access. Only a previously authorized browser signer is in scope.
export async function officialTransport(client){
 if(!liveEnabled)throw Error('live trading disabled')
 const api=await import('@polymarket/client/actions')
 return {
  sign:request=>api.createMarketOrder(client,request),
  send:order=>api.postOrder(client)(order),
  lookup:orderId=>api.fetchOrder(client,{orderId})
 }
}

export function createRehearsal({read,book,now=Date.now,paused,ledger,confirm,transport}){
 const attempts=new Map()
 let busy=false
 async function reconcile(key,orderId){
 const entry=attempts.get(key)
 if(!entry||entry.status!=='unknown'||!orderId||entry.orderId!==orderId)return {status:'unknown'}
 try{
 const info=await transport.lookup(orderId)
 if(info?.id===orderId&&info.status){
 const observation={status:'observed',exchangeStatus:info.status,orderId}
 if(['CANCELED','CANCELLED','EXPIRED'].includes(String(info.status).toUpperCase())&&Number(info.sizeMatched)===0)attempts.set(key,observation)
 return observation
 }
 }catch{}
 return {status:'unknown'}
 }
 async function once({key,start,side,qty,approvedBps}){
 if(busy||attempts.has(key)||[...attempts.values()].some(x=>x.status==='unknown'))throw Error('duplicate or unresolved')
 if(!key||!['Up','Down'].includes(side)||start!==slot(now())||paused())throw Error('blocked')
 busy=true;attempts.set(key,{status:'review'})
 try{
 const s=await book()
 const check=()=>{
 if(paused()||start!==s.start||start!==slot(now()))throw Error('blocked')
 const q=quote(s,side,qty,funds(ledger(),now()),now())
 if(q.errs.length)throw Error(q.errs[0])
 return q
 }
 const q=check(),positionID=s.ids[side],price=q.fills.at(-1)[0]
 const inspect=()=>preview({positionID,price,size:qty,builderCode,approvedBps},read)
 await inspect()
 const fee=q.value*approvedBps/10000,total=Number((q.value+q.fee+fee).toFixed(8))
 if(total>Math.min(cfg.maxCost,funds(ledger(),now()).room,funds(ledger(),now()).cash))throw Error('cap')
 const request=Object.freeze({assetId:positionID,side:'BUY',orderType:'FOK',amount:q.value,maxPrice:price,maxSpend:total,builderCode})
 check()
 if(await confirm({start,side,qty,fee,platform:q.fee,bps:approvedBps,request})!==true)throw Error('declined')
 await inspect();check()
 const signed=await transport.sign(request)
 check()
 if(signed.builder!==builderCode||signed.tokenId!==positionID||signed.orderType!=='FOK'||signed.side!=='BUY')throw Error('mismatch')
 attempts.set(key,{status:'unknown'})
 try{
 const receipt=await transport.send(signed)
 if(receipt?.ok===false){
 const rejected={status:'rejected',code:receipt.code}
 attempts.set(key,rejected);return rejected
 }
 if(receipt?.ok!==true||!receipt.orderId)return {status:'unknown'}
 const entry={status:'submitted',orderId:receipt.orderId}
 attempts.set(key,entry);return entry
 }catch(err){
 const orderId=err?.orderId
 attempts.set(key,{status:'unknown',orderId})
 return reconcile(key,orderId)
 }
 }finally{busy=false}
 }
 return {once,reconcile}
}
