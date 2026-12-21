import {createRequire} from 'node:module'
const dep=createRequire(new URL('./.local/latest/package.json',import.meta.url))
const {build}=dep('esbuild')
import fs from 'node:fs'
import path from 'node:path'
import {market} from './market.mjs'
import {builderCode} from './routing.mjs'
const {generatePrivateKey,privateKeyToAccount}=dep('viem/accounts')
const {chromium}=dep('playwright-core')
const s=await market(true)
const token=s.ids.Up
const metadata={}
for(const p of ['/markets-by-token/'+token,'/clob-markets/']){
 const url=p.endsWith('/')?p+metadata['/markets-by-token/'+token].condition_id:p
 metadata[url]=await (await fetch('https://clob.polymarket.com'+url,{redirect:'error'})).json()
}
const {outputFiles}=await build({entryPoints:['manual.mjs'],nodePaths:[path.resolve('.local/latest/node_modules')],bundle:true,format:'iife',globalName:'terminal',write:false,plugins:[{name:'fixtures',setup(b){
 b.onLoad({filter:/builder\.mjs$/},a=>({contents:fs.readFileSync(a.path,'utf8').replace('liveEnabled=false','liveEnabled=true')}))
 b.onLoad({filter:/market\.mjs$/},()=>({contents:'export const market=async()=>globalThis.fakeBook'}))
}}]})
const signer=privateKeyToAccount(generatePrivateKey())
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage()
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<body></body>'}):r.abort())
 await p.goto('https://example.invalid/')
 await p.exposeFunction('mock',async data=>signer.signTypedData(JSON.parse(data)))
 await p.addScriptTag({content:outputFiles[0].text})
 console.log(await p.evaluate(async ({token,address,metadata,builderCode})=>{
 const start=Math.floor(Date.now()/300000)*300
 Date.now=()=>start*1000+10000
 globalThis.fakeBook={ids:{Up:token},start,active:true,rate:.07,books:{Up:{time:Date.now(),asks:[[.5,20]],bids:[[.49,20]],min:5}}}
 let sent=0
 window.confirm=()=>true;window.prompt=()=>address
 window.fetch=async (input,init)=>{
  const r=new Request(input,init),u=new URL(r.url)
  if(u.pathname==='/order'){
   const body=await r.json()
   if(body.order.builder!==builderCode||body.order.tokenId!==token)throw Error('builder mismatch')
   sent++
   return Response.json({errorMsg:'',success:true,orderID:'0x'+'1'.repeat(64),status:'matched',makingAmount:'5',takingAmount:'10',transactionsHashes:[]})
  }
  if(r.method!=='GET')throw Error('write')
  if(u.pathname==='/api/geoblock')return Response.json({country:'ES',blocked:false})
  if(u.pathname.includes('builder-fees'))return Response.json({code:builderCode,enabled:true,builder_taker_fee_rate_bps:10,builder_maker_fee_rate_bps:0})
  if(u.pathname.includes('derive-api-key'))return Response.json({apiKey:crypto.randomUUID(),passphrase:'fixture',secret:btoa('fixture')})
  if(u.pathname.includes('closed-only'))return Response.json({closed_only:false})
  if(metadata[u.pathname])return Response.json(metadata[u.pathname])
  throw Error('unexpected '+u.pathname.split('/')[1])
 }
 const provider={request:async({method,params})=>{
 if(method==='eth_accounts')return [address]
 if(method==='eth_chainId')return '0x89'
 if(method==='eth_signTypedData_v4')return mock(params[1])
 throw Error(method)
 }}
 const result=await terminal.manualOrder({provider,qty:10,side:'Up',lang:0,changed:()=>false,start})
 if(result.status!=='submitted'||sent!==1)throw Error(result.status+' '+sent)
 const duplicate=await terminal.manualOrder({provider,qty:10,side:'Up',lang:0,changed:()=>false,start}).catch(e=>e.message)
 if(duplicate!=='unresolved'||sent!==1)throw Error('duplicate exposure')
 return 'mock order with builder verified; second order blocked'
 },{address:signer.address,metadata,token,builderCode}))
}finally{await b.close()}
