import test from 'node:test'
import assert from 'node:assert/strict'
import {replay,stats} from '../replay.mjs'
const t=1800000000
const tick=(ms,p=.6)=>({ok:1,ts_ms:t*1000+240000+ms,up_bid:p-.01,up_ask:p,down_bid:1-p,down_ask:1.01-p,up_ask_sz:20,up_bid_sz:20,down_ask_sz:20,down_bid_sz:20})
const run=(...tail)=>replay(t,[tick(0),...tail],.01,'favorite')
test('no fill on touch, stale book or higher price',()=>{
 assert.equal(run(tick(849)).skip,'delay')
 assert.equal(run(tick(3600)).skip,'delay')
 assert.equal(run(tick(900,.61)).skip,'cap')
 assert.equal(run({...tick(900),up_ask_sz:9}).skip,'thin')
})
test('decision frozen at 240 seconds, settlement separate',()=>{
 const trade=run(tick(450,.2),tick(1000,.4))
 assert.equal(trade.side,'Up')
 assert.equal(trade.fill.avg,.4)
 const rows=['Down','Up'].map(winner=>({start:t,trade,winner}))
 const r=stats(rows)
 assert.equal(r.net,1.944)
 assert.equal(r.drawdown,4.028)
 assert.equal(r.wins,1)
})
