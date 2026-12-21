import {createServer} from 'node:http'
import site from '../worker/index.js'
let port=Number(process.env.PORT||process.argv[process.argv.indexOf('--port')+1])||5173
createServer(async(req,res)=>{
 const r=await site.fetch(new Request('http://localhost'+req.url),{})
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())
}).listen(port,'0.0.0.0')
