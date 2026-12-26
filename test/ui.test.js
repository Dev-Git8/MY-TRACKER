import {test,before,after} from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'
import {empty,samples,today,format} from '../src/model.js'

let server,App,pages
before(async()=>{
  server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  const ui=await server.ssrLoadModule('/src/main.jsx')
  App=ui.App
  pages=Object.keys(ui.pages)
})
after(async()=>{await server?.close()})
function render(planner,initialPage,initialDialog=null){
  const account={session:{user:planner?{id:'test',email:'test@example.com'}:null,planner,revision:0}}
  return renderToStaticMarkup(React.createElement(App,{account,initialPage,initialDialog}))
}
const day=today()
const planner=samples(day)
planner.goals=[{id:'g',title:'Read more',type:'Tasks',target:5,value:0,start:day,end:day}]
planner.sessions=[{id:'s',title:'Deep work',day,minutes:30}]
planner.timer={duration:25,title:'Test timer',ends:null,remaining:900000,break:false}
planner.habits[0].schedule=[{from:day,mask:'1111111',target:5}]

test('the preview, a blank account and a populated account render every workspace page',()=>{
  for(const data of [null,empty(),planner]){
    for(const page of pages){
      const html=render(data,page)
      assert.match(html,/<main/)
      assert.match(html,/<h1/)
      assert.ok(!html.includes('NaN'),page)
      if(!data)assert.ok(!html.includes('Deep work'))
    }
  }
  assert.match(render(planner,'Focus'),/Test timer/)
  assert.match(render(planner,'Goals'),/Read more/)
  assert.match(render(planner,'Analytics'),/30 min/)
})
test('only the signed-in ledger renders its purchases and budget in rupees',()=>{
  const finance={currency:'INR',entries:[{id:'lunch',day,type:'Expense',amount:15500,currency:'INR',
    method:'UPI',title:'Test purchase',note:'',category:'Food',planned:false}],
    budgets:[{id:'limit',month:day.slice(0,7),category:'Food',currency:'INR',amount:18000}]}
  const html=render({...planner,finance},'Finance')
  assert.match(html,/Test purchase/)
  assert.match(html,/₹25 left/)
  assert.doesNotMatch(html,/Sample transactions/)
  assert.doesNotMatch(render(null,'Finance'),/Test purchase/)
  assert.doesNotMatch(render(empty(),'Finance'),/Test purchase|Sample transactions/)
})
test('editors, settings, search and the habit counter render against existing planners',()=>{
  for(const dialog of [{kind:'task'},{kind:'task',item:planner.tasks[0]},{kind:'habit'},{kind:'habit',item:planner.habits[0]},
    {kind:'settings'},{kind:'money'},{kind:'budget'},{kind:'quick'},{kind:'find'},{kind:'goal'},{kind:'session'},{kind:'count',item:planner.habits[0],date:day}]){
    assert.match(render(planner,'Dashboard',dialog),/<dialog/)
  }
})
test('progress stays visible without replaying achievements on page load',()=>{
  const tasks=[{id:'only',title:'Walk',category:'Health',day,done:true,steps:[{title:'Shoes',done:true}]}]
  const data={...planner,tasks}
  for(const page of ['Dashboard','Tasks']){
    const html=render(data,page)
    assert.match(html,/role="progressbar" aria-label="Daily tasks"[^>]*aria-valuetext="1 of 1"/)
    assert.doesNotMatch(html,/All tasks done|Streak extended|First day logged/)
  }
  assert.match(render(data,'Tasks',{kind:'task',item:tasks[0]}),/role="progressbar" aria-label="Checklist"/)
  const goals=render(data,'Goals')
  assert.match(goals,/role="progressbar" aria-label="Goals reached"/)
  assert.match(goals,/role="progressbar" aria-label="Read more"[^>]*aria-valuetext="1 of 5"/)
})
test('phone dashboard contains the current week and quick navigation',()=>{
  const html=render(planner,'Dashboard')
  const weekday=format(day,{weekday:'long'})
  assert.ok(html.includes('<h1 aria-label="'+weekday+'"'))
  assert.doesNotMatch(html,/data-stamp/)
  assert.match(html,/aria-label="Quick navigation"/)
  assert.match(html,/aria-label="Quick add"/)
  assert.match(html,/aria-label="Previous week"/)
  assert.match(html,/aria-label="Next week"/)
  const strip=html.split('class="phone-days"')[1].split('</div>')[0]
  assert.equal(strip.match(/<button/g).length,7)
  assert.match(strip,/aria-current="date" aria-pressed="true"/)
})
