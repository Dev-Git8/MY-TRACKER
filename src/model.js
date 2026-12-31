import {validFinance,hasFutureMoney} from './money.js'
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
export const defaultRule={mask:'1111111',target:1}
export function habitRule(h,day) {
  return h.schedule?.findLast(rule=>rule.from<=day)??defaultRule
}
export function active(h,day) {
  if((h.start&&day<h.start)||(h.end&&day>h.end))return false
  return !h.schedule||habitRule(h,day).mask[(parse(day).getDay()+6)%7]==='1'
}
export function habitCount(h,day){
  return h.days.includes(day)?habitRule(h,day).target:h.progress?.[day]??0
}
export function logHabit(h,day,value,now){
  if(day>now||!active(h,day))return h
  const target=habitRule(h,day).target
  const days=h.days.filter(d=>d!==day)
  const progress={...h.progress}
  delete progress[day]
  if(value>=target)days.push(day)
  else if(value>0)progress[day]=value
  return {...h,days,progress,sample:false,sampleDays:(h.sampleDays||[]).filter(d=>d!==day)}
}
export function scheduleHabit(h,rule,now,isNew){
  const from=isNew||h.start>now?h.start:now
  const schedule=[...(isNew?[]:(h.schedule||[]).filter(r=>r.from<from)),{from,...rule}]
  const updated={...h,schedule}
  if(!isNew&&(h.days.includes(now)||h.progress?.[now])){
    const n=habitCount(h,now)
    const progress={...h.progress}
    delete progress[now]
    return logHabit({...updated,progress,days:h.days.filter(d=>d!==now)},now,n,now)
  }
  return updated
}
export const percent = (n,total) => total ? Math.round(100*n/total) : 0
export const completedEarly = (task,now) => task.day>now && (task.done||task.steps?.some(s=>s.done))
export function setTaskDone(task,done){
  const updated={...task,done,sample:false}
  if(task.steps?.length)updated.steps=task.steps.map(step=>({...step,done}))
  return updated
}
// Rescheduling, older planners and restored backups can carry a check into the future.
export function reopenFutureTasks(data,now) {
  if(!data.tasks.some(task=>completedEarly(task,now)))return data
  return {...data,tasks:data.tasks.map(task=>completedEarly(task,now)?setTaskDone(task,false):task)}
}
export function tasksForDay(tasks,day,filter='All tasks',search='') {
  const query=search.trim().toLowerCase()
  return tasks.filter(task=>task.day===day
    && (filter!=='Open'||!task.done)
    && (filter!=='Completed'||task.done)
    && (!query||[task.title,task.category,task.notes,...(task.steps||[]).map(s=>s.title)].join(' ').toLowerCase().includes(query)))
}
// A planner saved before the date restriction may already contain future notes.
export function changesFutureJournal(previous,entries,now) {
  return Object.entries(entries).some(([day,entry])=>day>now && (
    !previous[day] || entry.text!==previous[day].text || entry.mood!==previous[day].mood || entry.starred!==previous[day].starred
  ))
}
export function futureLogs(planner,now) {
  return Object.keys(planner.wellness||{}).some(d=>d>now)||hasFutureMoney(planner.finance,now)||(planner.sessions||[]).some(s=>s.day>now)||planner.habits.some(h=>
    h.days.some(d=>d>now)||Object.keys(h.progress||{}).some(d=>d>now))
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
  let count=0
  while(!h.start||cursor>=h.start) {
    if(active(h,cursor)){
      if(days.has(cursor))count++
      else if(cursor!==now)break
    }
    cursor=move(cursor,-1)
  }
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
export const empty = () => ({version:1, name:'',dark:false,themeVersion:2,tasks:[],habits:[],entries:{}})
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
      const start=sampleStart?[sampleStart,...days,...Object.keys(h.progress||{})].sort()[0]:h.start
      return {...h,days,start}
    }),
    entries:Object.fromEntries(Object.entries(data.entries).filter(([,e])=>!e.sample)
      .map(([day,e])=>[day,e.sampleMood?{text:e.text,...(e.starred?{starred:true}:{})}:e]))}
}
export const validDay = d => typeof d==='string' && /^\d{4}-\d\d-\d\d$/.test(d) && dateKey(parse(d))===d
const validItem = item => typeof item.id==='string' && typeof item.title==='string' && item.title.trim()
const optionalText=value=>value===undefined||typeof value==='string'
const positive=n=>Number.isSafeInteger(n)&&n>0
const validList=(list,check)=>list===undefined||(Array.isArray(list)&&list.every(check)&&new Set(list.map(item=>item.id)).size===list.length)
export const goalTypes=['Tasks','Habit','Focus minutes','Journal entries','Manual']
export const priorities=['High','Normal','Low']
function taskExtras(t){
  return optionalText(t.notes)&&optionalText(t.series)&&optionalText(t.repeat)
    && (t.priority===undefined||priorities.includes(t.priority))
    && (t.time===undefined||t.time===''||typeof t.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time))
    && (t.remind===undefined||typeof t.remind==='boolean')
    && (t.steps===undefined||Array.isArray(t.steps)&&t.steps.every(s=>typeof s.title==='string'&&typeof s.done==='boolean'))
}
function habitExtras(h){
  return (h.schedule===undefined||Array.isArray(h.schedule)&&h.schedule.every((r,i)=>
    validDay(r.from)&&(!i||r.from>h.schedule[i-1].from)&&typeof r.mask==='string'&&/^[01]{7}$/.test(r.mask)&&r.mask.includes('1')&&positive(r.target)&&r.target<=99))
    && (h.progress===undefined||h.progress&&typeof h.progress==='object'&&!Array.isArray(h.progress)
      &&Object.entries(h.progress).every(([d,n])=>validDay(d)&&positive(n)&&n<habitRule(h,d).target))
}
function validGoal(g){
  return validItem(g)&&goalTypes.includes(g.type)&&validDay(g.start)&&validDay(g.end)&&g.start<=g.end&&positive(g.target)
    &&optionalText(g.habit)&&optionalText(g.category)&&Number.isSafeInteger(g.value)&&g.value>=0
    &&(g.archived===undefined||typeof g.archived==='boolean')
}
const validSession=s=>validItem(s)&&validDay(s.day)&&positive(s.minutes)&&s.minutes<=1440
const validTimer=t=>!t||typeof t.title==='string'&&positive(t.duration)&&t.duration<=1440&&
  (t.ends===null||positive(t.ends))&&Number.isSafeInteger(t.remaining)&&t.remaining>=0&&t.remaining<=t.duration*60000&&typeof t.break==='boolean'
const minutes=n=>Number.isInteger(n)&&n>=0&&n<=1440
export function validLog(log){
  return !!log && (log.sleep!==null||log.exercise!==null)
    && [log.sleep,log.exercise].every(v=>v===null||minutes(v))
    && [log.sleepGoal,log.exerciseGoal].every(v=>minutes(v)&&v>0)
    && typeof log.activity==='string'&&log.activity.length<=100
}
export function wellnessScore(log){
  if(!log)return null
  const fraction=Math.min(1,log.sleep/log.sleepGoal)+Math.min(1,log.exercise/log.exerciseGoal)
  return fraction===2?100:Math.min(99,Math.round(50*fraction))
}
export function readBackup(json) {
  const data=JSON.parse(json)
  if(data?.version!==1 || typeof data.name!=='string' || typeof data.dark!=='boolean'
    || data.wellness!==undefined&&(!data.wellness||typeof data.wellness!=='object'||Array.isArray(data.wellness)
      ||!Object.entries(data.wellness).every(([d,l])=>validDay(d)&&validLog(l)))
    || !validFinance(data.finance,validDay)|| !validList(data.goals,validGoal)||!validList(data.sessions,validSession)||!validTimer(data.timer)
    || !Array.isArray(data.tasks) || !data.tasks.every(t=>validItem(t)&&taskExtras(t)&&validDay(t.day)&&categories.includes(t.category)&&typeof t.done==='boolean')
    || !Array.isArray(data.habits) || !data.habits.every(h=>validItem(h)&&validDay(h.start)&&(!h.end||validDay(h.end))&&symbols.includes(h.icon)&&Array.isArray(h.days)&&h.days.every(validDay)
      &&habitExtras(h)&&(h.sampleDays===undefined||Array.isArray(h.sampleDays)&&h.sampleDays.every(validDay))
      &&(h.sampleStart===undefined||validDay(h.sampleStart)))
    || !data.entries || typeof data.entries!=='object' || Array.isArray(data.entries)
    || !Object.entries(data.entries).every(([d,e])=>validDay(d)&&(e.mood==null||[1,2,3,4,5].includes(e.mood))&&(e.text==null||typeof e.text==='string')&&(e.starred===undefined||typeof e.starred==='boolean'))
    || [data.tasks,data.habits].some(items=>new Set(items.map(x=>x.id)).size!==items.length))
    throw new Error('Invalid Daybook file')
  return data
}
