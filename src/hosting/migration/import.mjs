// Staging-only, owner-session authenticated by the external Worker before routing.
import {privateResponse} from '../auth/github.mjs'
const enc=new TextEncoder()
const hex=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(value))),x=>x.toString(16).padStart(2,'0')).join('')
const canonicalMetadata=value=>Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0))
const allowedKey=key=>typeof key==='string'&&key.length<=1024&&(
 /^owner\/[A-Z0-9]+\.json$/.test(key) ||
 /^review-history\/owner\/[A-Z0-9]+\/[A-Za-z0-9_-]+\.json$/.test(key) ||
 /^action-only\/owner\/Q2FY2027\/[A-Z0-9]+$/.test(key) ||
 /^tranches\/owner\/[A-Z0-9]+$/.test(key) ||
 /^(bucket-prefs|dhruva|weekly-stages|business-q2fy27)\/owner\.json$/.test(key) ||
 key==='research-selection/owner/Q2FY27.json'
)
const output=(value,status=200)=>privateResponse(JSON.stringify(value),status,{'Content-Type':'application/json; charset=utf-8'})
async function validateRecord(record){
 const {key,body,metadata,uploaded,sha256}=record||{}
 if(!allowedKey(key)||typeof body!=='string'||!metadata||Array.isArray(metadata)||typeof metadata!=='object'||
    Object.values(metadata).some(v=>typeof v!=='string')||typeof uploaded!=='string'||typeof sha256!=='string')throw Error('Invalid record')
 JSON.parse(body)
 if(new Date(uploaded).toISOString()!==uploaded)throw Error('Invalid date')
 const custom=JSON.stringify(canonicalMetadata(metadata)),size=enc.encode(body).length
 if(size+enc.encode(key).length+enc.encode(custom).length>1800000)throw Error('Record too large')
 if(await hex(JSON.stringify([key,body,JSON.parse(custom),uploaded]))!==sha256)throw Error('Checksum mismatch')
 if(key==='research-selection/owner/Q2FY27.json'){
  const v=JSON.parse(body)
  if(!Array.isArray(v.universe)||v.universe.length!==53||new Set(v.universe).size!==53)throw Error('Invalid locked universe')
 }
 return {key,body,custom,uploaded,size,sha256}
}
async function matched(db,rows) {
 const {results,success}=await db.prepare('SELECT key,body,custom_metadata,uploaded,size_bytes FROM storage_objects WHERE key IN ('+rows.map(()=>'?').join(',')+')').bind(...rows.map(r=>r.key)).all()
 if(!success)throw Error('Storage read failed')
 return new Map(results.map(r=>[r.key,r]))
}
const same=(row,r)=>row&&row.body===r.body&&JSON.stringify(canonicalMetadata(JSON.parse(row.custom_metadata)))===r.custom&&row.uploaded===r.uploaded&&row.size_bytes===r.size
export async function importBatch(db,mode,records){
 if(!['check','write','verify'].includes(mode)||!Array.isArray(records)||records.length<1||records.length>10)throw Error('Invalid batch')
 const rows=await Promise.all(records.map(validateRecord))
 if(new Set(rows.map(r=>r.key)).size!==rows.length||rows.reduce((n,r)=>n+r.size+enc.encode(r.custom).length,0)>4000000)throw Error('Invalid batch size')
 const found=await matched(db,rows)
 if(rows.some(r=>found.has(r.key)&&!same(found.get(r.key),r)))throw Error('Existing record differs; no overwrite performed')
 if(mode==='check')return {matched:found.size,missing:rows.length-found.size}
 if(mode==='write'){
  const inserts=rows.filter(r=>!found.has(r.key)).map(r=>db.prepare('INSERT INTO storage_objects (key,body,etag,uploaded,custom_metadata,size_bytes) VALUES (?,?,?,?,?,?) ON CONFLICT(key) DO NOTHING').bind(r.key,r.body,crypto.randomUUID(),r.uploaded,r.custom,r.size))
  if(inserts.length){const result=await db.batch(inserts);if(result.some(r=>!r.success))throw Error('Batch failed')}
 }
 const after=await matched(db,rows)
 if(rows.some(r=>!same(after.get(r.key),r)))throw Error('Missing or mismatched record; retry safe batch')
 return {matched:rows.length,missing:0}
}
export async function migrationImport(request,env){
 const path=new URL(request.url).pathname
 if(path==='/migration/import'&&request.method==='GET')return privateResponse(importPage,200,{'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; connect-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"})
 if(path==='/migration/import/batch'&&request.method==='POST'){
  try{const raw=await request.text();if(enc.encode(raw).length>8000000)return output({error:'Batch too large'},413)
   const {mode,records}=JSON.parse(raw)
   return output(await importBatch(env.DB,mode,records))
  }catch{return output({error:'Import stopped: invalid checksum, schema, conflicting record, or storage failure. No existing record was overwritten.'},409)}
 }
 if(path==='/migration/import/count'&&request.method==='GET'){
  try{const row=await env.DB.prepare('SELECT COUNT(*) AS count FROM storage_objects').bind().first();return output({count:row.count})}
  catch{return output({error:'Storage unavailable'},503)}
 }
 return privateResponse('Method not allowed.',405)
}
const importPage=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>FreedomBits staging import</title><style>body{max-width:760px;margin:60px auto;padding:24px;font:17px system-ui;line-height:1.65;background:#f8fafc;color:#172033}button{padding:12px 20px;font:inherit;border-radius:8px;background:#243b53;color:white;border:0}button:disabled{opacity:.5}#status{white-space:pre-wrap}</style><h1>Import research into staging</h1><p>Select the backup downloaded from the original signed-in site. This import never overwrites existing records. Do not edit either workspace during the import.</p><input type="file" id="file" accept=".json,application/json"><p><button id="run">Verify and import</button></p><p id="status" role="status"></p><p><a href="/">Return to dashboard</a></p><script>
const status=document.getElementById('status'),file=document.getElementById('file'),btn=document.getElementById('run');
const enc=new TextEncoder(),digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(value))),x=>x.toString(16).padStart(2,'0')).join('');
async function batch(mode,records){const res=await fetch('/migration/import/batch',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode,records})});const body=await res.json();if(!res.ok)throw Error(mode+': '+body.error);return body}
btn.onclick=async()=>{btn.disabled=true;try{
 if(!file.files.length)throw Error('Choose the backup file first');
 if(file.files[0].size>80000000)throw Error('Backup exceeds safe upload size');
 const bundle=JSON.parse(await file.files[0].text()),records=bundle.records;
 if(bundle.format!=='freedombits-migration-v1'||!Array.isArray(records)||!records.length||new Set(records.map(r=>r.key)).size!==records.length)throw Error('Invalid backup');
 records.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
 if(await digest(JSON.stringify(records.map(r=>[r.key,r.sha256])))!==bundle.sha256)throw Error('Backup checksum mismatch');
 const selection=records.find(r=>r.key==='research-selection/owner/Q2FY27.json');
 const lock=selection&&JSON.parse(selection.body);if(!lock||!Array.isArray(lock.universe)||lock.universe.length!==53||new Set(lock.universe).size!==53)throw Error('Missing locked universe');
 const batches=[];let chunk=[],bytes=0;for(const r of records){
  const size=enc.encode(r.body).length+enc.encode(JSON.stringify(r.metadata)).length;
  if(chunk.length&&(chunk.length>=10||bytes+size>4000000)){batches.push(chunk);chunk=[];bytes=0}chunk.push(r);bytes+=size
 }if(chunk.length)batches.push(chunk);
 let already=0;for(let i=0;i<batches.length;i++){const result=await batch('check',batches[i]);already+=result.matched;status.textContent='Preflight '+(i+1)+' / '+batches.length}
 const before=await (await fetch('/migration/import/count',{cache:'no-store'})).json();
 if(before.count!==already)throw Error('Staging contains records outside this backup. No import writes performed.');
 for(let i=0;i<batches.length;i++){await batch('write',batches[i]);status.textContent='Imported '+(i+1)+' / '+batches.length+' batches'}
 let verified=0;for(const b of batches){const result=await batch('verify',b);verified+=result.matched;status.textContent='Verified '+verified+' / '+records.length+' records'}
 const after=await (await fetch('/migration/import/count',{cache:'no-store'})).json();if(after.count!==records.length)throw Error('Unexpected record count');
 const keys=new Set(records.map(r=>r.key)),full=lock.universe.filter(t=>keys.has('owner/'+t+'.json')).length,partial=lock.universe.filter(t=>!keys.has('owner/'+t+'.json')&&keys.has('action-only/owner/Q2FY2027/'+t)).length;
 status.textContent='Migration verified: '+verified+' records. Locked universe: '+lock.universe.length+' companies. Direct ticker records: '+full+'; action-only records: '+partial+'. Winner selection: '+(lock.winners||[]).length+'. Backup checksum: '+bundle.sha256+'. Original remains unchanged. Open the dashboard and compare company views.';
 }catch(e){status.textContent=e.message}finally{btn.disabled=false}};
</script></html>`
