import React from 'react'

// A fixed seed keeps the pen marks in the same place across renders.
function landscape() {
  let state=177
  const random=()=> (state=state*16807%2147483647)/2147483647
  const ink='var(--ink)', paper='var(--paper)', gold='var(--field)'
  const line=(d,fill='none',w=1,opacity=1)=>'<path d="'+d+'" fill="'+fill+'" stroke-width="'+w+'" opacity="'+opacity+'"/>'
  const p=(x,y)=>Math.round(x*10)/10+' '+Math.round(y*10)/10
  function ridge(fn,fill,rough,width=1,start=0) {
    let d='M'+p(start,fn(start))
    for(let x=start;x<1125;x+=3) d+='L'+p(x,fn(x)+random()*rough)
    return line(d+'V210H'+start+'Z',fill,width)
  }
  function pine(x,y,h) {
    let d='M'+p(x,y)+'l-0.8 -'+h
    for(let i=1;i<38;i++) {
      let t=i/45,side=i%2?1:-1
      let w=h*(.01+.21*t)*side*(.45+.55*random())
      let a=y-h+h*t
      d+='M'+p(x-.6,a-1)+'l'+p(w*.6,h*.07)+'l'+p(w*.45,h*.025)+'l'+p(-w,h*.008)
    }
    return line(d,ink,h/53+.4)
  }
  let s='<circle cx="788" cy="89" r="63" fill="var(--sun)" stroke="none"/>'
  // Wisps of cloud
  s+='<g stroke="var(--cloud)">'
  for(const [x,y,k] of [[624,60,.86],[901,43,1.05],[504,100,.63],[710,81,.58],[1025,30,.52]]) {
    s+='<g transform="translate('+x+' '+y+') scale('+k+')">'+line('M-60 0q3 -6 16 -6q5 -13 18 -10q10 -14 23 -5q8 4 8 13q9 -4 14 1q15 -1 22 6Z','var(--cloud)',.6)+line('M-79 4h35m4 0h13M10 4h56')+'</g>'
  }
  s+='</g>'
  for(const [x,y,k,r] of [[551,51,1,-9],[586,36,.67,12],[602,63,.53,-4],[923,76,.55,-8],[943,63,.85,7]]) {
    s+='<g transform="translate('+x+' '+y+') rotate('+r+') scale('+k+')">'+line('M-10 -4Q-3 -4 0 1Q6 -7 13 -6Q6 -4 0 4Q-6 -3 -10 -4',ink,.9)+'</g>'
  }
  const far=x=>124-21*Math.sin((x-482)*.02)-10*Math.cos(x*.038)-7*Math.sin(x*.084)-x*.017
  s+='<g opacity=".5">'+ridge(far,'var(--far)',3,.9,435)
  for(let i=0;i<330;i++) {
    const x=460+random()*670
    if(far(x+6)<far(x)) s+=line('M'+p(x,far(x)+random()*6+2)+'l'+p(-random()*19-6,9+random()*21),'none',.55)
  }
  s+='</g>'
  const mid=x=>137+Math.cos(x*.019)*16+Math.sin(x*.033)*5
  s+=ridge(mid,'var(--mid)',2,.9,346)
  for(let x=463;x<1120;x+=random()*6+1) {
    const y=mid(x)
    s+=line('M'+p(x,y+random()*8)+'l-14 10','none',.55,.7)
  }
  const hill=x=>158+16*Math.sin((x-626)*.016)-.045*(x-665)
  for(let x=575;x<1125;x+=2+random()*4) {
    const y=hill(x)
    if(x<846||x>960) s+=pine(x,y+6,6+random()*Math.max(7,(x-680)*.075))
  }
  s+=ridge(hill,paper,1.3,1.3,350)
  for(let i=0;i<500;i++) {
    let x=570+random()*560
    s+=line('M'+p(x,hill(x)+random()*29+2)+'l'+p(2+random()*13,-random()*2),'none',.65,.72)
  }
  // Barn, chimney, wooden siding and roof
  s+='<g transform="translate(852 93) rotate(-2)">'+line('M0 19L19 0L59 3L71 22V44L36 44L0 41Z',paper,1.5)
  s+=line('M20 0L35 21V44M35 21L71 22M45 6V-5H52V11',paper,1.5)
  s+=line('M-4 21L18 -2L60 1L76 23L34 22L18 2L-3 23Z',ink)
  for(let i=0;i<13;i++) s+=line('M'+p(36+i*2.8,23)+'v20','none',.75)
  for(let i=0;i<10;i++) s+=line('M2 '+(20+i*2.3)+'h31','none',.55)
  s+=line('M12 43V25H23V43ZM14 12H21V18H14ZM46 27H54V36H46ZM61 27H67V36H61Z',ink)
  s+='</g>'
  for(const [x,y,h] of [[968,139,72],[947,136,45],[993,134,61],[829,143,46],[814,148,33],[613,165,31],[631,167,43],[648,171,25]]) s+=pine(x,y,h)
  const field=x=>171-29*Math.cos((x-506)*.012)+9*Math.sin(x*.02)
  s+=ridge(field,gold,1.1,1.3,250)
  for(let i=0;i<850;i++) {
    const x=300+random()*840
    let y=field(x)+random()*53
    s+=line('M'+p(x,y)+'l'+p(1+random()*9,(field(x+8)-field(x))*.8-random()),'none',.65,.68)
  }
  s+=line('M877 139C867 150 769 148 786 161S907 174 851 201H750C924 166 661 166 799 148L869 139',paper,.95)
  const near=x=>203-22*Math.sin((x-103)*.015)-26*Math.cos((x-28)*.012)
  s+=ridge(near,'var(--front)',1,1)
  for(let i=0;i<540;i++){
    const x=random()*1120,y=near(x)+random()*27
    s+=line('M'+p(x,y)+'l'+p(random()*6-3,-random()*8),'none',.8)
  }
  for(const [x,y,h] of [[477,182,34],[509,183,59],[534,187,33],[489,183,43],[558,185,25],[1014,173,72],[1063,159,117],[1092,167,89],[1117,166,127],[1040,169,87]]) s+=pine(x,y,h)
  const bank=x=>186+28*Math.cos((x-763)*.009)
  s+=ridge(bank,ink,2,1,900)
  for(let i=0;i<210;i++){
    const x=900+random()*230
    s+=line('M'+p(x,bank(x)+2)+'l'+p(random()*9-5,-random()*14-3),'none',1)
  }
  return s
}
const art = landscape()
export const Scenery = React.memo(function Scenery() {
  return <svg className="landscape" aria-hidden="true" viewBox="0 0 1120 194" preserveAspectRatio="none" stroke="var(--ink)" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{__html:art}} />
})

export function Logo() {
  return <svg width="37" height="37" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true">
    <path d="M6 26A14 14 0 0 1 34 26" fill="var(--yellow)"/>
    <path d="M2 26H38M7 31H33M14 36H26M20 2V7M8 6L11 10M32 6L29 10M1 15L5 17M39 15L35 17"/>
  </svg>
}
