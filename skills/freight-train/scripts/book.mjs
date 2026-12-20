async function read(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(5000),redirect:'error'})
 if(!r.ok)throw Error()
 return r.json()
}
const start=Math.floor(Date.now()/300000)*300,slug='btc-updown-5m-'+start
try{
 const e=await read('https://gamma-api.polymarket.com/events/slug/'+slug),m=e.markets[0]
 const ids=m.version==='v2'?m.positionIds:JSON.parse(m.clobTokenIds),labels=JSON.parse(m.outcomes)
 if(e.slug!==slug||!m.active||m.closed||!m.acceptingOrders||Date.parse(e.endDate)!==(start+300)*1000||ids.length!==2||ids[0]===ids[1])throw Error()
 const f=m.feeSchedule,rate=m.feesEnabled===false?0:f?.exponent===1&&f.takerOnly===true?f.rate:null
 if(!Number.isFinite(rate)||rate<0||rate>1)throw Error()
 const books=await Promise.all(['Up','Down'].map(async side=>{
 const id=ids[labels.indexOf(side)]
 if(!/^\d+$/.test(id))throw Error()
 const b=await read('https://clob.polymarket.com/book?token_id='+id)
 if(b.market!==m.conditionId||b.asset_id!==id)throw Error()
 const row=b.asks.sort((x,y)=>x.price-y.price)[0],ask=Number(row.price),bid=Math.max(...b.bids.map(r=>Number(r.price))),shares=Number(row.size)
 if(!(0<bid&&bid<ask&&ask<1&&shares>0&&Number.isFinite(shares)))throw Error()
 return {side,bookTime:Number(b.timestamp),ask,bid,shares,spread:+(ask-bid).toFixed(5),estimatedBreakEvenPct:+(100*(ask+ask*(1-ask)*rate+ask*.001)).toFixed(5)}
 }))
 const now=Date.now()
 if(now/1000<start||now/1000>=start+300||books.some(b=>!(b.bookTime>=now-4500&&b.bookTime<=now+1000)))throw Error()
 console.log(JSON.stringify({status:'ok',slug,startUTC:new Date(start*1000),endUTC:new Date((start+300)*1000),observedUTC:new Date(now),simulatedBuilderBps:10,books}))
}catch{console.log(JSON.stringify({status:'unavailable',slug}));process.exitCode=1}
