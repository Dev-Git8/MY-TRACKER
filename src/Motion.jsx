import React,{useLayoutEffect,useRef} from 'react'

// Restored checkmarks should stay still. Only celebrate a change to complete.
export function CompletionButton({done,...props}){
  const button=useRef(null)
  const previous=useRef(done)
  useLayoutEffect(()=>{
    button.current.toggleAttribute('data-stamp',!!done&&!previous.current)
    previous.current=done
  },[done])
  return <button {...props} ref={button}/>
}

// The full task list sorts completed rows last. Measure only for a checkbox
// change, then slide the same DOM nodes from their previous positions.
export function useTaskMotion(tasks){
  const list=useRef(null)
  const positions=useRef([])
  function capture(button){
    if(!list.current.animate||!list.current.getAnimations||!window.matchMedia('(prefers-reduced-motion: no-preference)').matches)return
    const target=button.closest('.taskrow')
    positions.current=Array.from(list.current.querySelectorAll('.taskrow'),row=>
      [row,row.getBoundingClientRect().top,row===target])
  }
  useLayoutEffect(()=>{
    const changes=positions.current.filter(([row])=>row.isConnected)
    positions.current=[]
    for(const [row] of changes)row.getAnimations().forEach(a=>{if(a.id==='reorder')a.cancel()})
    const offsets=changes.map(([row,top,moved])=>[row,top-row.getBoundingClientRect().top,moved])
    for(const [row,offset,moved] of offsets){
      if(Math.abs(offset)<1||Math.abs(offset)>window.innerHeight)continue
      const layer=moved?{zIndex:1,backgroundColor:'var(--bg)'}:{}
      row.animate([{...layer,transform:'translateY('+offset+'px)'},{...layer,transform:'none'}],
        {id:'reorder',duration:340,easing:'cubic-bezier(.2,.8,.2,1)'})
    }
  },[tasks])
  return {list,capture}
}
