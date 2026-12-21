import {test} from 'node:test'
import assert from 'node:assert/strict'
import {restrictedNetwork} from '../execution.mjs'
const base='https://clob.polymarket.com'
test('deny setup, unsolicited writes, redirects and retries',async()=>{
 const seen=[]
 const gate=restrictedNetwork(async r=>{seen.push(r.redirect)},async()=>{})
 const post=(url=base+'/order')=>gate.fetch(url,{method:'POST'})
 await assert.rejects(post(),/blocked/)
 await gate.once(async()=>{
  assert.equal((await post(base+'/auth/api-key')).status,400)
  for(const url of ['https://relayer-v2.polymarket.com/submit','https://example.org/order'])await assert.rejects(post(url))
  await post()
  await assert.rejects(post(),/blocked/)
 },async()=>{})
 assert.deepEqual(seen,['error'])
})
test('late account or quote change consumes permission without a send',async()=>{
 for(const first of [true,false]){
 let n=0
 const fail=()=>{throw Error('changed')}
 const gate=restrictedNetwork(()=>n++,first?fail:()=>{})
 const post=()=>gate.fetch(base+'/order',{method:'POST'})
 await assert.rejects(gate.once(post,first?()=>{}:fail),/changed/)
 await assert.rejects(post(),/blocked/)
 assert.equal(n,0)
 }
})
