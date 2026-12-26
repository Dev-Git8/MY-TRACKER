import React,{useState} from 'react'
import {Plus,Target,Archive,Trash2,RotateCcw,PenLine} from 'lucide-react'
import {useBook,Modal,IconButton,uid} from './Book'
import {categories,goalTypes,move,dateLabel} from './model'
import {goalProgress} from './planning'
import {ProgressBar} from './Progress'

export function Goals(){
  const {data,now,open,update}=useBook()
  const [filter,set]=useState('Current')
  const all=(data.goals||[]).map(g=>({...g,...goalProgress(g,data,now)}))
  const group=g=>g.archived?'Archived':g.status==='Reached'?'Reached':'Current'
  const goals=all.filter(g=>group(g)===filter).sort((a,b)=>a.end.localeCompare(b.end))
  const tracked=all.filter(g=>!g.archived)
  const reached=tracked.filter(g=>g.status==='Reached').length
  function change({id,value},values){
    update({...data,goals:data.goals.map(g=>g.id===id?{...g,...values}:g)},
      values.value===undefined?null:{kind:'goal',id,undo:values.value<value})
  }
  return <>
    <div className="row toolbar"><div className="segmented">{['Current','Reached','Archived'].map(f=><button key={f} aria-label={f} aria-pressed={filter===f} onClick={()=>set(f)}>{f} {all.filter(g=>group(g)===f).length}</button>)}</div>
      <button className="primary" onClick={()=>open({kind:'goal'})}><Plus/>New goal</button></div>
    {!!tracked.length&&filter!=='Archived'&&<div className="goal-summary">
      <span>{reached} of {tracked.length} {tracked.length===1?'goal':'goals'} reached</span>
      <ProgressBar label="Goals reached" value={reached} total={tracked.length} segments/>
    </div>}
    {!goals.length&&<div className="blank"><Target/><h2>{filter==='Current'?'What are you working toward?':'No '+filter.toLowerCase()+' goals yet'}</h2>
      {filter==='Current'&&<><p>Track tasks, a habit, focus time or journal entries. You can also log your own numbers.</p>
        <button className="add" onClick={()=>open({kind:'goal'})}><Plus/>Create a goal</button></>}</div>}
    {goals.map(({status,rate,...g})=><section className="goal" key={g.id}>
      <div className="row"><h2>{g.title}</h2><div className="spacer"/>
        <IconButton label={'Edit '+g.title} onClick={()=>open({kind:'goal',item:g})}><PenLine/></IconButton>
        <IconButton label={(g.archived?'Restore ':'Archive ')+g.title} onClick={()=>change(g,{archived:!g.archived})}>{g.archived?<RotateCcw/>:<Archive/>}</IconButton></div>
      <p>{status} · {dateLabel(g.start)} – {dateLabel(g.end)}</p>
      <ProgressBar label={g.title} value={g.value} total={g.target}/>
      <div className="row"><span>{g.value} / {g.target} {g.type==='Habit'?data.habits.find(h=>h.id===g.habit)?.title+' check-ins':g.type==='Manual'?'units':(g.category&&g.type==='Tasks'?g.category+' ':'')+g.type.toLowerCase()}</span>
        {g.type==='Manual'&&!g.archived&&g.start<=now&&<div className="segmented">
          <button disabled={!g.value} onClick={()=>change(g,{value:g.value-1})}>−1</button>
          <button disabled={g.value>=g.target} onClick={()=>change(g,{value:g.value+1})}>+1</button></div>}
      </div>
    </section>)}
  </>
}
export function GoalEditor({item}){
  const {now,close,update,data}=useBook()
  const [v,set]=useState(item||{title:'',type:'Tasks',category:'',habit:data.habits[0]?.id||'',target:10,value:0,start:now,end:move(now,29)})
  const [remove,ask]=useState(false)
  const field=k=>({value:v[k]??'',onChange:e=>set({...v,[k]:e.target.value})})
  const goals=data.goals||[]
  function save(e){
    e.preventDefault()
    if(!v.title.trim())return
    const g={...v,id:item?.id||uid(),title:v.title.trim(),target:Number(v.target),value:v.type==='Manual'?Number(v.value):0}
    if(update({...data,goals:item?goals.map(old=>old.id===g.id?g:old):[...goals,g]},
      item?{kind:'goal',id:g.id,undo:g.value<item.value}:null)!==false)close()
  }
  return <Modal title={item?'Edit goal':'New goal'}>
    {remove?<><p>Delete this goal? Your tasks, habits and other logs will stay.</p><div className="actions"><button onClick={close}>Cancel</button>
      <button className="danger" onClick={()=>{update({...data,goals:goals.filter(g=>g.id!==item.id)});close()}}>Delete</button></div></>:
    <form onSubmit={save}>
      <label>Goal name<input required maxLength="100" placeholder="e.g. Finish 15 study tasks" {...field('title')}/></label>
      <div className="field-pair"><label>Track<select {...field('type')}>{goalTypes.map(t=><option key={t}>{t}</option>)}</select></label>
        <label>Target<input required type="number" min="1" max="10000000" {...field('target')}/></label></div>
      {v.type==='Tasks'&&<label>Category<select {...field('category')}><option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>}
      {v.type==='Habit'&&<label>Habit<select {...field('habit')} required><option value="">Select a habit</option>{data.habits.map(h=><option key={h.id} value={h.id}>{h.title}</option>)}</select>
        {!data.habits.length&&<small>Create a habit first to track its completions.</small>}</label>}
      {v.type==='Manual'?<label>Current progress<input type="number" min="0" max="10000000" required {...field('value')}/></label>:<small>Progress updates automatically from completed activity within these dates.</small>}
      <div className="field-pair"><label>Start date<input type="date" max="9999-12-31" required {...field('start')}/></label>
        <label>Target date<input type="date" max="9999-12-31" min={v.start} required {...field('end')}/></label></div>
      <div className="actions">{item&&<IconButton label="Delete goal" type="button" onClick={()=>ask(true)}><Trash2/></IconButton>}
        <div className="spacer"/><button type="button" onClick={close}>Cancel</button>
        <button className="primary" disabled={!v.title.trim()}>{item?'Save changes':'Add goal'}</button></div>
    </form>}
  </Modal>
}
