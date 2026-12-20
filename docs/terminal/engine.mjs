export const cfg=Object.freeze({initial:1000,bps:10,delay:850,maxAge:4500,spread:.04,cutoff:20,maxShares:200,maxCost:100,daily:100})
export const round=n=>Math.round(n*1e8)/1e8
export const slot=(ms=Date.now())=>Math.floor(ms/300000)*300
export function normalize(b,id,condition){
 if(b?.asset_id!==id||b.market!==condition)throw Error('identity')
 const parse=(rows,dir)=>rows.map(r=>{
  const p=Number(r.price),s=Number(r.size)
  if(!(p>0&&p<1&&s>0&&Number.isFinite(s)))throw Error('invalid')
  return [p,s]
 }).sort((a,b)=>dir*(a[0]-b[0]))
 return {asks:parse(b.asks,1),bids:parse(b.bids,-1),time:Number(b.timestamp),min:Number(b.min_order_size)}
}
export function funds(rows,now=Date.now()){
 const date=new Date(now).toISOString().slice(0,10)
 let net=0,reserved=0,used=0
 for(const r of rows){
  if(r.net===null)reserved+=r.total
  else{net+=r.net;if(r.settled?.startsWith(date))used+=Math.max(0,-r.net)}
 }
 return {cash:round(cfg.initial+net-reserved),net:round(net),reserved:round(reserved),room:round(Math.max(0,cfg.daily-used-reserved))}
}
export function quote(snapshot,side,qty,money,now=Date.now()){
 const errs=[],book=snapshot?.books?.[side]
 if(!book)return {errs:['offline']}
 const {asks,bids,time,min}=book,rate=snapshot.rate
 if(snapshot.start!==slot(now))errs.push('rolled')
 if((snapshot.start+300)*1000-now<=cfg.cutoff*1000)errs.push('late')
 if(!Number.isFinite(time)||now-time>cfg.maxAge||time-now>1000)errs.push('stale')
 if(snapshot.paused)errs.push('paused')
 if(!snapshot.active)errs.push('inactive')
 if(!Number.isFinite(rate)||rate<0||rate>1)errs.push('fees')
 if(!Number.isSafeInteger(qty)||!Number.isFinite(min)||min<=0||qty<min||qty>cfg.maxShares)errs.push('size')
 const ask=asks[0]?.[0],bid=bids[0]?.[0]
 if(!ask||!bid||ask<=bid)errs.push('empty')
 else if(ask-bid>cfg.spread+1e-9)errs.push('wide')
 let remain=qty,value=0,fee=0
 const fills=[]
 if(!errs.includes('size'))for(const [price,available] of asks){
  const take=Math.min(remain,available)
  value+=price*take;fee+=price*(1-price)*rate*take
  fills.push([price,round(take)]);remain-=take
  if(remain<1e-8)break
 }
 if(remain>1e-8)errs.push('depth')
 if(errs.some(k=>['fees','size','depth','empty'].includes(k)))return {errs}
 const builder=round(value*cfg.bps/10000),total=round(value+fee+builder)
 if(total>cfg.maxCost||total>money.cash)errs.push('cash')
 if(total>money.room)errs.push('daily')
 return {errs,qty,value:round(value),avg:round(value/qty),impact:round(value-ask*qty),fee:round(fee),builder,total,breakeven:round(total/qty),fills,time}
}
export function byBudget(s,side,budget,money,at){
 const min=Math.max(1,Math.ceil(s?.books?.[side]?.min))
 if(!Number.isFinite(min)||!Number.isFinite(budget)||budget<=0)return {errs:['offline']}
 let lo=min,hi=cfg.maxShares,found
 while(lo<=hi){
 const mid=Math.floor((lo+hi)/2),q=quote(s,side,mid,money,at)
 if(!q.errs.length&&q.total<=budget){found=q;lo=mid+1}else hi=mid-1
 }
 if(found)return found
 const q=quote(s,side,min,money,at)
 return q.errs.length?q:{errs:['moreBudget']}
}
export function compare(up,down,p=null){
 const blocked=up.errs.length||down.errs.length||p!==null&&!(Number.isFinite(p)&&p>=0&&p<=1)
 if(blocked)return {reason:'blocked',scores:[]}
 const scores=[up,down].map((q,i)=>round(p===null?(q.impact+q.fee+q.builder)/q.qty:(i?1-p:p)-q.breakeven))
 const [a,b]=scores
 if(p!==null&&Math.max(a,b)<=0)return {reason:'pass',scores}
 if(a===b)return {reason:'equal',scores}
 return {reason:p===null?'costSide':'edge',winner:(p===null?a<b:a>b)?'Up':'Down',scores}
}
export function authorize(s,a,ledger,now=Date.now()){
 if(!a||!['Up','Down'].includes(a.side)||!Number.isSafeInteger(a.qty)||!Number.isSafeInteger(a.start)||!Number.isFinite(a.cap)||a.cap<=0||!Number.isFinite(a.seen)||typeof a.key!=='string'||!/^[-a-f0-9]{36}$/.test(a.key))throw Error('invalid')
 if(ledger.some(r=>r.id===a.key))throw Error('duplicate')
 if(!s||a.start!==s.start||a.start!==slot(now))throw Error('rolled')
 if(a.seen>now+1000||now-a.seen>12000)throw Error('stale')
 const q=quote(s,a.side,a.qty,funds(ledger,now),now)
 if(q.errs.length)throw Error(q.errs[0])
 if(q.total>a.cap+1e-8)throw Error('cap')
 return q
}
export function result(event,start){
 const m=event?.markets?.[0]
 if(!m?.closed||event.slug!=='btc-updown-5m-'+start)return null
 try{
 const labels=JSON.parse(m.outcomes),p=JSON.parse(m.outcomePrices).map(Number)
 if(p.length!==2||!p.includes(0)||!p.includes(1)||!labels.includes('Up')||!labels.includes('Down'))return null
 return labels[p.indexOf(1)]
 }catch{return null}
}
export function settle(row,winner,now=Date.now()){
 if(!['Up','Down'].includes(winner)||row.net!==null||slot(now)<=row.start)return row
 return {...row,winner,settled:new Date(now).toISOString(),net:round((winner===row.side?row.qty:0)-row.total)}
}
export function portfolio(rows){
 const totals={positions:0,realized:0,open:0,fees:0,closed:0,positive:0},recent=[]
 for(const item of rows){
  if(!/^btc-updown-5m-\d+$/.test(item.event_slug||item.slug))continue
  const [real,open,fees]=[item.realized_pnl,item.unrealized_pnl,item.entry_fees_usdc].map(n=>n==null||n===''?NaN:Number(n))
  if(!Number.isFinite(real)||!Number.isFinite(open)||!Number.isFinite(fees))throw Error('invalid')
  totals.positions++;totals.realized+=real;totals.open+=open;totals.fees+=fees
  if(item.status==='CLOSED'){totals.closed++;if(real>0)totals.positive++}
  if(recent.length<12)recent.push({start:Number((item.event_slug||item.slug).split('-').at(-1)),side:item.outcome,real,open})
 }
 return {...totals,recent}
}
