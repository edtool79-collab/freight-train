import {market,updateSpot,chart,event,get} from './market.mjs'
import {cfg,slot,authorize,settle,result,portfolio} from './engine.mjs'
import {feeStatus,checkRegion} from './builder.mjs'
import {builderCode} from './routing.mjs'
const memory='freight-train.paper.1'
let rows=[],paused=false,busy=false,revision=0,books=[]
function volatile(){document.documentElement.dataset.volatile='true'}
try{
 const saved=JSON.parse(sessionStorage.getItem(memory)||'[]')
 if(Array.isArray(saved))rows=saved.filter(r=>r?.expected?.fills&&r?.actual?.fills&&Number.isFinite(r.total)&&Number.isFinite(r.at))
 paused=sessionStorage.getItem(memory+'.paused')==='yes'
}catch{volatile()}
function persist(next){try{sessionStorage.setItem(memory,JSON.stringify(next))}catch{volatile()}rows=next}
function receive(s){
 if(s.start!==slot()||books[0]?.books.Up.time>s.books.Up.time)return
 books.unshift(s);books.length=Math.min(books.length,22)
}
async function cycle(fn,ms){
 if(!document.hidden)try{await fn()}catch{}
 setTimeout(()=>cycle(fn,ms),ms)
}
cycle(async()=>receive(await market()),650)
cycle(updateSpot,1750)
cycle(async()=>{
 const windows=[...new Set(rows.filter(r=>r.net===null&&r.start<slot()).map(r=>r.start))]
 for(const w of windows.slice(0,8)){
 const win=result(await event(w),w)
 if(win)persist(rows.map(r=>r.start===w?settle(r,win):r))
 }
},13500)
export function state(){return {now:Date.now(),snapshot:books[0]?.start===slot()?books[0]:null,...chart(),paused,rows,busy}}
export async function action(path,a){
 if(path==='stop'){
 revision++;paused=a.paused;try{sessionStorage.setItem(memory+'.paused',paused?'yes':'no')}catch{volatile()}
 return {paused}
 }
 if(path==='wallet'){
 if(!/^0x[0-9a-f]{40}$/i.test(a.address))throw Error('address')
 const list=[];let more=false
 for(const status of ['CLOSED','OPEN']){
 const d=await get('https://data-api.polymarket.com/v2/positions?user='+a.address+'&status='+status+'&limit=100',7000)
 list.push(...d.data);more||=!!d.pagination?.has_more
 }
 return {...portfolio(list),more,scanned:list.length}
 }
 if(path!=='paper'||busy||paused)throw Error('busy')
 const rev=revision,at=Date.now()
 authorize(books[0],a,rows)
 const seen=books.find(s=>s.start===a.start&&s.books[a.side]?.time===a.bookTime)
 if(!seen)throw Error('stale')
 const expected=authorize(seen,a,rows,a.seen)
 if(expected.total!==a.cap)throw Error('cap')
 busy=true
 try{
 await new Promise(resolve=>setTimeout(resolve,cfg.delay))
 const fresh=await market(true)
 if(rev!==revision||paused||document.hidden)throw Error('paused')
 const actual=authorize(fresh,a,rows)
 if(actual.time<=at||actual.time<=expected.time)throw Error('oldBook')
 const row={id:a.key,start:a.start,side:a.side,qty:a.qty,expected,actual,ms:Date.now()-at,total:actual.total,at:Date.now(),net:null,winner:null}
 persist([row,...rows]);receive(fresh);document.dispatchEvent(new Event('ft:paper_fill'))
 return row
 }finally{busy=false}
}
export async function readiness(){
 const geo=await get('https://polymarket.com/api/geoblock')
 checkRegion(geo)
 const fees=await feeStatus(builderCode)
 return {wallet:typeof window.ethereum?.request==='function',taker:fees.taker,maker:fees.maker}
}
