import {randomBytes} from 'node:crypto'
import {mkdir, readFile, writeFile} from 'node:fs/promises'
import {connect} from './database.js'
import {createApi} from './api.js'
import {smtp} from './mail.js'

export async function startApi(env=process.env) {
  const production=env.NODE_ENV==='production'||Boolean(env.VERCEL)
  const origin=env.APP_ORIGIN||'http://localhost:'+(env.PORT||4173)
  let secret=env.JWT_SECRET
  const local=!production && ['localhost','127.0.0.1'].includes(new URL(origin).hostname)
  if(!local && (!env.DATABASE_URL||!secret||!origin.startsWith('https://')))
    throw new Error('Production requires DATABASE_URL, JWT_SECRET and an HTTPS APP_ORIGIN.')
  if(local) {
    await mkdir('.daybook',{recursive:true,mode:0o700})
    if(!secret){
      const path='.daybook/signing-key'
      try {await writeFile(path,randomBytes(48).toString('base64url'),{flag:'wx',mode:0o600})}
      catch(error){if(error.code!=='EEXIST') throw error}
      secret=await readFile(path,'utf8')
    }
  }
  const db=await connect(env.DATABASE_URL,'.daybook/db')
  const mail=smtp(env)
  if(!mail) console.warn('SMTP is not configured. Password reset delivery is disabled.')
  return {api:createApi({db,secret,origin,mail}),db,origin}
}
