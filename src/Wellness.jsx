import React,{useState} from 'react'
import {Moon,Dumbbell} from 'lucide-react'
import {Modal,useBook} from './Book'
import {format,week,dateLabel,wellnessScore,validLog} from './model'
import {ProgressBar} from './Progress'
import './wellness.css'

const defaults={sleepGoal:480,exerciseGoal:30}
function targets(logs,day){
  const last=Object.keys(logs).filter(d=>d<=day).sort().at(-1)
  return logs[last]||defaults
}
const hours=n=>Math.floor(n/60)+'h '+n%60+'m'
const mins=n=>n+' min'

export function Wellness(){
  const {data,day,now,open,visit}=useBook()
  const logs=data.wellness||{}, log=logs[day], goal=targets(logs,day)
  const score=wellnessScore(log)
  const days=week(day)
  const scores=days.filter(d=>logs[d]&&d<=now).map(d=>wellnessScore(logs[d]))
  return <section className="well">
    <div className="row"><h2>Sleep &amp; exercise</h2>
      {day<=now&&<button className="primary" onClick={()=>open({kind:'wellness',date:day})}>{log?'Edit log':'Log day'}</button>}
    </div>
    {day>now&&<p>Logging opens on this date.</p>}
    <div className="well-summary">
      <div className="well-score" aria-label="Daily score">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="47"/>
          <circle cx="50" cy="50" r="47" pathLength="100" strokeDasharray="100" strokeDashoffset={100-(score??0)}/>
        </svg>
        <strong>{score??'—'}</strong><small>Score / 100</small>
      </div>
      <div className="well-stats">
        {[[Moon,'Sleep','sleep',hours],[Dumbbell,'Exercise','exercise',mins]].map(([Icon,label,key,display])=>
          <div key={key}>
            <div className="row"><b><Icon/>{label}</b>
              <span>{log?.[key]==null?'—':display(log[key])} <small>/ {display(goal[key+'Goal'])}</small></span>
            </div>
            <ProgressBar label={label} value={log?.[key]??0} total={goal[key+'Goal']}/>
          </div>)}
        {log?.activity&&<small>{log.activity}</small>}
      </div>
    </div>
    <small>Each target is worth up to 50 points. Missing entries earn zero. The score tracks your goals, not sleep quality or health.</small>
    <div className="row well-week"><h2>Weekly scores</h2>
      <small>{scores.length?'Avg '+Math.round(scores.reduce((a,b)=>a+b,0)/scores.length)+' · '+scores.length+'/7 logged':'No logs yet'}</small>
    </div>
    <div className="well-days">{days.map(d=>{
      const n=wellnessScore(logs[d])
      return <button key={d} aria-label={dateLabel(d)+(n===null?' unlogged':' score '+n)} aria-pressed={day===d}
        onClick={()=>visit('Wellness',d)}>
        <b>{n??'—'}</b><i><span style={{height:(n??0)+'%'}}/></i>
        {format(d,{weekday:'short'})}<small>{Number(d.slice(-2))}</small>
      </button>
    })}</div>
  </section>
}

export function WellnessEditor({date}){
  const {data,now,update,close,visit}=useBook()
  const logs=data.wellness||{}, log=logs[date], goal=targets(logs,date)
  const [error,setError]=useState('')
  function save(e){
    e.preventDefault()
    const f=Object.fromEntries(new FormData(e.currentTarget))
    const duration=(h,m)=>h||m?Number(h)*60+Number(m):null
    const entry={sleep:duration(f.hours,f.minutes),exercise:f.exercise===''?null:Number(f.exercise),
      activity:f.activity.trim(),sleepGoal:duration(f.targetHours,f.targetMinutes),exerciseGoal:Number(f.targetExercise)}
    if(!validLog(entry))return setError('Enter sleep or exercise. Targets must be positive and durations cannot exceed 24 hours.')
    if(entry.activity&&entry.exercise===null)return setError('Add minutes for your activity.')
    commit({...logs,[date]:entry})
  }
  function commit(wellness){
    if(date>now||update({...data,wellness})===false)return
    close()
    visit('Wellness',date)
  }
  function remove(){
    if(!window.confirm('Delete this day’s wellness log?'))return
    const next={...logs}
    delete next[date]
    commit(next)
  }
  const field=(label,name,value,max,min=0)=><label>{label}
    <input type="number" inputMode="numeric" min={min} max={max} name={name} defaultValue={value??''}/>
  </label>
  return <Modal title={log?'Edit wellness log':'Log wellness'}>
    <form className="well-form" onSubmit={save}>
      <small>{dateLabel(date)} · Record sleep on the day you wake up.</small>
      <div className="row">
        {field('Sleep hours','hours',log?.sleep==null?'':Math.floor(log.sleep/60),24)}
        {field('Sleep minutes','minutes',log?.sleep==null?'':log.sleep%60,59)}
      </div>
      {field('Exercise minutes','exercise',log?.exercise,1440)}
      <label>Activity (optional)<input name="activity" maxLength={100} placeholder="Walk, yoga, strength…" defaultValue={log?.activity}/></label>
      <details><summary>Targets · {hours(goal.sleepGoal)} / {mins(goal.exerciseGoal)}</summary>
        <small>Applies to this day and subsequent unlogged days.</small>
        <div className="row">
          {field('Target hours','targetHours',Math.floor(goal.sleepGoal/60),24)}
          {field('Target minutes','targetMinutes',goal.sleepGoal%60,59)}
        </div>
        {field('Exercise target (min)','targetExercise',goal.exerciseGoal,1440,1)}
      </details>
      {error&&<p role="alert">{error}</p>}
      <div className="actions">{log&&<button type="button" onClick={remove}>Delete log</button>}
        <button className="primary" disabled={date>now}>Save log</button></div>
    </form>
  </Modal>
}
