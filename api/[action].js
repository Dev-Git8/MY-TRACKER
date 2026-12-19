import {startApi} from '../server/runtime.js'

let runtime
export default async function handler(req,res) {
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
