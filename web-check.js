$('check').onclick=async()=>{
 $('check').disabled=true;text('status',t('wait'))
 try{
 const d=await readiness()
 text('status',t(d.wallet?'detected':'absent')+' · Taker '+d.taker/100+'% · Maker '+d.maker/100+'% · '+t('locked'))
 }catch{text('status',t('noGeo'))}
 finally{$('check').disabled=false}
}
