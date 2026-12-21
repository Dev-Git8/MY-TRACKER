import {move,monthShift,month,parse,percent,stats,categories,priorities,active,format} from './model.js'

export const repeats=['Never','Daily','Weekdays','Weekly','Monthly']
export function repeatDates(start,repeat,until){
  if(!start)return []
  if(!repeat||repeat==='Never')return [start]
  const dates=[]
  let cursor=start
  const limit=move(start,365)
  for(let i=1;i<=366&&cursor<=until&&cursor<=limit;i++){
    if(repeat!=='Weekdays'||![0,6].includes(parse(cursor).getDay()))dates.push(cursor)
    if(repeat==='Monthly'){
      const days=month(monthShift(start,i))
      cursor=days[Math.min(Number(start.slice(-2)),days.length)-1]
    }else cursor=move(cursor,repeat==='Weekly'?7:1)
  }
  return dates
}

export function ordered(tasks,order='Priority'){
  const priority=t=>priorities.indexOf(t.priority||'Normal')
  const byTime=(a,b)=>(a.time||'99').localeCompare(b.time||'99')
  return [...tasks].sort((a,b)=>Number(a.done)-Number(b.done)
    ||(order==='Time'?byTime(a,b):order==='Name'?a.title.localeCompare(b.title):priority(a)-priority(b)||byTime(a,b)))
}

export function deleteTask(tasks,item,following){
  return tasks.filter(t=>t.id!==item.id&&!(following&&item.series&&item.series===t.series&&t.day>=item.day))
}

export function goalProgress(g,data,now){
  const during=d=>d>=g.start&&d<=g.end&&d<=now
  let value=g.value
  if(g.type==='Tasks')value=data.tasks.filter(t=>during(t.day)&&t.done&&(!g.category||t.category===g.category)).length
  if(g.type==='Habit'){
    const habit=data.habits.find(h=>h.id===g.habit)
    value=habit?habit.days.filter(d=>during(d)&&active(habit,d)).length:0
  }
  if(g.type==='Journal entries')value=Object.entries(data.entries).filter(([d,e])=>during(d)&&e.text?.trim()).length
  if(g.type==='Focus minutes')value=minutes((data.sessions||[]).filter(s=>during(s.day)))
  const status=value>=g.target?'Reached':now<g.start?'Planned':now>g.end?'Past due':'In progress'
  return {value,status,rate:Math.min(100,percent(value,g.target))}
}
export const minutes=sessions=>sessions.reduce((sum,s)=>sum+s.minutes,0)
export const remaining=(timer,ms)=>timer.ends===null?timer.remaining:Math.min(timer.duration*60000,Math.max(0,timer.ends-ms))
export function timerText(timer,ms){
  const seconds=Math.ceil(remaining(timer,ms)/1000)
  return [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
}

export function report(data,dates,now){
  const days=dates.filter(d=>d<=now)
  const eligible=data.tasks.filter(t=>days.includes(t.day))
  const activity=days.map(day=>({day,...stats(data,[day],now)}))
  const activeDays=activity.filter(a=>a.checks+a.completed>0)
  const best=activeDays.reduce((best,a)=>!best||a.completed+a.checks>best.completed+best.checks?a:best,null)
  const breakdown=categories.map(category=>{
    const group=eligible.filter(t=>t.category===category)
    return {category,count:group.length,done:group.filter(t=>t.done).length}
  }).filter(g=>g.count)
  const focus=minutes((data.sessions||[]).filter(s=>days.includes(s.day)))
  return {breakdown,best,activeDays:activeDays.length,focus,activity}
}

export function reportCSV(data,dates,now){
  const rows=report(data,dates,now).activity.map(a=>[a.day,a.total,a.completed,a.possible,a.checks,a.rate,a.mood||'',a.journals,
    minutes((data.sessions||[]).filter(s=>s.day===a.day))])
  return ['Date,Tasks planned,Tasks completed,Habits due,Habits completed,Completion percent,Mood,Journal entries,Focus minutes',
    ...rows.map(row=>row.join(','))].join('\r\n')
}
export function reminderKey(t){return JSON.stringify([t.id,t.day,t.time])}
export function dueTasks(tasks,day,time,hidden=[]){
  return tasks.filter(t=>!t.done&&t.remind&&t.time&&t.day===day&&t.time<=time&&!hidden.includes(reminderKey(t)))
    .sort((a,b)=>a.time.localeCompare(b.time))
}
export function journalDays(entries,now,query='',starred=false){
  return Object.keys(entries).filter(d=>{
    const e=entries[d]
    return d<=now&&(e.mood||e.text?.trim())&&(!starred||e.starred)&&
      [d,format(d,{month:'long',weekday:'long',day:'numeric',year:'numeric'}),e.text].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  }).sort().reverse()
}
