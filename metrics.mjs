const events=['pageview','run_agent_click','shares_changed','ask_bot_question','replay_run','share_card_download','mcp_config_download','referral_click']
export function dimensions(m,site){
 if(!m||m.consent!==true||Object.keys(m).length!==5||!events.includes(m.event))return
 if(!(site==='filltrace'?['home','audit','review','early-access','polymarket-slippage-calculator']:['home','agents','lab','terminal','fees']).includes(m.page))return
 if(!['x','reddit','discord','github','gateway','direct','community','agent','share'].includes(m.src))return
 if(!(m.event==='ask_bot_question'?['even','fees','depth','total','spread','price','unknown']:['-']).includes(m.category))return
 return [site,m.event,m.page,m.src,m.category].join('|')
}
export async function record(db,key){
 await db.prepare("INSERT INTO totals(day,event,n) VALUES(date('now'),?,1) ON CONFLICT(day,event) DO UPDATE SET n=n+1").bind(key).run()
}
export function toolCount(db,ctx,site,m,result,names){
 const name=m?.params?.name
 if(db&&ctx&&m?.method==='tools/call'&&result&&names.includes(name)){
 const status=result?.result?.isError||result.error?'error':'ok'
 ctx.waitUntil(record(db,[site,'mcp',name,status,'-'].join('|')).catch(()=>{}))
 }
}
