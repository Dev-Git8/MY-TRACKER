import test from 'node:test'
import assert from 'node:assert/strict'
import {empty,logHabit,move} from '../src/model.js'
import {dailyProgress,milestones} from '../src/milestones.js'

const now='2026-12-26',yesterday=move(now,-1),tomorrow=move(now,1)
const task={kind:'task',day:now}
const previous={id:'prev',day:yesterday,done:true}
const first={id:'a',day:now,done:false,category:'Work'}
const second={id:'b',day:now,done:false,category:'Health'}
const future={id:'next',day:tomorrow,done:false}
const finish=t=>({...t,done:true})
const planner=(...tasks)=>({...empty(),tasks})

test('daily progress counts every category on the chosen date and ignores tomorrow',()=>{
  const start=planner(previous,first,second,future)
  const middle=planner(previous,finish(first),second,future)
  const end=planner(previous,finish(first),finish(second),future)
  assert.deepEqual(dailyProgress(middle.tasks,now),{total:2,done:1})
  assert.deepEqual(milestones(start,middle,now,task),{streak:2})
  assert.deepEqual(milestones(middle,end,now,task),{total:2,day:now})
  assert.equal(milestones(end,middle,now,task),null)
  assert.equal(milestones(end,end,now,task),null)
  assert.equal(milestones(middle,planner(previous,finish(first)),now,task),null)
})

test('one action can finish a day and bridge a gap in a streak',()=>{
  const today=planner(previous,first)
  assert.deepEqual(milestones(today,planner(previous,finish(first)),now,task),{total:1,day:now,streak:2})
  const gap={...previous,done:false},older={...second,day:move(now,-2),done:true}
  assert.deepEqual(milestones(planner(older,gap,finish(first)),planner(older,previous,finish(first)),
    now,{kind:'task',day:yesterday}),{total:1,day:yesterday,streak:3})
  assert.equal(milestones(empty(),empty(),now,task),null)
  assert.equal(milestones(planner(future),planner(finish(future)),now,{kind:'task',day:tomorrow}),null)
})

test('habit streaks wait for the target and do not trigger daily task rewards',()=>{
  const habit={id:'water',days:[],start:now,schedule:[{from:now,mask:'1111111',target:2}]}
  const state=n=>({...planner(previous),habits:[logHabit(habit,now,n,now)]})
  const action={kind:'habit',day:now}
  assert.equal(milestones(state(0),state(1),now,action),null)
  assert.deepEqual(milestones(state(1),state(2),now,action),{streak:2})
  assert.equal(milestones(state(2),state(1),now,action),null)
})

test('manual goal feedback only fires when progress crosses its target',()=>{
  const state=value=>({...empty(),goals:[{id:'g',type:'Manual',title:'Books',start:now,target:3,value}]})
  const action={kind:'goal',id:'g'}
  assert.equal(milestones(state(1),state(2),now,action),null)
  assert.deepEqual(milestones(state(2),state(3),now,action),{goal:'Books'})
  assert.equal(milestones(state(3),state(2),now,action),null)
})
