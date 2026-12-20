import test from 'node:test'
import assert from 'node:assert/strict'
import {compare,slot} from '../engine.mjs'
import {frame,insight} from '../analyst.mjs'
const up={qty:10,fee:.1,impact:.05,builder:.005,breakeven:.5155,errs:[]}
const down={...up,fee:.09,breakeven:.5245}
test('lower cost does not imply better payoff',()=>{
 assert.equal(compare(up,down).winner,'Down')
 assert.equal(compare(up,down,.5).reason,'pass')
 assert.equal(compare(up,down,.6).winner,'Up')
 assert.equal(compare(up,down,.4).winner,'Down')
 assert.equal(compare(up,down,.5155).reason,'pass')
})
test('no highlight for missing book or invalid input',()=>{
 for(const x of [NaN,-1,2])assert.equal(compare(up,down,x).reason,'blocked')
 assert.equal(compare(up,{errs:['depth']}).winner,undefined)
})
const start=slot(),now=start*1000+50000
const book={time:now,asks:[[.5,6]],bids:[[.49,4]]}
const s={active:true,start,books:{Up:book,Down:book},privateField:'excluded'}
test('AI receives only public numeric snapshot and rejects expired inputs',()=>{
 const x=frame(s,now)
 assert.deepEqual(Object.keys(x),['secondsLeft','markets'])
 assert.deepEqual(x.markets.Up,{askCents:50,bidCents:49,spreadCents:1,askShares:6,bidShares:4})
 assert.throws(()=>frame(s,now+5000),/stale/)
 assert.throws(()=>frame(s,now+300000),/inactive/)
})
test('cloud timeout does not trigger retries or alter comparison',async t=>{
 t.mock.method(Date,'now',()=>now)
 let calls=0
 await assert.rejects(insight(s,'he',async()=>{calls++;throw Error('timeout')}),/timeout/)
 await assert.rejects(insight(s,'he'),/busy/)
 assert.equal(calls,1)
 assert.equal(compare(up,down,.6).winner,'Up')
})
