import {liveEnabled,preview} from './builder.mjs'
import {cfg,slot,quote,funds} from './engine.mjs'
import {builderCode} from './routing.mjs'

// Use existing accounts only. Session credentials stay in SDK memory.
export async function officialTransport(client){
 if(!liveEnabled)throw Error('live trading disabled')
 const api=await import('@polymarket/client/actions')
 return {
  sign:request=>api.createMarketOrder(client,request),
  send:order=>api.postOrder(client)(order),
  lookup:orderId=>api.fetchOrder(client,{orderId})
 }
}
export function restrictedNetwork(network,verify){
 let armed=false,busy=false,finalCheck
 return {
  async fetch(input,init){
   const request=new Request(input,init)
   const url=new URL(request.url)
   // SDK 0.24 falls back to signed GET /auth/derive-api-key on 400.
   // Reject creation locally, never send it to the exchange.
   if(request.method==='POST'&&url.href==='https://clob.polymarket.com/auth/api-key')
    return Response.json({error:'Key creation disabled locally'},{status:400})
   if(!['https://clob.polymarket.com','https://relayer-v2.polymarket.com','https://gamma-api.polymarket.com'].includes(url.origin))throw Error('unexpected host')
   if(request.method!=='GET'){
    if(!armed||request.method!=='POST'||url.href!=='https://clob.polymarket.com/order')throw Error('write blocked')
    armed=false
    await verify()
    await finalCheck()
   }
   return network(new Request(request,{redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.any([request.signal,AbortSignal.timeout(6000)])}))
  },
  async once(send,recheck){
   if(busy)throw Error('duplicate')
   finalCheck=recheck
   busy=armed=true
   try{return await send()}finally{busy=armed=false}
  }
 }
}
export async function walletTransport(provider,wallet,read=fetch){
 if(!liveEnabled)throw Error('live trading disabled')
 const {checkRegion}=await import('./builder.mjs')
 const {createWalletClient,custom}=await import('viem')
 const {polygon}=await import('viem/chains')
 const {signerFrom}=await import('@polymarket/client/viem')
 const {createSecureClient}=await import('@polymarket/client')
 const {fetchClosedOnlyMode}=await import('@polymarket/client/actions')
 const [account]=await provider.request({method:'eth_accounts'})
 if(!/^0x[0-9a-f]{40}$/i.test(account)||!/^0x[0-9a-f]{40}$/i.test(wallet))throw Error('wallet')
 async function verify(){
 const g=await read('https://polymarket.com/api/geoblock',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4500)})
 if(!g.ok)throw Error('location')
 checkRegion(await g.json())
 if(Number(await provider.request({method:'eth_chainId'}))!==137||(await provider.request({method:'eth_accounts'}))[0]!==account)throw Error('wallet changed')
 }
 await verify()
 const signer=signerFrom(createWalletClient({account,chain:polygon,transport:custom(provider,{retryCount:0})}))
 const gate=restrictedNetwork(read,verify)
 const client=await createSecureClient({signer,wallet,fetch:gate.fetch})
 if(client.account.wallet.toLowerCase()!==wallet.toLowerCase())throw Error('wallet mismatch')
 const transport=await officialTransport(client)
 async function allowed(){
 await verify()
 if(await fetchClosedOnlyMode(client)!==false)throw Error('close only')
 }
 const approved=new WeakSet()
 return {lookup:transport.lookup,sign:async r=>{await allowed();const o=await transport.sign(r);approved.add(o);return o},send:async (o,recheck)=>{
  if(!approved.delete(o))throw Error('unapproved or duplicate')
  await allowed()
  return gate.once(()=>transport.send(o),recheck)
 }}
}

export function createRehearsal({read,book,now=Date.now,paused,ledger,confirm,transport,storage}){
 const storageSlot='freight-train.pending.v1'
 const attempts=new Map(storage?JSON.parse(storage.getItem(storageSlot)||'[]'):[])
 function record(key,value){
 attempts.set(key,value)
 if(storage)storage.setItem(storageSlot,JSON.stringify([...attempts]))
 }
 let busy=false
 async function reconcile(key,orderId){
 const entry=attempts.get(key)
 if(!entry||entry.status!=='unknown'||!orderId||entry.orderId!==orderId)return {status:'unknown'}
 try{
 const info=await transport.lookup(orderId)
 if(info?.id===orderId&&info.status){
 const observation={status:'observed',exchangeStatus:info.status,orderId}
 if(['CANCELED','CANCELLED','EXPIRED'].includes(String(info.status).toUpperCase())&&['0',0].includes(info.sizeMatched))record(key,observation)
 return observation
 }
 }catch{}
 return {status:'unknown'}
 }
 async function once({key,start,side,qty,approvedBps}){
 if(busy||attempts.has(key)||[...attempts.values()].some(x=>['unknown','submitted'].includes(x.status)))throw Error('duplicate or unresolved')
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
 if(paused()||start!==slot(now()))throw Error('blocked')
 if(signed.builder!==builderCode||signed.tokenId!==positionID||signed.orderType!=='FOK'||signed.side!=='BUY'||signed.postOnly===true)throw Error('mismatch')
 const units=v=>{if(typeof v!=='string'||!/^[1-9][0-9]{0,20}$/.test(v))throw Error('amount mismatch');return BigInt(v)}
 const spend=units(signed.makerAmount),received=units(signed.takerAmount)
 if(spend>BigInt(Math.round(q.value*1e6))||received<BigInt(qty)*1000000n||spend*1000000n>received*BigInt(Math.round(price*1e6)))throw Error('amount mismatch')
 await inspect()
 const updated=await book()
 if(updated.start!==start||updated.ids[side]!==positionID||updated.rate!==s.rate||paused())throw Error('market changed')
 const fresh=quote(updated,side,qty,funds(ledger(),now()),now())
 if(fresh.errs.length||fresh.value>q.value||fresh.fills.at(-1)[0]>price||fresh.value+fresh.fee+fresh.value*approvedBps/10000>total+1e-8)throw Error('quote changed')
 record(key,{status:'unknown',total})
 try{
 const receipt=await transport.send(signed,async()=>{
 await inspect()
 const latest=await book()
 if(latest.start!==start||latest.ids[side]!==positionID||latest.rate!==s.rate||paused()||slot(now())!==start)throw Error('market changed')
 const final=quote(latest,side,qty,funds(ledger(),now()),now())
 if(final.errs.length||final.value>q.value||final.fills.at(-1)[0]>price||final.value+final.fee+final.value*approvedBps/10000>total+1e-8)throw Error('quote changed')
 })
 if(receipt?.ok===false){
 const rejected={status:'rejected',code:receipt.code}
 record(key,rejected);return rejected
 }
 if(receipt?.ok!==true||!receipt.orderId)return {status:'unknown'}
 const entry={status:'submitted',orderId:receipt.orderId,total}
 record(key,entry);return entry
 }catch(err){
 const orderId=err?.orderId
 record(key,{status:'unknown',orderId,total})
 return reconcile(key,orderId)
 }
 }finally{busy=false}
 }
 return {once,reconcile}
}
