import {cfg,slot,quote,round,result} from './engine.mjs'
import {market,event} from './market.mjs'
import {feeStatus} from './builder.mjs'
import {builderCode} from './routing.mjs'
const home='https://edtool79-collab.github.io/freight-train/'
export function metrics(book){
 const sum=rows=>round(rows.slice(0,3).reduce((n,[,qty])=>n+qty,0))
 const bids=sum(book.bids),asks=sum(book.asks)
 return {bidShares3:bids,askShares3:asks,bidFraction:bids+asks?round(bids/(bids+asks)):null}
}
export function report(s,bps,{shares=10,upProbability:p=null}={},now=Date.now()){
 if(!Number.isSafeInteger(shares)||shares<1||shares>200||p!==null&&(!Number.isFinite(p)||p<0||p>1))throw Error('invalid input')
 const base={execution:false,observedAt:now,shares,upProbability:p,windowStart:slot(now),windowEnd:slot(now)+300}
 if(s?.start!==slot(now)||!s.active||!Number.isInteger(bps)||bps<0||bps>100)return {...base,status:'wait',reason:'market_or_fee_unavailable'}
 const expires=Math.min((s.start+300-cfg.cutoff)*1000,...['Up','Down'].map(k=>s.books[k].time+cfg.maxAge))
 const sides={}
 for(const k of ['Up','Down']){
 const b=s.books[k],q=quote(s,k,shares,{cash:100,room:100},now)
 if(q.errs.length){sides[k]={errors:q.errs};continue}
 const builder=round(q.value*bps/10000),total=round(q.value+builder+q.fee)
 if(total>100){sides[k]={errors:['cash']};continue}
 sides[k]={bookTime:b.time,ask:b.asks[0][0],bid:b.bids[0][0],depth:metrics(b),avg:q.avg,levels:q.fills.length,depthCostIncluded:q.impact,venueFee:q.fee,builderFee:builder,total,breakEven:round(total/shares),ifCorrect:round(shares-total),ifWrong:-total,scenarioEV:p===null?null:round((k==='Up'?p:1-p)*shares-total)}
 }
 const ready=expires>now&&!sides.Up.errors&&!sides.Down.errors
 if(ready)for(const k of ['Up','Down'])sides[k].reviewUrl=home+'#review='+s.start+'-'+k+'-'+shares+'-'+expires
 return {...base,status:ready?'review':'wait',expiresAt:ready?expires:null,takerBps:bps,sides}
}
let pending,cache,until=0
export async function inspect(args={}){
 if(!pending&&Date.now()>=until)pending=Promise.all([market(),feeStatus(builderCode)]).then(([s,f])=>{cache=[s,f.taker];until=Date.now()+800}).catch(()=>{cache=null;until=Date.now()+1200}).finally(()=>pending=null)
 await pending
 return report(cache?.[0],cache?.[1],args)
}
export async function history(count=6){
 if(!Number.isInteger(count)||count<1||count>12)throw Error('invalid count')
 const anchor=slot(),rows=[]
 for(let i=1;i<=count;i+=3)rows.push(...await Promise.all(Array.from({length:Math.min(3,count-i+1)},async(_,j)=>{
 const start=anchor-300*(i+j)
 try{return {start,outcome:result(await event(start),start)??'pending'}}catch{return {start,outcome:'unavailable'}}
 })))
 return {execution:false,rows}
}
