import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import {stats,replay} from './replay.mjs'
const outcomes=JSON.parse(fs.readFileSync('.local/outcomes.json')),groups=new Map()
let count=0
for(let i=0;i<5;i++){
 const db=new DatabaseSync('.local/market-'+i+'.db',{readOnly:true})
 db.exec('PRAGMA trusted_schema=OFF')
 for(const r of db.prepare("select * from ticks where asset='BTC' and window_s=300 and slug='btc-updown-5m-'||window_start and window_end=window_start+300 order by ts_ms").iterate()){
 const t=r.window_start
 if(!groups.has(t))groups.set(t,[])
 count++
 if(r.ts_ms-t*1000>=240000&&r.ts_ms-t*1000<250000)groups.get(t).push(r)
 }
 db.close()
}
const starts=[...groups.keys()].sort((a,b)=>a-b)
const report={count,windows:starts.length,first:starts[0],last:starts.at(-1),runs:[]}
for(const rule of ['cost','favorite'])for(const mode of ['historical','stress','slow']){
 const rows=[]
 for(const start of starts){
 const outcome=outcomes[start]
 if(!outcome)continue
 const trade=replay(start,groups.get(start),mode==='stress'?.05:outcome.rate,rule,mode==='slow'?2000:850)
 rows.push({start,trade,winner:outcome.winner})
 }
 const split=Math.floor(rows.length*.7)
 const run={rule,mode,full:stats(rows),early:stats(rows.slice(0,split)),late:stats(rows.slice(split)),limited:stats(rows,true)}
 report.runs.push(run)
 console.log(rule,mode,run.full.n,run.full.wins,run.full.net,run.full.drawdown,run.late.net,run.limited.net)
}
fs.writeFileSync('.local/report.json',JSON.stringify(report))
