import test from 'node:test'
import assert from 'node:assert/strict'
import {explain} from '../flash.mjs'
const m={question:'Explain the spread',lang:'en',shares:10}
const side={ask:.52,bid:.51,avg:.52,venueFee:.01,builderFee:0,total:5.21,breakEven:.521,depth:{askShares3:20},reviewUrl:'PRIVATE'}
const ctx={token:'fixture',now:()=>1800000000100,book:async()=>({status:'review',observedAt:1800000000000,expiresAt:1800000004500,windowStart:1800000000,sides:{Up:side,Down:side}})}
test('only numeric snapshot and question sent to fixed model',async()=>{
 let seen
 const r=await explain(m,{...ctx,read:async(u,o)=>{seen=[u,o];return Response.json({model:'deepseek-v4.1-flash',message:{content:'A narrow gap reduces friction.'}})}})
 assert.equal(r.status,200);assert.equal(seen[0],'https://ollama.com/api/chat');assert(!seen[1].body.includes('PRIVATE'));assert(!JSON.stringify(r).includes('fixture'))
})
test('invalid inputs, missing key and stale books do not reach model',async()=>{
 let calls=0;const read=()=>{calls++}
 for(const v of [{shares:0},{question:'https://example.com'},{wallet:true},{question:' '},{lang:'fr'}])assert.equal((await explain({...m,...v},{...ctx,read})).status,400)
 assert.equal((await explain(m,{...ctx,read,token:null})).status,503)
 assert.equal((await explain(m,{...ctx,read,now:()=>1800000010000})).status,409)
 assert.equal(calls,0)
})
test('provider outage or unexpected content fails closed',async()=>{
 for(const read of [async()=>{throw Error('offline')},async()=>Response.json({model:'deepseek-v4.1-flash',message:{content:'https://example.com'}})])assert.equal((await explain(m,{...ctx,read})).status,503)
})
