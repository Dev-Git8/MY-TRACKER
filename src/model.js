const pad = n => String(n).padStart(2, '0')
export const dateKey = d => [String(d.getFullYear()).padStart(4,'0'), pad(d.getMonth()+1), pad(d.getDate())].join('-')
export const today = () => dateKey(new Date())
export const parse = key => new Date(key + 'T12:00:00')
export const format = (key, options) => parse(key).toLocaleDateString('en-US', options)
export const dateLabel = key => format(key,{weekday:'long',month:'long',day:'numeric',year:'numeric'})
export function move(key, offset) {
  const d = parse(key)
  d.setDate(d.getDate()+offset)
  return dateKey(d)
}
export const monthStart = key => key.slice(0,7)+'-01'
export function monthShift(key,n) {
  const d = parse(monthStart(key))
  d.setMonth(d.getMonth()+n)
  return dateKey(d)
}
export const range = (key,n) => Array.from({length:n},(_,i)=>move(key,i))
export const week = key => range(move(key,-((parse(key).getDay()+6)%7)),7)
export const month = key => range(monthStart(key),parse(move(monthShift(key,1),-1)).getDate())
export const calendar = key => {
  const start = week(monthStart(key))[0]
  const length = month(key).length+week(monthStart(key)).indexOf(monthStart(key))
  return range(start,Math.ceil(length/7)*7)
}
export const categories = ['Personal','Work','Health','Study','Other']
export const symbols = ['Water','Book','Exercise','Meditation','Sleep','Walk','Coffee','Heart','Sun','Music','Study','Star']
export const moods = ['Awful','Bad','Okay','Good','Great']
export const active = (habit,day) => habit.start <= day && (!habit.end || day <= habit.end)
export const percent = (n,total) => total ? Math.round(100*n/total) : 0
export const completedEarly = (task,now) => task.done && task.day>now
// Rescheduling, older planners and restored backups can carry a check into the future.
export function reopenFutureTasks(data,now) {
  if(!data.tasks.some(task=>completedEarly(task,now)))return data
  return {...data,tasks:data.tasks.map(task=>completedEarly(task,now)?{...task,done:false}:task)}
}
export function tasksForDay(tasks,day,filter='All tasks',search='') {
  const query=search.trim().toLowerCase()
  return tasks.filter(task=>task.day===day
    && (filter!=='Open'||!task.done)
    && (filter!=='Completed'||task.done)
    && (!query||(task.title+' '+task.category).toLowerCase().includes(query)))
}
// A planner saved before the date restriction may already contain future notes.
export function changesFutureJournal(previous,entries,now) {
  return Object.entries(entries).some(([day,entry])=>day>now && (
    !previous[day] || entry.text!==previous[day].text || entry.mood!==previous[day].mood
  ))
}
export function stats(data,dates,now) {
  const days = dates.filter(d=>d<=now)
  const tasks = data.tasks.filter(t=>days.includes(t.day))
  const completed = tasks.filter(t=>t.done).length
  let checks=0,possible=0
  for(const day of days) {
    for(const h of data.habits) if(active(h,day)) {
      possible++
      if(h.days.includes(day)) checks++
    }
  }
  const scores = days.map(d=>data.entries[d]?.mood).filter(Boolean)
  const journals = days.filter(d=>data.entries[d]?.text?.trim()).length
  return { completed,total:tasks.length,checks,possible,journals,
    mood:scores.length ? (scores.reduce((a,b)=>a+b,0)/scores.length).toFixed(1) : null,
    rate:percent(completed+checks,tasks.length+possible) }
}
export function streak(h,now) {
  const days=new Set(h.days)
  let cursor=h.end && h.end<now?h.end:now
  if(cursor===now && !days.has(cursor)) cursor=move(cursor,-1)
  let count=0
  while(days.has(cursor)) { count++; cursor=move(cursor,-1) }
  return count
}
export function activityHistory(data,now) {
  const counts=new Map()
  function record(day) {
    if(day<=now) counts.set(day,(counts.get(day)||0)+1)
  }
  for(const task of data.tasks) if(task.done) record(task.day)
  for(const habit of data.habits) {
    for(const day of new Set(habit.days)) if(active(habit,day)) record(day)
  }
  const days=[...counts.keys()].sort()
  let best=0,run=0,previous
  for(const day of days) {
    run=previous && move(previous,1)===day ? run+1 : 1
    best=Math.max(best,run)
    previous=day
  }
  const current=previous===now||previous===move(now,-1)?run:0
  return {counts,current,best}
}
export const empty = () => ({version:1, name:'',dark:true,themeVersion:2,tasks:[],habits:[],entries:{}})
// Old installations saved the light default even without a user choice.
export function loadPlanner(json) {
  const data=readBackup(json)
  return data.themeVersion===2 ? data : {...data,dark:true,themeVersion:2}
}
export function samples(now) {
  const data=empty()
  const past = range(move(now,-13),13)
  const routines = [['Drink water','Water'],['Read 10 pages','Book'],['Exercise','Exercise'],['Meditate','Meditation'],['Sleep 8 hours','Sleep']]
  data.habits=routines.map(([title,icon],i)=>{
    const days=past.filter((_,j)=>(j*7+i*3+j*i)%13>i+1)
    if([0,1,3].includes(i))days.push(now)
    return {id:'h'+i,title,icon,start:past[0],sample:true,days,sampleDays:days,sampleStart:now}
  })
  const list = [['Morning walk','Health'],['Plan the week','Personal'],['Finish project proposal','Work'],['Read for 30 minutes','Personal'],['Evening workout','Health']]
  data.tasks=list.map(([title,category],i)=>({id:'t'+i,title,category,day:now,done:i<2,sample:true}))
  past.forEach((d,i)=>{
    const count=[2,3,1,3,2,1,2][i%7]
    ;[['Review daily goals','Personal'],['Check inbox','Work'],['Take a walk','Health']].forEach(([title,category],j)=>{
      data.tasks.push({id:d+'-'+j,title,category,day:d,done:j<count,sample:true})
    })
    data.entries[d]={mood:[4,5,3,4,3,5,4][i%7],sample:true,sampleMood:true}
  })
  return data
}
export function clearSamples(data) {
  return {...data,tasks:data.tasks.filter(t=>!t.sample),
    habits:data.habits.filter(h=>!h.sample).map(({sampleDays=[],sampleStart,...h})=>{
      const days=h.days.filter(d=>!sampleDays.includes(d))
      const start=sampleStart?[sampleStart,...days].sort()[0]:h.start
      return {...h,days,start}
    }),
    entries:Object.fromEntries(Object.entries(data.entries).filter(([,e])=>!e.sample)
      .map(([day,e])=>[day,e.sampleMood?{text:e.text}:e]))}
}
const validDay = d => typeof d==='string' && /^\d{4}-\d\d-\d\d$/.test(d) && dateKey(parse(d))===d
const validItem = item => typeof item.id==='string' && typeof item.title==='string' && item.title.trim()
export function readBackup(json) {
  const data=JSON.parse(json)
  if(data?.version!==1 || typeof data.name!=='string' || typeof data.dark!=='boolean'
    || !Array.isArray(data.tasks) || !data.tasks.every(t=>validItem(t)&&validDay(t.day)&&categories.includes(t.category)&&typeof t.done==='boolean')
    || !Array.isArray(data.habits) || !data.habits.every(h=>validItem(h)&&validDay(h.start)&&(!h.end||validDay(h.end))&&symbols.includes(h.icon)&&Array.isArray(h.days)&&h.days.every(validDay)
      &&(h.sampleDays===undefined||Array.isArray(h.sampleDays)&&h.sampleDays.every(validDay))
      &&(h.sampleStart===undefined||validDay(h.sampleStart)))
    || !data.entries || typeof data.entries!=='object' || Array.isArray(data.entries)
    || !Object.entries(data.entries).every(([d,e])=>validDay(d)&&(e.mood==null||[1,2,3,4,5].includes(e.mood))&&(e.text==null||typeof e.text==='string'))
    || [data.tasks,data.habits].some(items=>new Set(items.map(x=>x.id)).size!==items.length))
    throw new Error('Invalid Daybook file')
  return data
}
