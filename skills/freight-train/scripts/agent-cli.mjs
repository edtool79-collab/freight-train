#!/usr/bin/env node
import {inspect,history} from './agent.mjs'
import {createInterface} from 'node:readline'
const definitions=[
 {name:'btc_compare',description:'Compare both sides of the current Polymarket BTC 5m market. Prices are estimates. Use review links only before expiry. No trade execution.',inputSchema:{type:'object',properties:{shares:{type:'integer',minimum:1,maximum:200,default:10},upProbability:{type:'number',minimum:0,maximum:1}},additionalProperties:false}},
 {name:'btc_history',description:'Recent closed BTC 5m outcomes. Missing and pending results are explicit.',inputSchema:{type:'object',properties:{count:{type:'integer',minimum:1,maximum:12}},additionalProperties:false}}
].map(d=>({...d,annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:true}}))
const print=x=>process.stdout.write(JSON.stringify(x)+'\n')
async function dispatch(m){
 const {method,id,params}=m
 const reply=result=>print({jsonrpc:'2.0',id,result}),error=(code,message)=>print({jsonrpc:'2.0',id:id??null,error:{code,message}})
 if(m.jsonrpc!=='2.0'||typeof method!=='string')return error(-32600,'Invalid request')
 if(id===undefined)return
 if(method==='initialize')return reply({protocolVersion:['2024-11-05','2025-03-26','2025-06-18','2025-11-25'].includes(params?.protocolVersion)?params.protocolVersion:'2025-11-25',capabilities:{tools:{}},serverInfo:{name:'freight-train-btc',version:'0.3.0'}})
 if(method==='ping')return reply({})
 if(method==='tools/list')return reply({tools:definitions})
 if(method!=='tools/call')return error(-32601,'Unknown method')
 const tool=definitions.find(t=>t.name===params?.name),a=params?.arguments??{}
 if(!tool||typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!Object.hasOwn(tool.inputSchema.properties,k)||!Number.isFinite(a[k])))return error(-32602,'Invalid tool or arguments')
 try{
 const data=tool.name==='btc_compare'?await inspect(a):await history(a.count)
 return reply({content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data})
 }catch{return reply({isError:true,content:[{type:'text',text:'Invalid input or unavailable data'}]})}
}
const [, ,mode,p]=process.argv
if(mode==='--mcp'){
 for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
 try{await dispatch(JSON.parse(line))}catch{print({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}})}
 }
}else try{print(mode==='--history'?await history(Number(p??6)):await inspect({shares:Number(mode??10),upProbability:p===undefined?null:Number(p)}))}
catch{print({execution:false,status:'wait',reason:'invalid input'});process.exitCode=1}
