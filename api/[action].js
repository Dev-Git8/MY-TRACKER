import {startApi} from '../server/runtime.js'

let runtime
export default async function handler(req,res) {
  // Public previews do not need to start a database connection.
  if(req.method==='GET' && req.url.split('?')[0]==='/api/session' &&
    !/(?:^|;\s*)__Host-daybook=/.test(req.headers.cookie||'')) {
    res.writeHead(200,{'Cache-Control':'no-store','Content-Type':'application/json'})
    return res.end(JSON.stringify({user:null}))
  }
  try {
    runtime??=startApi()
    const {api}=await runtime
    return api(req,res)
  } catch {
    runtime=null
    res.writeHead(503,{'Cache-Control':'no-store','Content-Type':'application/json'})
    res.end(JSON.stringify({error:'Daybook is not configured. Check the server settings.'}))
  }
}
