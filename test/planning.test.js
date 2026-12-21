import test from 'node:test'
import assert from 'node:assert/strict'
import {active,streak,stats,month,week,empty,readBackup,habitRule,habitCount,logHabit,scheduleHabit,reopenFutureTasks,setTaskDone,activityHistory} from '../src/model.js'
import {repeatDates,ordered,deleteTask,goalProgress,dueTasks,reminderKey,journalDays,report,reportCSV,remaining,timerText} from '../src/planning.js'

const day='2026-12-21',tomorrow='2026-12-22',friday='2026-12-18'
const task={id:'t',title:'Read',category:'Study',day,done:false,steps:[{title:'Chapter 1',done:false}]}
const routine={id:'h',title:'Water',start:friday,icon:'Water',days:[]}
const weekdays={mask:'1111100',target:3}
const goal={id:'g',title:'Practice',start:friday,end:tomorrow,value:0,target:2,type:'Tasks'}

test('repeats handle weekends, leap years, month ends and a bounded horizon',()=>{
  assert.deepEqual(repeatDates(friday,'Weekdays',tomorrow),[friday,day,tomorrow])
  assert.deepEqual(repeatDates('2024-01-31','Monthly','2024-04-30'),['2024-01-31','2024-02-29','2024-03-31','2024-04-30'])
  assert.deepEqual(repeatDates(day,'Weekly','2027-01-04'),[day,'2026-12-28','2027-01-04'])
  assert.equal(repeatDates(day,'Daily','2030-01-01').length,366)
  assert.deepEqual(repeatDates(day,'Weekly',friday),[])
})
test('deleting future occurrences leaves previous and independent work intact',()=>{
  const first={...task,series:'series'}
  const second={...first,id:'second',day:tomorrow}
  const third={...first,id:'third',day:'2026-12-23'}
  const separate={...task,id:'separate'}
  const tasks=[first,second,third,separate]
  assert.deepEqual(deleteTask(tasks,second,false),[first,third,separate])
  assert.deepEqual(deleteTask(tasks,second,true),[first,separate])
})
test('priority and time sorting keep completed tasks last without mutating input',()=>{
  const low={...task,priority:'Low',time:'08:00'},high={...task,priority:'High',time:'11:00'}
  const done={...task,done:true,time:'07:30'}
  const tasks=[done,low,high]
  assert.deepEqual(ordered(tasks),[high,low,done])
  assert.deepEqual(ordered(tasks,'Time'),[low,high,done])
  assert.equal(tasks[0],done)
})
test('completion covers checklist items and future rescheduling clears them',()=>{
  const completed=setTaskDone(task,true)
  assert.equal(completed.steps[0].done,true)
  const next=reopenFutureTasks({tasks:[{...completed,day:tomorrow}]},day)
  assert.equal(next.tasks[0].steps[0].done,false)
  assert.equal(next.tasks[0].done,false)
})
test('only due reminders today display and dismissal is specific to a time',()=>{
  const due={...task,time:'10:30',remind:true}
  const tasks=[due,{...due,day:tomorrow},{...due,done:true},{...due,remind:false}]
  assert.deepEqual(dueTasks(tasks,day,'10:29'),[])
  assert.deepEqual(dueTasks(tasks,day,'10:30'),[due])
  assert.deepEqual(dueTasks(tasks,day,'10:31',[reminderKey(due)]),[])
})
test('scheduled rest days preserve habit streaks, partial and future logs do not count',()=>{
  let h=scheduleHabit(routine,weekdays,friday,true)
  h=logHabit(h,friday,3,day)
  assert.equal(active(h,'2026-12-20'),false)
  assert.equal(streak(h,day),1)
  h=logHabit(h,day,2,day)
  assert.equal(habitCount(h,day),2)
  const data={...empty(),habits:[h]}
  assert.equal(stats(data,month(day),day).possible,2)
  assert.equal(stats(data,month(day),day).checks,1)
  assert.equal(activityHistory(data,day).counts.has(day),false)
  assert.equal(logHabit(h,tomorrow,3,day),h)
  h=logHabit(h,day,3,day)
  assert.equal(streak(h,day),2)
  h=scheduleHabit(h,{mask:'1111111',target:4},day,false)
  assert.equal(habitRule(h,friday).target,3)
  assert.equal(habitCount(h,day),3)
  assert.equal(h.days.includes(day),false)
  assert.equal(active(h,'2026-12-20'),false)
})
test('goals and reports use actual activity through today and omit journal text from CSV',()=>{
  const data={...empty(),tasks:[{...task,done:true},{...task,id:'b',day:tomorrow,done:true}],
    habits:[{...routine,days:[day]}],sessions:[{id:'s',title:'Study',day,minutes:30}],
    entries:{[day]:{text:'Private',starred:true},[tomorrow]:{text:'Future'}}}
  for(const [type,value] of [['Tasks',1],['Focus minutes',30],['Habit',1],['Journal entries',1]]){
    assert.equal(goalProgress({...goal,type,habit:'h'},data,day).value,value)
  }
  assert.equal(goalProgress({...goal,category:'Work'},data,day).value,0)
  assert.equal(goalProgress({...goal,type:'Manual',value:5},data,day).status,'Reached')
  assert.deepEqual(journalDays(data.entries,day,'PRIVATE',true),[day])
  const summary=report(data,week(day),day)
  assert.equal(summary.best.day,day)
  assert.equal(summary.activeDays,1)
  assert.equal(summary.focus,30)
  assert.equal(summary.breakdown[0].count,1)
  const csv=reportCSV(data,week(day),day)
  assert.equal(csv.includes('Private'),false)
  assert.equal(csv.includes(tomorrow),false)
  assert.match(csv,/2026-12-21,1,1,1,1,100,,1,30/)
})
test('timer keeps a deadline through reload and pauses without accumulating extra time',()=>{
  const timer={title:'Study',duration:25,remaining:1500000,ends:1600000,break:false}
  const saved=readBackup(JSON.stringify({...empty(),timer})).timer
  assert.equal(timerText(saved,100000),'25:00')
  assert.equal(timerText(saved,1599999),'00:01')
  assert.equal(remaining(saved,1700000),0)
  const paused={...timer,ends:null,remaining:remaining(timer,1500000)}
  assert.equal(timerText(paused,4000000),'01:40')
})
test('legacy backups work, extended fields round trip and invalid data is refused',()=>{
  const data={...empty(),tasks:[task],habits:[scheduleHabit(routine,weekdays,day,true)],goals:[goal],sessions:[{id:'s',day,title:'Run',minutes:15}]}
  for(const good of [empty(),data])assert.deepEqual(readBackup(JSON.stringify(good)),good)
  for(const bad of [{goals:[{...goal,target:0}]},{sessions:[{...data.sessions[0],minutes:-1}]},{tasks:[{...task,time:'24:03'}]},
    {habits:[{...routine,schedule:[{from:day,mask:'0000000',target:1}]}]},{tasks:[{...task,steps:['wrong']}]}]){
    assert.throws(()=>readBackup(JSON.stringify({...data,...bad})))
  }
})
