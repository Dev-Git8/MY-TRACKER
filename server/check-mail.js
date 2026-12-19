import {existsSync} from 'node:fs'
import {smtp} from './mail.js'
if(existsSync('.env.local'))process.loadEnvFile('.env.local')
try {
  const mail=smtp(process.env)
  if(!mail)throw new Error()
  await mail.verify()
  console.log('SMTP login verified. No message was sent.')
} catch(error) {
  console.error('SMTP unavailable. Check your private settings.',error.code||'')
  process.exitCode=1
}
