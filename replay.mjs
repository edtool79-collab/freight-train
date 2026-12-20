import {quote,compare,round,cfg} from './engine.mjs'
const budget={cash:1000,room:100}
export function replay(start,ticks,rate,rule,delay=cfg.delay){
 const at=start*1000+240000
 const a=ticks.find(x=>x.ts_ms>=at)
 if(!a||a.ts_ms-at>2200)return {skip:'gap'}
 function quotes(r){
 const side=k=>({time:r.ts_ms,min:5,asks:[[r[k+'_ask'],r[k+'_ask_sz']]],bids:[[r[k+'_bid'],r[k+'_bid_sz']]]})
 const books={Up:side('up'),Down:side('down')}
 if(!r.ok||Object.values(books).some(b=>[...b.asks,...b.bids].some(([p,v])=>!(p>0&&p<1&&v>0))))return null
 return ['Up','Down'].map(k=>quote({start,books,active:true,rate},k,10,budget,r.ts_ms))
 }
 const pair=quotes(a)
 if(!pair||pair.some(q=>q.errs.length))return {skip:'book'}
 const side=rule==='cost'?compare(...pair).winner:a.up_ask===a.down_ask?null:a.up_ask>a.down_ask?'Up':'Down'
 if(!side)return {skip:'tie'}
 const i=side==='Up'?0:1
 const b=ticks.find(x=>x.ts_ms>=a.ts_ms+delay)
 if(!b||b.ts_ms-a.ts_ms>delay+2200)return {skip:'delay'}
 const fill=quotes(b)?.[i]
 if(!fill||fill.errs.length)return {skip:'thin'}
 if(fill.total>pair[i].total)return {skip:'cap'}
 return {side,fill,expected:pair[i].total,latency:b.ts_ms-a.ts_ms}
}
export function stats(rows,limited=false){
 let peak=0,dd=0,net=0,gross=0,fees=0,builder=0,spent=0,wins=0,n=0,latency=0,delta=0
 const days={},skip={}
 for(const {start,trade,winner} of rows){
 const day=new Date(start*1000).toISOString().slice(0,10)
 const d=days[day]??={used:0,net:0}
 const {side,fill,expected}=trade
 const reason=trade.skip||(limited&&(d.used+expected>cfg.daily||cfg.initial+net<expected)?'limit':null)
 if(reason){skip[reason]=(skip[reason]||0)+1;continue}
 const win=side===winner,payout=win?10:0,pnl=round(payout-fill.total)
 n++;wins+=Number(win);latency+=trade.latency;delta+=fill.total-expected
 net+=pnl;gross+=payout-fill.value;fees+=fill.fee;builder+=fill.builder;spent+=fill.total
 d.used+=Math.max(0,-pnl);d.net+=pnl
 peak=Math.max(net,peak);dd=Math.max(dd,peak-net)
 }
 return {windows:rows.length,n,wins,winPct:n?round(100*wins/n):null,breakEven:n?round(spent*10/n):null,net:round(net),gross:round(gross),fees:round(fees),builder:round(builder),spent:round(spent),drawdown:round(dd),avgMs:n?Math.round(latency/n):null,delta:round(delta),skip,daily:Object.entries(days).map(([key,d])=>[key,round(d.net)])}
}
