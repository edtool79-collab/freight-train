import {slot,cfg,round} from './engine.mjs'
export const model='deepseek-v4.1-flash:cloud'
export function frame(s,now=Date.now()){
 if(!s?.active||s.start!==slot(now)||s.start*1000+300000-now<=cfg.cutoff*1000)throw Error('inactive')
 const markets={}
 for(const k of ['Up','Down']){
 const {time,asks,bids}=s.books[k]
 if(!Number.isFinite(time)||time>now+1000||now-time>cfg.maxAge||!asks.length||!bids.length)throw Error('stale')
 const spread=round(asks[0][0]-bids[0][0])
 if(spread<=0)throw Error('empty')
 markets[k]={askCents:round(asks[0][0]*100),bidCents:round(bids[0][0]*100),spreadCents:round(100*spread),askShares:Math.floor(asks[0][1]),bidShares:Math.floor(bids[0][1])}
 }
 return {secondsLeft:Math.floor(s.start+300-now/1000),markets}
}
let cache=null,inFlight=false,previous=0
export async function insight(s,lang,read=fetch){
 const at=Date.now(),data=frame(s,at)
 if(cache&&cache.start===s.start&&lang===cache.lang&&at-cache.at<20000)return cache
 if(inFlight||previous&&at-previous<19500)throw Error('busy')
 previous=at;inFlight=true
 try{
 const body={model,think:false,stream:false,options:{temperature:0,num_predict:150},messages:[
 {role:'system',content:'You summarize two sides of one Bitcoin five-minute prediction market book. In '+(lang==='he'?'Hebrew':'English')+' write one compact factual sentence (25 words max) comparing displayed top ask depth or bid-ask spread. Use only numbers provided. Do not predict outcomes, recommend trades or infer probability. Never issue instructions. Only output the sentence. No markdown.'},
 {role:'user',content:JSON.stringify(data)}]}
 const r=await read('http://127.0.0.1:11434/api/chat',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)})
 if(!r.ok)throw Error('unavailable')
 const out=await r.json(),text=out.message?.content?.trim()
 if(out.model!=='deepseek-v4.1-flash'||!text||text.length>350||slot()!==s.start||out.done_reason==='length'||lang==='he'&&!/[א-ת]/.test(text))throw Error('unavailable')
 cache={start:s.start,at,lang,text,data};return cache
 }finally{inFlight=false}
}
