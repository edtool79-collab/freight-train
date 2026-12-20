import test from 'node:test'
import assert from 'node:assert/strict'
import {normalize,quote,slot,funds,authorize,result,settle,portfolio,byBudget} from '../engine.mjs'
const start=1800000000,now=start*1000+40000
const book={time:now,bids:[[.48,40]],asks:[[.5,6],[.52,5]],min:5}
const s={start,books:{Up:book,Down:book},rate:.05,active:true}
const a={start,key:'12345678-1234-4234-8234-123456789012',cap:8,qty:10,side:'Up',seen:now}
const calc=(x={},n=10,t=now)=>quote({...s,books:{Up:{...book,...x}}},'Up',n,funds([],now),t)
test('budget accounts for depth, both fees, minimums and stale books',()=>{
 const calcBudget=(b,time=now)=>byBudget(s,'Up',b,funds([],time),time)
 assert.equal(calcBudget(2).errs[0],'moreBudget')
 assert.equal(calcBudget(5).qty,9)
 assert.equal(calcBudget(100).qty,11)
 assert.ok(calcBudget(20,now+5000).errs.includes('stale'))
 for(let i=300;i<600;i++){
 const r=calcBudget(i/100)
 assert.ok(r.total<=i/100)
 if(r.qty<11)assert.ok(calc({},r.qty+1).total>i/100)
 }
})
test('sort and verify both identifiers',()=>{
 const r={asset_id:'2',market:'event',timestamp:now,bids:[{price:.45,size:1},{price:.49,size:2}],asks:[{price:.52,size:2},{price:.5,size:5}]}
 assert.equal(normalize(r,'2','event').bids[0][0],.49)
 assert.equal(normalize(r,'2','event').asks[0][0],.5)
 assert.throws(()=>normalize(r,'3','event'))
 assert.throws(()=>normalize(r,'2','wrong'))
})
test('actual quantity per price level and fees',()=>{
 const q=calc();assert.deepEqual(q.errs,[])
 assert.deepEqual(q.fills,[[.5,6],[.52,4]])
 assert.equal(q.value,5.08);assert.equal(q.avg,.508);assert.equal(q.impact,.08)
 assert.equal(q.fee,.12492);assert.equal(q.builder,.00508)
 assert.equal(q.total,5.21);assert.equal(q.breakeven,.521)
})
test('touch alone cannot fill',()=>{assert(calc({},12).errs.includes('depth'));assert.equal(calc({},12).total,undefined)})
test('wide or crossed or missing quotes',()=>{
 assert(calc({bids:[[.43,1]]}).errs.includes('wide'))
 assert(calc({bids:[[.51,1]]}).errs.includes('empty'))
 assert(calc({asks:[]}).errs.includes('empty'))
})
test('missing rate or missing timestamp and old data',()=>{
 assert(quote({...s,rate:null},'Up',10,funds([]),now).errs.includes('fees'))
 for(const time of [undefined,now-4501,now+5000])assert(calc({time}).errs.includes('stale'))
})
test('cutoff and exact rollover',()=>{
 const edge=(start+300)*1000
 assert.equal(slot(edge-1),start);assert.equal(slot(edge),start+300)
 assert(calc({time:edge-20000},10,edge-20000).errs.includes('late'))
 assert.throws(()=>authorize(s,a,[],edge),/rolled/)
})
test('duplicate ID, paused, invalid size, cap, and quote expiry',()=>{
 assert.throws(()=>authorize(s,a,[{id:a.key}],now),/duplicate/)
 assert.throws(()=>authorize({...s,paused:true},a,[],now),/paused/)
 assert.throws(()=>authorize(s,{...a,qty:201},[],now),/size/)
 assert.throws(()=>authorize(s,{...a,cap:5},[],now),/cap/)
 assert.throws(()=>authorize(s,{...a,seen:now-12001},[],now),/stale/)
})
test('risk budget persists across UTC midnight for unsettled trades',()=>{
 const rows=[{net:null,total:40},{net:-58,settled:new Date(now).toISOString()}]
 assert.equal(funds(rows,now).room,2);assert.equal(funds(rows,now+86400000).room,60)
 assert.throws(()=>authorize(s,a,rows,now),/daily/)
})
test('unclosed market and price extremes do not settle',()=>{
 const e={slug:'btc-updown-5m-'+start,markets:[{closed:false,outcomes:'["Up","Down"]',outcomePrices:'["1","0"]'}]}
 assert.equal(result(e,start),null);e.markets[0].closed=true
 assert.equal(result(e,start),'Up');assert.equal(result(e,start+300),null)
 e.markets[0].outcomePrices='["0.999","0.001"]';assert.equal(result(e,start),null)
})
test('official payout, net and idempotent settlement',()=>{
 const row={start,net:null,side:'Up',qty:10,total:5.21}
 const end=now+300000
 assert.equal(settle(row,'Up',now).net,null)
 const closed=settle(row,'Up',end);assert.equal(closed.net,4.79)
 assert.equal(settle(closed,'Down',end).net,4.79)
 assert.equal(settle(row,'Down',end).net,-5.21)
})
test('public results exclude unrelated markets and do not subtract fees twice',()=>{
 const rows=[{event_slug:'btc-updown-5m-1800000000',status:'CLOSED',realized_pnl:'1.2',unrealized_pnl:0,entry_fees_usdc:'.03',outcome:'Up'},{event_slug:'unrelated'}]
 const w=portfolio(rows);assert.equal(w.realized,1.2);assert.equal(w.positions,1);assert.equal(w.positive,1)
})
