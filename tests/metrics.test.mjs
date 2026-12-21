import test from 'node:test'
import assert from 'node:assert/strict'
import {dimensions,toolCount} from '../metrics.mjs'
test('store fixed labels only',()=>{
 const m={page:'lab',consent:true,event:'ask_bot_question',src:'x',category:'even'}
 assert.equal(dimensions(m,'freight-train'),'freight-train|ask_bot_question|lab|x|even')
 for(const d of [{ip:'ip'},{question:'abc'},{category:'secret'},{consent:false},{src:'a/b'},{page:'?account'}])assert.equal(dimensions({...m,...d},'freight-train'),undefined)
})
test('only known tool names are counted',async()=>{
 const keys=[],tasks=[]
 for(const name of ['btc_compare','bogus'])toolCount({prepare:()=>({bind:k=>({run:()=>keys.push(k)})})},{waitUntil:p=>tasks.push(p)},'freight-train',{method:'tools/call',params:{name,arguments:{ignored:'private'}}},{result:{}},['btc_compare'])
 await Promise.all(tasks)
 assert.deepEqual(keys,['freight-train|mcp|btc_compare|ok|-'])
})
