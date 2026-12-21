import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRehearsal,officialTransport} from '../execution.mjs'
const start=1800000000,at=start*1000+9000
const order={key:'a',start,side:'Up',qty:10,approvedBps:10}
function setup({consent=true,timeout=false,move=false,reject=false,storage,amount='5000000',received='10000000'}={}){
 let n=at,sends=0,lookups=0,signs=0
 const api=createRehearsal({storage,
 now:()=>n,paused:()=>false,ledger:()=>[],
 book:async()=>({ids:{Up:'123'},start,active:true,rate:.05,books:{Up:{time:at,asks:[[.5,20]],bids:[[.49,20]],min:5}}}),
 read:async url=>({ok:true,json:async()=>url.endsWith('geoblock')?{country:'ES',blocked:false}:{builder_taker_fee_rate_bps:10,builder_maker_fee_rate_bps:0}}),
 confirm:async x=>{assert.equal(x.request.maxSpend,5.13);assert.equal(x.fee,.005);return consent},
 transport:{
 sign:async r=>{signs++;if(move)n+=300000;return {builder:r.builderCode,tokenId:r.assetId,side:r.side,orderType:r.orderType,makerAmount:amount,takerAmount:received}},
 send:async()=>{sends++;if(timeout)throw Object.assign(Error('timeout'),{orderId:'sim'});return reject?{ok:false,code:'REJECTED'}:{ok:true,orderId:'sim'}},
 lookup:async()=>{lookups++;return undefined}
 }})
 return {api,count:()=>[signs,sends,lookups]}
}
test('mismatched raw amounts never reach the transport',async()=>{
 for(const opts of [{amount:'5000001'},{received:'9999999'},{amount:'1.2'}]){
 const {api,count}=setup(opts)
 await assert.rejects(api.once(order),/amount mismatch/)
 assert.deepEqual(count(),[1,0,0])
 }
})
test('production transport locked, one explicit simulated confirmation',async()=>{
 await assert.rejects(officialTransport(null),/disabled/)
 const {api,count}=setup()
 assert.equal((await api.once(order)).status,'submitted')
 await assert.rejects(api.once(order),/duplicate/)
 assert.deepEqual(count(),[1,1,0])
})
test('explicit exchange rejection is distinct from ambiguous delivery',async()=>{
 const {api,count}=setup({reject:true})
 assert.equal((await api.once(order)).status,'rejected')
 assert.deepEqual(count(),[1,1,0])
})
test('persistent unknown prevents re-submission after restart',async()=>{
 const storage={getItem(){return this.saved},setItem(_,s){this.saved=s}}
 await setup({timeout:true,storage}).api.once(order)
 const next=setup({storage})
 await assert.rejects(next.api.once({...order,key:'new'}),/unresolved/)
 assert.deepEqual(next.count(),[0,0,0])
})
test('ambiguity locks subsequent tickets, reconciliation never retries',async()=>{
 const {api,count}=setup({timeout:true})
 assert.equal((await api.once(order)).status,'unknown')
 await assert.rejects(api.once({...order,key:'other'}),/unresolved/)
 assert.deepEqual(count(),[1,1,1])
})
test('reject before signing or on rollover before sending',async()=>{
 const a=setup({consent:false}),b=setup({move:true})
 await assert.rejects(a.api.once(order),/declined/)
 await assert.rejects(b.api.once(order),/blocked/)
 assert.deepEqual(a.count(),[0,0,0]);assert.deepEqual(b.count(),[1,0,0])
})
