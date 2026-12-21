import React,{useEffect,useRef,useState} from 'react'
import {Eye,EyeOff,X,ArrowRight} from 'lucide-react'
import {Logo} from './Scenery'
import {samples,today,reopenFutureTasks} from './model'
import './account.css'

const filesOnly=typeof location==='undefined'||location.protocol==='file:'
const resetToken=filesOnly?null:new URLSearchParams(location.hash.slice(1)).get('reset')
if(resetToken!==null) history.replaceState(null,'',location.pathname)
const events=!filesOnly && 'BroadcastChannel' in window?new BroadcastChannel('daybook-session'):null

async function request(action,body,user,coverRevision) {
  const response=await fetch('/api/'+action,{
    method:action==='planner'||action==='cover'?'PUT':body?'POST':'GET',
    credentials:'same-origin',cache:'no-store',
    headers:{...(body&&{'Content-Type':'application/json'}),...(user&&{'X-Daybook-User':user.id}),
      ...(coverRevision!=null&&{'X-Cover-Revision':String(coverRevision)})},
    body:body?JSON.stringify(body):undefined
  })
  if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('Daybook needs its account server. Run npm start in the project folder.')
  const payload=await response.json()
  if(!response.ok)throw Object.assign(new Error(payload.error||'Please try again.'),{status:response.status})
  return payload
}

function AuthDialog({initial,close,authenticated}) {
  const ref=useRef(null)
  const [mode,setMode]=useState(initial)
  const [email,setEmail]=useState('')
  const [password,setPassword]=useState('')
  const [visible,setVisible]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const login=mode==='login',signup=mode==='signup',forgot=mode==='forgot',reset=mode==='reset'
  const title={login:'Welcome back',signup:'Create your account',forgot:'Forgot password?',sent:'Check your inbox',reset:'Set a new password'}[mode]
  const action={login:'Log in',signup:'Create account',forgot:'Send reset link',reset:'Save new password'}[mode]
  useEffect(()=>{
    const el=ref.current
    el.showModal()
    return ()=>el.close()
  },[])
  useEffect(()=>{ref.current.querySelector('input')?.focus()},[mode])
  function change(next,info='') {
    setError('');setPassword('');setNotice(info);setVisible(false);setMode(next)
  }
  async function submit(event) {
    event.preventDefault()
    setError('');setBusy(true)
    try {
      await request(mode,reset?{password,token:resetToken}:forgot?{email}:{email,password})
      if(forgot)change('sent')
      else if(reset) {
        events?.postMessage('changed')
        change('login','Password updated. Log in with your new password.')
      } else {
        events?.postMessage('changed')
        await authenticated()
      }
    }catch(error){setError(error.message)}
    finally{setBusy(false)}
  }
  return <dialog className="auth-dialog" ref={ref} aria-labelledby="account-title"
    onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <div className="dialogbody">
      <div className="row"><div className="brand"><Logo/>Daybook</div>
        <button disabled={busy} className="icon" aria-label="Close" onClick={close}><X/></button></div>
      <h2 id="account-title">{title}</h2>
      {signup&&<p>Start a private planner for your tasks, habits and journal.</p>}
      {forgot&&<p>Enter the email address you used for Daybook.</p>}
      {mode==='sent'&&<p role="status">If an account exists for {email}, a reset link will arrive by email. It expires in 30 minutes.</p>}
      {notice&&<p role="status">{notice}</p>}
      {action&&<form onSubmit={submit}>
        {!reset&&<label>Email<input type="email" autoComplete="email" name="email" placeholder="you@example.com" maxLength={254} required
          value={email} onChange={e=>setEmail(e.target.value)}/></label>}
        {!forgot&&<><label htmlFor="auth-password">{reset?'New password':'Password'}</label>
          <div className="password-field"><input type={visible?'text':'password'} id="auth-password" name="password"
            autoComplete={login?'current-password':'new-password'} required maxLength={128} minLength={login?1:12}
            value={password} onChange={e=>setPassword(e.target.value)}/>
          <button type="button" className="icon" aria-label={visible?'Hide password':'Show password'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff/>:<Eye/>}</button></div>
          {login?<button type="button" disabled={busy} className="auth-link forgot" onClick={()=>change('forgot')}>Forgot password?</button>:<small>Use 12 to 128 characters.</small>}
        </>}
        {error&&<p role="alert">{error}</p>}
        <button type="submit" className="primary" disabled={busy}>{busy?'Please wait…':action}<ArrowRight/></button>
      </form>}
      <div className="auth-switch">
        {login?'New to Daybook? ':signup?'Already have an account? ':''}
        <button className="auth-link" disabled={busy} onClick={()=>change(login?'signup':'login')}>{login?'Create account':signup?'Log in':'Back to login'}</button>
        {reset&&<button className="auth-link" disabled={busy} onClick={()=>change('forgot')}>Request a new link</button>}
      </div>
    </div>
  </dialog>
}

export function Account({children}) {
  const [session,setSession]=useState(null)
  const [mode,setMode]=useState(resetToken!==null?'reset':null)
  const [error,setError]=useState('')
  const generation=useRef(0)
  async function load(requireUser=false) {
    const id=++generation.current
    setError('')
    try{
      const result=await request('session')
      if(id!==generation.current)return
      if(requireUser&&!result.user)throw new Error('Allow cookies for this site to log in.')
      setSession(result)
      if(requireUser)setMode(null)
    } catch(error){setError(error.message)}
  }
  useEffect(()=>{
    if(filesOnly)return
    function changed() {setSession(null);setMode(null);load()}
    function restored(event) {if(event.persisted)changed()}
    if(resetToken!==null)setSession({user:null})
    else load()
    events?.addEventListener('message',changed)
    window.addEventListener('pageshow',restored)
    return ()=>{events?.removeEventListener('message',changed);window.removeEventListener('pageshow',restored)}
  },[])
  function expire() {
    setSession({user:null})
    setMode('login')
  }
  useEffect(()=>{
    if(!session?.user)return
    const timer=setTimeout(expire,Math.max(0,session.expires*1000-Date.now()))
    return ()=>clearTimeout(timer)
  },[session])
  if(filesOnly)return <div className="account-status"><Logo/><h2>Open Daybook with its account server</h2>
    <p>Run <code>npm start</code> in the project folder, then open the website.</p>
    <a className="primary" href="http://localhost:4173/">Open Daybook</a></div>
  if(error||!session)return <div className="account-status"><Logo/><h2>Daybook</h2>
    {error?<><p role="alert">{error}</p><button className="primary" onClick={()=>load()}>Try again</button></>:<p>Opening your planner…</p>}</div>
  return <>
    {children({session,expire,authenticate:setMode})}
    {mode&&<AuthDialog initial={mode} close={()=>{setMode(null);if(resetToken!==null)load()}} authenticated={()=>load(true)}/>}
  </>
}

// Serialize writes. A newer edit can replace a queued snapshot but never an in-flight write.
export function usePlanner({session,expire,authenticate}) {
  const {user}=session
  const [data,setData]=useState(()=>user?reopenFutureTasks(session.planner,today()):samples(today()))
  const [status,setStatus]=useState('')
  const [saving,setSaving]=useState(false)
  const revision=useRef(session.revision)
  const [cover,setCover]=useState(session.cover)
  const coverRevision=useRef(session.coverRevision)
  const uploading=useRef(false)
  const pending=useRef(null)
  const writing=useRef(null)
  const alive=useRef(true)
  useEffect(()=>{
    if(!user)return
    function beforeUnload(event) {
      if(pending.current||writing.current||uploading.current){event.preventDefault();event.returnValue=true}
    }
    async function sync(){
      if(document.hidden||pending.current||writing.current)return
      try {
        const state=await request('session',undefined,user,coverRevision.current)
        if(!alive.current)return
        if(state.user?.id!==user.id)return expire()
        if(state.coverRevision>coverRevision.current){
          coverRevision.current=state.coverRevision
          setCover(state.cover)
        }
        if(!pending.current&&!writing.current&&state.revision>revision.current){
          revision.current=state.revision
          setData(reopenFutureTasks(state.planner,today()))
        }
      } catch { /* Retain the loaded view until the next request. */ }
    }
    const interval=setInterval(sync,60000)
    window.addEventListener('beforeunload',beforeUnload)
    document.addEventListener('visibilitychange',sync)
    return ()=>{
      alive.current=false
      window.removeEventListener('beforeunload',beforeUnload)
      document.removeEventListener('visibilitychange',sync)
      clearInterval(interval)
    }
  },[])
  function flush() {
    if(writing.current)return writing.current
    if(!pending.current)return Promise.resolve(true)
    setSaving(true)
    writing.current=(async()=>{
      try {
        while(alive.current&&pending.current) {
          const planner=pending.current
          const timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone
          const result=await request('planner',{planner,revision:revision.current,timeZone},user)
          revision.current=result.revision
          if(pending.current===planner)pending.current=null
        }
        setStatus('')
        return true
      } catch(error) {
        if(alive.current&&error.status===401)expire()
        else setStatus(error.message)
        return false
      } finally {writing.current=null;setSaving(false)}
    })()
    return writing.current
  }
  function update(next) {
    if(!user) {
      if(next.dark!==data.dark)setData({...data,dark:next.dark})
      else authenticate('signup')
      return
    }
    const planner=reopenFutureTasks(next,today())
    if(new Blob([JSON.stringify(planner)]).size>4*1024*1024-512){
      window.alert('This change exceeds the 4 MB planner limit. Try fewer repetitions or shorter notes.')
      return false
    }
    setData(planner)
    pending.current=planner
    flush()
  }
  async function saveCover(next) {
    if(!user||uploading.current)throw new Error('Please wait before saving your cover.')
    uploading.current=true
    try {
      const result=await request('cover',{cover:next,revision:coverRevision.current},user)
      if(alive.current&&result.revision>coverRevision.current){
        coverRevision.current=result.revision
        setCover(next)
      }
    } catch(error) {
      if(alive.current&&error.status===401)expire()
      throw error
    } finally {uploading.current=false}
  }
  async function logout() {
    if(!(await flush())&&!window.confirm('Your edits could not be saved. Log out and discard unsaved changes?'))return
    try{await request('logout',{},user)}
    catch(error){if(error.status!==401)throw error}
    pending.current=null
    events?.postMessage('changed')
    location.reload()
  }
  return {data,update,status,saving,flush,logout,cover,saveCover}
}
