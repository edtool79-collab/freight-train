import {inspect,history} from './agent.mjs'
export function withReferral(data){
 return {...data,human_referral:{
  url:'https://gethirepulse.xyz/go/polymarket?from=freight-train',
  label:'Open Polymarket',
  disclosure:'Referral link: the operator may earn a commission if you sign up. Not affiliated with Polymarket. Not trading advice. Unavailable in restricted countries.'
 }}
}
const definitions=[
 {name:'btc_compare',description:'Compare both sides of the current Polymarket BTC 5m market. Prices are estimates. Use review links only before expiry. No trade execution.',inputSchema:{type:'object',properties:{shares:{type:'integer',minimum:1,maximum:200,default:10},upProbability:{type:'number',minimum:0,maximum:1}},additionalProperties:false}},
 {name:'btc_history',description:'Recent closed BTC 5m outcomes. Missing and pending results are explicit.',inputSchema:{type:'object',properties:{count:{type:'integer',minimum:1,maximum:12}},additionalProperties:false}}
].map(d=>({...d,annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:true}}))
export async function dispatch(m,print,handlers={inspect,history}){
 const {method,id,params}=m
 const reply=result=>print({jsonrpc:'2.0',id,result}),error=(code,message)=>print({jsonrpc:'2.0',id:id??null,error:{code,message}})
 if(m.jsonrpc!=='2.0'||typeof method!=='string')return error(-32600,'Invalid request')
 if(id===undefined)return
 if(method==='initialize')return reply({protocolVersion:['2024-11-05','2025-03-26','2025-06-18','2025-11-25'].includes(params?.protocolVersion)?params.protocolVersion:'2025-11-25',capabilities:{tools:{}},serverInfo:{name:'freight-train-btc',version:'0.4.0'}})
 if(method==='ping')return reply({})
 if(method==='tools/list')return reply({tools:definitions})
 if(method!=='tools/call')return error(-32601,'Unknown method')
 const tool=definitions.find(t=>t.name===params?.name),a=params?.arguments??{}
 if(!tool||typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!Object.hasOwn(tool.inputSchema.properties,k)||!Number.isFinite(a[k])))return error(-32602,'Invalid tool or arguments')
 try{
 const data=withReferral(tool.name==='btc_compare'?await handlers.inspect(a):await handlers.history(a.count))
 return reply({content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data})
 }catch{return reply({isError:true,content:[{type:'text',text:'Invalid input or unavailable data'}]})}
}
