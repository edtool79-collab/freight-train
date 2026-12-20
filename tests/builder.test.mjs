import test from 'node:test'
import assert from 'node:assert/strict'
import {preview,submit,checkRegion} from '../builder.mjs'
test('close-only regions and missing location fail closed',()=>{
 for(const country of ['DE','US','CA','UA','XX'])assert.throws(()=>checkRegion({country,blocked:false}))
 assert.throws(()=>checkRegion({country:'CA',region:'ON',blocked:false}))
})
const input={positionID:'123',price:.5,size:10,builderCode:'0x'+'1'.repeat(64),approvedBps:10}
const fake=(blocked=false,bps=10)=>async url=>({ok:true,json:async()=>url.endsWith('geoblock')?{country:'ES',blocked}:{builder_taker_fee_rate_bps:bps,builder_maker_fee_rate_bps:0}})
test('read-only V2 preview, no signing or submission',async()=>{
 const p=await preview(input,fake())
 assert.equal(p.fee,.005);assert.equal(p.order.builderCode,input.builderCode)
 assert.equal(p.liveEnabled,false);assert.throws(submit,/disabled/)
})
test('rejects restricted and unknown geography, changed rates and timeout',async()=>{
 for(const flag of [true,null])await assert.rejects(preview(input,fake(flag)),/restricted/)
 await assert.rejects(preview(input,fake(false,11)),/rate changed/)
 let n=0
 await assert.rejects(preview(input,async()=>{n++;throw Error('timeout')}),/timeout/)
 assert.equal(n,1)
})
