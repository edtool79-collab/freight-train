import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {zstdDecompressSync} from 'node:zlib'
const base='https://raw.githubusercontent.com/gensx-x1/polymarket-btc-eth-updown-data/869052227ffa4a07413c2295425dc852c10cce8b/databases/'
fs.mkdirSync('.local',{recursive:true})
for(const [i,{file,sha256}] of JSON.parse(fs.readFileSync('datasets.json')).entries()){
 const path='.local/market-'+i+'.db'
 let bytes
 if(fs.existsSync(path))bytes=fs.readFileSync(path)
 else{
 const r=await fetch(base+file,{signal:AbortSignal.timeout(120000)})
 if(!r.ok)throw Error('download '+r.status)
 bytes=zstdDecompressSync(Buffer.from(await r.arrayBuffer()),{maxOutputLength:240000000})
 }
 if(createHash('sha256').update(bytes).digest('hex')!==sha256)throw Error('checksum '+file)
 if(!fs.existsSync(path))fs.writeFileSync(path,bytes,{flag:'wx'})
 console.log(file,'OK')
}
