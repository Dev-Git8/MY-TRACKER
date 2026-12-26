import React,{useEffect,useRef,useState} from 'react'
import {ImagePlus,Upload,Move,RotateCcw,X} from 'lucide-react'
import {Scenery} from './Scenery'
import './cover.css'

const clamp=n=>Math.max(0,Math.min(100,n))
const formats=['image/jpeg','image/png','image/webp']

async function prepare(file){
  if(!formats.includes(file.type))throw new Error('Choose a JPG, PNG or WebP image.')
  if(file.size>15*1024*1024)throw new Error('Choose an image under 15 MB.')
  const url=URL.createObjectURL(file)
  try{
    const source=new Image()
    source.src=url
    try{await source.decode()}catch{throw new Error('Could not open that photo. Try another file.')}
    const w=source.naturalWidth,h=source.naturalHeight
    if(!w||!h||w*h>64000000)throw new Error('Choose a smaller photo, up to 64 megapixels.')
    const canvas=document.createElement('canvas')
    const scale=Math.min(1,2560/w,2400/h,Math.sqrt(3500000/(w*h)))
    canvas.width=Math.max(1,Math.round(w*scale))
    canvas.height=Math.max(1,Math.round(h*scale))
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#141517'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(source,0,0,canvas.width,canvas.height)
    for(const quality of [.9,.78,.65,.5,.35]){
      const image=canvas.toDataURL('image/jpeg',quality).split(',')[1]
      if(image&&image.length<=1024*1024)return {image,x:50,y:50}
    }
    throw new Error('This photo is too detailed to save. Try a smaller image.')
  }finally{URL.revokeObjectURL(url)}
}

export default function Cover({cover,saveCover,user,authenticate}){
  const [menu,setMenu]=useState(false)
  const [draft,setDraft]=useState(undefined)
  const [busy,setBusy]=useState('')
  const [error,setError]=useState('')
  const [dropping,setDropping]=useState(false)
  const area=useRef(null),input=useRef(null),photo=useRef(null),drag=useRef(null)
  const editing=draft!==undefined
  const current=editing?draft:cover
  const moving=editing&&draft&&!busy
  function cancel(){
    setMenu(false)
    setError('')
    setDraft(undefined)
    drag.current=null
  }
  useEffect(()=>{
    if(busy)return
    function outside(e){if(!area.current?.contains(e.target))setMenu(false)}
    function key(e){if(e.key==='Escape'&&!document.querySelector('dialog[open]'))cancel()}
    document.addEventListener('pointerdown',outside)
    document.addEventListener('keydown',key)
    return ()=>{
      document.removeEventListener('pointerdown',outside)
      document.removeEventListener('keydown',key)
    }
  },[busy])
  useEffect(()=>{if(editing)photo.current?.focus({preventScroll:true})},[editing])
  async function upload(file){
    if(!file||busy)return
    if(!user)return authenticate('signup')
    setMenu(false)
    setBusy('Preparing photo…')
    setError('')
    try{setDraft(await prepare(file))}
    catch(err){setError(err.message)}
    finally{setBusy('')}
  }
  async function save(){
    setBusy('Saving…')
    setError('')
    try{await saveCover(draft);cancel()}
    catch(err){setError(err.message)}
    finally{setBusy('')}
  }
  function start(e){
    if(!moving||e.button!==0)return
    const img=e.currentTarget
    const scale=Math.max(img.width/img.naturalWidth,img.height/img.naturalHeight)
    drag.current={x:e.clientX,y:e.clientY,start:draft,
      dx:img.naturalWidth*scale-img.width,dy:img.naturalHeight*scale-img.height}
    img.setPointerCapture(e.pointerId)
  }
  function move(e){
    const d=drag.current
    if(!moving||!d||!e.currentTarget.hasPointerCapture(e.pointerId))return
    setDraft({...d.start,
      x:d.dx>1?clamp(d.start.x-100*(e.clientX-d.x)/d.dx):d.start.x,
      y:d.dy>1?clamp(d.start.y-100*(e.clientY-d.y)/d.dy):d.start.y})
  }
  function nudge(e){
    if(!moving)return
    const delta={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[1,0],ArrowRight:[-1,0]}[e.key]
    if(!delta)return
    e.preventDefault()
    const step=e.shiftKey?10:1
    setDraft({...draft,x:clamp(draft.x+delta[0]*step),y:clamp(draft.y+delta[1]*step)})
  }
  return <section className={editing?'cover editing':'cover'} aria-label="Dashboard cover" ref={area}
    onDragOver={e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();setDropping(true)}}}
    onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget))setDropping(false)}}
    onDrop={e=>{e.preventDefault();setDropping(false);upload(e.dataTransfer.files[0])}}>
    {current?<img className={'landscape'+(moving?' moving':'')} ref={photo}
      src={'data:image/jpeg;base64,'+current.image} style={{objectPosition:current.x+'% '+current.y+'%'}}
      alt={moving?'Drag or use the arrow keys to reposition your cover':'Dashboard cover'}
      draggable={false} tabIndex={moving?0:undefined} onKeyDown={nudge}
      onPointerDown={start} onPointerMove={move} onLostPointerCapture={()=>{drag.current=null}}/>:<Scenery/>}
    <div className="cover-reveal" aria-hidden="true">
      {Array.from({length:6},(_,i)=><i key={i} style={{'--i':i}}/>)}
    </div>
    <input ref={input} hidden type="file" aria-label="Choose cover image" accept={formats.join(',')}
      onChange={e=>{upload(e.target.files[0]);e.target.value=''}}/>
    {dropping?<div className="cover-drop">Drop a cover image here</div>:busy?<span className="cover-tip" role="status">{busy}</span>
      :editing?<><span className="cover-tip">{draft?'Drag to reposition':'Default cover'}</span>
        <div className="cover-actions"><button onClick={cancel}>Cancel</button>
          <button className="primary" onClick={save}>Save cover</button></div></>:
      <div className="cover-actions">
        <button className="change-cover" aria-label="Change cover" aria-expanded={menu}
          onClick={()=>{setError('');if(user)setMenu(!menu);else authenticate('signup')}}>
          <ImagePlus/><span>Change cover</span>
        </button>
        {menu&&<div className="cover-menu">
          <button onClick={()=>input.current.click()}><Upload/>Upload image</button>
          {cover&&<><button onClick={()=>{setMenu(false);setDraft(cover)}}><Move/>Reposition</button>
            <button onClick={()=>{setMenu(false);setDraft(null)}}><RotateCcw/>Restore default</button></>}
          <small>JPG, PNG or WebP · Up to 15 MB</small>
        </div>}
      </div>}
    {error&&<div role="alert" className="cover-alert">{error}
      <button aria-label="Dismiss cover error" onClick={()=>setError('')}><X/></button></div>}
  </section>
}
