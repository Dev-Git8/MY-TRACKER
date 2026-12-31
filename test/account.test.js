import {test,before,after} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {SMTPServer} from 'smtp-server'
import nodemailer from 'nodemailer'
import {connect} from '../server/database.js'
import {createApi} from '../server/api.js'
import {resetMailer} from '../server/mail.js'
import {empty} from '../src/model.js'

let db,server,inbox,origin,api
let now=Date.parse('2026-12-21T19:00:00Z')/1000
const password=randomBytes(20).toString('hex')
const urlEmail='garden@example.com'
const key=randomBytes(32).toString('hex')
const messages=[]
before(async()=>{
  db=await connect()
  inbox=new SMTPServer({
    disabledCommands:['AUTH','STARTTLS'],authOptional:true,
    onData(stream,session,callback){
      let body=''
      stream.on('data',chunk=>body+=chunk)
      stream.on('end',()=>{messages.push(body);callback()})
    }
  })
  await new Promise(resolve=>inbox.listen(0,'127.0.0.1',resolve))
  const mail=resetMailer(nodemailer.createTransport({
    host:'127.0.0.1',port:inbox.server.address().port,ignoreTLS:true
  }),'daybook@example.com')
  server=createServer((req,res)=>api(req,res))
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  origin='http://127.0.0.1:'+server.address().port
  api=createApi({db,secret:key,origin,mail,clock:()=>now})
})
after(async()=>{
  server?.close()
  inbox?.close()
  await db?.close()
})
async function call(endpoint,body,cookie='',headers={}) {
  const result=await fetch(origin+'/api/'+endpoint,{
    method:endpoint==='planner'||endpoint==='cover'?'PUT':body?'POST':'GET',
    headers:{origin,'content-type':'application/json',cookie,...headers},body:JSON.stringify(body)
  })
  const raw=result.headers.get('set-cookie')||''
  return {status:result.status,data:await result.json(),raw,cookie:raw.split(';')[0]}
}
const session=async cookie=>(await call('session',undefined,cookie)).data
async function signup(email){
  const login=await call('signup',{email,password})
  assert.equal(login.status,200)
  return login
}

test('separate planners, account change protection and concurrent edits',async()=>{
  const a=await signup(urlEmail)
  const b=await signup('other@example.com')
  const first=await session(a.cookie),second=await session(b.cookie)
  assert.notEqual(first.user.id,second.user.id)
  assert.deepEqual(first.planner,empty())
  const headers={'x-daybook-user':first.user.id}
  const save={revision:0,planner:{...empty(),name:'Only A',entries:{'2026-12-21':{text:'A note'}}}}
  const log={sleep:420,exercise:25,activity:'Run',sleepGoal:480,exerciseGoal:30}
  save.planner.wellness={'2099-01-01':log}
  assert.equal((await call('planner',save,a.cookie,headers)).status,400)
  save.planner.wellness={'2025-01-01':log}
  assert.equal((await call('planner',save,'',headers)).status,401)
  assert.equal((await call('planner',save,b.cookie,headers)).status,401)
  assert.equal((await call('planner',save,a.cookie,{...headers,origin:'https://elsewhere.example'})).status,403)
  assert.equal((await call('planner',save,a.cookie,headers)).status,200)
  assert.equal((await call('planner',save,a.cookie,headers)).status,409)
  assert.deepEqual((await session(a.cookie)).planner,save.planner)
  assert.deepEqual((await session(b.cookie)).planner,empty())
  assert.equal((await call('signup',{email:urlEmail.toUpperCase(),password})).status,409)
  assert.equal((await call('login',{email:urlEmail,password:'invalid'})).status,401)
})
test('cover uploads, repositioning and resets are private and independent of the planner',async()=>{
  const a=await signup('cover-a@example.com'),b=await signup('cover-b@example.com')
  const first=await session(a.cookie),second=await session(b.cookie)
  const headers={'x-daybook-user':first.user.id}
  const image='/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD8qqKKKAP/2Q=='
  const cover={image,x:50,y:25}
  const save={cover,revision:0}
  assert.equal(first.cover,null)
  assert.equal((await call('cover',save,'',headers)).status,401)
  assert.equal((await call('cover',save,b.cookie,headers)).status,401)
  assert.equal((await call('cover',save,a.cookie,{...headers,origin:'https://other.example'})).status,403)
  for(const bad of [{...cover,x:-1},{...cover,y:105},{...cover,image:'https://example.com/test.png'},{...cover,image:'not an image'}]){
    assert.equal((await call('cover',{cover:bad,revision:0},a.cookie,headers)).status,400)
  }
  assert.equal((await call('cover',save,a.cookie,headers)).status,200)
  assert.equal((await call('cover',save,a.cookie,headers)).status,409)
  assert.equal((await session(b.cookie)).cover,null)
  assert.equal((await call('cover',{cover:{...cover,y:80},revision:0},b.cookie,{'x-daybook-user':second.user.id})).status,200)
  assert.equal((await call('planner',{planner:{...empty(),name:'Sam'},revision:0},a.cookie,headers)).status,200)
  const again=await call('login',{email:'cover-a@example.com',password})
  assert.deepEqual((await session(again.cookie)).cover,cover)
  const poll=await call('session',undefined,a.cookie,{'x-cover-revision':'1'})
  assert.equal(poll.data.cover,null)
  assert.equal(poll.data.coverRevision,1)
  assert.equal((await call('cover',{cover:{...cover,y:15},revision:1},a.cookie,headers)).status,200)
  assert.equal((await session(again.cookie)).cover.y,15)
  assert.equal((await call('cover',{cover:null,revision:2},a.cookie,headers)).status,200)
  const restored=await session(a.cookie)
  assert.equal(restored.cover,null)
  assert.equal(restored.planner.name,'Sam')
  assert.equal((await session(b.cookie)).cover.y,80)
})
test('journal saves respect local midnight and allow future tasks without changing future notes',async()=>{
  const {cookie}=await signup('calendar@example.com')
  const {user}=await session(cookie)
  const save=(revision,planner,timeZone)=>call('planner',{planner,revision,timeZone},cookie,{'x-daybook-user':user.id})
  const day='2026-12-22'
  const planner={...empty(),tasks:[{id:'1',day,category:'Work',title:'Plan ahead',done:false}],
    entries:{'2026-12-20':{text:'Yesterday'},'2026-12-21':{mood:4}}}
  assert.equal((await save(0,planner,'Invalid/Zone')).status,400)
  assert.equal((await save(0,planner,'America/New_York')).status,200)
  planner.entries[day]={mood:3}
  assert.equal((await save(1,planner)).status,400)
  planner.entries[day]={text:'New day'}
  assert.equal((await save(1,planner,'America/New_York')).status,400)
  assert.equal((await session(cookie)).planner.entries[day],undefined)
  // At 19:00 UTC it is already December 22 in India.
  assert.equal((await save(1,planner,'Asia/Kolkata')).status,200)
  planner.tasks[0].title='Edited task'
  assert.equal((await save(2,planner,'America/New_York')).status,200)
  planner.entries[day].text='Changed'
  assert.equal((await save(3,planner,'America/New_York')).status,400)
  assert.equal((await session(cookie)).planner.entries[day].text,'New day')
})
test('future tasks can be scheduled and edited but cannot be completed until local midnight',async()=>{
  const {cookie}=await signup('tasks@example.com')
  const {user}=await session(cookie)
  const planner=empty()
  const task={id:'schedule',title:'Plan',category:'Study',day:'2026-12-22',done:false}
  planner.tasks.push(task)
  const save=revision=>call('planner',{planner,revision,timeZone:'America/New_York'},cookie,{'x-daybook-user':user.id})
  const start=now
  try {
    now=Date.parse('2026-12-22T04:59:59Z')/1000
    task.done=true
    assert.equal((await save(0)).status,400)
    task.done=false
    assert.equal((await save(0)).status,200)
    task.title='Study'
    assert.equal((await save(1)).status,200)
    task.done=true
    assert.equal((await save(2)).status,400)
    const saved=await session(cookie)
    assert.equal(saved.revision,2)
    assert.deepEqual(saved.planner.tasks,[{...task,done:false}])
    now++
    assert.equal((await save(2)).status,200)
    task.day='2026-12-23'
    assert.equal((await save(3)).status,400)
    task.done=false
    assert.equal((await save(3)).status,200)
  } finally {now=start}
})
test('server blocks future checklist progress, habit counts, and focus logs without changing the revision',async()=>{
  const {cookie}=await signup('activity-test@example.com')
  const {user}=await session(cookie)
  const day='2026-12-22'
  const h={id:'h',title:'Read',icon:'Book',start:day,schedule:[{from:day,mask:'1111111',target:3}],days:[]}
  const t={id:'t',title:'Book',category:'Study',day,done:false,steps:[{title:'Intro',done:true}]}
  const save=planner=>call('planner',{planner:{...empty(),...planner},revision:0,timeZone:'UTC'},cookie,{'x-daybook-user':user.id})
  for(const invalid of [{habits:[{...h,days:[day]}]},{habits:[{...h,progress:{[day]:1}}]},{tasks:[t]},
    {sessions:[{id:'s',title:'Reading',day,minutes:25}]}])assert.equal((await save(invalid)).status,400)
  assert.equal((await session(cookie)).revision,0)
  assert.equal((await save({habits:[h],sessions:[{id:'s',title:'Reading',day:'2026-12-21',minutes:25}]})).status,200)
})
test('finance is private, rejects invalid records and enforces local payment dates',async()=>{
  const {cookie}=await signup('finance@example.com')
  const other=await signup('finance-other@example.com')
  const {user}=await session(cookie)
  const entry={id:'e',type:'Expense',currency:'INR',day:'2026-12-22',amount:25020,method:'UPI',title:'Lunch',category:'Food',note:'',planned:false}
  const save=(t,revision=0,timeZone='UTC')=>call('planner',{revision,timeZone,planner:{...empty(),finance:{currency:'INR',entries:[t],budgets:[]}}},cookie,{'x-daybook-user':user.id})
  assert.equal((await save({...entry,amount:0})).status,400)
  assert.equal((await save(entry)).status,400)
  assert.equal((await save({...entry,planned:true})).status,200)
  assert.equal((await save(entry,1,'Asia/Kolkata')).status,200)
  assert.deepEqual((await session(cookie)).planner.finance.entries,[entry])
  assert.equal((await session(other.cookie)).planner.finance,undefined)
  assert.equal((await save(entry,1,'Asia/Kolkata')).status,409)
})
test('JWT cookie expires exactly one week after login, logout immediately revokes it',async()=>{
  const first=await signup('week@example.com')
  assert.match(first.raw,/HttpOnly/)
  assert.match(first.raw,/SameSite=Lax/)
  assert.match(first.raw,/Max-Age=604800/)
  assert.equal(first.cookie.split('.').length,3)
  const s=await session(first.cookie)
  assert.equal(s.expires,now+604800)
  const result=await call('logout',{},first.cookie,{'x-daybook-user':s.user.id})
  assert.match(result.raw,/Max-Age=0/)
  assert.equal((await session(first.cookie)).user,null)
  const next=await call('login',{email:'week@example.com',password})
  now+=604799
  assert.ok((await session(next.cookie)).user)
  now++
  assert.equal((await session(next.cookie)).user,null)
})
async function resetLink(email) {
  const index=messages.length
  const result=await call('forgot',{email})
  assert.equal(result.status,200)
  for(let i=0;i<80&&!messages[index];i++)await new Promise(resolve=>setTimeout(resolve,30))
  const message=messages[index]
  assert.ok(message)
  assert.ok(message.includes('To: '+email))
  const text=message.replace(/=\r?\n/g,'').replaceAll('=3D','=')
  assert.ok(text.includes(origin+'/#reset='))
  return text.match(/#reset=([\w-]+)/)[1]
}
test('SMTP reset links expire, are single-use, and end all earlier logins',async()=>{
  const email='reset@example.com'
  const a=await signup(email),b=await call('login',{email,password})
  assert.deepEqual((await call('forgot',{email:'unknown@example.com'})).data,{ok:true})
  assert.equal(messages.length,0)
  const expired=await resetLink(email)
  now+=1800
  const next=randomBytes(24).toString('hex')
  assert.equal((await call('reset',{token:expired,password:next})).status,400)
  const token=await resetLink(email)
  const reset=()=>call('reset',{token,password:next})
  const results=await Promise.all([reset(),reset()])
  assert.deepEqual(results.map(r=>r.status).sort(),[200,400])
  assert.equal((await session(a.cookie)).user,null)
  assert.equal((await session(b.cookie)).user,null)
  assert.equal((await call('login',{email,password})).status,401)
  assert.equal((await call('login',{email,password:next})).status,200)
})
test('email requests are limited and signup input is validated',async()=>{
  for(let i=0;i<3;i++)assert.equal((await call('forgot',{email:'limited@example.com'})).status,200)
  assert.equal((await call('forgot',{email:'limited@example.com'})).status,429)
  assert.equal((await call('signup',{email:'abc',password})).status,400)
  assert.equal((await call('signup',{email:urlEmail,password:'short'})).status,400)
})

test('HTTPS sessions require secure host-only cookies and a matching origin',async()=>{
  const publicOrigin='https://planner.example.com'
  const handler=createApi({db,origin:publicOrigin,secret:key,clock:()=>now})
  const headers={}
  const response={setHeader(name,value){headers[name]=value},end(raw){this.data=JSON.parse(raw)}}
  const request={method:'POST',url:'/api/signup',body:{email:'secure@example.com',password},
    headers:{host:'planner.example.com',origin:publicOrigin,'content-type':'application/json'}}
  await handler(request,response)
  assert.deepEqual(response.data,{ok:true})
  const cookie=headers['Set-Cookie']
  assert.match(cookie,/^__Host-daybook=/)
  assert.match(cookie,/; Secure/)
  assert.match(cookie,/; Path=\//)
  assert.doesNotMatch(cookie,/Domain=/)
  assert.equal(headers['Cache-Control'],'no-store')
  await handler({...request,url:'/api/forgot'},response)
  assert.equal(response.statusCode,503)
  await handler({...request,headers:{...request.headers,origin:undefined}},response)
  assert.equal(response.statusCode,403)
})
