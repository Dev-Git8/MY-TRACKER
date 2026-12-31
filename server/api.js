import {changedFutureMoney} from '../src/money.js'
import {createHash,randomBytes,randomUUID,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {parse,serialize} from 'cookie'
import {SignJWT,jwtVerify} from 'jose'
import isEmail from 'validator/lib/isEmail.js'
import {empty,readBackup,changesFutureJournal,completedEarly,futureLogs} from '../src/model.js'

const week=7*24*3600
const conflict='Your planner changed in another window. Export unsaved edits before reloading.'
const digest=text=>createHash('sha256').update(text).digest('hex')
const derive=promisify(scrypt)
const dummy=randomBytes(16).toString('hex')+':'+randomBytes(32).toString('hex')

async function hashPassword(password,salt=randomBytes(16).toString('hex')) {
  const hash=await derive(password,salt,32,{N:32768,r:8,p:3,maxmem:64*1024*1024})
  return salt+':'+hash.toString('hex')
}

function fail(status,message) {
  throw Object.assign(new Error(message),{status})
}
function localDay(now,timeZone='UTC') {
  if(typeof timeZone!=='string'||timeZone.length>100) fail(400,'Invalid time zone.')
  try {
    const format=new Intl.DateTimeFormat('en-US',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'})
    const parts=Object.fromEntries(format.formatToParts(now*1000).map(p=>[p.type,p.value]))
    return [parts.year,parts.month,parts.day].join('-')
  } catch {fail(400,'Invalid time zone.')}
}
function validPassword(password) {
  if(typeof password!=='string'||password.length<12||password.length>128||!password.trim())
    fail(400,'Use a password with 12 to 128 characters.')
}
function validateCover(cover) {
  if(cover===null)return null
  const {image,x,y}=cover??{}
  if(![x,y].every(v=>Number.isFinite(v)&&v>=0&&v<=100))
    fail(400,'Invalid cover position.')
  // The browser decodes and re-encodes uploads. Never render a supplied URL or SVG.
  if(typeof image!=='string'||image.length>1024*1024||!/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(image))
    fail(400,'Invalid cover image.')
  const bytes=Buffer.from(image,'base64')
  if(bytes.length<32||bytes.toString('base64')!==image||bytes.readUInt16BE(bytes.length-2)!==0xffd9)
    fail(400,'Invalid cover image.')
  return JSON.stringify({image,x,y})
}
async function readJson(req,limit) {
  if(req.headers['content-type']?.split(';')[0]!=='application/json') fail(415,'Expected JSON.')
  const chunks=[]
  let size=0
  if(Number(req.headers['content-length'])>limit) fail(413,'This request is too large.')
  if(req.body!==undefined){
    const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body)
    if(Buffer.byteLength(raw)>limit) fail(413,'This request is too large.')
    chunks.push(Buffer.from(raw))
  } else {
    for await (const chunk of req) {
      size+=chunk.length
      if(size>limit) fail(413,'This request is too large.')
      chunks.push(chunk)
    }
  }
  try {
    const body=JSON.parse(Buffer.concat(chunks).toString())
    if(body && typeof body==='object' && !Array.isArray(body)) return body
  } catch {}
  fail(400,'Invalid request.')
}

export function createApi({db,secret,origin,mail,clock=()=>Math.floor(Date.now()/1000)}) {
  const key=Buffer.from(secret)
  const site=new URL(origin)
  const secure=site.protocol==='https:'
  if(key.length<32 || site.origin!==origin || (!secure && !['localhost','127.0.0.1'].includes(site.hostname)))
    throw new Error('Set APP_ORIGIN to the exact site origin and JWT_SECRET to a private random key.')
  const cookieName=secure?'__Host-daybook':'daybook_local'
  const cookie=(token,maxAge)=>serialize(cookieName,token,{httpOnly:true,sameSite:'lax',secure,path:'/',maxAge})
  const one=async(sql,args)=>(await db.query(sql,args)).rows[0]

  async function throttle(label,max,now) {
    const row=await one(`INSERT INTO daybook_attempts AS a VALUES($1,1,$2)
      ON CONFLICT(bucket) DO UPDATE SET
        attempts=CASE WHEN a.expires<=$3 THEN 1 ELSE a.attempts+1 END,
        expires=CASE WHEN a.expires<=$3 THEN $2 ELSE a.expires END
      RETURNING attempts`,[digest(label),now+900,now])
    if(row.attempts>max) fail(429,'Too many attempts. Try again in 15 minutes.')
  }

  async function signIn(res,user) {
    const now=clock(), expires=now+week, id=randomUUID()
    const created=await one(`INSERT INTO daybook_sessions(id,owner,auth_version,expires)
      SELECT $1,id,auth_version,$2 FROM daybook_users WHERE id=$3 AND auth_version=$4 RETURNING id`,
      [id,expires,user.id,user.auth_version])
    if(!created) fail(401,'Please sign in again.')
    const token=await new SignJWT({}).setProtectedHeader({alg:'HS256',typ:'JWT'})
      .setSubject(user.id).setJti(id).setIssuer(origin).setAudience('daybook')
      .setIssuedAt(now).setExpirationTime(expires).sign(key)
    res.setHeader('Set-Cookie',cookie(token,week))
    return {ok:true}
  }

  async function session(req,now,withData=false) {
    const token=parse(req.headers.cookie||'')[cookieName]
    if(!token) return null
    let claims
    try {
      const result=await jwtVerify(token,key,{algorithms:['HS256'],issuer:origin,audience:'daybook',
        typ:'JWT',requiredClaims:['sub','jti','exp','iat'],maxTokenAge:week,currentDate:new Date(now*1000)})
      claims=result.payload
    } catch {return null}
    const fields=withData?`,u.revision,u.planner,u.cover_revision,
      CASE WHEN u.cover_revision::text=$4 THEN NULL ELSE u.cover END AS cover`:''
    const params=[claims.jti,claims.sub,now]
    if(withData)params.push(req.headers['x-cover-revision']??null)
    return one(`SELECT u.id,u.email,s.id AS sid,s.expires ${fields}
      FROM daybook_sessions s JOIN daybook_users u ON u.id=s.owner
      WHERE s.id=$1 AND s.owner=$2 AND s.auth_version=u.auth_version AND s.expires>$3`,
      params)
  }

  async function handle(req,res) {
    const now=clock()
    const path=new URL(req.url,origin).pathname
    const sameHost=req.headers.host===site.host
    const localAlias=!secure && req.headers.host===(
      site.hostname==='localhost'?'127.0.0.1':'localhost')+':'+site.port
    if((!sameHost&&!localAlias)||req.headers['sec-fetch-site']==='cross-site') fail(403,'Invalid site.')
    if(req.method==='GET' && path==='/api/session'){
      const state=await session(req,now,true)
      if(!state) return {user:null}
      return {user:{id:state.id,email:state.email},expires:Number(state.expires),
        revision:state.revision,planner:state.planner,cover:state.cover,coverRevision:state.cover_revision}
    }
    const allowed=path==='/api/planner'||path==='/api/cover'?'PUT':'POST'
    if(req.method!==allowed) fail(405,'Method not allowed.')
    if(req.headers.origin!==(localAlias?'http://'+req.headers.host:origin)) fail(403,'Invalid origin.')
    if(path==='/api/logout'||path==='/api/planner'||path==='/api/cover'){
      const user=await session(req,now)
      if(!user) fail(401,'Your session ended. Sign in again.')
      if(req.headers['x-daybook-user']!==user.id) fail(401,'The signed-in account changed.')
      if(path==='/api/logout'){
        await db.query('DELETE FROM daybook_sessions WHERE id=$1',[user.sid])
        res.setHeader('Set-Cookie',cookie('',0))
        return {ok:true}
      }
      if(path==='/api/cover'){
        const {cover,revision}=await readJson(req,1024*1024+1024)
        if(!Number.isSafeInteger(revision)||revision<0)fail(400,'Invalid cover version.')
        const result=await one(`UPDATE daybook_users u SET cover=$1,cover_revision=cover_revision+1
          WHERE id=$2 AND cover_revision=$3 AND EXISTS(SELECT 1 FROM daybook_sessions s
            WHERE s.id=$4 AND s.owner=u.id AND s.auth_version=u.auth_version AND s.expires>$5)
          RETURNING cover_revision AS revision`,[validateCover(cover),user.id,revision,user.sid,clock()])
        if(!result)fail(409,'Your cover changed in another window. Reload to see it before editing.')
        return result
      }
      const {planner,revision,timeZone}=await readJson(req,4*1024*1024)
      if(!Number.isSafeInteger(revision)||revision<0) fail(400,'Invalid planner version.')
      const json=JSON.stringify(planner)
      try {readBackup(json)} catch {fail(400,'Invalid planner data.')}
      const today=localDay(now,timeZone)
      if(planner.tasks.some(task=>completedEarly(task,today)))
        fail(400,'You can complete a task on its scheduled date or later.')
      if(Object.keys(planner.entries).some(day=>day>today)||futureLogs(planner,today)){
        const saved=await one("SELECT planner FROM daybook_users WHERE id=$1 AND revision=$2",[user.id,revision])
        if(!saved) fail(409,conflict)
        const previous=saved.planner
        if(Object.entries(planner.wellness||{}).some(([d,l])=>d>today&&Object.keys(l).some(k=>l[k]!==previous.wellness?.[d]?.[k])))
          fail(400,'Log sleep and exercise for today or earlier.')
        if(changedFutureMoney(previous.finance,planner.finance,today))
          fail(400,'Schedule future transactions as planned until their date arrives.')
        if(changesFutureJournal(previous.entries,planner.entries,today))
          fail(400,'Journal entries and moods are only available for today or earlier.')
        for(const h of planner.habits){
          const old=previous.habits.find(p=>p.id===h.id)
          if(h.days.some(d=>d>today&&!old?.days.includes(d))||
            Object.entries(h.progress||{}).some(([d,n])=>d>today&&old?.progress?.[d]!==n))
            fail(400,'You can only log habits for today or earlier.')
        }
        for(const s of planner.sessions||[]){
          if(s.day>today&&!previous.sessions?.some(old=>old.id===s.id&&old.day===s.day&&old.minutes===s.minutes&&old.title===s.title))
            fail(400,'You can only log focus time for today or earlier.')
        }
      }
      const result=await one(`UPDATE daybook_users u SET planner=$1,revision=revision+1
        WHERE id=$2 AND revision=$3 AND EXISTS(SELECT 1 FROM daybook_sessions s
          WHERE s.id=$4 AND s.owner=u.id AND s.auth_version=u.auth_version AND s.expires>$5)
        RETURNING revision`,[json,user.id,revision,user.sid,clock()])
      if(!result) fail(409,conflict)
      return result
    }

    if(!['/api/signup','/api/login','/api/forgot','/api/reset'].includes(path)) fail(404,'Unknown endpoint.')
    const body=await readJson(req,4096)
    const ip=(process.env.VERCEL && req.headers['x-vercel-forwarded-for'])||req.socket?.remoteAddress
    await throttle(path+':ip:'+ip,40,now)
    await db.query('DELETE FROM daybook_attempts WHERE expires<=$1',[now])
    await db.query('DELETE FROM daybook_sessions WHERE expires<=$1',[now])
    const {password}=body
    if(path==='/api/reset'){
      validPassword(password)
      const invalid='This reset link is invalid or has expired. Request a new one.'
      if(typeof body.token!=='string'||!/^[a-zA-Z0-9_-]{43}$/.test(body.token)) fail(400,invalid)
      const token=digest(body.token)
      const found=await one('SELECT id FROM daybook_users WHERE reset_digest=$1 AND reset_expires>$2',[token,now])
      if(!found) fail(400,invalid)
      const hash=await hashPassword(password)
      // Consume the link and invalidate every prior session in the same write.
      const done=await one(`UPDATE daybook_users SET password_hash=$1,auth_version=auth_version+1,
        reset_digest=NULL,reset_expires=NULL WHERE reset_digest=$2 AND reset_expires>$3 RETURNING id`,
        [hash,token,clock()])
      if(!done) fail(400,invalid)
      return {ok:true}
    }

    const email=typeof body.email==='string'?body.email.trim().toLowerCase():''
    if(email.length>254||!isEmail(email,{allow_utf8_local_part:false,allow_display_name:false})||/[\r\n]/.test(email))
      fail(400,'Enter a valid email address.')
    await throttle(path+':email:'+email,path==='/api/forgot'?3:10,now)
    if(path==='/api/forgot'){
      if(!mail) fail(503,'Password reset emails are unavailable until the site owner connects SMTP.')
      const token=randomBytes(32).toString('base64url')
      const row=await one('UPDATE daybook_users SET reset_digest=$1,reset_expires=$2 WHERE email=$3 RETURNING id',
        [digest(token),now+1800,email])
      if(row) {
        // Respond independently of delivery to avoid exposing registered addresses.
        const delivery=mail.send(email,origin+'/#reset='+token).catch(async()=>{
          console.error('Password reset delivery failed. Check SMTP settings.')
          await db.query('UPDATE daybook_users SET reset_digest=NULL,reset_expires=NULL WHERE reset_digest=$1',[digest(token)])
        }).catch(()=>console.error('Reset cleanup failed.'))
        if(process.env.VERCEL) {
          const {waitUntil}=await import('@vercel/functions')
          waitUntil(delivery)
        }
      }
      return {ok:true}
    }
    if(path==='/api/signup'){
      validPassword(password)
      const user=await one(`INSERT INTO daybook_users(id,email,password_hash,planner)
        VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING RETURNING id,auth_version`,
        [randomUUID(),email,await hashPassword(password),JSON.stringify(empty())])
      if(!user) fail(409,'Could not create an account. Try signing in or resetting your password.')
      return signIn(res,user)
    }
    const invalid='Email or password is incorrect.'
    if(typeof password!=='string'||password.length>128) fail(401,invalid)
    const user=await one('SELECT id,auth_version,password_hash FROM daybook_users WHERE email=$1',[email])
    const stored=user?.password_hash||dummy
    const candidate=await hashPassword(password,stored.split(':')[0])
    if(!timingSafeEqual(Buffer.from(candidate),Buffer.from(stored))||!user) fail(401,invalid)
    return signIn(res,user)
  }

  return async (req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Type','application/json')
    res.setHeader('X-Content-Type-Options','nosniff')
    try { res.end(JSON.stringify(await handle(req,res))) }
    catch(error) {
      if(!error.status) console.error('Daybook request failed',error.code||error.name)
      res.statusCode=error.status||500
      res.end(JSON.stringify({error:error.status?error.message:'Something went wrong. Please try again.'}))
    }
  }
}
