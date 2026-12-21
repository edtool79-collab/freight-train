import {dispatch} from './protocol.mjs'
import {dimensions,record,toolCount} from './metrics.mjs'
import {explain} from './flash.mjs'
const origin='https://edtool79-collab.github.io'
const allowed=['visit','return','review','wallet_view','terminal','paper_fill','agent_review','guide','source_x','source_reddit','source_discord','source_gateway','source_github','config_click','referral_click','lab_run','lab_replay','lab_card','lab_ai']
function count(env,ctx,event){
 ctx.waitUntil(env.DB.prepare("INSERT INTO totals(day,event,n) VALUES(date('now'),?,1) ON CONFLICT(day,event) DO UPDATE SET n=n+1").bind(event).run().catch(()=>{}))
}
export default {async fetch(req,env,ctx){
 const u=new URL(req.url),o=req.headers.get('Origin')
 const headers={'cache-control':'no-store','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Content-Type,MCP-Protocol-Version,Accept','Access-Control-Allow-Methods':'POST,OPTIONS','X-Content-Type-Options':'nosniff'}
 const json=(v,status=200)=>Response.json(v,{status,headers})
 if(u.pathname==='/health'){
 const test=async url=>{try{const r=await fetch(url,{headers:{accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(4500)});return [r.status,r.headers.get('content-type')]}catch(e){return e.message.slice(0,95)}}
 return json(await Promise.all([test('https://gamma-api.polymarket.com/events/slug/btc-updown-5m-'+Math.floor(Date.now()/300000)*300),test('https://clob.polymarket.com/time')]))
 }
 if(o&&o!==origin&&o!==u.origin)return json({error:'origin'},403)
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
 if(u.pathname==='/'&&req.method==='GET')return json({name:'Freight Train',version:'0.4.0',endpoint:u.origin+'/mcp',documentation:origin+'/freight-train/agents.html',execution:false})
 if(!['/mcp','/events','/explain','/metrics'].includes(u.pathname))return json({error:'not found'},404)
 if(req.method!=='POST')return new Response(null,{status:405,headers:{...headers,Allow:'POST, OPTIONS'}})
 if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return json({error:'json required'},415)
 const len=Number(req.headers.get('content-length'))
 if(len>16384)return json({error:'too large'},413)
 let m
 try{
 let body=''
 const decoder=new TextDecoder()
 for await(const chunk of req.body){body+=decoder.decode(chunk,{stream:true});if(body.length>16384)return json({error:'too large'},413)}
 m=JSON.parse(body+decoder.decode())
 }catch{return json({jsonrpc:'2.0',error:{code:-32700,message:'Parse error'},id:null},400)}
 if(u.pathname==='/metrics'){
 const key=dimensions(m,'freight-train')
 if(o!==origin||!key)return json({error:'invalid'},400)
 await record(env.DB,key)
 return json({ok:true})
 }
 if(u.pathname==='/explain'){
 if(o!==origin)return json({error:'origin'},403)
 const result=await explain(m,{token:env.OLLAMA_API_KEY})
 return json(result.data,result.status)
 }
 if(u.pathname==='/events'){
 if(o!==origin||!allowed.includes(m?.event)||m.consent!==true||Object.keys(m).length!==2)return json({error:'invalid'},400)
 count(env,ctx,m.event)
 if(env.POSTHOG_PUBLIC_PROJECT_TOKEN)ctx.waitUntil(fetch('https://us.i.posthog.com/i/v0/e/',{
 method:'POST',headers:{'Content-Type':'application/json'},
 body:JSON.stringify({api_key:env.POSTHOG_PUBLIC_PROJECT_TOKEN.trim(),event:'ft_'+m.event,
 distinct_id:crypto.randomUUID(),properties:{$process_person_profile:false,$geoip_disable:true,source:'freight-train'}})
 }).then(r=>count(env,ctx,'delivery_'+r.status)).catch(()=>count(env,ctx,'delivery_error')))
 return new Response(null,{status:204,headers})
 }
 if(!m||typeof m!=='object'||Array.isArray(m))return json({jsonrpc:'2.0',id:null,error:{code:-32600,message:'Invalid request'}},400)
 let response
 await dispatch(m,r=>{response=r})
 if(!response)return new Response(null,{status:202,headers})
 const data=response.result?.structuredContent
 toolCount(env.DB,ctx,'freight-train',m,response,['btc_compare','btc_history'])
 if(data)count(env,ctx,data.rows?'mcp_history':data.status==='review'?'mcp_review':'mcp_wait')
 return json(response)
}}
