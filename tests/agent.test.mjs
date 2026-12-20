import {test} from 'node:test'
import assert from 'node:assert/strict'
import {report} from '../agent.mjs'
const start=1800000000,at=start*1000+4000
const b={time:at,asks:[[.5,6],[.52,7]],bids:[[.49,8]],min:5}
const s={start,active:true,books:{Up:b,Down:b},rate:.05}
test('quotes use current fees and preserve depth and window',()=>{
 const a=report(s,0,{},at),c=report(s,10,{upProbability:.6},at)
 assert.equal(a.sides.Up.builderFee,0)
 assert.equal(c.sides.Up.builderFee,.00508)
 assert.equal(c.sides.Up.levels,2)
 assert.ok(c.sides.Up.scenarioEV>0)
 assert.equal(a.sides.Up.scenarioEV,null)
 assert.match(a.sides.Up.reviewUrl,/1800000000-Up-10-/)
 assert.equal(a.execution,false)
})
test('one stale side, missing rates, closing windows and invalid inputs',()=>{
 for(const r of [report({...s,books:{Up:b,Down:{...b,time:at-4900}}},0,{},at),report(s,null,{},at),report(s,0,{},at+300000),report(s,0,{shares:50},at)]){
 assert.equal(r.status,'wait');assert.equal(r.sides?.Up?.reviewUrl,undefined)
 }
 assert.throws(()=>report(s,0,{upProbability:2},at))
})
