import {createServer} from 'node:http'
import {existsSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {startApi} from './runtime.js'

if(existsSync('.env.local')) process.loadEnvFile('.env.local')
const dev=process.argv.includes('--dev')
const port=Number(process.env.PORT||4173)
const {api,db,origin}=await startApi()
const vite=dev?await (await import('vite')).createServer({server:{middlewareMode:true,hmr:false}}):null
const server=createServer(async(req,res)=>{
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('X-Content-Type-Options','nosniff')
  const pathname=req.url.split('?')[0]
  if(pathname.startsWith('/api/'))return api(req,res)
  if(vite)return vite.middlewares(req,res)
  if(!['/','/index.html'].includes(pathname))return res.writeHead(404).end()
  try {
    const html=await readFile('dist/index.html')
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
    res.end(html)
  } catch {res.writeHead(503).end('Run npm run build before starting Daybook.')}
})
server.listen(port,process.env.HOST||'127.0.0.1',()=>console.log('Daybook ready at '+origin))
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{
  server.close(async()=>{await vite?.close();await db.close()})
})
