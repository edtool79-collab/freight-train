import {slot,normalize,result} from './engine.mjs'
const gamma='https://gamma-api.polymarket.com/events/slug/btc-updown-5m-',coin='https://api.exchange.coinbase.com/products/BTC-USD/'
export async function get(url,ms=4900){
 const r=await fetch(url,{signal:AbortSignal.timeout(ms),cache:'no-store',redirect:'manual',headers:{accept:'application/json'}})
 if(!r.ok)throw Error('offline')
 return r.json()
}
export const event=start=>get(gamma+start)
let meta,spot,history=[],histAt=0,prevCheck=0
export async function metadata(start){
 const e=await event(start),m=e.markets?.[0],ids=m.version==='v2'?m.positionIds:JSON.parse(m.clobTokenIds),labels=JSON.parse(m.outcomes)
 if(e.slug!=='btc-updown-5m-'+start||Date.parse(e.endDate)!==(start+300)*1000||ids.length!==2||!ids.every(x=>/^\d{1,85}$/.test(x))||ids[0]===ids[1]||!labels.includes('Up')||!labels.includes('Down'))throw Error('invalid')
 const f=m.feeSchedule
 const rate=m.feesEnabled===false?0:m.feesEnabled===true&&f?.exponent===1&&f.takerOnly===true&&typeof f.rate==='number'?f.rate:null
 const rule=/60-second/i.test(m.description)&&/chainlink/i.test(m.description)&&/greater than or equal/i.test(m.description)
 const open=e.eventMetadata?.priceToBeat
 return {start,active:!!(rule&&m.active&&m.acceptingOrders&&!m.archived&&!m.closed),rate,condition:m.conditionId,ids:{Up:ids[labels.indexOf('Up')],Down:ids[labels.indexOf('Down')]},target:open>0?Number(open):null,source:open>0?'event':null,loaded:Date.now()}
}
async function prior(start){
 if(meta?.start!==start||meta.target||Date.now()-prevCheck<9000)return
 prevCheck=Date.now()
 const e=await event(start-300)
 if(meta?.start===start&&!meta.target&&result(e,start-300)&&Date.parse(e.endDate)===start*1000&&/60-second/i.test(e.markets[0].description)&&/chainlink/i.test(e.markets[0].description)&&Number(e.eventMetadata?.finalPrice)>0){
 meta.target=Number(e.eventMetadata.finalPrice);meta.source='previous'
 }
}
export async function market(fresh=false){
 const start=slot()
 if(fresh||meta?.start!==start||Date.now()-meta.loaded>12000){
  const next=await metadata(start)
  if(start!==slot())throw Error('rolled')
  if(meta?.start!==start)prevCheck=0
  if(!next.target&&meta?.start===start){next.target=meta.target;next.source=meta.source}
  meta=next
 }
 prior(start).catch(()=>{})
 const m=meta
 const [up,down]=await Promise.all(['Up','Down'].map(async side=>{
 const id=m.ids[side],b=await get('https://clob.polymarket.com/book?token_id='+id,3200)
 return normalize(b,id,m.condition)
 }))
 if(slot()!==start)throw Error('rolled')
 return {start,active:m.active,rate:m.rate,ids:m.ids,target:m.target,source:m.source,books:{Up:up,Down:down}}
}
export async function updateSpot(){
 const now=Date.now()
 if(now-histAt>30000){
 histAt=now
 const params=new URLSearchParams({granularity:60,start:new Date(now-46*60000).toISOString(),end:new Date(now).toISOString()})
 get(coin+'candles?'+params).then(rows=>{
 const clean=rows.filter(x=>x.slice(0,5).every(Number.isFinite)).map(x=>x.slice(0,5)).reverse()
 if(clean.length)history=clean
 }).catch(()=>{})
 }
 const price=await get(coin+'ticker',3000)
 const value=Number(price.price),time=Date.parse(price.time)
 if(value>0&&Number.isFinite(time)&&(!spot||spot.time<time))spot={value,time}
}
export function chart(){
 const candles=history.map(r=>r.slice())
 if(spot){
 const t=Math.floor(spot.time/60000)*60,p=spot.value,last=candles.at(-1)
 if(!last||last[0]<t)candles.push([t,p,p,p,p])
 else if(last[0]===t){last[1]=Math.min(last[1],p);last[2]=Math.max(last[2],p);last[4]=p}
 }
 return {spot,candles}
}
