import React,{useEffect,useRef,useContext,createContext} from 'react'
import {X} from 'lucide-react'
export const Context=createContext()
export const useBook=()=>useContext(Context)
export const uid=()=>crypto.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2)
export function IconButton({label,children,className='',...rest}){
  return <button className={'icon '+className} aria-label={label} title={label} {...rest}>{children}</button>
}

export function Modal({title,children}){
  const {close}=useBook()
  const ref=useRef()
  useEffect(()=>{
    const el=ref.current
    el.showModal()
    el.querySelector('input:not([type=file])')?.focus()
    return ()=>el.close()
  },[])
  return <dialog ref={ref} onCancel={close} aria-label={title} onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="dialogbody"><div className="row"><h2>{title}</h2><IconButton label="Close" onClick={close}><X/></IconButton></div>{children}</div>
  </dialog>
}
