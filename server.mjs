import http from 'node:http'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {setTimeout as wait} from 'node:timers/promises'
import {cfg,slot,authorize,settle,result,portfolio} from './engine.mjs'
import {get,event,market,updateSpot,chart} from './market.mjs'
import {insight} from './analyst.mjs'
import {inspect} from './agent.mjs'
const testing=process.argv.includes('--isolated-test')
const port=testing?48732:48731,base='http://127.0.0.1:'+port,dir=new URL('./',import.meta.url)
if(!process.argv.includes('--cli'))process.chdir(fileURLToPath(dir))
fs.mkdirSync('.local',{recursive:true})
const path=testing?'.local/test-'+process.pid+'.json':'.local/paper.json'
let state=fs.existsSync(path)?JSON.parse(fs.readFileSync(path,'utf8')):{paused:false,rows:[]}
let recent=0,latest=null,busy=null,revision=0,checking=false,lastWallet=0
function save(next){
 fs.writeFileSync(path+'.new',JSON.stringify(next))
 fs.renameSync(path+'.new',path)
 state=next
}
async function settlement(){
 if(checking)return
 checking=true
 try{
 const pending=[...new Set(state.rows.filter(r=>r.net===null&&r.start<slot()).map(r=>r.start))]
 for(const t of pending.slice(0,10)){
  try{
   const winner=result(await event(t),t)
   if(winner)save({...state,rows:state.rows.map(r=>r.start===t?settle(r,winner):r)})
  }catch{}
 }
 }finally{checking=false}
}
async function stream(fn,ms){
 if(Date.now()-recent<10000)try{await fn()}catch{}
 setTimeout(()=>stream(fn,ms),ms)
}
const history=[]
function remember(data){
 if(!latest||data.start!==latest.start||data.books.Up.time>=latest.books.Up.time){
 latest=data;history.unshift(data);history.splice(25)
 }
}
stream(async()=>remember(await market()),650)
stream(updateSpot,1600)
stream(settlement,13000)
const compact=q=>({...q,fills:q.fills.slice(0,40)})
async function order(a){
 if(busy)throw Error(busy===a?.key?'duplicate':'busy')
 const id=revision
 authorize({...latest,paused:state.paused},a,state.rows)
 const seen=history.find(s=>s.start===a.start&&s.books[a.side]?.time===a.bookTime)
 if(!seen)throw Error('stale')
 const before=authorize({...seen,paused:state.paused},a,state.rows,a.seen)
 if(before.total!==a.cap)throw Error('cap')
 const began=Date.now();busy=a.key
 try{
 await wait(cfg.delay)
 const fresh=await market(true)
 if(revision!==id||state.paused)throw Error('paused')
 const after=authorize(fresh,a,state.rows)
 if(after.time<=began||after.time<=before.time)throw Error('oldBook')
 const row={id:a.key,start:a.start,side:a.side,qty:a.qty,expected:compact(before),actual:compact(after),ms:Date.now()-began,total:after.total,at:Date.now(),net:null,winner:null}
 save({...state,rows:[row,...state.rows]})
 remember(fresh)
 return row
 }finally{busy=null}
}
const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css','/engine.mjs':'engine.mjs','/lang.js':'lang.js','/icon.svg':'icon.svg'}
files['/radar.css']='radar.css'
files['/liquidity.mjs']='liquidity.mjs'
files['/report.json']='.local/report.json'
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'")
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 const json=(x,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(x))}
 try{
 if(req.headers.host!=='127.0.0.1:'+port||req.headers.origin&&req.headers.origin!==base)return json({error:'invalid'},403)
 const u=req.url
 if(req.method==='GET'&&u.split('?')[0]==='/api/agent/compare'){
 const p=new URL(u,base).searchParams
 if([...p.keys()].some(k=>!['shares','upProbability'].includes(k)||p.getAll(k).length!==1||!p.get(k).trim()))return json({error:'invalid'},400)
 return json(await inspect({shares:Number(p.get('shares')??10),upProbability:p.has('upProbability')?Number(p.get('upProbability')):null}))
 }
 if(req.method==='GET'&&Object.hasOwn(files,u)){
 const file=files[u],type=file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':file.endsWith('.svg')?'image/svg+xml':'text/javascript'
 res.setHeader('Content-Type',u==='/report.json'?'application/json':type+'; charset=utf-8')
 return res.end(fs.readFileSync(u==='/report.json'?file:new URL(file,dir)))
 }
 if(req.method==='GET'&&u==='/api/state'){
 recent=Date.now()
 const current=latest?.start===slot()?latest:null
 return json({now:Date.now(),snapshot:current,...chart(),...state,busy:!!busy})
 }
 if(req.method!=='POST'||req.headers.origin!==base||req.headers['content-type']!=='application/json')return json({error:'invalid'},403)
 let s=''
 for await(const c of req){s+=c;if(s.length>1300)throw Error('invalid')}
 const a=JSON.parse(s)
 if(u==='/api/insight'){
 if(state.paused)throw Error('paused')
 return json(await insight(latest,a.lang==='he'?'he':'en'))
 }
 if(u==='/api/paper')return json(await order(a))
 if(u==='/api/stop'&&typeof a.paused==='boolean'){
 revision++;save({...state,paused:a.paused});return json({paused:state.paused})
 }
 if(u==='/api/wallet'){
 if(!/^0x[a-fA-F0-9]{40}$/.test(a.address)||typeof a.address!=='string')throw Error('address')
 if(Date.now()-lastWallet<2000)throw Error('busy')
 lastWallet=Date.now()
 const rows=[]
 let more=false
 for(const status of ['CLOSED','OPEN']){
 const data=await get('https://data-api.polymarket.com/v2/positions?user='+a.address+'&status='+status+'&limit=100',7000)
 if(!Array.isArray(data.data))throw Error('offline')
 rows.push(...data.data);more||=!!data.pagination?.has_more
 }
 return json({...portfolio(rows),more,scanned:rows.length})
 }
 return json({error:'invalid'},404)
 }catch(e){return json({error:['rolled','fees','invalid','cap','stale','size','daily','depth','duplicate','busy','address','empty','late','wide','paused','cash','oldBook','inactive'].includes(e.message)?e.message:'offline'},400)}
})
server.listen(port,'127.0.0.1',()=>console.log(base))
