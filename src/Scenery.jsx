import React,{memo,useLayoutEffect,useRef} from 'react'

// Draw the cover at its actual aspect ratio so the sun and trees stay in proportion.
function paint(canvas) {
  const width=canvas.clientWidth,height=canvas.clientHeight
  if(!width||!height)return
  const scale=Math.min(2,window.devicePixelRatio||1)
  canvas.width=width*scale
  canvas.height=height*scale
  const ctx=canvas.getContext('2d')
  ctx.scale(scale,scale)
  let seed=8721
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  function gradient(top,bottom,from=0,to=height) {
    const fill=ctx.createLinearGradient(0,from,0,to)
    fill.addColorStop(0,top)
    fill.addColorStop(1,bottom)
    return fill
  }
  function polygon(points,fill) {
    ctx.beginPath()
    for(const [x,y] of points)ctx.lineTo(x,y)
    ctx.closePath()
    ctx.fillStyle=fill
    ctx.fill()
  }
  const h=height
  ctx.fillStyle=gradient('#55565a','#dedbd0',0,.87*h)
  ctx.fillRect(0,0,width,h)
  const sun=width*.724
  const glow=ctx.createRadialGradient(sun,h*.42,0,sun,h*.42,h*1.6)
  glow.addColorStop(0,'#ffdd924a')
  glow.addColorStop(1,'#ffdd9200')
  ctx.fillStyle=glow
  ctx.fillRect(0,0,width,h)
  ctx.beginPath()
  ctx.arc(sun,h*.42,h*.205,0,Math.PI*2)
  ctx.fillStyle='#ffda79'
  ctx.fill()
  // Broken horizontal wisps across the valley.
  for(let i=0;i<290;i++){
    ctx.beginPath()
    ctx.ellipse(random()*width,(.19+random()*.62)*h,random()*h*1.02,random()*1.8,0,0,Math.PI*2)
    ctx.fillStyle='rgba(244,238,214,'+random()*.052+')'
    ctx.fill()
  }
  function pine(x,y,size,color){
    const points=[[x,y-size]]
    for(const sign of [1,-1]){
      const side=[]
      for(let j=1;j<22;j++){
        const t=j/22,r=size*(.012+t*.16)*(.38+random()*.75)
        side.push([x+sign*r,y-size*(1-t)+r*.56],[x+sign*r*.35,y-size*(1-t)])
      }
      points.push(...(sign===1?side:side.reverse()))
    }
    polygon(points,color)
  }
  // Interpolate each ridgeline, then add finer peaks at decreasing scales.
  function ridge(profile,rough,color,haze,trees=0){
    const line=Array.from({length:width+1},(_,x)=>{
      const u=x/width*(profile.length-1),n=Math.floor(u)
      return h*(profile[n]+((profile[n+1]??profile[n])-profile[n])*(u-n))
    })
    for(let step=64;step>=1;step/=2){
      let a=0,b=random()-.5
      for(let x=0;x<=width;x++){
        if(x%step===0){a=b;b=random()-.5}
        line[x]+=rough*Math.pow(step,.69)*(a+(b-a)*(x%step)/step)
      }
    }
    const fill=gradient(color,haze,Math.min(...line),h)
    polygon([...line.map((y,x)=>[x,y]),[width,h],[0,h]],fill)
    if(trees)for(let x=0;x<width;x+=.6+random()*trees*.13){
      const size=trees*(.1+random()**2)*(.7+.4*Math.sin(x/31))
      pine(x,line[Math.floor(x)]+size*.12,size,fill)
    }
  }
  ridge([.42,.51,.35,.49,.24,.47,.34,.49,.46,.62,.44,.53,.64,.57,.5,.28,.5],1.18,'#77787a','#d1cfc5')
  ridge([.36,.31,.46,.3,.45,.54,.44,.58,.62,.53,.63,.71,.65,.48,.57,.41,.34],.95,'#53565a','#b9b8b3')
  ridge([.51,.4,.55,.48,.63,.69,.62,.7,.74,.68,.76,.8,.67,.57,.45,.3,.4],.72,'#3f4245','#999b99',h*.036)
  ridge([.54,.63,.57,.68,.75,.7,.78,.82,.91,.87,.81,.84,.74,.7,.62,.48,.46],.48,'#303336','#696c6c',h*.095)
  ridge([.59,.64,.73,.81,.78,.88,.93,.98,1.02,.97,.9,.92,.86,.74,.67,.64,.52],.34,'#242628','#353739',h*.16)
  ridge([.62,.77,.81,.89,.97,1.05,1.08,1.09,1.13,1.1,1.05,.99,.94,.86,.72,.65,.48],.3,'#141517','#141517',h*.25)
  for(const [x,y,size] of [[.015,.85,.72],[.045,.82,.53],[.098,.9,.44],[.17,1,.32],[.86,1,.39],[.92,.95,.56],[.95,.82,.67],[.985,.8,.51]]){
    pine(x*width,y*h,size*h,'#141517')
  }
  for(const [x,y,size] of [[.53,.25,6],[.556,.34,4],[.567,.19,5],[.592,.28,7],[.622,.22,4]]){
    ctx.save()
    ctx.translate(width*x,h*y)
    ctx.rotate(random()*.45-.24)
    ctx.scale(size,size)
    ctx.beginPath()
    ctx.moveTo(-1,-.35)
    ctx.quadraticCurveTo(-.3,-.34,0,0)
    ctx.quadraticCurveTo(.4,-.48,1,-.36)
    ctx.quadraticCurveTo(.4,-.32,0,.25)
    ctx.quadraticCurveTo(-.4,-.2,-1,-.35)
    ctx.fillStyle='#242425'
    ctx.fill()
    ctx.restore()
  }
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
  for(let i=0;i<pixels.data.length;i+=4){
    const grain=(random()-.5)*14
    for(let c=i;c<i+3;c++)pixels.data[c]+=grain
  }
  ctx.putImageData(pixels,0,0)
}

export const Scenery=memo(function Scenery(){
  const ref=useRef(null)
  useLayoutEffect(()=>{
    const observer=new ResizeObserver(()=>paint(ref.current))
    observer.observe(ref.current)
    return ()=>observer.disconnect()
  },[])
  return <canvas className="landscape" ref={ref} aria-hidden="true"/>
})

export function Logo(){
  return <svg width="26" height="28" viewBox="0 0 26 28" aria-hidden="true">
    <rect x="2" y="1" width="22" height="26" rx="4" fill="var(--yellow)"/>
    <path d="M7 1V27" stroke="#211e16" strokeWidth="1.6"/>
    <path d="M15 1H20V13L17.5 11L15 13Z" fill="#211e16"/>
  </svg>
}
