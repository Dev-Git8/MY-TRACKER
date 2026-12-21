import React,{useState} from 'react'
import {Download,Search,ChevronRight,Check,SquareCheckBig,BookOpen,Sprout,Target} from 'lucide-react'
import {week,month,move,monthShift,stats,format,dateLabel,tasksForDay} from './model'
import {report,reportCSV,journalDays,ordered} from './planning'
import {useBook,Modal} from './Book'

export function Overview({days}){
  const {data,day,now,weekly}=useBook()
  const summary=report(data,days,now)
  const prior=(weekly?week(move(day,-7)):month(monthShift(day,-1))).slice(0,summary.activity.length)
  const last=stats(data,prior,now)
  const s=stats(data,days,now)
  function download(){
    const url=URL.createObjectURL(new Blob([reportCSV(data,days,now)],{type:'text/csv;charset=utf-8'}))
    const link=document.createElement('a')
    link.href=url
    link.download='Daybook-'+days[0]+'-report.csv'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(url),3000)
  }
  return <section className="spaced">
    <div className="row"><h2>{weekly?'Weekly':'Monthly'} review</h2>
      <button className="text-btn" onClick={download} disabled={!summary.activity.length}><Download/>Export CSV</button></div>
    {!summary.activity.length?<p className="empty">Reports open when this period starts.</p>:<div className="columns review">
      <div>
        <div className="log-line">Active days<b>{summary.activeDays} / {summary.activity.length}</b></div>
        <div className="log-line">Focus time<b>{summary.focus} min</b></div>
        <div className="log-line">Most completions<b>{summary.best?format(summary.best.day,{weekday:'short',month:'short',day:'numeric'}):'—'}</b></div>
        <div className="log-line">Completion rate<b>{s.total+s.possible?s.rate+'%':'—'}</b></div>
        {!!(last.total+last.possible)&&<p className="hint">Previous {weekly?'week':'month'} · {last.rate}% over the first {prior.length} {prior.length===1?'day':'days'}</p>}
      </div>
      <div><h3>Tasks by category</h3>
        {summary.breakdown.map(g=><div key={g.category} className="breakdown"><span>{g.category}</span>
          <progress value={g.done} max={g.count}/>{g.done}/{g.count}</div>)}
        {!summary.breakdown.length&&<p className="empty">No tasks in this period.</p>}
      </div>
    </div>}
  </section>
}

export function Finder(){
  const {data,now,visit,close,open,user}=useBook()
  const [q,set]=useState('')
  const text=q.trim().toLowerCase()
  const results=[]
  if(text){
    for(const task of data.tasks)if([task.title,task.notes,task.category,...(task.steps||[]).map(s=>s.title)].join(' ').toLowerCase().includes(text))
      results.push({label:task.title,page:'Tasks',date:task.day,icon:SquareCheckBig})
    for(const h of data.habits)if(h.title.toLowerCase().includes(text))
      results.push({label:h.title,page:'Habits',date:h.start>now?h.start:h.end&&h.end<now?h.end:now,icon:Sprout})
    for(const goal of data.goals||[])if(goal.title.toLowerCase().includes(text))
      results.push({label:goal.title,page:'Goals',date:goal.end,icon:Target,item:goal})
    for(const date of journalDays(data.entries,now,text))results.push({label:data.entries[date].text||'Daily mood',page:'Journal',date,icon:BookOpen})
  }
  results.sort((a,b)=>b.date.localeCompare(a.date))
  function go(result){
    if(!result)return
    close()
    if(result.page==='Goals'){
      visit('Goals')
      if(user)open({kind:'goal',item:result.item})
    }else visit(result.page,result.date)
  }
  return <Modal title="Search Daybook"><label className="search finder"><Search/><input type="search" placeholder="Tasks, habits, goals and journal…" value={q} onChange={e=>set(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')go(results[0])}}/></label>
    {text&&!results.length&&<p>No matching entries.</p>}
    {results.slice(0,60).map(({label,page,date,icon:Icon},i)=><button key={i} className="result" onClick={()=>go(results[i])}>
      <Icon/><span>{label}<small>{page} · {dateLabel(date)}</small></span><ChevronRight/></button>)}
    {results.length>60&&<p>Showing 60 results. Refine your search to see more.</p>}
  </Modal>
}

export function Agenda({mode}){
  const {data,day,now,visit,open,update}=useBook()
  const dates=mode==='Overdue'?[...new Set(data.tasks.filter(t=>!t.done&&t.day<now).map(t=>t.day))].sort():month(day)
  const groups=dates.map(date=>({date,tasks:ordered(tasksForDay(data.tasks,date,mode==='Overdue'?'Open':'All tasks'),'Time')})).filter(g=>g.tasks.length)
  return <div className="agenda">
    {!groups.length&&<p className="empty">{mode==='Overdue'?'No overdue tasks.':'No tasks planned this month.'}</p>}
    {groups.map(({date,tasks})=><section key={date}>
      <button className="day-link" onClick={()=>visit('Tasks',date)}>{dateLabel(date)}<ChevronRight/></button>
      {tasks.map(t=><div className="row" key={t.id}>
        <button onClick={()=>open({kind:'task',item:t})}>{t.done&&<Check/>}{t.time&&<small>{t.time}</small>}{t.title}</button>
        {mode==='Overdue'&&<button className="text-btn" onClick={()=>update({...data,tasks:data.tasks.map(task=>task.id===t.id?{...task,day:now,sample:false}:task)})}>Move to today</button>}
      </div>)}
    </section>)}
  </div>
}
