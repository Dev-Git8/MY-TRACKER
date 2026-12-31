import React from 'react'
import {Heart,Wallet,ChevronLeft,ChevronRight,Plus,SquareCheckBig,Sprout,Target,NotebookPen,Timer} from 'lucide-react'
import {useBook,Modal,IconButton} from './Book'
import {week,move,format,dateLabel} from './model'

export function WeekStrip(){
  const {day,now,visit,data}=useBook()
  const planned=React.useMemo(()=>new Set(data.tasks.map(t=>t.day)),[data.tasks])
  const dates=week(day)
  return <section className="phone-week" aria-label="Choose a day">
    <IconButton label="Previous week" onClick={()=>visit('Dashboard',move(day,-7))}><ChevronLeft/></IconButton>
    <div className="phone-days" style={{'--slot':dates.indexOf(day)}}>{dates.map(d=>
      <button key={d} aria-label={dateLabel(d)} aria-current={d===now?'date':undefined}
        aria-pressed={day===d} onClick={()=>visit('Dashboard',d)}>
        <span>{format(d,{weekday:'short'})}</span><b>{Number(d.slice(-2))}</b>
        {planned.has(d)&&<i aria-label="Tasks planned"/>}
      </button>)}</div>
    <IconButton label="Next week" onClick={()=>visit('Dashboard',move(day,7))}><ChevronRight/></IconButton>
  </section>
}

export function PhoneDock({pages}){
  const {page,visit,open,showMenu}=useBook()
  function link(target){
    const Icon=pages[target]
    return <button aria-label={target} aria-current={page===target?'page':undefined} onClick={()=>visit(target)}>
      <Icon/><span>{target==='Dashboard'?'Home':target}</span>
    </button>
  }
  return <nav className="phone-dock" aria-label="Quick navigation" hidden={showMenu}>
    {link('Dashboard')}{link('Calendar')}
    <button className="create" aria-label="Quick add" onClick={()=>open({kind:'quick'})}><Plus/></button>
    {link('Habits')}{link('Journal')}
  </nav>
}

export function QuickAdd(){
  const {day,now,open,close,visit}=useBook()
  const short=date=>format(date,{month:'short',day:'numeric'})
  function jump(page){close();visit(page,page==='Journal'&&day>now?now:day)}
  return <Modal title="Quick add">
    <div className="quick-actions">
      <button onClick={()=>open({kind:'task'})}><SquareCheckBig/>New task<small>{short(day)}</small></button>
      <button onClick={()=>open({kind:'money'})}><Wallet/>Add expense<small>{short(day)}</small></button>
      <button onClick={()=>open({kind:'habit'})}><Sprout/>New habit</button>
      <button onClick={()=>open({kind:'goal'})}><Target/>New goal</button>
      <button onClick={()=>jump('Journal')}><NotebookPen/>Journal entry<small>{day>now?'Today':short(day)}</small></button>
      <button onClick={()=>open({kind:'wellness',date:day>now?now:day})}><Heart/>Sleep &amp; exercise<small>{day>now?'Today':short(day)}</small></button>
      <button onClick={()=>jump('Focus')}><Timer/>Focus session</button>
    </div>
  </Modal>
}
