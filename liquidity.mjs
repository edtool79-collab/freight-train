import {cfg} from './engine.mjs'
export function liquidityMap(canvas,probe,t){
 let yaw=.36,held=null,focus=0,points=[],model,stamp
 const draw=()=>{
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 const d=Math.min(2,devicePixelRatio||1),c=canvas.getContext('2d')
 canvas.width=w*d;canvas.height=h*d;c.scale(d,d)
 const size=Math.min(w/15,h/5.8),cos=Math.cos(yaw),sin=Math.sin(yaw)
 const project=(x,y,z=0)=>[w/2+size*(x*cos-y*sin),h*.69+size*.36*(x*sin+y*cos)-z*h*.46]
 const face=(vertices,color,stroke)=>{
 c.beginPath();for(const v of vertices)c.lineTo(...project(...v));c.closePath()
 if(color){c.fillStyle=color;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.stroke()}
 }
 face([[-6.5,-2],[6.5,-2],[6.5,2],[-6.5,2]],'#101e2ad9','#344556')
 for(let i=-6;i<=6;i++)face([[i,-2],[i,2]],null,'#283d49')
 for(let j=-2;j<=2;j++)face([[-6.5,j],[6.5,j]],null,'#324657')
 const data=['Up','Down'].map(k=>model?.books[k]).map(b=>b&&stamp-b.time<=cfg.maxAge&&stamp>=b.time-1000?b.asks.slice(0,12):[])
 const max=Math.max(1,...data.flat().map(r=>r[1]))
 const bars=data.flatMap((list,j)=>list.map(([p,v],i)=>({i,j,p,v,x:i-5.5,y:j?-.96:.96})))
 points=[]
 for(const {x,y,i,j,p,v} of bars.sort((a,b)=>(a.x-b.x)*sin+(a.y-b.y)*cos)){
 const z=Math.sqrt(v/max),a=x-.36,b=x+.36,f=y+.57,r=y-.57,k=sin>=0?b:a
 const col=j?['#9c334f','#55273b','#ff7896']:['#117f71','#114847','#5bf3c7']
 const [px,py]=project(x,y,z),g=c.createLinearGradient(px,py,px,py+Math.max(4,z*h*.46))
 g.addColorStop(0,col[0]);g.addColorStop(1,col[1])
 face([[a,f],[b,f],[b,f,z],[a,f,z]],g,col[0])
 face([[k,r],[k,f],[k,f,z],[k,r,z]],col[1],col[0])
 c.shadowBlur=focus===i?12:3;c.shadowColor=col[2]
 face([[a,r,z],[a,f,z],[b,f,z],[b,r,z]],col[2],focus===i?'#fff':null)
 c.shadowBlur=0
 points.push({i,px,py,base:project(x,y)[1]})
 }
 if(!points.length){probe.textContent=t('emptyMap');return}
 if(!points.some(p=>p.i===focus))focus=0
 probe.replaceChildren(...data.map((list,j)=>{
 const e=document.createElement('span'),row=list[focus]
 e.className=j?'red':'green'
 e.textContent=t(j?'Down':'Up')+' #'+(focus+1)+'  '+(row?Number((100*row[0]).toFixed(3))+'¢ × '+Number(row[1].toFixed(2)).toLocaleString('en-US'):'—')
 return e
 }))
 }
 canvas.onpointerdown=e=>{held={x:e.clientX,angle:yaw};canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
 if(held&&Math.abs(e.clientX-held.x)>4)yaw=Math.max(-.85,Math.min(.85,held.angle+(e.clientX-held.x)/175))
 else if(points.length){
 const score=p=>Math.hypot(e.offsetX-p.px,Math.max(0,p.py-e.offsetY,e.offsetY-p.base))
 focus=points.reduce((a,b)=>score(a)<score(b)?a:b).i
 }
 draw()
 }
 canvas.onpointerup=e=>{canvas.onpointermove(e);held=null}
 canvas.onpointercancel=()=>held=null
 canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();yaw=Math.max(-.85,Math.min(.85,yaw+(e.key==='ArrowLeft'?-.1:.1)));draw()}}
 new ResizeObserver(draw).observe(canvas)
 return (s,n)=>{model=s;stamp=n;draw()}
}
