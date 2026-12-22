import test from 'node:test'
import assert from 'node:assert/strict'
import {calendar,week,move,month,monthShift,empty,stats,streak,samples,clearSamples,readBackup,loadPlanner,activityHistory,tasksForDay,reopenFutureTasks} from '../src/model.js'

test('future plans leave streaks and analytics unchanged until their scheduled day',()=>{
  const now='2026-12-21',tomorrow=move(now,1),days=month(now)
  const data=empty()
  data.tasks=[{id:'1',title:'Today',category:'Work',day:now,done:true}]
  const baseline=stats(data,days,now),history=activityHistory(data,now)
  const future={id:'2',title:'Tomorrow',category:'Work',day:tomorrow,done:false}
  data.tasks.push(future)
  for(const done of [false,true]){
    future.done=done
    assert.deepEqual(stats(data,days,now),baseline)
    assert.deepEqual(activityHistory(data,now),history)
  }
  const restored=reopenFutureTasks(readBackup(JSON.stringify(data)),now)
  assert.deepEqual(restored.tasks.map(t=>t.done),[true,false])
  assert.equal(tasksForDay(restored.tasks,tomorrow,'Open').length,1)
  assert.equal(stats(restored,days,tomorrow).rate,50)
  assert.equal(activityHistory(restored,tomorrow).current,1)
  restored.tasks[1].done=true
  assert.equal(reopenFutureTasks(restored,tomorrow),restored)
  assert.equal(stats(restored,days,tomorrow).rate,100)
  assert.equal(activityHistory(restored,tomorrow).current,2)
})

test('task lists, searches and status filters never include another day',()=>{
  const day='2026-12-21'
  const open={title:'Study math',category:'Study',day,done:false}
  const done={title:'Study history',category:'Study',day,done:true}
  const tasks=[open,done,{...open,day:'2026-12-20'},{...done,day:'2026-12-22'}]
  assert.deepEqual(tasksForDay(tasks,day),[open,done])
  assert.deepEqual(tasksForDay(tasks,day,'Open','study'),[open])
  assert.deepEqual(tasksForDay(tasks,day,'Completed','HISTORY'),[done])
  for(const filter of ['All tasks','Open','Completed']){
    assert.deepEqual(tasksForDay(tasks,'2026-12-04',filter),[])
    assert.deepEqual(tasksForDay(tasks,'2027-01-01',filter,'study'),[])
  }
  open.day='2027-01-01'
  assert.deepEqual(tasksForDay(tasks,day),[done])
  assert.deepEqual(tasksForDay(tasks,open.day),[open])
})

test('new planners use the paper theme and existing planners keep their theme',()=>{
  assert.equal(empty().dark,false)
  const saved={...samples('2026-12-20'),dark:false}
  assert.equal(loadPlanner(JSON.stringify({...saved,dark:true})).dark,true)
  assert.deepEqual(loadPlanner(JSON.stringify(saved)),saved)
  const {themeVersion,...old}=saved
  assert.deepEqual(loadPlanner(JSON.stringify(old)),{...saved,dark:true})
})
test('heatmap counts completed items, combining same-day activity for streaks',()=>{
  const data=empty()
  data.tasks=['2026-12-30','2026-12-31','2027-01-01','2027-01-05','2027-01-08'].map(day=>({day,done:true}))
  data.tasks.push({day:'2027-01-04',done:false})
  data.habits=[{start:'2027-01-05',days:['2027-01-04','2027-01-05','2027-01-06']}]
  data.entries['2027-01-04']={text:'Journal only'}
  const history=activityHistory(data,'2027-01-07')
  assert.equal(history.counts.get('2027-01-05'),2)
  assert.equal(history.counts.size,5)
  assert.equal(history.best,3)
  assert.equal(history.current,2)
  assert.equal(activityHistory(data,'2027-01-06').current,2)
  assert.equal(activityHistory(data,'2027-01-10').current,0)
  assert.equal(activityHistory(clearSamples(samples('2027-01-07')),'2027-01-07').best,0)
})

test('calendar covers leap years and rolls across years with complete Monday weeks',()=>{
  assert.equal(month('2024-02-03').length,29)
  assert.equal(month('2025-02-03').length,28)
  assert.equal(monthShift('2025-01-31',-1),'2024-12-01')
  assert.equal(move('2024-12-31',1),'2025-01-01')
  assert.equal(week('2027-01-01')[0],'2026-12-28')
  assert.equal(calendar('2026-08-01').length,42)
  assert.equal(calendar('2026-12-20').at(-1),'2027-01-03')
})
test('month metrics exclude future plans and dates outside the habit interval',()=>{
  const data=empty()
  data.tasks=[{day:'2026-04-02',done:true},{day:'2026-04-07',done:false}]
  data.habits=[{start:'2026-04-02',end:'2026-04-03',days:['2026-04-02']}]
  data.entries={'2026-04-03':{text:'note',mood:3},'2026-04-02':{mood:4}}
  const actual=stats(data,month('2026-04-01'),'2026-04-06')
  assert.deepEqual(actual,{total:1,completed:1,possible:2,checks:1,mood:'3.5',journals:1,rate:67})
  assert.equal(stats(data,['2026-04-07'],'2026-04-06').rate,0)
})
test('streak survives until the end of today, including across a year boundary',()=>{
  const habit={days:['2026-12-31','2027-01-01']}
  assert.equal(streak(habit,'2027-01-01'),2)
  assert.equal(streak(habit,'2027-01-02'),2)
  assert.equal(streak(habit,'2027-01-03'),0)
})
test('backup round trip preserves history and preferences, malformed files rejected',()=>{
  const data={...samples('2026-12-20'),dark:true,name:'Sam'}
  assert.deepEqual(readBackup(JSON.stringify(data)),data)
  assert.throws(()=>readBackup('{}'))
  assert.throws(()=>readBackup(JSON.stringify({...data,entries:{'2026-02-31':{text:'X'}}})))
  assert.throws(()=>readBackup(JSON.stringify({...data,tasks:[data.tasks[0],data.tasks[0]]})))
})
test('clearing samples retains personal additions while removing demonstration check-ins',()=>{
  const date='2026-12-20',data=samples(date)
  assert.deepEqual(clearSamples(data),empty())
  const h=data.habits[2]
  h.sample=false
  h.days=[...h.days,date]
  data.entries['2026-12-18']={...data.entries['2026-12-18'],text:'my note',sample:false}
  const cleaned=clearSamples(data)
  assert.deepEqual(cleaned.habits[0].days,[date])
  assert.equal(cleaned.habits[0].start,date)
  assert.deepEqual(cleaned.entries['2026-12-18'],{text:'my note'})
  assert.deepEqual(clearSamples(cleaned),cleaned)
})
