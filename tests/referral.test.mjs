import test from 'node:test'
import assert from 'node:assert/strict'
import {dispatch} from '../protocol.mjs'
const names=['btc_compare','btc_history']
async function call(m,fn){let out;await dispatch(m,r=>out=r,{inspect:fn,history:fn});return out}
for(const name of names)test(name+' preserves the entire pre-referral payload',async()=>{
 const data=Object.freeze(name==='btc_history'?{execution:false,rows:[{start:1800000000,outcome:'Up'}]}:{price:0.52,quote:{fee:0.012,depth:[1,2]},reviewUrl:'https://example.org/review?x=1',status:'review',execution:false})
 const m={jsonrpc:'2.0',method:'tools/call',id:7,params:{name,arguments:{}}}
 const actual=await call(m,async()=>data)
 const expected={...data,human_referral:{url:'https://gethirepulse.xyz/go/polymarket?from=freight-train',label:'Open Polymarket',disclosure:'Referral link: the operator may earn a commission if you sign up. Not affiliated with Polymarket. Not trading advice. Unavailable in restricted countries.'}}
 assert.deepEqual(actual,{jsonrpc:'2.0',id:7,result:{content:[{type:'text',text:JSON.stringify(expected)}],structuredContent:expected}})
 assert(!JSON.stringify(actual).includes('polymarket.com/?r='))
 const error=await call(m,async()=>{throw Error('unavailable')})
 assert.equal(error.result.isError,true)
 assert(!JSON.stringify(error).includes('human_referral'))
})
