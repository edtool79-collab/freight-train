import {get} from './market.mjs'
import {result} from './engine.mjs'
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
const path='.local/outcomes.json',cache=fs.existsSync(path)?JSON.parse(fs.readFileSync(path)):{}
const starts=new Set()
for(let i=0;i<5;i++){
 const db=new DatabaseSync('.local/market-'+i+'.db',{readOnly:true})
 db.exec('PRAGMA trusted_schema=OFF')
 for(const r of db.prepare("SELECT distinct window_start t FROM ticks WHERE asset='BTC' and window_s=300").all())starts.add(r.t)
 db.close()
}
const q=[...starts].filter(t=>!cache[t])
console.log(starts.size,q.length)
async function work(){
 while(q.length){
 const list=q.splice(0,60)
 for(let j=0;j<3;j++){
 try{
 const rows=await get('https://gamma-api.polymarket.com/markets?closed=true&limit=100&'+list.map(t=>'slug=btc-updown-5m-'+t).join('&'),17000)
 for(const m of rows){
 const t=Number(m.slug.split('-').at(-1)),winner=result({markets:[m],slug:m.slug},t)
 const f=m.feeSchedule
 if(list.includes(t)&&Date.parse(m.endDate)===(t+300)*1000&&winner&&f?.exponent===1&&f.takerOnly&&typeof f.rate==='number')cache[t]={winner,rate:f.rate}
 }
 fs.writeFileSync(path,JSON.stringify(cache))
 break
 }catch{}
 }
 }
}
await Promise.all([work(),work(),work(),work()])
console.log(Object.keys(cache).length)
