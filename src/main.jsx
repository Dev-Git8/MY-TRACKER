import React, {useState, useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {
  House, CalendarDays, SquareCheckBig, Sprout, BookOpen, ChartNoAxesColumn, Moon,
  Wallet, Settings, Plus, ChevronLeft, ChevronRight, ChevronDown, Check, Target, Timer, Repeat2, Flag, Bell,
  Droplets, Dumbbell, Leaf, Bed, Footprints, Coffee, Heart, Sun, Music, GraduationCap,
  Star, Smile, PenLine, Download, Upload, Search, Flame, Menu,
  CalendarCheck, MoreHorizontal, NotebookPen, LogOut, LockKeyhole, Trash2
} from 'lucide-react'
import {today, dateLabel, format, move, monthShift, week, month, calendar, categories, priorities, habitRule, habitCount, logHabit, setTaskDone,
  symbols, moods, active, percent, stats, streak, clearSamples, readBackup, tasksForDay, changesFutureJournal, futureLogs} from './model'
import {Account,usePlanner} from './Account'
import {Logo} from './Scenery'
import Cover from './Cover'
import Streak from './Streak'
import {Context,useBook,Modal,IconButton} from './Book'
import {TaskEditor,HabitEditor,CountEditor} from './Editors'
import {Goals,GoalEditor} from './Goals'
import {Focus,SessionEditor,ClockLink,Reminders} from './Focus'
import {Overview,Finder,Agenda} from './Review'
import {journalDays,ordered} from './planning'
import './style.css'
import {WeekStrip,PhoneDock,QuickAdd} from './Phone'
import './features.css'
import './print.css'
import './phone.css'
import {Wellness,WellnessEditor} from './Wellness'
import {Finance,EntryEditor,BudgetEditor} from './Finance'
import {CompletionButton,useTaskMotion} from './Motion'
import './motion.css'
import {Achievements,ProgressBar,useAchievements} from './Progress'
import {dailyProgress} from './milestones'

export const pages = {'Dashboard':House,'Calendar':CalendarDays,'Tasks':SquareCheckBig,'Habits':Sprout,'Goals':Target,'Focus':Timer,'Journal':BookOpen,'Wellness':Heart,'Finance':Wallet,'Analytics':ChartNoAxesColumn}
const icons=[Droplets,BookOpen,Dumbbell,Leaf,Bed,Footprints,Coffee,Heart,Sun,Music,GraduationCap,Star]
const weekdays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
const short = key=>format(key,{month:'short',day:'numeric'})
const monthName = key=>format(key,{month:'long',year:'numeric'})
function Arrows({step,unit}){
  return <div className="arrows">
    <IconButton label={'Previous '+unit} onClick={()=>step(-1)}><ChevronLeft/></IconButton>
    <IconButton label={'Next '+unit} onClick={()=>step(1)}><ChevronRight/></IconButton>
  </div>
}
function SmallCalendar(){
  const {day,now,page,visit}=useBook()
  const [cursor,setCursor]=useState(day)
  useEffect(()=>setCursor(day),[day])
  return <section className="smallcal">
    <div className="row"><button className="strong" onClick={()=>visit('Calendar',cursor)}>{monthName(cursor)}</button>
    <Arrows unit="calendar month" step={n=>setCursor(monthShift(cursor,n))}/></div>
    <div className="minigrid">
      {weekdays.map(d=><span key={d}>{d[0]}</span>)}
      {calendar(cursor).map(d=><button key={d} title={dateLabel(d)} aria-label={dateLabel(d)}
        className={d===day?'selected':d===now?'current':monthName(d)!==monthName(cursor)?'dim':''}
        onClick={()=>visit(page==='Tasks'||page==='Journal'||page==='Wellness'||page==='Finance'?page:'Dashboard',d)}>{Number(d.slice(-2))}</button>)}
    </div>
  </section>
}
function Sidebar(){
  const {page,visit,data,update,open,showMenu,setMenu,hasSamples,user}=useBook()
  return <>
    {showMenu&&<button className="scrim" aria-label="Close navigation" onClick={()=>setMenu(false)}/>}
    <aside className={showMenu?'shown':''}>
      <button className="brand" onClick={()=>visit('Dashboard',today())}><Logo/>Daybook</button>
      <nav>
        <div className="eyebrow">Workspace</div>
        {Object.entries(pages).map(([name,Icon])=><button className={page===name?'active':''} aria-current={page===name?'page':undefined}
          key={name} onClick={()=>visit(name)}><Icon/>{name}</button>)}
      </nav>
      <SmallCalendar/>
      <div className="preferences">
        {user&&hasSamples&&<button className="sample" onClick={()=>open({kind:'samples'})}>Sample data <span>Clear</span></button>}
        <button onClick={()=>open({kind:'settings'})}><Settings/>Settings</button>
        <button role="switch" aria-checked={data.dark} onClick={()=>update({...data,dark:!data.dark})}>
          <Moon/>Dark mode<i className="switch"/></button>
      </div>
    </aside>
  </>
}
function Header(){
  const {page,data,open,setMenu,user,authenticate,saving,visit,now,update}=useBook()
  return <header><div className={'topinner '+(user?'member':'visitor')}>
    <IconButton label="Open navigation" className="mobile" onClick={()=>setMenu(true)}><Menu/></IconButton>
    <button className="wordmark" onClick={()=>visit('Dashboard',now)}><Logo/>Daybook</button>
    <nav className="index" aria-label="Workspace">
      {Object.keys(pages).map(name=><button key={name} aria-current={page===name?'page':undefined} onClick={()=>visit(name)}>{name}</button>)}
    </nav>
    <div className="spacer"/>
    <IconButton className="theme" label={data.dark?'Switch to light mode':'Switch to dark mode'} onClick={()=>update({...data,dark:!data.dark})}>
      {data.dark?<Sun/>:<Moon/>}
    </IconButton>
    {data.timer&&page!=='Focus'&&<ClockLink/>}
    <IconButton label="Search Daybook" onClick={()=>open({kind:'find'})}><Search/></IconButton>
    {saving&&<small className="savehint" role="status">Saving…</small>}
    {user?<>{page!=='Finance'&&<button className="primary" onClick={()=>open({kind:'task'})}><Plus/>New task</button>}
      <button className="avatar" title={user.email} aria-label="Account settings" onClick={()=>open({kind:'settings'})}>{user.email[0].toUpperCase()}</button></>:
      <><button className="login" onClick={()=>authenticate('login')}>Log in</button>
      <button className="primary" onClick={()=>authenticate('signup')}>Sign up</button></>}
  </div></header>
}
function DateControls(){
  const {day,now,visit,page,weekly}=useBook()
  const byWeek=page==='Habits'||page==='Analytics'&&weekly
  const byMonth=page==='Calendar'||page==='Analytics'&&!weekly
  return <div className="navdate">
      <IconButton label="Previous period" onClick={()=>visit(page,byMonth?monthShift(day,-1):move(day,byWeek?-7:-1))}><ChevronLeft/></IconButton>
      <button className="today" onClick={()=>visit(page,now)}>Today</button>
      <IconButton label="Next period" onClick={()=>visit(page,byMonth?monthShift(day,1):move(day,byWeek?7:1))}><ChevronRight/></IconButton>
    </div>
}
function DatePicker({children}){
  const {page,day,visit}=useBook()
  return <label className="picker" title="Choose date">
    {children}
    <input type="date" aria-label="Choose date" value={day} onChange={e=>{if(e.target.value)visit(page,e.target.value)}}/>
  </label>
}
function DaySpread(){
  const {day,now,visit,data,cover,saveCover,user,authenticate}=useBook()
  const hour=new Date().getHours()
  const greeting=hour<12?'Good morning':hour<17?'Good afternoon':'Good evening'
  const weekday=format(day,{weekday:'long'})
  return <section className="spread">
    <Cover {...{cover,saveCover,user,authenticate}}/>
    <div className="folio">
      <div className="folio-top">
        {day===now?<span>{greeting}{data.name?', '+data.name:''}</span>:<button onClick={()=>visit('Dashboard',now)}>← Back to today</button>}
        <DatePicker>{format(day,{month:'long',day:'numeric',year:'numeric'})}<ChevronDown/></DatePicker>
      </div>
      <div className="dayline" key={day}>
        <h1 aria-label={weekday} className={weekday.length>=8?'long-day':''}>
          {Array.from(weekday,(letter,i)=><span key={i} aria-hidden="true" style={{'--i':i}}>{letter}</span>)}
        </h1>
        <svg className="asterisk" viewBox="0 0 48 48" aria-hidden="true">
          {[0,30,60,90,120,150].map(a=><path key={a} transform={'rotate('+a+' 24 24)'} d="M24 0v48" stroke="currentColor" strokeWidth="4.8"/>)}
        </svg>
      </div>
      <WeekStrip/>
    </div>
  </section>
}
function TaskRow({task,showMenu,beforeToggle}){
  const {open,data,update,now,user}=useBook()
  const locked=task.day>now
  const stepsDone=task.steps?.filter(s=>s.done).length
  function toggle(event){
    if(task.day>today())return
    if(user)beforeToggle?.(event.currentTarget)
    update({...data,tasks:data.tasks.map(t=>t.id===task.id?setTaskDone(t,!t.done):t)},
      {kind:'task',day:task.day,undo:task.done})
  }
  return <div className={'taskrow '+(task.done?'done':'')}>
    <CompletionButton done={task.done} role="checkbox" className="tick" aria-label={task.title} aria-checked={task.done} disabled={locked}
      title={locked?'Available on '+dateLabel(task.day):undefined} onClick={toggle}>
      {locked?<LockKeyhole/>:task.done&&<Check/>}
    </CompletionButton>
    <button className="taskname" onClick={()=>open({kind:'task',item:task})}>
      <span>{task.title}</span>
      {(task.time||task.priority==='High'||task.series||!!task.steps?.length||showMenu&&task.notes)&&<small className="task-meta">
        {task.priority==='High'&&<Flag aria-label="High priority"/>}
        {task.series&&<Repeat2 aria-label="Recurring"/>}
        {task.remind&&<Bell aria-label="Reminder"/>}{task.time}
        {!!task.steps?.length&&<span className="step-count">
          <i aria-hidden="true" style={{'--fraction':stepsDone/task.steps.length}}/>
          {stepsDone}/{task.steps.length} steps</span>}
        {showMenu&&task.notes&&<span className="excerpt">{task.notes}</span>}
      </small>}
    </button>
    <span className={'tag '+task.category}>{task.category}</span>
    {showMenu&&<IconButton label={'Edit '+task.title} onClick={()=>open({kind:'task',item:task})}><MoreHorizontal/></IconButton>}
  </div>
}
function Tasks({full=false}){
  const {data,day,now,open}=useBook()
  const [filter,setFilter]=useState('All tasks')
  const [search,setSearch]=useState('')
  const [category,setCategory]=useState('')
  const [priority,setPriority]=useState('')
  const [order,setOrder]=useState('Priority')
  const matches=tasksForDay(data.tasks,day,filter,search).filter(t=>(!category||t.category===category)&&(!priority||(t.priority||'Normal')===priority))
  const tasks=full?ordered(matches,order):matches
  const {done,total}=dailyProgress(data.tasks,day)
  const {list,capture}=useTaskMotion(data.tasks)
  return <section className="card tasks" ref={list}>
    <div className="row">
      <h2>{!full&&<sup aria-hidden="true">01</sup>}{full?'My tasks':day===now?'Today’s tasks':'Daily tasks'}</h2>
      <div className="spacer"/>
      {(full||!!tasks.length)&&<IconButton label="New task" onClick={()=>open({kind:'task'})}><Plus/></IconButton>}
    </div>
    {full&&<div className="filters"><label className="search"><Search/><input type="search" placeholder="Search tasks" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <select aria-label="Filter tasks" value={filter} onChange={e=>setFilter(e.target.value)}>{['All tasks','Open','Completed'].map(s=><option key={s}>{s}</option>)}</select>
      <select aria-label="Filter by category" value={category} onChange={e=>setCategory(e.target.value)}><option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select>
      <select aria-label="Filter by priority" value={priority} onChange={e=>setPriority(e.target.value)}><option value="">All priorities</option>{priorities.map(p=><option key={p}>{p}</option>)}</select>
      <select aria-label="Sort tasks" value={order} onChange={e=>setOrder(e.target.value)}>{['Priority','Time','Name'].map(o=><option key={o} value={o}>Sort by {o.toLowerCase()}</option>)}</select>
    </div>}
    {!!total&&(day>now ? <small className="task-unlock"><LockKeyhole/>Available to complete on {short(day)}</small>
      : <div className="task-progress"><span>{done} of {total} complete</span>
        <ProgressBar label="Daily tasks" value={done} total={total} segments/>
      </div>)}
    {tasks.map(t=><TaskRow key={t.id} task={t} showMenu={full} beforeToggle={full?capture:null}/>)}
    {!tasks.length&&<p className="empty">{category||priority||search.trim()||filter!=='All tasks'?'No matching tasks for this day.':'No tasks planned for this day.'}</p>}
    {(full||!tasks.length)&&<button className="add" onClick={()=>open({kind:'task'})}><Plus/>Add task</button>}
  </section>
}
function HabitIcon({habit}){
  const Icon=icons[symbols.indexOf(habit.icon)]
  return <Icon className={'habiticon '+habit.icon}/>
}
function Habits({full=false}){
  const {data,day,now,open,update,visit}=useBook()
  const dates=week(day)
  const habits=data.habits.filter(h=>dates.some(d=>active(h,d)))
  function toggle(h,d) {
    if(habitRule(h,d).target>1)return open({kind:'count',item:h,date:d})
    update({...data,habits:data.habits.map(item=>item.id===h.id?logHabit(h,d,h.days.includes(d)?0:1,today()):item)},
      {kind:'habit',day:d,undo:h.days.includes(d)})
  }
  const edit=h=>open({kind:'habit',item:h})
  return <><section className="card habits">
    <div className="row"><h2>{!full&&<sup aria-hidden="true">02</sup>}Habit tracker</h2><div className="spacer"/>
      {(full||!!habits.length)&&<IconButton label="New habit" onClick={()=>edit()}><Plus/></IconButton>}</div>
    {(full||!!habits.length)&&<div className="habitgrid">
      <div className="habitdate">{full?'Habit':short(dates[0])+' – '+short(dates[6])}</div>
      {dates.map((d,i)=><button key={d} className={'weekday '+(d===day?'focusday':'')} aria-label={'View '+dateLabel(d)} title={dateLabel(d)} onClick={()=>visit(full?'Habits':'Dashboard',d)}>{weekdays[i][0]}{full&&<span>{weekdays[i].slice(1)}</span>}</button>)}
      {habits.map(h=><React.Fragment key={h.id}>
        <button className="habitname" onClick={()=>edit(h)} title={'Edit '+h.title}><HabitIcon habit={h}/><span>{h.title}</span></button>
        {dates.map(d=>{
          const done=h.days.includes(d)
          const target=habitRule(h,d).target
          if(!active(h,d))return <span className="rest-day" title="Rest day" key={d}>·</span>
          if(target>1)return <CompletionButton key={d} done={done} className="habitcheck quantity" data-done={done} disabled={d>now} aria-label={h.title+' '+dateLabel(d)+' progress'} onClick={()=>toggle(h,d)}>{habitCount(h,d)}/{target}</CompletionButton>
          return <CompletionButton key={d} done={done} role="checkbox" className="habitcheck" aria-checked={done} aria-label={h.title+' '+dateLabel(d)} title={h.title+' · '+short(d)}
            disabled={d>now||!active(h,d)} onClick={()=>toggle(h,d)}>{done&&<Check/>}</CompletionButton>
        })}
      </React.Fragment>)}
    </div>}
    {!habits.length&&<p className="empty">No habits planned for this week.</p>}
    {(full||!habits.length)&&<button className="add" onClick={()=>edit()}><Plus/>Add habit</button>}
  </section>
  {full&&<section className="card spaced"><h2><Flame/>Streaks & routines</h2>
    {data.habits.map(h=><button className="routine" key={h.id} onClick={()=>edit(h)}><HabitIcon habit={h}/>{h.title}
      <small>{h.end?'Ended '+short(h.end):'Since '+short(h.start)}</small><span className="spacer"/>{streak(h,now)===1?'1 day':streak(h,now)+' days'} <PenLine/></button>)}
    {!data.habits.length&&<p className="empty">Your daily streaks will appear here.</p>}
  </section>}</>
}

function Face({score}){
  return <svg viewBox="0 0 46 46" width="43" height="43" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" fill="none" aria-hidden="true">
    <circle cx="23" cy="23" r="20" fill="var(--face)" strokeWidth="1.7"/>
    {score===5?<path d="M12 20q3-7 6 0m10 0q3-7 6 0"/>:<path d="M16 17v3m14-3v3" strokeWidth="3"/>}
    {score===1&&<path d="M12 13l6 2m10 0l6-2" strokeWidth="1.6"/>}
    <path d={['','M14 33Q23 21 32 33','M16 31Q23 25 30 31','M16 29H30','M15 27Q23 37 31 27','M13 26Q23 41 33 26Z'][score]} fill={score===5?'currentColor':'none'}/>
  </svg>
}
function Checkin(){
  const {day,now,data,update,user,authenticate,visit}=useBook()
  if(day>now) return <section className="card checkin">
    <h2><NotebookPen/>Journal</h2>
    <p className="empty">You can write and check in on {dateLabel(day)}.</p>
    <button className="auth-link" onClick={()=>visit('Journal',now)}>Go to today</button>
  </section>
  const entry=data.entries[day]||{}
  function set(values){
    if(day>today())return
    update({...data,entries:{...data.entries,[day]:{...entry,...values,sample:false,sampleMood:entry.sampleMood&&!('mood' in values)}}})
  }
  return <section className="card checkin">
    <div className="row"><h2><Smile/>Daily check-in</h2>
      <IconButton label={entry.starred?'Remove star':'Star entry'} aria-pressed={!!entry.starred} disabled={!entry.text?.trim()&&!entry.mood} onClick={()=>set({starred:!entry.starred})}><Star fill={entry.starred?'var(--yellow)':'none'}/></IconButton></div>
    <p>{day===now?'How are you feeling today?':'How did you feel?'}</p>
    <div className="faces">{moods.map((m,i)=><button key={m} aria-pressed={entry.mood===i+1}
      onClick={()=>set({mood:entry.mood===i+1?null:i+1})}><Face score={i+1}/>{m}</button>)}</div>
    {!entry.text&&<div className="prompts">{['Gratitude','Daily review','Free writing'].map((p,i)=>
      <button key={p} onClick={()=>set({text:['I’m grateful for…\n\n','What went well?\n\nWhat was difficult?\n\nWhat will I try tomorrow?\n\n','Today I noticed…\n\n'][i]})}>{p}</button>)}</div>}
    <label className="notes">Journal entry<textarea rows="8" value={entry.text||''} readOnly={!user}
      onClick={()=>{if(!user)authenticate('signup')}} onChange={e=>set({text:e.target.value})} placeholder="Write down your thoughts, ideas, or a small win…"/></label>
    <small>{user?'Changes save to your account automatically.':'Sign up to start your journal.'}</small>
  </section>
}
function Journal(){
  const {data,visit,now}=useBook()
  const [search,query]=useState('')
  const [starred,only]=useState(false)
  const days=journalDays(data.entries,now,search,starred)
  return <div className="columns"><Checkin/><section className="card history">
    <h2><NotebookPen/>Journal history</h2>
    <div className="row journal-search"><input type="search" placeholder="Search entries" value={search} onChange={e=>query(e.target.value)}/>
      <button aria-label="Starred only" aria-pressed={starred} onClick={()=>only(!starred)}><Star fill={starred?'var(--yellow)':'none'}/></button></div>
    {days.map(d=><button key={d} onClick={()=>visit('Journal',d)}>{data.entries[d].mood&&<Face score={data.entries[d].mood}/>}
      <div><b>{data.entries[d].starred&&"★ "}{dateLabel(d)}</b><span>{data.entries[d].text||moods[data.entries[d].mood-1]}</span></div><ChevronRight/></button>)}
    {!days.length&&<p className="empty">{search||starred?'No matching entries.':'Your check-ins and entries will appear here.'}</p>}
  </section></div>
}
function Calendar(){
  const {data,day,now,visit}=useBook()
  const [mode,setMode]=useState('Month')
  return <section className="card bigcal">
    <div className="segmented calendar-modes">{['Month','Agenda','Overdue'].map(m=><button key={m} onClick={()=>setMode(m)} aria-pressed={mode===m}>{m}</button>)}</div>
    {mode!=='Month'?<Agenda mode={mode}/>:<div className="calendargrid" key={day.slice(0,7)}>
    {weekdays.map(d=><strong key={d}>{d}</strong>)}
    {calendar(day).map(d=>{
      const tasks=tasksForDay(data.tasks,d)
      const habits=data.habits.filter(h=>d<=now&&active(h,d)&&h.days.includes(d))
      const entry=d<=now?data.entries[d]:null
      return <button key={d} aria-label={dateLabel(d)} onClick={()=>visit('Dashboard',d)} className={monthName(d)!==monthName(day)?'dim':''}>
        <div className="caldate"><span className={d===now?'selected':''}>{Number(d.slice(-2))}</span>{entry?.mood&&<Face score={entry.mood}/>}</div>
        {!!tasks.length&&<small><SquareCheckBig/>{tasks.filter(t=>t.done).length}/{tasks.length} <span>tasks</span></small>}
        {!!habits.length&&<small><Sprout/>{habits.length} <span>habits</span></small>}
        {!!entry?.text?.trim()&&<small><BookOpen/><span>Journal</span></small>}
      </button>
    })}
  </div>}</section>
}

function Activity(){
  const {data,day,now,visit,weekly,setWeekly}=useBook()
  const [hover,setHover]=useState(null)
  const period=weekly?'Week':'Month'
  const dates=weekly?week(day):month(day)
  const points=dates.map(d=>stats(data,[d],now))
  const x=i=>100*i/(dates.length-1)
  const y=i=>100-points[i].rate
  const last=dates.filter(d=>d<=now).length-1
  const line=dates.slice(0,last+1).map((d,i)=>(i?'L':'M')+x(i)+' '+y(i)).join(' ')
  const id='completion'
  return <section className="card activity">
    <div className="row"><h2><ChartNoAxesColumn/>Activity overview</h2><div className="spacer"/>
      <label className="period"><select aria-label="Chart period" value={period} onChange={e=>{setWeekly(e.target.value==='Week');setHover(null)}}>
        <option value="Week">{week(day).includes(now)?'This week':'Week'}</option>
        <option value="Month">{monthName(day)===monthName(now)?'This month':'Month'}</option>
      </select><ChevronDown/></label>
    </div>
    <div className="legend"><i/>Task & habit completion</div>
    <div className="chart" onMouseLeave={()=>setHover(null)}>
      {[0,25,50,75,100].map(n=><div className="gridline" key={n} style={{bottom:n+'%'}}><span>{n}%</span></div>)}
      {last>=0&&<svg key={period+dates[0]} viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--yellow)" stopOpacity=".46"/><stop offset="100%" stopColor="var(--yellow)" stopOpacity=".025"/></linearGradient></defs>
        <path d={line+' L'+x(last)+' 100 L0 100Z'} fill={'url(#'+id+')'}/>
        <path d={line} vectorEffect="non-scaling-stroke" strokeWidth="2.6" stroke="var(--chart)" strokeLinejoin="round" fill="none"/>
      </svg>}
      {dates.map((d,i)=><button key={d} className={'point '+(weekly?'weekly':'')} style={{left:x(i)+'%',width:100/dates.length+'%'}}
        onMouseEnter={()=>setHover(i)} onFocus={()=>setHover(i)} onBlur={()=>setHover(null)} onClick={()=>visit('Dashboard',d)}
        aria-label={dateLabel(d)+(i<=last?', '+points[i].rate+'% complete':'')}>
        {i<=last&&<i key={period} style={{top:y(i)+'%','--delay':Math.round(x(i)*5)+'ms'}}/>}
        {(weekly||i%5===0)&&<span>{weekly?weekdays[i]:i+1}</span>}
        {hover===i&&<b style={{top:(i<=last?y(i):60)+'%',left:x(i)>85?'0%':'50%'}}>{short(d)}{i<=last?' · '+points[i].rate+'%':''}</b>}
      </button>)}
    </div>
    <small>Daily percentage of tasks and active habits completed. Future days are excluded.</small>
  </section>
}
function Analytics(){
  const {data,day,now,weekly}=useBook()
  const days=weekly?week(day):month(day)
  const s=stats(data,days,now)
  const habits=data.habits.filter(h=>days.some(d=>active(h,d)))
  return <><div className="metrics">
    {[['Tasks done',s.completed+' / '+s.total,SquareCheckBig],['Habit completion',s.possible?percent(s.checks,s.possible)+'%':'–',Sprout],['Average mood',s.mood?s.mood+' / 5':'–',Smile],['Journal entries',s.journals,BookOpen]].map(([title,value,Icon])=>
      <div className="card" key={title}><div><Icon/>{title}</div><strong>{value}</strong></div>)}
  </div><Activity/><Overview days={days}/>
  <div className="columns spaced">
    <section className="card"><h2><Sprout/>Habit consistency</h2>
      {habits.map(h=>{
        const daysActive=days.filter(d=>active(h,d)&&d<=now)
        const n=daysActive.filter(d=>h.days.includes(d)).length
        return <div className="breakdown" key={h.id}><HabitIcon habit={h}/><span>{h.title}</span><progress max={daysActive.length||1} value={n}/>{n}/{daysActive.length}</div>
      })}
      {!habits.length&&<p className="empty">No habits in this period.</p>}
    </section>
    <section className="card"><h2><Smile/>Mood history</h2>
      {moods.map((m,i)=>{
        const count=days.filter(d=>d<=now&&data.entries[d]?.mood===i+1).length
        return <div className="breakdown" key={m}><Face score={i+1}/><span>{m}</span><progress max={days.filter(d=>d<=now&&data.entries[d]?.mood).length||1} value={count}/>{count}</div>
      })}
    </section>
  </div></>
}
function Preferences({kind}){
  const {data,update,close,open,hasSamples,user,logout}=useBook()
  const [name,setName]=useState(data.name)
  const [backup,setBackup]=useState(null)
  const [error,setError]=useState('')
  function download(){
    const a=document.createElement('a')
    const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
    a.href=url
    a.download='Daybook-'+today()+'.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(url),5000)
  }
  async function restore(e){
    const file=e.target.files[0]
    if(!file)return
    try{
      const restored=readBackup(await file.text())
      if(futureLogs(restored,today()))setError('This backup contains future wellness logs, habit check-ins, focus logs or recorded transactions. Restore it when those dates arrive.')
      else if(changesFutureJournal(data.entries,restored.entries,today()))
        setError('This backup contains new or changed journal entries for future dates. Restore it after those dates arrive.')
      else setBackup(restored)
    }catch{setError('Choose a valid Daybook JSON backup.')}
    e.target.value=''
  }
  if(kind==='samples'||backup) return <Modal title={backup?'Restore backup?':'Clear sample data?'}>
    <p>{backup?'Restoring this backup replaces all planner entries, transactions, budgets and settings. Older backups may contain no finance data.':'This removes the remaining example tasks, habits, and moods. Anything you added or edited will stay.'}</p>
    <div className="actions"><button onClick={close}>Cancel</button><button className="danger" onClick={()=>{update(backup||clearSamples(data));close()}}>{backup?'Replace data':'Clear samples'}</button></div>
  </Modal>
  return <Modal title="Settings">
    <div className="profile"><span>{user.email}</span>
      <button onClick={()=>logout().catch(()=>setError('Could not log out. Please try again.'))}><LogOut/>Log out</button></div>
    <form onSubmit={e=>{e.preventDefault();update({...data,name:name.trim()});close()}}>
      <label>Your name<input value={name} maxLength={24} placeholder="Optional greeting name" onChange={e=>setName(e.target.value)}/></label>
      <p>Your planner saves to your account. You can restore a Daybook backup from an earlier version here.</p>
      <button type="button" className="file" onClick={download}><Download/>Export backup</button>
      <label className="file"><Upload/>Restore from backup<input type="file" accept=".json" onChange={restore}/></label>
      {error&&<p role="alert">{error}</p>}
      {hasSamples&&<button type="button" className="file" onClick={()=>open({kind:'samples'})}><Trash2/>Clear sample data</button>}
      <div className="actions"><button className="primary">Save settings</button></div>
    </form>
  </Modal>
}
export function App({account,initialPage='Dashboard',initialDialog=null}){
  const {session:{user},authenticate}=account
  const {data,update:save,saving,status,flush,logout,cover,saveCover}=usePlanner(account)
  const [page,setPage]=useState(initialPage)
  const [now,setNow]=useState(today)
  const {update,reward}=useAchievements(data,save,user,now)
  const [day,setDay]=useState(now)
  const [dialog,setDialog]=useState(initialDialog)
  const [showMenu,setMenu]=useState(false)
  const [weekly,setWeekly]=useState(false)
  const [savedTransaction,setSavedTransaction]=useState(null)
  const monthly=page==='Analytics'&&!weekly||page==='Calendar'
  useEffect(()=>{
    function keys(e){
      if(e.key==='Escape')setMenu(false)
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){
        e.preventDefault()
        setMenu(false)
        setDialog({kind:'find'})
      }
    }
    document.addEventListener('keydown',keys)
    return ()=>document.removeEventListener('keydown',keys)
  },[])
  useEffect(()=>{
    function refresh(){
      const date=today()
      if(now!==date){setNow(date);setDay(d=>d===now?date:d)}
    }
    const id=setInterval(refresh,30000)
    const midnight=new Date().setHours(24,0,0,0)
    const rollover=setTimeout(refresh,Math.max(0,midnight-Date.now()))
    window.addEventListener('focus',refresh)
    return ()=>{clearInterval(id);clearTimeout(rollover);window.removeEventListener('focus',refresh)}
  },[now])
  React.useLayoutEffect(()=>{
    document.documentElement.classList.toggle('dark',data.dark)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',data.dark?'#151515':'#e7e7e5')
  },[data.dark])
  function visit(p,d=day,transaction=null){
    if(d.length!==10)return
    setSavedTransaction(transaction)
    setDay(d);setPage(p);setMenu(false);window.scrollTo(0,0)
  }
  const hasSamples=[...data.tasks,...data.habits,...Object.values(data.entries)].some(item=>item.sample||item.sampleDays?.length||item.sampleMood)
  function open(modal){
    setMenu(false)
    if(user||modal.kind==='find'||modal.kind==='quick')setDialog(modal)
    else {setDialog(null);authenticate('signup')}
  }
  const dates=week(day)
  return <Context.Provider value={{data,update,day,page,now,visit,open,weekly,setWeekly,close:()=>setDialog(null),showMenu,setMenu,cover,saveCover,hasSamples,user,logout,authenticate,saving}}>
    <div className="shell">
      <Sidebar/>
      <div className="workspace">
        <Header/>
        {user&&<Reminders/>}
        <main key={page} className={page==='Dashboard'?'home':''}>
          {status&&<p role="alert">Changes unsaved. {status} <button className="auth-link" onClick={flush}>Retry</button></p>}
          {page==='Dashboard'?<>
            <DaySpread/>
            <div className="columns dashboard"><Tasks/><Habits/></div>
            <Streak data={data} now={now} day={day} boosted={!!reward?.streak} onSelect={d=>visit('Dashboard',d)}/>
          </>:page==='Finance'?<Finance saved={savedTransaction}/>:page==='Goals'||page==='Focus'?<>
            <div className="pagetitle"><h1>{page}</h1></div>
            {page==='Goals'?<Goals/>:<Focus/>}
          </>:<>
            <div className="page-index">{page}</div>
            <div className="pagetitle"><h1 key={day}>{monthly?monthName(day):page==='Habits'||page==='Analytics'?short(dates[0])+' – '+short(dates[6])+', '+dates[6].slice(0,4):dateLabel(day)}</h1>
              <DatePicker><CalendarCheck/></DatePicker>
              <div className="spacer"/><DateControls/>
            </div>
            {page==='Tasks'&&<Tasks key={day} full/>}
            {page==='Habits'&&<Habits full/>}
            {page==='Journal'&&<Journal/>}
            {page==='Wellness'&&<Wellness/>}
            {page==='Calendar'&&<Calendar/>}
            {page==='Analytics'&&<Analytics/>}
          </>}
        </main>
        <PhoneDock pages={pages}/>
      </div>
    </div>
    <Achievements reward={status?null:reward} now={now}/>
    {dialog&&(dialog.kind==='money'?<EntryEditor {...dialog}/>:dialog.kind==='budget'?<BudgetEditor {...dialog}/>:
      dialog.kind==='wellness'?<WellnessEditor {...dialog}/>:dialog.kind==='quick'?<QuickAdd/>:dialog.kind==='task'?<TaskEditor key={dialog.item?.id||'new'} {...dialog}/>:dialog.kind==='habit'?<HabitEditor {...dialog} icons={icons}/>:
      dialog.kind==='count'?<CountEditor {...dialog}/>:dialog.kind==='goal'?<GoalEditor {...dialog}/>:
      dialog.kind==='find'?<Finder/>:dialog.kind==='session'?<SessionEditor/>:<Preferences key={dialog.kind} {...dialog}/>)}
  </Context.Provider>
}
if(typeof document!=='undefined')createRoot(document.getElementById('root')).render(
  <Account>{account=><App key={account.session.user?.id||'visitor'} account={account}/>}</Account>
)
