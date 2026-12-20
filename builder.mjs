// Read-only design preview. No signer, credentials or submission transport.
export const liveEnabled=false
export async function feeStatus(code,read=fetch){
 if(!/^0x[0-9a-f]{64}$/i.test(code)||/^0x0+$/i.test(code))throw Error('invalid builder')
 const res=await read('https://clob.polymarket.com/fees/builder-fees/'+code,{signal:AbortSignal.timeout(4500),redirect:'error'})
 if(!res.ok)throw Error('fees unavailable')
 const {builder_taker_fee_rate_bps:taker,builder_maker_fee_rate_bps:maker}=await res.json()
 if(!Number.isInteger(taker)||taker<0||taker>100||!Number.isInteger(maker)||maker<0||maker>50)throw Error('invalid rate')
 return {taker,maker}
}
export async function preview({positionID,price,size,builderCode,approvedBps},read=fetch){
 if(!/^[1-9][0-9]{0,77}$/.test(positionID)||typeof positionID!=='string'||!Number.isFinite(price)||price<=0||price>=1||!Number.isSafeInteger(size)||size<1||size>200)throw Error('invalid order')
 const geo=await read('https://polymarket.com/api/geoblock',{signal:AbortSignal.timeout(4500),redirect:'error'})
 if(!geo.ok)throw Error('location unknown')
 const g=await geo.json()
 if(g.blocked!==false||!/^[A-Z]{2}$/.test(g.country??'')||g.country==='XX')throw Error('restricted or unknown')
 const {taker}=await feeStatus(builderCode,read)
 if(taker!==approvedBps)throw Error('rate changed')
 const fee=price*size*taker/10000
 if(price*size+fee>100)throw Error('size')
 return {liveEnabled,orderType:'FOK',order:{positionID,price,size,side:'BUY',builderCode},fee,bps:taker}
}
export function submit(){throw Error('live trading disabled')}
