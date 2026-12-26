import React,{useState,useEffect} from 'react'
import {Timer,Play,Pause,RotateCcw,Check,Plus,Trash2,Bell} from 'lucide-react'
import {Modal,IconButton,uid,useBook} from './Book'
import {today,week,format,dateKey} from './model'
import {remaining,timerText,minutes,dueTasks,reminderKey} from './planning'

function useTime(delay){
  const [ms,set]=useState(Date.now)
  useEffect(()=>{
    function tick(){set(Date.now())}
    tick()
    const interval=setInterval(tick,delay)
    window.addEventListener('focus',tick)
    return ()=>{clearInterval(interval);window.removeEventListener('focus',tick)}
  },[delay])
  return ms
}
export function ClockLink(){
  const {data:{timer},visit}=useBook()
  const ms=useTime(1000)
  return <button className="clock-link" onClick={()=>visit('Focus')}><Timer/>{!remaining(timer,ms)?'Finished':timerText(timer,ms)}</button>
}
export function Reminders(){
  const {data,open,day,page}=useBook()
  const [hidden,set]=useState([])
  const ms=useTime(10000)
  const date=new Date(ms)
  const due=dueTasks(data.tasks,dateKey(date),date.toTimeString().slice(0,5),hidden)
  if(!due.length||(['Dashboard','Tasks','Calendar','Journal','Habits'].includes(page)&&day!==dateKey(date)))return null
  const task=due[0]
  return <div className="reminder" role="status"><Bell/><button onClick={()=>open({kind:'task',item:task})}>Today at {task.time} · {task.title}</button>
    {due.length>1&&<small>+{due.length-1}</small>}<div className="spacer"/>
    <button onClick={()=>set([...hidden,reminderKey(task)])}>Dismiss</button></div>
}
export function Focus(){
  const {data,update,now,open,authenticate,user}=useBook()
  const {timer,sessions=[]}=data
  const ms=useTime(timer?.ends?500:30000)
  const [duration,setDuration]=useState('25')
  const [title,setTitle]=useState('')
  const [rest,setRest]=useState(false)
  const [confirm,ask]=useState(null)
  const left=timer?remaining(timer,ms):Number(duration)*60000
  const elapsed=timer?Math.floor((timer.duration*60000-left)/60000):0
  const start=(e)=>{
    e.preventDefault()
    if(!user)return authenticate('signup')
    const length=Number(duration)*60000
    update({...data,timer:{title:rest?'Break':title.trim()||'Focus session',duration:Number(duration),break:rest,remaining:length,ends:Date.now()+length}})
  }
  function toggle(){
    const time=Date.now()
    update({...data,timer:{...timer,remaining:remaining(timer,time),ends:timer.ends?null:time+timer.remaining}})
  }
  function finish(save){
    const day=timer.ends&&timer.ends<=Date.now()?dateKey(new Date(timer.ends)):today()
    const next={...data,timer:null}
    if(save)next.sessions=[...sessions,{id:uid(),title:timer.title,day,minutes:elapsed}]
    update(next)
    ask(null)
  }
  const dates=week(now)
  const history=sessions.filter(s=>s.day<=now).reverse().sort((a,b)=>b.day.localeCompare(a.day))
  return <div className="columns focus-page"><section>
    <div className="row"><h2><Timer/>{timer?timer.title:'Session timer'}</h2>
      {!timer&&<div className="segmented">{['Focus','Break'].map((s,i)=><button key={s} aria-pressed={rest===!!i} onClick={()=>{setRest(!!i);setDuration(i?'5':'25')}}>{s}</button>)}</div>}</div>
    <div className="dial" data-running={!!timer?.ends&&left>0} style={{'--fill':(timer?100-left/(timer.duration*600):0)+'%'}}>
      <strong>{timer?timerText(timer,ms):String(Number(duration)||0).padStart(2,'0')+':00'}</strong>
      <small>{timer?!left?'Finished':timer.ends?'Running':'Paused':'Minutes'}</small>
    </div>
    {timer?<><div className="timer-buttons">
      {!!left&&<button className="primary" onClick={toggle}>{timer.ends?<><Pause/>Pause</>:<><Play/>Resume</>}</button>}
      {!timer.break&&elapsed>0&&<button className="primary" onClick={()=>finish(true)}><Check/>Log {elapsed} min</button>}
      <button onClick={()=>left?ask('reset'):finish(false)}>{left?<><RotateCcw/>Reset</>:timer.break?'Finish break':'Discard'}</button>
    </div><p className="hint" role="status">{!left?'Session finished. ':''}{timer.break?'Breaks stay out of your reports.':'Log your session to count it toward your goals and analytics.'}</p></>:
      <form onSubmit={start}>
        {!rest&&<label>Focus on<input list="focus-tasks" value={title} maxLength="150" onChange={e=>setTitle(e.target.value)} placeholder="Choose a task or type a topic"/>
          <datalist id="focus-tasks">{data.tasks.filter(t=>t.day===now&&!t.done).map(t=><option key={t.id} value={t.title}/>)}</datalist></label>}
        <div className="timer-buttons">{(rest?[5,10,15]:[15,25,50]).map(n=><button key={n} type="button" aria-pressed={duration===String(n)} onClick={()=>setDuration(String(n))}>{n} min</button>)}
          <input aria-label="Custom minutes" type="number" min="1" max="180" required value={duration} onChange={e=>setDuration(e.target.value)}/></div>
        <button className="primary start-focus"><Play/>Start {rest?'break':'focus'}</button>
      </form>}
    </section><section>
      <div className="row"><h2>Focus history</h2><button className="add" onClick={()=>open({kind:'session'})}><Plus/>Log time</button></div>
      <div className="focus-totals"><span>Today <b>{minutes(history.filter(s=>s.day===now))} min</b></span>
        <span>This week <b>{minutes(history.filter(s=>dates.includes(s.day)))} min</b></span></div>
      {!history.length&&<p className="empty">Your logged sessions will appear here.</p>}
      {history.map(s=><div key={s.id} className="log-line"><div>{s.title}<small>{format(s.day,{month:'short',day:'numeric',year:'numeric'})}</small></div>
        <b>{s.minutes} min</b><IconButton label={'Delete '+s.title} onClick={()=>ask(s)}><Trash2/></IconButton></div>)}
    </section>
    {confirm&&<div className="confirm-box"><p>{confirm==='reset'?'Discard this timer?':'Delete this focus log?'}</p><button onClick={()=>ask(null)}>Cancel</button>
      <button className="danger" onClick={()=>{if(confirm==='reset')finish(false);else{update({...data,sessions:sessions.filter(s=>s.id!==confirm.id)});ask(null)}}}>Confirm</button></div>}
  </div>
}
export function SessionEditor(){
  const {data,update,close,now}=useBook()
  const [title,setTitle]=useState('')
  const [day,setDay]=useState(now)
  const [duration,set]=useState('25')
  function submit(e){
    e.preventDefault()
    if(day>today())return
    const entry={id:uid(),title:title.trim()||'Focus session',day,minutes:Number(duration)}
    if(update({...data,sessions:[...(data.sessions||[]),entry]})!==false)close()
  }
  return <Modal title="Log focus time"><form onSubmit={submit}>
    <label>Topic<input maxLength="150" placeholder="Focus session" value={title} onChange={e=>setTitle(e.target.value)}/></label>
    <div className="field-pair"><label>Date<input required type="date" max={now} value={day} onChange={e=>setDay(e.target.value)}/></label>
      <label>Minutes<input required type="number" min="1" max="1440" value={duration} onChange={e=>set(e.target.value)}/></label></div>
    <div className="actions"><button type="button" onClick={close}>Cancel</button><button className="primary">Log time</button></div>
  </form></Modal>
}
