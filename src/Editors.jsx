import React,{useState} from 'react'
import {Plus,X,Trash2,Copy,Archive,RotateCcw} from 'lucide-react'
import {Modal,IconButton,uid,useBook} from './Book'
import {categories,priorities,move,symbols,habitRule,scheduleHabit,logHabit,habitCount,today} from './model'
import {repeatDates,repeats,deleteTask} from './planning'
import {ProgressBar} from './Progress'

function Actions({item,kind,valid,remove,duplicate=null}){
  const {close}=useBook()
  return <div className="actions">
    {item&&<IconButton type="button" label={'Delete '+kind} onClick={remove}><Trash2/></IconButton>}
    {duplicate&&<IconButton type="button" label="Duplicate task" onClick={duplicate}><Copy/></IconButton>}
    <div className="spacer"/><button type="button" onClick={close}>Cancel</button>
    <button className="primary" disabled={!valid}>{item?'Save changes':'Add '+kind}</button>
  </div>
}
function Delete({item,remove,cancel,kind}){
  const [following,setFollowing]=useState(false)
  return <>
    <p>Delete “{item.title}”{kind==='habit'?' and its check-ins':''}? This cannot be undone.</p>
    {item.series&&<label className="inline-field"><input type="checkbox" checked={following} onChange={e=>setFollowing(e.target.checked)}/>Also delete later occurrences in this series</label>}
    <div className="actions"><button onClick={cancel}>Cancel</button>
      <button className="danger" onClick={()=>remove(following)}>Delete</button></div>
  </>
}
export function TaskEditor({item,initial}){
  const {day,now,data,update,visit,close,open}=useBook()
  const [v,set]=useState(()=>({day,title:'',category:'Personal',done:false,priority:'Normal',time:'',notes:'',steps:[],...initial,...item}))
  const [repeat,setRepeat]=useState('Never')
  const [until,setUntil]=useState(move(v.day,28))
  const [confirm,setConfirm]=useState(false)
  const repeating=repeat!=='Never'
  const dates=repeatDates(v.day,repeat,until)
  const field=k=>({value:v[k],onChange:e=>set({...v,[k]:e.target.value})})
  function changeStep(i,change){
    const steps=v.steps.map((s,j)=>j===i?{...s,...change}:s)
    set({...v,steps,done:v.done&&steps.every(s=>s.done)})
  }
  function save(e){
    e.preventDefault()
    if(!v.title.trim()||!dates.length)return
    const series=repeating?uid():null
    const added=dates.map(date=>({...v,title:v.title.trim(),day:date,id:item?.id||uid(),sample:false,
      remind:Boolean(v.time&&v.remind),steps:v.steps.filter(s=>s.title.trim()).map(s=>({...s,title:s.title.trim()})),
      ...(series?{series,repeat}:{})}))
    const tasks=item?data.tasks.map(t=>t.id===item.id?added[0]:t):[...data.tasks,...added]
    if(update({...data,tasks})===false)return
    if(added[0].day!==day)visit('Tasks',added[0].day)
    close()
  }
  function duplicate(){
    const {id,series,repeat,...copy}=v
    open({kind:'task',initial:{...copy,done:false,steps:v.steps.map(s=>({...s,done:false}))}})
  }
  function remove(following){
    update({...data,tasks:deleteTask(data.tasks,item,following)})
    close()
  }
  return <Modal title={item?'Edit task':'New task'}>
    {confirm?<Delete kind="task" item={item} remove={remove} cancel={()=>setConfirm(false)}/>:
    <form onSubmit={save}>
      <label>Task name<input required maxLength={150} placeholder="What needs to get done?" {...field('title')}/></label>
      <div className="field-pair">
        <label>Date<input required type="date" min="1000-01-01" max="9998-12-31" value={v.day}
          onChange={e=>{const day=e.target.value;set({...v,day});if(day)setUntil(move(day,28))}}/></label>
        <label>Time<input type="time" {...field('time')}/></label>
      </div>
      {v.time&&<label className="inline-field"><input type="checkbox" checked={!!v.remind} onChange={e=>set({...v,remind:e.target.checked})}/>Remind me while Daybook is open</label>}
      {v.done&&v.day>now&&<small>Moving this task to a future date will reopen it.</small>}
      <div className="field-pair">
        <label>Category<select {...field('category')}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
        <label>Priority<select {...field('priority')}>{priorities.map(c=><option key={c}>{c}</option>)}</select></label>
      </div>
      {item?.series?<small>{item.repeat} series · Changes apply to this occurrence.</small>:!item&&<>
        <div className="field-pair">
          <label>Repeat<select value={repeat} onChange={e=>setRepeat(e.target.value)}>{repeats.map(r=><option key={r}>{r}</option>)}</select></label>
          {repeating&&<label>Until<input required type="date" min={v.day} max={v.day?move(v.day,365):undefined} value={until} onChange={e=>setUntil(e.target.value)}/></label>}
        </div>
        {repeating&&<small>{dates.length?dates.length+' scheduled tasks · Up to one year':'Select a range with at least one scheduled date.'}</small>}
      </>}
      <label>Notes<textarea rows="2" maxLength={2500} placeholder="Add details or a link" {...field('notes')}/></label>
      {!!v.steps.length&&<div className="task-progress">Checklist
        <ProgressBar label="Checklist" value={v.steps.filter(s=>s.done).length} total={v.steps.length} segments/>
      </div>}
      {v.steps.map((s,i)=><div className="step-line" key={i}>
        <input type="checkbox" aria-label={'Complete step '+(i+1)} disabled={v.day>now} checked={s.done} onChange={e=>changeStep(i,{done:e.target.checked})}/>
        <input aria-label={'Step '+(i+1)} maxLength={150} placeholder="Checklist item" value={s.title} onChange={e=>changeStep(i,{title:e.target.value})}/>
        <IconButton label={'Remove step '+(i+1)} type="button" onClick={()=>set({...v,steps:v.steps.filter((_,j)=>j!==i)})}><X/></IconButton>
      </div>)}
      <button type="button" className="add" disabled={v.steps.length>=30} onClick={()=>set({...v,steps:[...v.steps,{title:'',done:false}]})}><Plus/>Add checklist item</button>
      <Actions item={item} kind="task" valid={!!v.title.trim()&&!!dates.length} remove={()=>setConfirm(true)} duplicate={item&&duplicate}/>
    </form>}
  </Modal>
}

export function HabitEditor({item,icons}){
  const {data,day,now,close,update,visit}=useBook()
  const [v,set]=useState(item||{title:'',start:day,icon:'Water',days:[]})
  const original=habitRule(v,v.start>now?v.start:now)
  const [mask,setMask]=useState(original.mask)
  const [target,setTarget]=useState(String(original.target))
  const [confirm,setConfirm]=useState(false)
  const changed=original.mask!==mask||original.target!==Number(target)
  const inUse=data.goals?.some(g=>g.type==='Habit'&&g.habit===item?.id)
  function save(e){
    e.preventDefault()
    if(!mask.includes('1')||!v.title.trim())return
    let h={...v,title:v.title.trim(),sample:false,id:item?.id||uid()}
    if(v.start!==item?.start)delete h.sampleStart
    if(changed||!item)h=scheduleHabit(h,{mask,target:Number(target)},now,!item)
    const habits=item?data.habits.map(old=>old.id===item.id?h:old):[...data.habits,h]
    if(update({...data,habits})===false)return
    if(!item&&h.start!==day)visit('Habits',h.start)
    close()
  }
  function remove(){
    update({...data,habits:data.habits.filter(h=>h.id!==item.id)})
    close()
  }
  return <Modal title={item?'Edit habit':'New habit'}>
    {confirm?inUse?<><p>This habit is linked to a goal. Change or delete the linked goal first.</p><button onClick={()=>setConfirm(false)}>Back</button></>:
      <Delete item={item} kind="habit" cancel={()=>setConfirm(false)} remove={remove}/>:<form onSubmit={save}>
      <label>Habit name<input required maxLength={48} placeholder="e.g. Read for 20 minutes" value={v.title} onChange={e=>set({...v,title:e.target.value})}/></label>
      <div className="field-pair">
        <label>Start date<input type="date" required min="1000-01-01" max={[...v.days,...Object.keys(v.progress||{}),v.end||'9999-12-31'].sort()[0]}
          value={v.start} onChange={e=>set({...v,start:e.target.value})}/></label>
        <label>Daily target<input type="number" min="1" max="99" required value={target} onChange={e=>setTarget(e.target.value)}/></label>
      </div>
      <div className="subheading">Scheduled days</div>
      <div className="schedule">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((name,i)=>
        <button key={name} type="button" aria-pressed={mask[i]==='1'} onClick={()=>setMask(mask.slice(0,i)+(mask[i]==='1'?'0':'1')+mask.slice(i+1))}>{name}</button>)}</div>
      {!mask.includes('1')?<small>Select at least one day.</small>:item&&changed?<small>Changes apply from today. Earlier check-ins stay in your history.</small>:<small>Rest days do not interrupt this habit’s streak.</small>}
      <div className="symbolset">{symbols.map((name,i)=>{
        const Icon=icons[i]
        return <IconButton type="button" key={name} label={name+' icon'} aria-pressed={name===v.icon} onClick={()=>set({...v,icon:name})}><Icon/></IconButton>
      })}</div>
      {item&&(item.end||item.start<=now)&&<button type="button" className="add" onClick={()=>set({...v,end:v.end?null:now})}>
        {v.end?<><RotateCcw/>Resume tracking</>:<><Archive/>End habit after today</>}</button>}
      <Actions item={item} kind="habit" valid={!!v.title.trim()&&mask.includes('1')} remove={()=>setConfirm(true)}/>
    </form>}
  </Modal>
}

export function CountEditor({item,date}){
  const {data,close,update}=useBook()
  const target=habitRule(item,date).target
  const [value,set]=useState(String(habitCount(item,date)))
  function save(e){
    e.preventDefault()
    update({...data,habits:data.habits.map(h=>h.id===item.id?logHabit(h,date,Number(value),today()):h)},
      {kind:'habit',day:date,undo:Number(value)<target})
    close()
  }
  return <Modal title={item.title}><form onSubmit={save}>
    <label>Progress for {date} · Target {target}<input type="number" min="0" max={target} required value={value} onChange={e=>set(e.target.value)}/></label>
    <ProgressBar label="Habit target" value={Math.max(0,Math.min(target,Number(value)))} total={target}/>
    <div className="actions">
      <button type="button" onClick={()=>set('0')}>Clear</button>
      <button type="button" onClick={()=>set(String(Math.min(target,Number(value)+1)))}>+1</button>
      <button type="button" onClick={()=>set(String(target))}>Complete</button>
      <button className="primary">Save</button>
    </div>
  </form></Modal>
}
